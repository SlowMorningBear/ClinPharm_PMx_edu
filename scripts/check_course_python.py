#!/usr/bin/env python3
"""Run the repository's 25 Python lessons in Chromium using only local files."""
import argparse
import hashlib
import json
import mimetypes
import re
import shutil
import threading
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
LOCAL = '/pyodide/'
CDN = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/'
CORE = {
    'pyodide-lock.json': 'cd50b49de944c579045e122fe8628b31f9ce446379f032f36c05e273d38766e0',
    'pyodide.asm.js': '919560652ed3dad3707cb3a394785da1e046fb13dc0defa162058ff230cb7eed',
    'pyodide.asm.wasm': 'b7e66a19427a55010ac3367c1b6c64b893f9826f783412945fdf0c3337f3bc94',
    'pyodide.js': 'c0069107621d5b942a659e737a12e774cc0451feaa2256f475d72e071d844ec7',
    'python_stdlib.zip': '72894522b791858b9d613ac786b951d8b5094035dcf376313ea24a466810f336',
}


# Require recognizable output, without treating model estimates as reference values.
MARKERS = {
    'C35': 'Model point ratios', 'C48': 'Mean C_ss', 'C52': 'Synthetic held-out MAE',
    'C62': 'AUCR=', 'C67': 'VE_Severe', 'C71': 'Oral Exposure Collapse Factor',
    'C72': 'hERG Margin', 'C74': 'Pred AUC', 'C76': 'M4 Unbound Pharmacologic Activity Share',
    'C79': 'Intact fraction proxy, not AUC share', 'C80': 'Scenario B=', 'C94': 'Illustrative Retic Drop',
    'C96': 'PBMC Trough', 'C98': 'Pred CL/F', 'C99': 'Peak KD',
    'C101': 'Transd:', 'C103': 'IRR Index:', 'C104': 'Vitreous Ratio',
    'C110': 'Victim AUCR', 'C112': 'AUC Ratio=', 'C113': 'GMR vs Fasted',
    'C114': 'Hepatic Extraction', 'C115': 'Log-Log Deming Fit',
    'C117': 'Median endpoint', 'C118': 'Risk score GMR vs SOC',
}


# Run the supplied source as-is first, then exercise counterexamples in a fresh Worker.
EXPECTED = {
    'C35': ('f2 = 43.40 (>=50: DISSIMILAR)', 'Cmax = 89.16% (IN)', 'AUC0-36h = 99.82% (IN)'),
    'C110': ('R1=1.0556 (>=1.02: True)', 'R1=1.0139 (>=1.02: False)',
             'R1=1.0028 (>=1.02: False)', 'R1,gut=967.18 (>=11: True)'),
    'C114': ('Day 10 observed=74.2% | model=81.7% | difference=+7.5 pp',
             'Day 18: Cumulative =  89.9% | Daily = 0.66%/day -> CONTINUE COLLECTION',
             'Day 19: Cumulative =  90.5% | Daily = 0.59%/day -> MEETS MODEL COLLECTION TARGETS',
             'First simulated day meeting both targets: 19', 'Absolute Bioavailability F  = 46.0%'),
    'C115': ('ADA- samples: -1.4%', 'ADA+ samples: -33.6%', '0.800 * ln(Free_LBA)'),
    'C118': ('Risk score GMR vs SOC=1.0000', 'Risk score GMR vs SOC=0.8254', 'Risk score GMR vs SOC=0.8977'),
}


