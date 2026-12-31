// Local integration check. Run only on trusted lesson sources with the documented R packages.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { artifactFiles } from '../library/artifactDelivery';
import { courseArtifacts } from '../library/courseArtifacts';
import { CaseModuleSchema } from '../library/schema/schemas';

// Check the kind of output, without treating model predictions as reference values.
const markers: Record<string, string> = {
  C02: 'Net_Utility', C04: 'BED_Gy', C06: 'Wald 90% CI', C07: 'Cmax AIC', C10: 'In_band_pct',
  C12: 'Unbound.CI90_Lo', C14: 'Recoil_Gy', C15: 'Power_NI_080_Pct', C16: 'DOSE_RED_6M',
  C18: 'Naive Region', C23: 'RID_pct', C27: 'Synthetic nested model comparison (2 df)',
  C32: 'CP-I AUCR', C33: 'True_mGFR', C34: 'CV_WR_pct', C38: 'Joint Power',
  C41: 'Avg_TYK2_Inh_pct', C46: '60% and 85% RO', C51: 'Synthetic day-28 ATT',
  C53: 'Median AUC', C54: 'Clean_52_Runs', C55: 'PoS_Beat_SOC', C57: 'Naive_3pt',
  C60: 'CTS_Assurance', C64: 'Jmax_GMR', C65: 'SigEmax', C69: 'Raw MRSD',
  C70: 'Allometric Exponent', C73: 'Power Exponent', C75: 'Redfern Margin', C77: 'Observed Power',
  C81: 'Dog_HNSTD_Margin_u', C82: 'BOIN', C84: 'Effective_Mask_Gain_Fold', C85: 'T_eff',
  C86: 'G3_AE_pct', C87: 'Peak_RO_pct', C89: 'D28_Target_Inhib_pct', C90: 'Meets_D150_EC90',
  C91: 'True_Human_Fsc', C93: 'EC50,u', C95: 'ICU ARC PTA', C97: 'peak_deviation',
  C100: 'CSF_Volume_Ratio', C102: 'AUC0-28d', C105: 'LinUpLogDown', C106: 't1/2_beta',
  C107: 'Clearance Saturation', C108: 'Adjusted 95% Wald CI', C111: 'Standard ABE Pass', C116: 'mcse_false',
};
const ids = Object.keys(courseArtifacts).filter(id => courseArtifacts[id].language === 'R (nlme/lme4)');
assert.deepEqual(ids.sort(), Object.keys(markers).sort());
const files = readdirSync('library/cases');
let repeats = 0;
const selected = process.argv.slice(2);
for (const id of selected) assert(ids.includes(id), id);
const targets = selected.length ? selected : ids;
for (const id of targets) {
  const name = files.find(f => f.startsWith(id + '-') && f.endsWith('.json'));
  assert(name, id);
  const lesson = CaseModuleSchema.parse(JSON.parse(readFileSync(join('library/cases', name), 'utf8')));
  const { source, artifact } = artifactFiles(id, lesson.act3Quantitative.codeSnippets[0], 0);
  assert.equal(source.filename, id + '_model_1.R');
  const cwd = mkdtempSync(join(tmpdir(), 'pmx-course-'));
  try {
    writeFileSync(join(cwd, source.filename), source.body);
    const run = () => {
      // Run the downloaded source first, then check its arithmetic. Warnings fail either step.
      const result = execFileSync('Rscript', ['--vanilla', '-e',
        'options(warn=2); source(commandArgs(TRUE)[1], print.eval=TRUE, echo=FALSE); source(commandArgs(TRUE)[2])',
        source.filename, resolve('scripts/check_course_r_values.R'), id], {
        cwd, timeout: 120000, encoding: 'utf8', env: { ...process.env, LANGUAGE: 'en' },
      });
      assert(result.includes(markers[id]) && /\d+\.\d+/.test(result), id + ': missing output or numerical result');
      assert(!/\b(?:NaN|Inf|Infinity)\b/.test(result), id + ': non-finite result');
      // C90 intentionally leaves the day-150-only flag empty at the other time points.
      const missing = result.match(/\bNA\b/g) ?? [];
      assert.equal(missing.length, id === 'C90' ? 9 : 0, id + ': unexpected missing values');
      return result;
    };
    const result = run();
    if (id === 'C111') {
      for (const line of ['0.9200x -> BELOW EFFICACY FLOOR', '1.2696x -> INSIDE WINDOW', '1.4904x -> INSIDE WINDOW']) {
        assert(result.includes(line), line);
      }
    }
    if (id === 'C116') {
      for (const scenario of ['single_null', 'three_null', 'partial_null', 'single_effect']) {
        assert(result.includes('Scenario: ' + scenario), scenario);
      }
      assert.equal(result.match(/fixed_Bonferroni/g)?.length, 4);
    }
    if (artifact.gap === 'missing-object') {
      assert.equal(run(), result, id + ': fixed synthetic inputs must reproduce the output');
      repeats++;
    }
    console.log(id, 'OK', markers[id]);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
console.log('Passed', targets.length, 'R lessons, including', repeats, 'repeated synthetic exercises');
