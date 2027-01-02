import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { referencePoint } from './campaignReference';
import {
  ARCHETYPE_CATALOG, absorbedFractionAt, campaignDoseBasis, estimatePhase3Plan,
  clearanceSensitivity, deriveEvidenceState, evaluateStage3PopPkLab, evaluateStage6ClinPharm,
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
    const h = 1e-5;
    const numerical = Math.log(absorbedFractionAt(t, ka, k * Math.exp(-h)) /
      absorbedFractionAt(t, ka, k * Math.exp(h))) / (2 * h);
    expect(clearanceSensitivity(t, k, ka)).toBeCloseTo(numerical, 8);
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
    expect(row.kind).toBe(archetype === 'ALPHA_RLT' ? 'dosimetry' : 'mass');
    if (row.kind === 'dosimetry') {
      expect(row.species).toBe('Rat');
      expect(row.kidney_GyRbe).toBeCloseTo(row.activity_kBqKg * 0.03 * 5, 6);
      expect(row.redMarrow_GyRbe).toBeCloseTo(row.activity_kBqKg * 0.002 * 5, 6);
      expect(row.salivary_GyRbe).toBeCloseTo(row.activity_kBqKg * 0.05 * 5, 6);
      expect(row).not.toHaveProperty('dose_mgKg');
      expect(row).not.toHaveProperty('aucInfinity_ugHrMl');
      continue;
    }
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
    const base = referencePoint(p, row);
    expect(row.predBase_ngMl).toBe(base.pred);
    expect(row.cwresBase).toBeCloseTo(base.residual, 2);
    baseline += base.objective;
    const bias = run.stage3!.m3Required && row.time_hr === Math.max(...times) ? 1.084 : 1;
    const { pred, residual } = referencePoint(p, row, { bias });
    const diff = row.dv_ngMl - pred;
    squaredRelativeError += (diff / Math.max(1, pred)) ** 2;
    expect(run.stage3!.updatedScatter[i].cwresUpdated).toBeCloseTo(residual, 2);
  }
  expect(baseDiagnostics.baseOfv).toBeCloseTo(baseline, 2);
  expect(run.stage3!.rmsePct).toBeCloseTo(100 * Math.sqrt(squaredRelativeError / rows.length), 1);
});

it.each([
  ['CD3_TCE', 'METABOLIC_OR_ADA_CL_SHIFT', 0.60],
  ['TOPO1_ADC', 'METABOLIC_OR_ADA_CL_SHIFT', 1.55],
  ['CD3_TCE', 'NONLINEAR_SAT_OR_TMDD', 1.35],
] as const)('reproduces a noiseless %s %s concentration from 1 to 336 h', (archetype, cause, magnitude) => {
  const asset = generateCampaignAsset(archetype, 202604);
  const p = asset.physics;
  Object.assign(p, { humanCl_Lhr: 0.03, humanV_L: 5, cohortCConfounder: cause, cohortCMagnitude: magnitude });
  const rows = asset.cohortObservations.filter(o => o.subjectId === 'C-01');
  // Typical 70 kg participant, no random effects or observation error.
  for (const row of rows) {
    row.bodyWeight_kg = 70;
    const bolus = (cl: number) => Number((200 * p.referenceDose * Math.exp(-cl * row.time_hr / 5)).toFixed(1));
    row.predBase_ngMl = bolus(0.03);
    row.dv_ngMl = bolus(0.03 / magnitude);
  }
  const base = initialCampaignDrafts(false, p.fmMajorPathway)[3].decision;
  const model = evaluateStage3PopPkLab(asset, { ...base, includeMetabolicOrAdaCl: true });
  const points = model.updatedScatter.filter(o => o.subjectId === 'C-01');
  expect(points.map(o => o.time_hr)).toEqual([1, 24, 168, 336]);
  expect(points.map(o => o.predUpdated_ngMl)).toEqual(rows.map(o => o.dv_ngMl));
  expect(points.map(o => o.cwresUpdated)).toEqual([0, 0, 0, 0]);
  const ratios = points.map((o, i) => o.predUpdated_ngMl / rows[i].predBase_ngMl);
  expect(Math.abs(ratios[0] - 1)).toBeLessThan(0.005);
  expect(Math.abs(ratios.at(-1)! - 1)).toBeGreaterThan(0.5);
});

