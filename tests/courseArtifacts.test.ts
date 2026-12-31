import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { artifactFiles, nonmemFields, validateCourseArtifacts, verificationScope } from '../library/artifactDelivery';
import { courseArtifacts } from '../library/courseArtifacts';
import type { CaseModule } from '../library/schema/schemas';
import { PYTHON_TIMEOUT_MS, startCoursePython, type PythonJob } from '../web/src/utils/coursePython';

const cases: CaseModule[] = readdirSync('library/cases').filter(name => name.endsWith('.json'))
  .map(name => JSON.parse(readFileSync(`library/cases/${name}`, 'utf8')));
const snippet = (id: string) => cases.find(c => c.id === id)!.act3Quantitative.codeSnippets[0];
const ids = Object.keys(courseArtifacts);
const python = ids.filter(id => courseArtifacts[id].language === 'Python');
const byGap = (gap: string) => ids.filter(id => courseArtifacts[id].gap === gap).sort();

describe('course artifact delivery', () => {
  it('pins the 41 lessons that require model wrappers, synthetic data or control blocks', () => {
    expect(cases).toHaveLength(118);
    expect(ids).toHaveLength(118);
    expect(validateCourseArtifacts(cases)).toEqual([]);
    const requiredInputs = {
      'bare-model': ['C01', 'C08', 'C13', 'C20', 'C22', 'C24', 'C26', 'C30', 'C31', 'C37', 'C40', 'C42', 'C44', 'C68'],
      'missing-object': ['C06', 'C27', 'C46', 'C51', 'C54'],
      'missing-csv': ['C109', 'C58', 'C59', 'C61', 'C63', 'C66', 'C88'],
      'missing-data-block': ['C03', 'C05', 'C09', 'C11', 'C17', 'C19', 'C21', 'C25', 'C28', 'C39', 'C43', 'C49', 'C50', 'C56'],
      'missing-df': ['C52'],
    };
    for (const [gap, ids] of Object.entries(requiredInputs)) {
      expect(byGap(gap)).toEqual(ids);
    }
    expect(ids.filter(id => courseArtifacts[id].gap)).toHaveLength(41);
    expect(['browser', 'local', 'skeleton'].map(mode => ids.filter(id => courseArtifacts[id].mode === mode).length))
      .toEqual([25, 79, 14]);
    for (const id of byGap('missing-object')) {
      expect(courseArtifacts[id].mode).toBe('local');
      expect(courseArtifacts[id].note).toContain('虚构');
      const { source, instructions } = artifactFiles(id, snippet(id), 0);
      expect(source.body).toMatch(/^# Synthetic classroom data only\./);
      expect(source.body).toContain('stopifnot(');
      expect(instructions).toContain('已内置虚构练习数据');
      const broken = cases.map(c => c.id === id ? { ...c, act3Quantitative: {
        ...c.act3Quantitative, codeSnippets: [{ ...snippet(id), code: source.body.replace('set.seed(', 'abs(') }],
      } } : c);
      expect(validateCourseArtifacts(broken)).toEqual([id + ' missing reproducible R teaching inputs']);
    }
  });

  it('distinguishes synthetic equation checks from native execution', () => {
    for (const artifact of Object.values(courseArtifacts)) {
      const text = verificationScope(artifact);
      if (artifact.language === 'NONMEM') {
        expect(text).toContain('合成数据');
        expect(text).toContain('未在 NONMEM 中编译或拟合');
        if (artifact.csv === 'C58_synthetic.csv') expect(text).toContain('区间覆盖率');
        if (artifact.csv === 'C109_synthetic.csv') expect(text).toMatch(/四个随机效应.*FOCEI.*SAEM/);
        expect(artifact.mode).toBe('local');
      } else if (artifact.language === 'mrgsolve (R)') {
        expect(text).toContain(artifact.gap === 'bare-model' ? '单位脉冲' : '运行脚本');
      } else {
        expect(text).toContain(artifact.language === 'Python' ? 'Chromium' : 'R 4.5.0');
      }
    }
  });

  it('offers a self-contained unit-pulse example only for bare mrgsolve downloads', () => {
    for (const id of ids) {
      const { example, source } = artifactFiles(id, snippet(id), 0);
      if (courseArtifacts[id].gap !== 'bare-model') {
        expect(example).toBeUndefined();
        continue;
      }
      expect(example?.filename).toBe(id + '_model_1_example.R');
      expect(example?.body).toContain(source.body);
      expect(example?.body).toContain('mrgsolve::ev(amt = 1, cmt = 1)');
      expect(example?.body).toContain('all(is.finite(as.matrix(res)))');
    }
  });

  it('only reads available mrgsolve columns and never captures a compartment twice', () => {
    for (const id of ids.filter(key => courseArtifacts[key].language === 'mrgsolve (R)')) {
      const { code } = snippet(id);
      const columns = (block: string) => code.match(new RegExp('^\\$' + block + '[ \\t]+(.+)$', 'm'))?.[1]
        .trim().split(/\s+/) ?? [];
      const compartments = columns('CMT');
      const outputs = [
        ...columns('CAPTURE'),
        ...Array.from(code.matchAll(/^\s*capture\s+(\w+)\s*=/gm), m => m[1]),
      ];
      expect(compartments.length, id).toBeGreaterThan(0);
      expect(outputs.length, id).toBeGreaterThan(0);
      const names = [...compartments, ...outputs, 'ID', 'time'];
      expect(new Set(names).size, id).toBe(names.length);
      // Restrict this check to the lesson's R code after the model definition.
      const driver = code.split(/\nmod\s*<-\s*mcode\(/)[1] ?? '';
      for (const match of driver.matchAll(/\w+\$(\w+)/g)) {
        expect(names, id + ' ' + match[0]).toContain(match[1]);
      }
    }
  });

  it('keeps the exact source for each language, including both mrgsolve formats', () => {
    const counts: Record<string, number> = {};
    for (const id of ids) {
      const snip = snippet(id);
      const { source, instructions, template, artifact } = artifactFiles(id, snip, 0);
      const ext = snip.language === 'NONMEM' ? 'ctl' : snip.language === 'Python' ? 'py'
        : snip.code.startsWith('$PARAM') ? 'cpp' : 'R';
      counts[ext] = (counts[ext] || 0) + 1;
      expect(source.filename).toBe(`${id}_model_1.${ext}`);
      expect(source.body).toBe(snip.code);
      if (ext === 'cpp') expect(instructions).toContain(`mrgsolve::mread("${id}_model_1"`);
      if (ext !== 'ctl') {
        expect(template).toBeUndefined();
        continue;
      }
      expect(template?.body).toBe(artifact.fields.join(',') + '\r\n');
      for (const key of artifact.fields) expect(nonmemFields[key]).toBeTruthy();
      const csv = snip.code.match(/^\$DATA (\S+)/m)?.[1];
      expect(template?.filename).toBe(`${id}_header.csv`);
      expect(csv).toBe(`${id}_synthetic.csv`);
      expect(artifact.csv).toBe(csv);
      const [header, ...data] = readFileSync(`public/nonmem/${csv}`, 'utf8').trimEnd().split(/\r?\n/);
      expect(header.split(',')).toEqual(snip.code.match(/^\$INPUT (.+)$/m)?.[1].split(/\s+/));
      expect(data.length).toBeGreaterThan(1);
      expect(instructions).toContain('合成 CSV');
      if (id === 'C58') {
        expect(data).toHaveLength(4950);
        expect(snip.code).toContain('0.5 FIX');
      } else {
        expect(snip.code).toContain('MAXEVAL=0');
      }
    }
    expect(counts).toEqual({ py: 25, R: 58, cpp: 14, ctl: 21 });
  });

  it('rejects drift in coverage, filenames, column order, dependencies and model types', () => {
    const { C52, C01, C58, C59, ...others } = courseArtifacts;
    const bad = {
      ...others, C01: { ...C01, gap: undefined }, C58: { ...C58, csv: 'wrong.csv' },
      C59: { ...C59, fields: [...C59.fields].reverse() },
      C99: { ...others.C99, packages: [] }, C999: C52,
    };
    expect(validateCourseArtifacts(cases, bad).map(e => e.split(' ')[0]).sort())
      .toEqual(['C01', 'C52', 'C58', 'C59', 'C99', 'C999']);
  });

  it('parses all Python sources and verifies imports without running them', () => {
    const data = python.map(id => ({ id, code: snippet(id).code, packages: courseArtifacts[id].packages }));
    const result = spawnSync('python3', ['-I', '-c', `
import ast, json, sys
for row in json.load(sys.stdin):
    packages = set()
    for node in ast.walk(ast.parse(row["code"], filename=row["id"])):
        if isinstance(node, ast.Import):
            packages.update(alias.name.split(".")[0] for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            packages.add(node.module.split(".")[0])
    required = {"scikit-learn" if x == "sklearn" else x for x in packages - sys.stdlib_module_names}
    assert required == set(row["packages"]), row["id"]
`], { input: JSON.stringify(data), encoding: 'utf8', timeout: 5000 });
    expect(result.status, result.stderr).toBe(0);
  });

  // Bare CI images still exercise the AST and Worker paths. Never install packages during tests.
  const hasML = spawnSync('python3', ['-I', '-c', `
import importlib.util as u, sys
sys.exit(0 if all(u.find_spec(k) for k in ["numpy", "pandas", "sklearn"]) else 1)
`]).status === 0;
  it.skipIf(!hasML)('runs C52 from clean, repeated and switched Python sessions (requires numpy, pandas, sklearn)', () => {
    const result = spawnSync('python3', ['-I', '-c', `
import contextlib, io, math, sys
script = compile(sys.stdin.read(), "C52", "exec")
def run(ns):
    log = io.StringIO()
    with contextlib.redirect_stdout(log):
        exec(script, ns)
    assert ns["df"].shape == (300, 11)
    assert ns["df"].groupby("SUBJID").size().eq(2).all()
    assert len(ns["cv"]) == 100 and len(ns["held_out"]) == 50
    assert set(ns["cv"].index).isdisjoint(ns["held_out"].index)
    rows = log.getvalue().splitlines()
    assert len(rows) == 3 and all(math.isfinite(float(r.split()[-1])) for r in rows)
    assert float(rows[-1].split()[-1]) >= 0
    return rows
session = {}
first = run(session)
session["df"] = object()
assert first == run(session)
assert first == run({"df": "previous course", "features": []})
`], {
      input: snippet('C52').code, encoding: 'utf8', timeout: 30000,
      env: { ...process.env, OMP_NUM_THREADS: '1', OPENBLAS_NUM_THREADS: '1' },
    });
    expect(result.status, result.stderr).toBe(0);
  }, 35000);
});

describe('isolated Python jobs', () => {
  function fakeWorker() {
    const send = vi.fn<(message: PythonJob) => void>();
    const worker = { postMessage: send, terminate: vi.fn() } as unknown as Worker;
    const job = () => send.mock.calls[0][0];
    return {
      worker, job,
      reply: (id = job().id) => worker.onmessage?.(new MessageEvent('message', { data: { id, ok: true, text: 'output' } })),
    };
  }

  it('isolates reruns, ignores stale responses and terminates on navigation', () => {
    const result = vi.fn();
    const first = fakeWorker(), retry = fakeWorker(), switched = fakeWorker();
    const start = (id: string, w: Worker) =>
      startCoursePython(id + ':0', snippet(id).code, courseArtifacts[id].packages, result, () => w);
    const cancel = start('C52', first.worker);
    expect(first.job().packages).toEqual(['numpy', 'pandas', 'scikit-learn']);
    expect(first.job().code).toBe(snippet('C52').code);
    cancel();
    start('C52', retry.worker);
    expect(first.job().id).not.toBe(retry.job().id);
    first.reply();
    retry.reply(first.job().id);
    expect(result).not.toHaveBeenCalled();
    retry.reply();
    const leave = start('C35', switched.worker);
    leave();
    switched.reply();
    expect(result).toHaveBeenCalledTimes(1);
    for (const w of [first, retry, switched]) expect(w.worker.terminate).toHaveBeenCalledTimes(1);
  });

  it('times out stalled downloads and reports unavailable Worker support', () => {
    vi.useFakeTimers();
    try {
      const result = vi.fn(), w = fakeWorker();
      startCoursePython('C52:0', '', [], result, () => w.worker);
      vi.advanceTimersByTime(PYTHON_TIMEOUT_MS);
      w.reply();
      expect(w.worker.terminate).toHaveBeenCalledTimes(1);
      expect(result).toHaveBeenCalledTimes(1);
      expect(result).toHaveBeenCalledWith(expect.objectContaining({ ok: false, text: expect.stringContaining('超') }));
      startCoursePython('C52:0', '', [], result, () => { throw new Error('offline'); });
      expect(result).toHaveBeenLastCalledWith(expect.objectContaining({ ok: false, text: expect.stringContaining('offline') }));
    } finally {
      vi.useRealTimers();
    }
  });
});
