import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import {
  ARCHETYPE_CATALOG, absorbedFractionAt, campaignDoseBasis, estimatePhase3Plan,
  generateCampaignAsset, phase3AtSize, PHASE3_RULES,
} from '../web/src/engine/campaignEngine';
import {
  displayCampaignReplay, exportCampaignRun, importCampaignRun, initialCampaignDrafts,
  PREVIOUS_CAMPAIGN_ENGINE, runCampaign, type CampaignConfig,
} from '../web/src/engine/campaignRun';
import { cohortDays, displayPct, doseSlope } from '../web/src/engine/campaignExperiments';

it('integrates first-order absorption through the equal-rate limit and flip-flop kinetics', () => {
  for (const [ka, k] of [[0.012, 0.001], [0.1, 0.45], [0.3, 0.3], [0.300000000000001, 0.3]]) {
    // Independent midpoint integration of absorbed input surviving until t.
    const t = 8;
    const dt = t / 20000;
    let integral = 0;
    for (let i = 0; i < 20000; i++) {
      const u = (i + 0.5) * dt;
      integral += dt * ka * Math.exp(-ka * u) * Math.exp(-k * (t - u));
    }
    expect(absorbedFractionAt(t, ka, k)).toBeCloseTo(integral, 8);
    expect(absorbedFractionAt(0, ka, k)).toBe(0);
  }
  expect(campaignDoseBasis(5, 'mg/kg', 63)).toBe(315);
  expect(campaignDoseBasis(2, 'g')).toBe(2000);
  expect(campaignDoseBasis(7, 'MBq')).toBe(7);
  expect(() => campaignDoseBasis(7, 'Gy')).toThrow(RangeError);
});

it.each(ARCHETYPE_CATALOG)('checks units, sampling, pointwise errors and exposure scaling for $id', ({ id: archetype }) => {
  const config: CampaignConfig = { archetype, difficulty: 'STANDARD', seed: 202604, startStage: 'STAGE_1_FIH', portfolioMode: false };
  const initial = generateCampaignAsset(archetype, config.seed);
  const drafts = initialCampaignDrafts(false, initial.physics.fmMajorPathway);
  const run = runCampaign(config, Object.values(drafts), 'en');
  const { physics: p, glpToxTable, preclinicalPk, cohortObservations: rows, baseDiagnostics } = run.asset;
  for (const sp of preclinicalPk) {
    expect(sp.cl_mLMinKg).toBeCloseTo(sp.cl_Lhr / sp.bw_kg * (1000 / 60), 2);
    expect(sp.vss_Lkg).toBeCloseTo(sp.vss_L / sp.bw_kg, 2);
    expect(sp.tHalf_hr).toBeCloseTo(Math.log(2) / (sp.cl_Lhr / sp.vss_L), 1);
  }
  for (const row of glpToxTable) {
    const sp = preclinicalPk.find(item => item.species === row.species)!;
    const deliveredUg = 1000 * row.dose_mgKg * sp.bw_kg * sp.bioavailabilityPct / 100;
    const auc = deliveredUg * row.exposureMultiplier / (1000 * sp.cl_Lhr);
    expect(row.aucInfinity_ugHrMl).toBeCloseTo(auc, 1);
    expect(row.unboundAuc_ugHrMl).toBeCloseTo(auc * sp.fuPlasma, 1);
    expect(row.classification).not.toBe('STD10');
  }
  const perDose = p.trueOptimalDose_mg * (p.doseUnit === 'g' ? 1000 : p.doseUnit === 'mg/kg' ? 70 : 1);
  expect(p.exposureUnit).toBe(archetype === 'ALPHA_RLT' ? 'MBq·h/L' : 'mg·h/L');
  expect(p.modifiedScheduleLabel).not.toMatch(/23 Sv|PTA >95/);
  expect(p.referenceDose).toBeCloseTo(perDose, 9);
  const input = p.route === 'IV' ? perDose : perDose * p.humanF_ffp;
  expect(p.referenceExposure).toBeCloseTo(input / p.humanCl_Lhr, 9);
  for (const arm of run.stage5!.arms) {
    expect(arm.exposureProxy / arm.exposureIndex).toBeCloseTo(input / p.humanCl_Lhr, 8);
    const n = arm.recommendedPhase3N ?? 400;
    const forecast = phase3AtSize(arm.expectedIttPct!, run.evidenceState.effectiveUncertaintyOmegaPct, n);
    expect(forecast.assurancePct).toBeCloseTo(arm.assuranceAtRecommendedNPct ?? arm.bayesianAssurancePct!, 9);
  }
  const times = new Set(rows.map(o => o.time_hr));
  expect(times.size).toBe(4);
  expect([...times]).toEqual(run.stage3!.vpcBins.map(bin => bin.time_hr));
  expect(rows.slice(0, 3).every(o => o.predBase_ngMl > 1)).toBe(true);
  let baseline = 0;
  let squaredRelativeError = 0;
  for (const [i, row] of rows.entries()) {
    const base = row.predBase_ngMl;
    const variance = Math.max(1, (0.28 * base) ** 2);
    baseline += Math.log(variance) + (row.dv_ngMl - base) ** 2 / variance;
    const pred = base * (run.stage3!.m3Required && row.time_hr === Math.max(...times) ? 1.084 : 1);
    const diff = row.dv_ngMl - pred;
    squaredRelativeError += (diff / Math.max(1, pred)) ** 2;
    expect(run.stage3!.updatedScatter[i].cwresUpdated).toBeCloseTo(diff / Math.max(1, pred * 0.28), 2);
  }
  expect(baseDiagnostics.baseOfv).toBeCloseTo(baseline, 2);
  expect(run.stage3!.rmsePct).toBeCloseTo(100 * Math.sqrt(squaredRelativeError / rows.length), 1);
});