it.each([
  ['ORAL_KINASE', 'FOOD_EFFECT_FED'], ['CD3_TCE', 'FORMULATION_SHIFT'], ['TOPO1_ADC', 'BIOANALYTICAL_ASSAY_DRIFT'],
] as const)('scales %s input or assay for %s without changing elimination', (archetype, cause) => {
  const asset = generateCampaignAsset(archetype, 202604);
  const p = asset.physics;
  expect(p.cohortBConfounder).toBe(cause);
  const model = evaluateStage3PopPkLab(asset, {
    ...initialCampaignDrafts(false, p.fmMajorPathway)[3].decision,
    includeFoodF1: cause === 'FOOD_EFFECT_FED', includeFormulationF1: cause === 'FORMULATION_SHIFT',
    includeCroAssayOffset: cause === 'BIOANALYTICAL_ASSAY_DRIFT',
  });
  expect(model.foundCohortB).toBe(true);
  const adjustment = cause === 'BIOANALYTICAL_ASSAY_DRIFT' ? { assay: p.cohortBMagnitude } : { input: p.cohortBMagnitude };
  for (const [i, row] of asset.cohortObservations.entries()) {
    if (row.subjectId !== 'B-01') continue;
    const expected = referencePoint(p, row, adjustment);
    expect(model.updatedScatter[i].predUpdated_ngMl).toBe(expected.pred);
    expect(model.updatedScatter[i].cwresUpdated).toBeCloseTo(expected.residual, 2);
  }
});

it.each([
  ['ANTIMICROBIAL_PKPD', 202604, 'B'], ['ANTIMICROBIAL_PKPD', 5, 'C'], ['ALPHA_RLT', 202604, 'C'],
] as const)('requires renal stratification in %s seed %d cohort %s after weight adjustment', (id, seed, cohort) => {
  const asset = generateCampaignAsset(id, seed);
  const p = asset.physics;
  const spec = { ...initialCampaignDrafts(false, p.fmMajorPathway)[3].decision,
    includeWtAllometry: true, includeFormulationF1: cohort === 'B', includeCroAssayOffset: cohort === 'C',
    estimationMethod: 'SAEM_IMP_M3_BLQ' as const };
  const weightOnly = evaluateStage3PopPkLab(asset, spec);
  const renal = evaluateStage3PopPkLab(asset, { ...spec, includeRenalOrWeightCl: true });
  expect(cohort === 'B' ? weightOnly.foundCohortB : weightOnly.foundCohortC).toBe(false);
  expect(weightOnly.reviewPassed).toBe(false);
  expect(deriveEvidenceState({ asset, stage3: weightOnly }).activeDeficiencies).toContain('STAGE3_UNSOLVED_POPPK_BIAS');
  expect(renal).toMatchObject({ foundCohortB: true, foundCohortC: true });
  const clDivisor = cohort === 'B' ? p.cohortBMagnitude : p.cohortCMagnitude;
  expect(cohort === 'B' ? clDivisor < 1 : clDivisor > 1).toBe(true);
  for (const [i, row] of asset.cohortObservations.entries()) {
    if (!row.subjectId.startsWith(cohort)) continue;
    const expected = referencePoint(p, row, { weight: true, clDivisor });
    expect(weightOnly.updatedScatter[i].predUpdated_ngMl).toBe(referencePoint(p, row, { weight: true }).pred);
    expect(renal.updatedScatter[i].predUpdated_ngMl).toBe(expected.pred);
    expect(renal.updatedScatter[i].cwresUpdated).toBeCloseTo(expected.residual, 2);
  }
});

