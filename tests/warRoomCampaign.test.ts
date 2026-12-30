import { describe, expect, it } from 'vitest';
import {
  ARCHETYPE_CATALOG, CAMPAIGN_STARTS, buildCampaignReplaySnapshot, generateCampaignAsset,
  type CampaignStartStage, type CohortConfounderCause,
} from '../web/src/engine/campaignEngine';
import {
  exportCampaignRun, importCampaignRun, initialCampaignDrafts, lockCampaignStage,
  reopenCampaignStage, runCampaign, type CampaignAction, type CampaignConfig,
} from '../web/src/engine/campaignRun';

const base: CampaignConfig = {
  archetype: 'CD3_TCE', seed: 202604, difficulty: 'STANDARD', startStage: 'STAGE_1_FIH', portfolioMode: false,
};

const starts = Object.keys(CAMPAIGN_STARTS) as CampaignStartStage[];
const configurations = ARCHETYPE_CATALOG.flatMap(({ id: archetype }) =>
  (['STANDARD', 'PRINCIPAL_HARDCORE'] as const).flatMap((difficulty) =>
    starts.flatMap((startStage) => [false, true].map((portfolioMode) =>
      ({ ...base, archetype, difficulty, startStage, portfolioMode })))));

function drafts(config: CampaignConfig) {
  const asset = generateCampaignAsset(config.archetype, config.seed, config.difficulty);
  return initialCampaignDrafts(config.portfolioMode, asset.physics.fmMajorPathway);
}

function defaultActions(config: CampaignConfig) {
  const first = CAMPAIGN_STARTS[config.startStage].first;
  return Object.values(drafts(config)).filter((a) => a.stage >= first);
}

// Reproduce the review fixture with the two preconfigured factors and an accurate label audit.
function reviewFixture(config: CampaignConfig, ignoreCrisis = false) {
  const { physics } = generateCampaignAsset(config.archetype, config.seed, config.difficulty);
  const has = (cause: CohortConfounderCause) =>
    [physics.cohortBConfounder, physics.cohortCConfounder].includes(cause);
  const draft = drafts(config);
  draft[3].decision = {
    includeWtAllometry: true,
    includeFormulationF1: has('FORMULATION_SHIFT'),
    includeFoodF1: has('FOOD_EFFECT_FED'),
    includeMetabolicOrAdaCl: has('METABOLIC_OR_ADA_CL_SHIFT') || has('NONLINEAR_SAT_OR_TMDD'),
    includeRenalOrWeightCl: has('WEIGHT_OR_RENAL_CL_SHIFT'),
    includeCroAssayOffset: has('BIOANALYTICAL_ASSAY_DRIFT'),
  };
  if (ignoreCrisis) draft[4].decision.extraChoice = 'IGNORE_PUSH_THROUGH';
  if (physics.hergMarginRatio < 25) draft[6].decision.qtcStrategy = 'STANDALONE_TQT';
  const partial = runCampaign(config, Object.values(draft).slice(0, 6));
  for (const ir of partial.stage7Irs) {
    draft[7].responses[ir.id as keyof typeof draft[7]['responses']] = ir.canSupportStrongQuantDefense ? 'STRONG_QUANT' : 'CONCEDE_PMR';
  }
  for (const clause of partial.uspiClauses) {
    draft[7].uspi[clause.id] = clause.hasQuantitativeDefect ? 'REDLINE_FIX_ERROR' : 'APPROVE_AS_WRITTEN';
  }
  return runCampaign(config, Object.values(draft));
}