it('counts uncertainty from sparse sampling and an unresolved event once across stages', () => {
  const config: CampaignConfig = { archetype: 'ORAL_KINASE', difficulty: 'STANDARD', seed: 334455, startStage: 'STAGE_1_FIH', portfolioMode: false };
  const actions = initialCampaignDrafts(false, 0.5);
  const run = () => runCampaign(config, Object.values(actions), 'en');
  const first = run();
  actions[1].decision.samplingStrategy = 'SPARSE_MINIMAL';
  actions[2].choice = 'RECKLESS';
  const changed = run();
  expect(changed.stage3!.omegaClPct - first.stage3!.omegaClPct).toBeCloseTo(6.5 + 4.5);
  expect(changed.evidenceState.effectiveUncertaintyOmegaPct - first.evidenceState.effectiveUncertaintyOmegaPct).toBeCloseTo(6.5 + 8.5);
  expect(changed.stage3!.rmsePct).toBe(first.stage3!.rmsePct);
  expect(changed.stage3!.updatedScatter).toEqual(first.stage3!.updatedScatter);
});

// Independent two-arm normal calculations with scipy.stats.norm.cdf. Values are
// in percentage points for SE and percentages for both rejection probabilities.
it.each([
  [47.5, 24, 220, 6.56280843431, 53.86551382, 53.10307736],
  [47.5, 24, 400, 4.86710899816, 79.20974560, 71.71754506],
  [47.5, 24, 960, 3.14170534901, 99.02811702, 89.69900365],
  [34, 24, 400, 4.73708771293, 2.49978951, 8.61570659],
  [1, 19, 220, 5.20489280302, 0, 0.000000039],
  [44.75, 34, 620, 3.90055310387, 78.69896184, 65.26596443],
])('checks response %d, uncertainty %d and total N %d', (i, w, n, se, power, assurance) => {
  const actual = phase3AtSize(i, w, n);
  expect(actual.sePctPoints).toBeCloseTo(se, 9);
  expect(actual.powerPct).toBeCloseTo(power, 4);
  expect(actual.assurancePct).toBeCloseTo(assurance, 4);
});

it('keeps threshold, recruitment and assay-overlap decisions distinct from rounding', () => {
  expect(displayPct(79.9999)).toBe('<80%');
  expect(displayPct(80)).toBe('80%');
  const n = estimatePhase3Plan(47.5, 24).recommendedPhase3N!;
  expect(phase3AtSize(47.5, 24, n).assurancePct).toBeGreaterThanOrEqual(80);
  expect(phase3AtSize(47.5, 24, n - PHASE3_RULES.step).assurancePct).toBeLessThan(80);
  for (const bad of [0, 1, 399, NaN, Infinity]) expect(() => phase3AtSize(47.5, 24, bad)).toThrow();
  expect(() => phase3AtSize(101, 20, 400)).toThrow();
  expect(() => phase3AtSize(40, -1, 400)).toThrow();
  expect(cohortDays(4, 14, 7, 10)).toEqual({ serial: 84, parallel: 68 });
  expect(cohortDays(4, 14, 7, 14)).toEqual({ serial: 84, parallel: 84 });
  expect(() => cohortDays(4, 14, 7, 15)).toThrow();
  const sample = generateCampaignAsset('CD3_TCE', 9151);
  for (const bad of [1, 1.5, 6]) expect(() => doseSlope(sample, bad)).toThrow();
});