def counterexample(case, source):
    if case == 'C48':
        # Zero daily variation gives an exact finite geometric sum, including the last dose.
        return source + """
import math
m, cv = simulate_steady_state(0.007, iov_cv=0)
r = 2 ** (-24 / 155)
expected = 14 * 0.007 * 1000 / 12 * sum(r ** j for j in range(120))
assert math.isclose(m, expected, rel_tol=1e-10) and cv < 1e-10
assert abs(mean_opt / expected - 1) < 0.005 and abs(cv_opt - 78 * math.sqrt((1-r)/(1+r))) < 0.5
""", ('drop = 45%', 'drop = 92%')
    if case == 'C35':
        code = source.replace('f2 = 50.0', 'new_site = ref_med.copy()\nf2 = 50.0').replace('conv_pk(7.2)', 'conv_pk(16)')
        return code + """
assert screen_f2(50) == 'SIMILAR' and screen_f2(49.999) == 'DISSIMILAR'
assert [screen_ratio(r) for r in [0.79999, 0.80, 1.25, 1.25001]] == ['OUT', 'IN', 'IN', 'OUT']
""", ('f2 = 100.00 (>=50: SIMILAR)', 'Cmax = 49.71% (OUT)', 'AUC0-36h = 91.41% (IN)')
    if case == 'C110':
        return source + """
for measured in (0.002, 0.01, 0.04):
    for verified in (False, True):
        used, imax, igut, systemic, gut = inhibition_screen(200, 460, 1150, measured, 1.8, verified)
        expected = 0.01 if measured == 0.002 and not verified else measured
        assert used == expected and abs(imax - 2.5 * expected) < 1e-12
        assert abs(systemic - (1 + 2.5 * expected / 1.8)) < 1e-12 and abs(gut - 967.18357) < 1e-5
""", EXPECTED[case]
    if case == 'C114':
        return source.replace('R_inf = 95.5', 'R_inf = 89.9'), ('none through day 35',)
    if case == 'C118':
        code = source.replace("6.4: (0.120, 0.09, 0.78)", "6.4: (0.105, 0.02, 0.94)")
        return code + """
same = arms["6.4 mg/kg Q3W"]
assert all(np.array_equal(a, b) for a, b in zip(same, arms["4.8 mg/kg Q3W"]))
assert score_gmr(same[2], arms["4.8 mg/kg Q3W"][2]) == 1
assert abs(score_gmr(np.log([1, 4]), np.zeros(2)) - 2) < 1e-12
""", ('6.4 mg/kg Q3W | W12 median TSR=-19.5%', 'Risk score GMR vs SOC=0.8254')


def check_output(case, output, expected=None):
    if expected is None:
        expected = EXPECTED.get(case, ())
    for value in expected:
        if value not in output:
            raise ValueError(f'{case}: expected {value} in {output}')
    if case == 'C110':
        for fm in (0.25, 0.50, 0.75, 0.78, 0.95):
            row = f'fm={fm:.2f}' + ''.join(f' | {f}%={100/(100-fm*f):.3f}' for f in (65, 90, 100))
            if row not in output:
                raise ValueError(f'{case}: missing AUCR row {row}')
    if case == 'C118' and ('OS HR' in output or 'Optimal' in output):
        raise ValueError(f'{case}: unsupported endpoint or conclusion')
    if MARKERS[case] not in output or not re.search(r'\d+\.\d+', output):
        raise ValueError(f'{case}: missing {MARKERS[case]} or numerical output: {output}')
    if re.search(r'\b(?:nan|inf|infinity)\b|RuntimeWarning:', output, re.I):
        raise ValueError(f'{case}: check numerical results: {output}')


def resources(cache, *, fetch_missing=None):
    def checked(name, digest):
        if Path(name).name != name or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.+-]*', name):
            raise ValueError(f'Unexpected runtime filename: {name}')
        path = cache / name
        if fetch_missing and not path.exists():
            fetch_missing(path, digest)
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f'Invalid SHA-256 for {path}')
        return path

    files = {LOCAL + name: checked(name, digest) for name, digest in CORE.items()}
    packages = json.loads(files[LOCAL + 'pyodide-lock.json'].read_bytes())['packages']
    pending = ['numpy', 'scipy', 'pandas', 'scikit-learn']
    while pending:
        package = packages[pending.pop()]
        name = package['file_name']
        if LOCAL + name not in files:
            files[LOCAL + name] = checked(name, package['sha256'])
            pending.extend(package['depends'])
    return files