it.each([0.0999, 0.10, 0.30, 0.4499, 0.45])('distinguishes a PBPK waiver from deferral at fm %d', fm => {
  const asset = generateCampaignAsset('ORAL_KINASE', 202604);
  asset.physics.fmMajorPathway = fm;
  const draft = initialCampaignDrafts(false, fm);
  const stage3 = evaluateStage3PopPkLab(asset, {
    ...draft[3].decision, includeWtAllometry: true, includeFoodF1: true, includeRenalOrWeightCl: true,
  });
  const high = deriveEvidenceState({ asset, stage3 });
  expect(high.middCredibilityTier).toBe('ICH_M15_HIGH');
  const missing = deriveEvidenceState({ asset });
  for (const language of ['en', 'zh'] as const) {
    const assess = (evidence: typeof high, ddiStrategy: typeof draft[6]['decision']['ddiStrategy']) =>
      evaluateStage6ClinPharm(asset, { ...draft[6].decision, ddiStrategy }, evidence, language);
    const waiver = assess(high, 'PBPK_WAIVER_ONLY');
    const deferred = assess(high, 'DEFER_TO_PMR');
    expect(waiver.unanchoredWaiverRejected).toBe(fm >= 0.45);
    expect(waiver.pmrCountAdded).toBe(fm >= 0.45 ? 1 : 0);
    expect(deferred.pmrCountAdded).toBe(fm < 0.1 ? 1 : 2);
    expect(waiver.regTrustDelta).toBeGreaterThan(deferred.regTrustDelta);
    expect(assess(high, 'CLINICAL_DDI_PLUS_PBPK').pmrCountAdded).toBe(0);
    if (fm >= 0.10 && fm < 0.45) {
      expect(waiver.summaryZh).toContain('0.10 ≤ fm < 0.45');
      const denied = assess(missing, 'PBPK_WAIVER_ONLY');
      expect(denied.pmrEvents.filter(e => e.source === 'Stage 6 / DDI')).toMatchObject([{ count: 1 }]);
      expect(denied.summaryZh).toContain('PBPK');
    }
  }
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

// Complete exports captured before the respective scoring changes.
it.each([
  ['5.0.0', 'ALPHA_RLT', '618906acf8d19a1583fc1516598c914c518bf06fe963b9522aa1f2ce17070140'],
  ['5.0.0', 'AUTOIMMUNE_MAB', '2035b92edeca35d9b4a919f468a46161f0728adf54b366ba9e20f6891fe0a317'],
  ['5.0.0', 'GALNAC_SIRNA', 'd10f749fac76ed73e506601a717e9d952e1dcd2fb9fa26bb58299c72173a3af6'],
  ['5.0.0', 'ANTIMICROBIAL_PKPD', '4e00b05d9ca59930dbb1fa0bec8b8bac6084baba6cdc1a05851d3baa300a4821'],
  [PREVIOUS_CAMPAIGN_ENGINE, 'CD3_TCE', '731da59bed7a189fda148326056b5f9a0e252822cf00176933276e6aa7ddef92'],
  [PREVIOUS_CAMPAIGN_ENGINE, 'ANTIMICROBIAL_PKPD', '6e0a2646e509f758cccd46f6c7b6234170345030a0327b837498dc94529bb1d2'],
  [PREVIOUS_CAMPAIGN_ENGINE, 'CNS_BBB_MAB', 'de4f2dde82fefeaef2f41fe4a0a995846802139152ac70edaeba4aa70271d77f'],
] as const)('verifies a %s %s report and retains its score in either language', (engineVersion, archetype, hash) => {
  const config: CampaignConfig = { archetype, difficulty: 'PRINCIPAL_HARDCORE', seed: 202604, startStage: 'STAGE_1_FIH', portfolioMode: true, engineVersion };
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