describe('Campaign starts, decisions and deterministic replay', () => {
  it('covers 9 archetypes × 2 difficulties × 3 starts × 2 portfolio settings', () => {
    expect(new Set(configurations.map((config) => JSON.stringify(config))).size).toBe(108);
  });

  it.each(configurations)('$archetype $difficulty $startStage portfolio=$portfolioMode', (config) => {
    const opening = runCampaign(config, []);
    const start = CAMPAIGN_STARTS[config.startStage];
    expect(opening.hud).toMatchObject({
      months: start.months, budget: start.budget, regTrust: config.difficulty === 'STANDARD' ? 62 : 54,
    });
    expect(opening.evidenceState.middCredibilityTier).not.toBe('ICH_M15_HIGH');
    let actions: CampaignAction[] = [];
    for (const action of defaultActions(config)) {
      actions = lockCampaignStage(config, actions, action);
      const current = runCampaign(config, actions);
      expect(current.scorecard !== null).toBe(action.stage === 7);
      expect(current.portfolioOutcome !== null).toBe(config.portfolioMode && action.stage >= 4 && start.first <= 4);
    }
    const final = runCampaign(config, actions);
    const score = final.scorecard!;
    expect(score.evidenceState).toEqual(final.evidenceState);
    expect(score.totalBudgetM).toBe(final.hud.budget);
    expect(score.totalMonths).toBe(final.hud.months);
    expect(score.pmrCount).toBe(score.pmrEvents.reduce((sum, e) => sum + e.count, 0));
    expect(score.uspiLabelSnippetEn).toContain(`PMR total: ${score.pmrCount}.`);
    if (score.verdict === 'COMPLETE_RESPONSE_LETTER' || score.verdict === 'CLINICAL_HOLD_FAILURE') {
      expect(score.disciplineReviews[4].commentZh).toContain('假设产品获批');
      expect(score.disciplineReviews[4].commentZh).not.toContain('洁净商业标签');
    }
    if (start.first === 5) {
      expect(final.stage3).toBeNull();
      expect(score.disciplineReviews[0].commentZh).toContain('未提供 Stage 3 模型评审记录');
      expect(final.stage6?.middWaiverCreditGranted).toBe(false);
      expect(final.stage7Irs[0].canSupportStrongQuantDefense).toBe(false);
      expect(score.disciplineReviews[2].status).toBe('CONDITIONAL');
      const months = final.stage5!.monthsElapsed + final.stage6!.monthsElapsed;
      const budget = final.stage5!.budgetSpentM + final.stage6!.budgetSpentM;
      expect(score.axes.efficiencyScore).toBe(Math.round(90 - Math.max(0, months - 27) * 2 - Math.max(0, budget - 38) * 1.4));
    }
    const report = exportCampaignRun(config, actions);
    const imported = importCampaignRun(JSON.stringify(report));
    if (imported.schemaVersion !== 'WAR_ROOM_V5') throw new Error('V5 replay required');
    expect(imported).toEqual(report);
    expect(runCampaign(imported, imported.actions).scorecard).toEqual(score);
  });

  it('locks CD3_TCE/202600, isolates edited drafts and discards downstream scores on redo', () => {
    const config = { ...base, startStage: 'STAGE_3_POPPK_LAB' as const, seed: 202600, portfolioMode: true };
    const draft = drafts(config);
    const stage3 = lockCampaignStage(config, [], draft[3]);
    const stage4 = lockCampaignStage(config, stage3, draft[4]);
    const locked = runCampaign(config, stage4);
    draft[3].decision.includeWtAllometry = true;
    draft[3].decision.includeMetabolicOrAdaCl = true;
    draft[3].decision.includeCroAssayOffset = true;
    draft[4].decision.cmcChoice = 'BLIND_SAME_DOSE_SWAP';
    draft[4].portfolio = 'HOARD_FOR_LEAD';
    const afterEdits = runCampaign(config, stage4);
    expect(afterEdits.stage3?.summaryZh).toBe(locked.stage3?.summaryZh);
    expect(afterEdits.stage4).toEqual(locked.stage4);
    expect(afterEdits.portfolioOutcome?.choice).toBe('QUANT_MIDD_SHARE');
    expect(afterEdits.hud).toEqual(locked.hud);
    const completed = [...stage4, draft[5], draft[6], draft[7]];
    expect(runCampaign(config, completed).scorecard).not.toBeNull();
    const redo = runCampaign(config, reopenCampaignStage(completed, 4));
    expect(redo.stage3).toEqual(locked.stage3);
    expect(redo.hud).toEqual(runCampaign(config, stage3).hud);
    expect([redo.stage4, redo.stage5, redo.stage6, redo.stage7, redo.portfolioOutcome, redo.uspiAudit, redo.scorecard])
      .toEqual(Array(7).fill(null));
    expect(reopenCampaignStage(completed, 3)).toEqual([]);
    expect(() => reopenCampaignStage(completed, 1)).toThrow();
  });

  it('does not let sampling erase a hold or generate a fictitious PMR', () => {
    const tce = reviewFixture(base);
    expect(tce.evidenceState.holdEvents).toEqual(['STAGE1_CLINICAL_HOLD']);
    expect(tce.evidenceState.causalChainTrace.filter((e) => e.eventZh.includes('Clinical Hold'))).toHaveLength(1);
    expect(JSON.stringify(tce.evidenceState)).not.toContain('零 Hold');
    const oral = { ...base, archetype: 'ORAL_KINASE' as const };
    expect(reviewFixture(oral).scorecard!.verdict).toBe('FIRST_CYCLE_CLEAN_APPROVAL');
    for (const result of [tce, reviewFixture(oral, true)]) {
      expect(result.scorecard).toMatchObject({ pmrCount: 0, pmrEvents: [], verdict: 'APPROVAL_WITH_LIMITATIONS' });
      expect(result.scorecard!.verdictTitleZh).toContain('0 项 PMR');
    }
  });

  it('keeps backfill hold, agency requests and missed clauses distinct', () => {
    const draft = drafts(base);
    draft[2].backfill = 'NO_BACKFILL_FAST_MTD';
    draft[5].decision.optimusDesign = 'SINGLE_ARM_MTD';
    draft[6].decision.ddiStrategy = 'DEFER_TO_PMR';
    draft[7].responses.IR_OCE_DOSE = 'CONCEDE_PMR';
    const run = runCampaign(base, Object.values(draft));
    expect(run.evidenceState.holdEvents).toEqual(['STAGE1_CLINICAL_HOLD', 'STAGE5_BACKFILL_HOLD']);
    const { pmrEvents, pmrCount } = run.scorecard!;
    expect(pmrEvents.some((e) => e.source === 'Stage 6 / DDI')).toBe(true);
    expect(pmrEvents.some((e) => e.source === 'Stage 7 / IR_OCE_DOSE')).toBe(true);
    expect(pmrEvents.filter((e) => e.source.startsWith('Stage 7B'))).toHaveLength(run.uspiAudit!.missedDefects);
    expect(pmrCount).toBe(run.stage6!.pmrCountAdded + run.stage7!.pmrDelta + run.uspiAudit!.missedDefects);
  });

  it('accepts read-only V4 reports but rejects invalid fields and incompatible V5 histories', () => {
    const completed = defaultActions(base);
    const run = runCampaign(base, completed);
    const old = buildCampaignReplaySnapshot({ ...base, asset: run.asset, scorecard: run.scorecard! });
    expect(importCampaignRun(JSON.stringify(old)).schemaVersion).toBe('WAR_ROOM_V4');
    expect(() => importCampaignRun(JSON.stringify({ ...old, verdictTitleZh: {} }))).toThrow(/旧战报/);
    const report = exportCampaignRun(base, completed);
    const read = (changes: object) => importCampaignRun(JSON.stringify({ ...report, ...changes }));
    expect(() => read({ engineVersion: 'old' })).toThrow(/版本/);
    expect(() => read({ actions: [...completed].reverse() })).toThrow(/顺序/);
    expect(() => read({ actions: completed.slice(0, -1) })).toThrow(/不完整/);
    expect(() => read({ actions: [...completed.slice(0, -1), { stage: 7, responses: {} }] })).toThrow(/参数/);
    expect(() => read({ portfolioMode: true })).toThrow(/组合/);
    expect(() => read({ overallScore: report.overallScore + 1 })).toThrow(/不一致/);
    expect(() => read({ seed: -1 })).toThrow(/配置/);
  });
});