// Snapshots of complete 5.0.0 exports captured before the scoring changes.
it.each([
  ['ALPHA_RLT', '618906acf8d19a1583fc1516598c914c518bf06fe963b9522aa1f2ce17070140'],
  ['AUTOIMMUNE_MAB', '2035b92edeca35d9b4a919f468a46161f0728adf54b366ba9e20f6891fe0a317'],
  ['GALNAC_SIRNA', 'd10f749fac76ed73e506601a717e9d952e1dcd2fb9fa26bb58299c72173a3af6'],
  ['ANTIMICROBIAL_PKPD', '4e00b05d9ca59930dbb1fa0bec8b8bac6084baba6cdc1a05851d3baa300a4821'],
] as const)('verifies an archived %s report and retains its score in either language', (archetype, hash) => {
  const config: CampaignConfig = { archetype, difficulty: 'PRINCIPAL_HARDCORE', seed: 202604, startStage: 'STAGE_1_FIH', portfolioMode: true, engineVersion: PREVIOUS_CAMPAIGN_ENGINE };
  const drafts = initialCampaignDrafts(true, generateCampaignAsset(archetype, config.seed).physics.fmMajorPathway);
  Object.assign(drafts[3].decision, { includeWtAllometry: true, includeFormulationF1: true, includeMetabolicOrAdaCl: true });
  const report = exportCampaignRun(config, Object.values(drafts), '2026-12-16T12:14:11.000Z', 'en');
  const source = JSON.stringify(report);
  expect(createHash('sha256').update(source).digest('hex')).toBe(hash);
  const imported = importCampaignRun(source);
  for (const language of ['en', 'zh'] as const) {
    const view = displayCampaignReplay(imported, language);
    expect(view.overallScore).toBe(report.overallScore);
    expect(JSON.stringify(view)).not.toMatch(/23 Sv|PTA >95/);
  }
  expect(() => importCampaignRun(JSON.stringify({ ...report, overallScore: report.overallScore - 1 }))).toThrow();
});
it.each(ARCHETYPE_CATALOG)('keeps every draft review calculation verifiable in both languages for $id', ({ id: archetype }) => {
  const seen = [new Set(), new Set(), new Set()];
  for (let seed = 0; seed < 8; seed++) {
    const cfg: CampaignConfig = { archetype, seed, difficulty: 'STANDARD', startStage: 'STAGE_1_FIH', portfolioMode: false };
    const actions = Object.values(initialCampaignDrafts(false, 0.5));
    const en = runCampaign(cfg, actions, 'en');
    const zh = runCampaign(cfg, actions, 'zh');
    const { feRenal: fe, fmMajorPathway: fm, humanFu: fu } = en.asset.physics;
    expect(fe + fm).toBeLessThanOrEqual(1 + Number.EPSILON);
    const linearAuc = en.stage5!.selectedArm.doseValue * en.asset.physics.referenceExposure /
      en.asset.physics.trueOptimalDose_mg;
    const binding = fe < 0.5 && fu < 0.15;
    // Work in basis points so the exact 3.125 tie at fm=0.85
    // rounds to 3.13, independently of floating-point subtraction.
    const retained = (f: number, percent: number) => {
      const share = Math.round(f * 100);
      return share * percent + (100 - share) * 100;
    };
    const targets = [
      Number(linearAuc.toPrecision(5)),
      Number((10000 / retained(fm, 20)).toFixed(2)),
      binding ? 2.7 : Number((10000 / retained(fe, 50)).toFixed(2)),
    ];
    const planted = [Number((linearAuc / 24).toPrecision(5)), 5, binding ? 1.35 : 2];
    const numbers = (s: string) => s.match(/\d+(\.\d+)?/g)?.map(Number);
    en.uspiClauses.forEach((c, i) => {
      const translated = zh.uspiClauses[i];
      expect(c.draftText).not.toMatch(/[\u3400-\u9fff]/);
      expect(translated.draftText).toMatch(/[\u3400-\u9fff]/);
      expect(translated.hasQuantitativeDefect).toBe(c.hasQuantitativeDefect);
      expect(numbers(c.draftText)).toEqual(numbers(translated.draftText));
      expect(numbers(c.draftText)!.at(-1)).toBe(c.hasQuantitativeDefect ? planted[i] : targets[i]);
      expect(numbers(c.defectExplanationZh)).toContain(targets[i]);
      expect(numbers(translated.defectExplanationZh)).toContain(targets[i]);
      expect(planted[i]).not.toBe(targets[i]);
      seen[i].add(c.hasQuantitativeDefect);
    });
    expect(zh.uspiAudit!.correctCount).toBe(en.uspiAudit!.correctCount);
  }
  for (const outcomes of seen) expect(outcomes.size).toBe(2);
});
