#!/usr/bin/env python3
"""Compare page loads for locally built sites in Chromium."""
import argparse
import gzip
import json
import mimetypes
import os
import shutil
import statistics
import sys
import threading
from contextlib import ExitStack, contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROUTES = {"home": "#/map", "act3": "#/case/C105/act3", "act4": "#/case/C105/act4"}
NETWORK = dict(offline=False, latency=20, downloadThroughput=2_000_000, uploadThroughput=500_000)
# Mark the first frame with the relevant controls/content, independent of the
# Python client's polling and of slower unrelated requests.
READY = """
() => {
  const route = location.hash;
  const tick = () => {
    const text = document.body?.textContent || '';
    const ready = route === '#/map'
      ? text.includes('六维练习记录')
      : route.endsWith('/act3')
      ? text.includes('已载入本案专属参数') && document.querySelectorAll('input[type=range]').length >= 4
        && document.querySelector('svg.recharts-surface')
      : text.includes('申办方立场') && (text.includes('查看官方来源') || text.includes('本案引文与适用范围'));
    if (ready) performance.mark('pmx-ready');
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
"""
WATERFALL = """() => performance.getEntries().filter(e =>
  ['navigation', 'resource'].includes(e.entryType) && new URL(e.name).origin === location.origin
).map(e => ({
  path: new URL(e.name).pathname, start: Math.round(e.startTime), end: Math.round(e.responseEnd),
  encoded: e.encodedBodySize, decoded: e.decodedBodySize
}))"""


@contextmanager
def serve(directory):
    """Keep compression and disk IO out of the timed path."""
    files = {}
    for f in directory.rglob('*'):
        if not f.is_file() or f.is_symlink():
            continue
        mime = mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
        payload = f.read_bytes()
        zipped = f.suffix in {'.js', '.css', '.html', '.json', '.svg'}
        if f.suffix == '.js' and not payload.strip():
            print(f'Empty chunk: {f}', file=sys.stderr)
        files['/' + f.relative_to(directory).as_posix()] = (
            mime, gzip.compress(payload, compresslevel=6, mtime=0) if zipped else payload, zipped)
    files['/'] = files['/index.html']

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            path = urlsplit(self.path).path
            if path not in files:
                return self.send_error(404)
            mime, body, zipped = files[path]
            self.send_response(200)
            self.send_header('Content-Type', mime)
            if zipped:
                self.send_header('Content-Encoding', 'gzip')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/'
        finally:
            server.shutdown()


def local_only(page, site, errors):
    """Require tests of the current build to use only the loopback server."""
    def handle(route):
        url = route.request.url
        if url.startswith(site):
            return route.continue_()
        errors.append('Unexpected external resource from ' + urlsplit(url).netloc)
        route.abort()

    page.route('http://**/*', handle)
    page.route('https://**/*', handle)


def new_page(browser, *, throttle=True, legacy_fonts=False, language='zh'):
    p = browser.new_page(viewport={'width': 1280, 'height': 900})
    # Existing benchmark and locale-specific journeys use Chinese text markers.
    if language == 'zh':
        p.add_init_script("localStorage.setItem('ClinPharm_PMx_edu_language_v1', 'zh')")
    p.set_default_timeout(15000)
    if legacy_fonts:
        # Historical benchmark builds requested this stylesheet. Keep that comparison reproducible.
        p.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(content_type='text/css', body=''))
    if throttle:
        session = p.context.new_cdp_session(p)
        session.send('Network.enable')
        session.send('Network.setCacheDisabled', {'cacheDisabled': True})
        session.send('Network.emulateNetworkConditions', NETWORK)
    return p


def check_resources(rows, route):
    paths = [r['path'] for r in rows]
    assert all(r['encoded'] > 0 for r in rows) and len(paths) == len(set(paths)), rows
    for name in ['guidances-', 'precedents-']:
        # The current build lazy-loads the source and translation together.
        assert sum('/' + name in f for f in paths) == (2 if route == 'act4' else 0), paths
    if route == 'home':
        assert all(not any(key in f for key in ['RadarChart-', 'generateCategoricalChart-', 'charts-vendor-'])
                   for f in paths), paths


def sample(browser, site, route, baseline):
    p = new_page(browser, legacy_fonts=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda e: errors.append(e.text) if e.type == 'error' else None)
    p.on('requestfailed', lambda r: errors.append(r.url))
    p.add_init_script(f'({READY})()')
    p.goto(site + ROUTES[route], wait_until='domcontentloaded')
    ready = p.wait_for_function("() => performance.getEntriesByName('pmx-ready')[0]?.startTime").json_value()
    p.wait_for_load_state('networkidle')
    rows = p.evaluate(WATERFALL)
    p.close()
    assert not errors, errors
    if not baseline:
        check_resources(rows, route)
    return dict(ready=round(ready), requests=rows)


