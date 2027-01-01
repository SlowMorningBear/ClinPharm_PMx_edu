import { expect, it } from 'vitest';
import { ARCHETYPE_CATALOG, CAMPAIGN_STARTS, generateCampaignAsset, type CampaignStartStage } from '../web/src/engine/campaignEngine';
import { initialCampaignDrafts, lockCampaignStage, runCampaign, type CampaignAction, type CampaignConfig } from '../web/src/engine/campaignRun';
import { alternatives, comparePlans, cohortDays, doseSlope, blqThreshold, supplyGap,
  accrualMonths, unboundRatio, responseHours } from '../web/src/engine/campaignExperiments';

function edits(a: unknown, b: unknown): number {
  if (a && typeof a === 'object' && b && typeof b === 'object') {
    return Object.keys({ ...a, ...b }).reduce((sum, k) => sum + edits(Reflect.get(a, k), Reflect.get(b, k)), 0);
  }
  return a === b ? 0 : 1;
}

it.each(ARCHETYPE_CATALOG)('offers valid one-field alternatives in either language for $id', ({ id: archetype }) => {
  const config: CampaignConfig = { seed: 202604, archetype, difficulty: 'STANDARD', startStage: 'STAGE_1_FIH', portfolioMode: true };
  const en = runCampaign(config, [], 'en').asset;
  const zh = runCampaign(config, [], 'zh').asset;
  const drafts = initialCampaignDrafts(true, en.physics.fmMajorPathway);
  const original = JSON.stringify(drafts);
  let locked: CampaignAction[] = [];
  for (const current of Object.values(drafts)) {
    const options = alternatives(current, en, 'en');
    expect(options.map(o => o.id)).toEqual(alternatives(current, zh, 'zh').map(o => o.id));
    expect(new Set(options.map(o => o.id)).size).toBe(options.length);
    expect(options.length).toBe([0, 6, 4, 7, 8, 5, 8, 9][current.stage]);
    for (const alt of options) {
      expect(alt.field + alt.after + alt.before).not.toMatch(/[\u3400-\u9fff]/);
      expect(alt.after).not.toBe(alt.before);
      expect(edits(current, alt.action)).toBe(1);
      expect(lockCampaignStage(config, locked, alt.action).at(-1)).toEqual(alt.action);
      const changes = alternatives(alt.action, en, 'en');
      expect(changes.some(o => JSON.stringify(o.action) === JSON.stringify(current))).toBe(true);
    }
    locked = lockCampaignStage(config, locked, current);
  }
  expect(JSON.stringify(drafts)).toBe(original);
});

it.each(Object.keys(CAMPAIGN_STARTS) as CampaignStartStage[])('replays the entire %s branch, without changing history', startStage => {
  const config: CampaignConfig = { seed: 0, archetype: 'ORAL_KINASE', difficulty: 'PRINCIPAL_HARDCORE', startStage, portfolioMode: false };
  const asset = runCampaign(config, []).asset;
  const drafts = initialCampaignDrafts(false, asset.physics.fmMajorPathway);
  const actions = Object.values(drafts).filter(d => d.stage >= CAMPAIGN_STARTS[startStage].first);
  const original = JSON.stringify(actions);
  const final = runCampaign(config, actions, 'en');
  for (const [i, current] of actions.entries()) {
    const options = alternatives(current, asset, 'en');
    expect(options.some(o => o.id.startsWith('resources/'))).toBe(false);
    const alt = options[0].action;
    const preview = comparePlans(config, actions.slice(0, i), current, alt, 'en');
    expect(preview.locked).toBe(false);
    expect(preview.after.hud).toEqual(runCampaign(config, [...actions.slice(0, i), alt]).hud);
    const replay = comparePlans(config, actions, current, alt, 'en');
    expect(replay.locked).toBe(true);
    const expected = runCampaign(config, actions.map((v, j) => i === j ? alt : v), 'en');
    expect(replay.before.scorecard).toEqual(final.scorecard);
    expect(replay.after.scorecard).toEqual(expected.scorecard);
    expect(replay.after.stage7Irs).toEqual(expected.stage7Irs);
    expect(replay.after.uspiClauses).toEqual(expected.uspiClauses);
  }
  expect(JSON.stringify(actions)).toBe(original);
  expect(() => comparePlans(config, actions, drafts[5], drafts[6], 'en')).toThrow();
});

