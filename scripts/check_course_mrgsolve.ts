// Local integration test. Only execute trusted course files. Requires Rscript,
// mrgsolve and a C++ compiler. No packages are installed by this script.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { artifactFiles } from '../library/artifactDelivery';
import { courseArtifacts } from '../library/courseArtifacts';
import { CaseModuleSchema } from '../library/schema/schemas';

// Inspect the actual output objects, including values not printed at full precision.
const checks: Record<string, string> = {
  C29: 'stopifnot(max(sim_pm$C_PAY_ngmL) > max(sim_wt$C_PAY_ngmL), max(sim_wt$C_PAY_ngmL) > 0)',
  C36: 'stopifnot(abs(tail(sim_10$C_VIT_ugmL,1) - 2500 * exp(-0.095 * 112)) < 1e-5)',
  C45: 'stopifnot(max(sim_no_abc$ENZ_PD[sim_no_abc$time >= 1008]) > max(sim_abc$ENZ_PD[sim_abc$time >= 1008]))',
  C47: 'stopifnot(tail(sim_pm$CP_ngmL,1) > tail(sim_nm$CP_ngmL,1), tail(sim_pm$LVEF_pct,1) < tail(sim_nm$LVEF_pct,1))',
  // Independent adaptive IVP solution sampled at the same half-hour grid.
  C78: [
    'stopifnot(all(is.finite(c(auc_d1_100, auc_d14_100, auc_d14_200))),',
    'abs(auc_d14_100 / auc_d1_100 - 2.373155) < 0.00001, abs(auc_d14_200 / auc_d14_100 - 2.504695) < 0.00001,',
    'max(abs(sim_100$CP_UGL - sim_100$CENT * 1000 / 150)) < 1e-7)',
  ].join(' '),
  C83: [
    'stopifnot(max(out_human$C_PAY_ngmL) > max(out_cyno$C_PAY_ngmL),',
    'abs(max(out_human$C_ADC_ugmL) - 9 / 3.2) < 1e-6,',
    'all(out_human$C_TAB_ugmL + 1e-6 >= out_human$C_ADC_ugmL))',
  ].join(' '),
  C92: [
    'stopifnot(length(unique(out$ID)) == 3, all(out$bound_pct >= 0 & out$bound_pct <= 100),',
    'max(abs(out$suppression_pct - (100 - out$RTOT_fold * (100 - out$bound_pct)))) < 1e-6)',
  ].join(' '),
};

const bare = [
  'source(args[4])',
  'stopifnot(identical(trimws(code), trimws(paste(readLines(file), collapse="\\n"))))',
  'stopifnot(nrow(res) >= 5, all(is.finite(as.matrix(res))), all(strsplit(expected," ")[[1]] %in% names(res)))',
  'if (id == "C22") {',
  '  suppressPackageStartupMessages(library(mrgsolve))',
  '  withLoss <- as.data.frame(mrgsim(mod, events=ev(amt=50), end=61, delta=1))',
  '  noLoss <- as.data.frame(mrgsim(param(mod, CPB_LOSS=0), events=ev(amt=50), end=61, delta=1))',
  '  stopifnot(abs(tail(withLoss$CENT,1) / tail(noLoss$CENT,1) - 0.5) < 1e-5)',
  '}',
].join('\n');

const files = readdirSync('library/cases');
let models = 0;
const wrapped = [];
for (const [id, spec] of Object.entries(courseArtifacts)) {
  if (spec.language !== 'mrgsolve (R)') continue;
  const name = files.find(f => f.startsWith(id + '-') && f.endsWith('.json'));
  assert(name, id);
  const lesson = CaseModuleSchema.parse(JSON.parse(readFileSync(join('library/cases', name), 'utf8')));
  const { source, example } = artifactFiles(id, lesson.act3Quantitative.codeSnippets[0], 0);
  const standalone = spec.mode === 'local';
  assert.equal(source.filename, id + '_model_1.' + (standalone ? 'R' : 'cpp'));
  if (standalone) assert(checks[id], id + ': add a check for the downloaded script');
  const cwd = mkdtempSync(join(tmpdir(), 'pmx-mrg-'));
  try {
    writeFileSync(join(cwd, source.filename), source.body + '\n');
    if (!standalone) {
      assert(example && example.filename === id + '_model_1_example.R');
      writeFileSync(join(cwd, example.filename), example.body);
    }
    const runner = [
      'options(warn=2)',
      'stopifnot(!"package:mrgsolve" %in% search())',
      'args <- commandArgs(TRUE); file <- args[1]; id <- args[2]; expected <- args[3]',
      standalone ? 'source(file)\n' + checks[id] : bare,
    ].join('\n');
    const output = execFileSync('Rscript', ['--vanilla', '-e', runner, source.filename, id, spec.expected, example?.filename ?? ''], {
      cwd, timeout: 180000, encoding: 'utf8', env: { ...process.env, LANGUAGE: 'en' },
    });
    assert(!/(?:NaN|Infinity|\bInf\b|\bNA\b)/.test(output), id + ': non-finite or missing output');
    if (standalone) {
      assert(/\d+\.\d+/.test(output), id + ': missing numerical output');
      wrapped.push(id);
    } else models++;
    console.log(id, 'OK');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
assert.deepEqual(wrapped.sort(), Object.keys(checks).sort());
assert.equal(models, 14);
console.log('Passed', wrapped.length, 'mrgsolve scripts and', models, 'bare models');