def radar_and_revisit(browser, site):
    # Use a synthetic legacy profile and the current question keys, never real user data.
    stamp = '2026-01-01T00:00:00Z'
    data = dict(schemaVersion=1, completedCaseIds=[], caseDecisions={}, campaignRuns=[dict(
        id='sample', timestamp=stamp, archetypeId='CD3_TCE', codeName='sample', difficulty='STANDARD',
        overallScore=97, letterGrade='S', verdict='APPROVAL_WITH_LIMITATIONS', pmrCount=0, seed=202604)])
    def first_answer(decision):
        key = next(o for o in decision['options'] if o['verdict'] == 'OPTIMAL')
        return dict(optionId=key['id'], verdict='OPTIMAL', firstAttemptOptimal=True, attempts=1, updatedAt=stamp)

    # Some first-edition main questions are now historical. Include an unchanged
    # decision in each skill so the profile also exercises the complete chart.
    for cid in ('C13', 'C02', 'C03', 'C05', 'C18'):
        lesson = json.loads(next(Path('library/cases').glob(cid + '-*.json')).read_text(encoding='utf-8'))
        issue = lesson['programDossier']['lifecycleIssues'][0]
        data['caseDecisions'][cid] = dict(
            main=first_answer(lesson['act2Decision']),
            mini={issue['issueId']: first_answer(issue['miniDecision'])},
        )

    # Keep CDP throttling separate from Playwright's offline emulation.
    p = new_page(browser, throttle=False, legacy_fonts=True)
    p.goto(site + ROUTES['home'])
    profile = "localStorage.getItem('ClinPharm_PMx_edu_learning_profile_v1')"
    p.evaluate("d => localStorage.setItem('ClinPharm_PMx_edu_learning_profile_v1', JSON.stringify(d))", data)
    stored = p.evaluate(profile)
    p.reload()
    show = p.get_by_role('button', name='展开完整雷达图')
    p.locator('#practice summary').first.click()
    show.wait_for()
    assert '{t(' not in p.locator('#practice').inner_text()
    summary = p.locator('dl[aria-label="六维练习摘要"] dd')
    assert len(summary.all_text_contents()) == 6 and all('/ 100' in s for s in summary.all_text_contents())
    check_resources(p.evaluate(WATERFALL), 'home')
    p.context.set_offline(True)
    show.click()
    p.get_by_text('当前处于离线状态', exact=False).wait_for()
    assert summary.first.is_visible()
    p.context.set_offline(False)
    with p.expect_navigation(wait_until='domcontentloaded'):
        p.get_by_role('button', name='刷新获取最新版本').click()
    p.locator('#practice summary').first.click()
    show.wait_for()
    before = p.evaluate(WATERFALL)
    check_resources(before, 'home')
    for _ in range(2):
        show.click()
        p.locator('path.recharts-radar-polygon, .recharts-radar-polygon path').first.wait_for()
        assert p.locator('.recharts-polar-angle-axis-tick').count() == 6
        p.get_by_role('button', name='收起雷达图').click()
    rows = p.evaluate(WATERFALL)
    check_resources(rows, 'homeWithChart')
    assert sum('CompetencyRadarChart-' in r['path'] for r in rows) == 1
    for _ in range(2):
        p.goto(site + ROUTES['act4'])
        p.get_by_text('申办方立场', exact=False).first.wait_for()
        p.goto(site + ROUTES['home'])
        p.locator('#practice summary').first.click()
        show.wait_for()
    check_resources(p.evaluate(WATERFALL), 'act4')
    assert stored == p.evaluate(profile)
    p.close()
    return rows[len(before):]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('current', type=Path)
    cli.add_argument('--baseline', type=Path)
    cli.add_argument('--rounds', type=int, default=7)
    args = cli.parse_args()
    if args.rounds < 1 or not __debug__:
        cli.error('Use positive rounds and normal Python assertions')
    empty = [f.name for f in args.current.rglob('*.js') if not f.read_bytes().strip()]
    assert not empty, empty
    with ExitStack() as stack, sync_playwright() as pw:
        sites = {'current': stack.enter_context(serve(args.current))}
        if args.baseline:
            sites['baseline'] = stack.enter_context(serve(args.baseline))
        binary = os.getenv('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        browser = pw.chromium.launch(executable_path=binary)
        runs = {name: {route: [] for route in ROUTES} for name in sites}
        for i in range(args.rounds):
            for route in ROUTES:
                for name in list(sites)[::1 if i % 2 == 0 else -1]:
                    runs[name][route].append(sample(browser, sites[name], route, name == 'baseline'))
            print(f'Round {i + 1}/{args.rounds}', file=sys.stderr)
        # A filename-only guard misses regressions that inline Recharts into the entry.
        for row in runs['current']['home'][0]['requests']:
            if row['path'].endswith('.js'):
                module = args.current / row['path'].lstrip('/')
                assert b'recharts-wrapper' not in module.read_bytes(), module
        radar = radar_and_revisit(browser, sites['current'])
        totals = {}
        for name, routes in runs.items():
            totals[name] = {}
            for route, rounds in routes.items():
                requests = rounds[0]['requests']
                sizes = {r['path']: r['encoded'] for r in requests}
                assert all({r['path']: r['encoded'] for r in rep['requests']} == sizes for rep in rounds)
                totals[name][route] = dict(readyMs=statistics.median(rep['ready'] for rep in rounds),
                                           requests=len(requests), encoded=sum(sizes.values()),
                                           decoded=sum(r['decoded'] for r in requests))
        print(json.dumps(dict(chromium=browser.version, network=NETWORK, totals=totals,
                              radar=radar, runs=runs), indent=2))
        browser.close()


if __name__ == '__main__':
    main()