def lessons():
    sources = {}
    for path in (ROOT / 'library/cases').glob('C*.json'):
        snippets = json.loads(path.read_bytes())['act3Quantitative']['codeSnippets']
        for snippet in snippets:
            if snippet['language'] == 'Python':
                case = path.name.split('-')[0]
                if case in sources:
                    raise ValueError(f'Multiple Python snippets in {case}')
                sources[case] = snippet['code']
    if sources.keys() != MARKERS.keys():
        raise ValueError(f'Update output checks for {sources.keys() ^ MARKERS.keys()}')
    return sources


@contextmanager
def serve(files):
    """Stream only the local build and verified runtime, without a CDN fallback."""
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            path = files.get(self.path.split('?')[0])
            if not path:
                return self.send_error(404)
            self.send_response(200)
            self.send_header('Content-Type', mimetypes.guess_type(path.name)[0] or 'application/octet-stream')
            self.send_header('Content-Length', str(path.stat().st_size))
            self.end_headers()
            with path.open('rb') as src:
                shutil.copyfileobj(src, self.wfile)

    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f'http://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown()


def run_once(page, site, case, source, code, expected=None):
    scenario = 'default' if expected is None else 'counterexample'
    page.goto(f'{site}/?lesson={case}&scenario={scenario}#/case/{case}/act3')
    page.get_by_role('button', name=f'下载 {case}_model_1.py').wait_for()
    # Reject a stale build before forwarding the job. Observe the real Worker reply.
    page.evaluate("""([source, cdn, local, code]) => {
        const send = Worker.prototype.postMessage;
        Worker.prototype.postMessage = function(job, ...args) {
            if (job.code !== source) throw Error('Source mismatch. Rebuild the site.');
            if (job.indexURL !== cdn) throw Error('Unexpected Pyodide version');
            this.addEventListener('message', e => window.courseReply = e.data, {once:true});
            return send.call(this, {...job, code, indexURL: local}, ...args);
        };
    }""", [source, CDN, site + LOCAL, code])
    button = page.get_by_role('button', name='浏览器在线运行')
    button.click()
    status = page.locator('article pre[role=status]')
    status.wait_for()
    button.wait_for(timeout=95000)
    output = status.inner_text()
    reply = page.evaluate('window.courseReply')
    if not reply or not reply['ok'] or output != reply['text']:
        raise ValueError(f'{case}: {output}')
    check_output(case, output, expected)


def run(page, site, case, source):
    run_once(page, site, case, source, source)
    extra = counterexample(case, source)
    if extra:
        run_once(page, site, case, source, *extra)
    print(case, 'OK', MARKERS[case], flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    parser.add_argument('--dist', type=Path, default=ROOT / 'dist')
    args = parser.parse_args()
    sources = lessons()
    files = resources(args.cache)
    files['/'] = args.dist / 'index.html'
    files.update({'/assets/' + p.name: p for p in (args.dist / 'assets').glob('*') if p.is_file()})
    errors = []

    def local_only(route):
        if route.request.url.startswith(site + '/'):
            route.continue_()
        else:
            errors.append(f'Blocked {route.request.url}')
            route.abort()

    with serve(files) as site, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'))
        print('Chromium', browser.version, flush=True)
        context = browser.new_context(service_workers='block')
        context.route('**/*', local_only)
        page = context.new_page()
        page.add_init_script("localStorage.setItem('ClinPharm_PMx_edu_language_v1', 'zh')")
        page.set_default_timeout(10000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        for case in sorted(sources, key=lambda key: int(key[1:])):
            run(page, site, case, sources[case])
            if errors:
                raise RuntimeError(errors)
        browser.close()
    print(f'Passed {len(sources)} Python lessons')


if __name__ == '__main__':
    main()