it('uses nominal dose multiples for the log–log slope and keeps assay, release and QC time', () => {
  const asset = generateCampaignAsset('CD3_TCE', 90, 'STANDARD');
  asset.sadMadData.points.forEach(p => { p.aucObserved = 92 * (p.aucLinearExpected / 100) ** 0.68; });
  expect(doseSlope(asset, 5)).toBeCloseTo(0.68, 10);
  asset.sadMadData.points[4].aucObserved *= 3;
  expect(doseSlope(asset, 4)).toBeCloseTo(0.68, 10);
  expect(doseSlope(asset, 5)).toBeGreaterThan(0.68);
  expect(cohortDays(4, 14, 7)).toEqual({ serial: 84, parallel: 56 });
  expect(cohortDays(4, 7, 14).parallel).toBe(56);
  expect(blqThreshold(180)).toBe(27);
  expect(blqThreshold(181)).toBe(28);
  expect(supplyGap(11, 8, 3)).toBe(0);
  expect(supplyGap(10, 8, 3)).toBe(1);
  expect(accrualMonths(410, 40, 0.5)).toBe(21);
  expect(unboundRatio(1.1, 5, 10)).toBeCloseTo(2.2);
  expect(responseHours(28, 12, 8)).toBe(36);
});
it.each(ARCHETYPE_CATALOG)('matches the displayed PK, residual and exposure–response equations for $id', ({ id: archetype }) => {
  const config: CampaignConfig = { seed: 202604, archetype, difficulty: 'STANDARD', startStage: 'STAGE_1_FIH', portfolioMode: false };
  const asset = runCampaign(config, []).asset;
  const p = asset.physics;
  const drafts = initialCampaignDrafts(false, p.fmMajorPathway);
  drafts[3].decision.includeWtAllometry = true;
  const before = runCampaign(config, Object.values(drafts).slice(0, 4));
  const selected = runCampaign(config, Object.values(drafts).slice(0, 5)).stage5!;

  // Independent slope from all pairwise differences, using natural logs.
  let xy = 0, xx = 0;
  for (const i of asset.preclinicalPk) for (const j of asset.preclinicalPk) {
    const dx = Math.log(i.bw_kg / j.bw_kg);
    xy += dx * Math.log(i.cl_Lhr / j.cl_Lhr);
    xx += dx * dx;
  }
  const logCl = asset.preclinicalPk.map(i => Math.log(i.cl_Lhr) + xy / xx * Math.log(70 / i.bw_kg));
  expect(Math.exp(logCl.reduce((a, b) => a + b) / logCl.length)).toBeCloseTo(asset.allometricPrediction.predictedHumanCl_Lhr, 4);
  const d = p.trueOptimalDose_mg * (p.doseUnit === 'mg/kg' ? 70 : p.doseUnit === 'g' ? 1000 : 1);
  const k = p.humanCl_Lhr / p.humanV_L;
  const a = p.humanKa_perHr;
  const out = before.stage3!;
  const last = Math.max(...asset.cohortObservations.map(row => row.time_hr));
  for (const [i, obs] of asset.cohortObservations.slice(0, 4).entries()) {
    const t = obs.time_hr;
    const absorption = p.route === 'IV' ? 1 :
      p.humanF_ffp * a * (-Math.expm1((k - a) * t)) / (a - k);
    const base = Math.max(1, 1000 * d / p.humanV_L * Math.exp(-k * t) * absorption);
    expect(obs.predBase_ngMl).toBeCloseTo(base, 1);
    const prediction = obs.predBase_ngMl * (p.doseUnit === 'mg/kg' ? obs.bodyWeight_kg / 70 : 1) / (obs.bodyWeight_kg / 70) ** 0.75 * (out.m3Required && t === last ? 1.084 : 1);
    const residual = (obs.dv_ngMl - prediction) / Math.max(1, 0.28 * prediction);
    expect(out.updatedScatter[i].cwresUpdated).toBeCloseTo(residual, 2);
  }
  const span = 1.645 * Math.hypot(0.14, out.omegaClPct / 100);
  const inside = out.updatedScatter.filter(v => Math.abs(Math.log(v.dv_ngMl / v.predUpdated_ngMl)) <= span);
  expect(inside.length).toBe(out.inside90Count);
  const evidence = before.evidenceState;
  for (const arm of selected.arms) {
    const high = arm.tier === 'HIGH';
    const mod = arm.tier === 'MODIFIED';
    const power = high && p.dosePropBetaTrue < 0.85 ? p.dosePropBetaTrue : 1;
    const x = (arm.doseValue / Math.max(0.01, p.trueOptimalDose_mg)) ** power *
      Math.min(1.85, Math.max(0.45, 1 + evidence.signedExposureBiasPct / 100));
    const e = 68 / (1 + (0.55 / x) ** 1.45) * (mod ? 1.04 : 1) * (archetype === 'ORAL_PROTAC' && high ? 0.78 : 1);
    const tox = Math.min(78, (mod ? 62 : 100) / (1 + Math.exp(2.25 - 2.15 * (x - 0.58))));
    expect(arm.efficacyPct).toBeCloseTo(e, 1);
    expect(arm.grade3ToxPct).toBeCloseTo(tox, 1);
    const u = e - 0.85 * tox - 0.22 * Math.min(72, 1.12 * tox);
    const bonus = { STRONG: 5, MODERATE: 0, DEFICIENT: -7 }[evidence.backfillEvidenceStrength];
    const penalty = 0.45 * Math.max(0, evidence.effectiveUncertaintyOmegaPct - 25);
    const score = Math.round(48 + 0.92 * u + bonus - penalty - (high ? 18 : 0));
    expect(arm.ptrsPct).toBe(Math.min(94, Math.max(10, score)));
  }
});
