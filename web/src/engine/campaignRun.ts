import { type Language } from '../i18n';
// Both live play and imported reports reduce the same ordered, validated decisions.
// Draft fields are deliberately absent from the score and from the portable log.
import { z } from 'zod';
import {
  ARCHETYPE_CATALOG, CAMPAIGN_STARTS, buildCampaignReplaySnapshot, computeCampaignScorecard,
  deriveEvidenceState, evaluatePortfolioTradeoff, evaluateStage1Fih, evaluateStage2SadMad,
  evaluateStage3PopPkLab, evaluateStage4Crises, evaluateStage5Optimus, evaluateStage6ClinPharm,
  evaluateStage7FdaIrs, evaluateUspiRedlineAudit, generateCampaignAsset, generateStage7FdaIrs,
  generateUspiRedlineClauses, parseCampaignReplaySnapshot,
  type CampaignArchetypeId, type CampaignDifficulty, type CampaignReplaySnapshot, type CampaignStartStage,
} from './campaignEngine';

export const CAMPAIGN_ENGINE_VERSION = '5.2.0';
export const PREVIOUS_CAMPAIGN_ENGINE = '5.1.0';
const LEGACY_CAMPAIGN_ENGINE = '5.0.0';
const supportedVersions = [CAMPAIGN_ENGINE_VERSION, PREVIOUS_CAMPAIGN_ENGINE, LEGACY_CAMPAIGN_ENGINE] as const;
export interface CampaignConfig {
  engineVersion?: typeof supportedVersions[number];
  archetype: CampaignArchetypeId;
  seed: number;
  difficulty: CampaignDifficulty;
  startStage: CampaignStartStage;
  portfolioMode: boolean;
}

const configSchema = z.object({
  archetype: z.enum(ARCHETYPE_CATALOG.map((item) => item.id)),
  seed: z.number().int().nonnegative().safe(),
  difficulty: z.enum(['STANDARD', 'PRINCIPAL_HARDCORE']),
  startStage: z.enum(['STAGE_1_FIH', 'STAGE_3_POPPK_LAB', 'STAGE_5_OPTIMUS_FILING']),
  portfolioMode: z.boolean(),
});
const response = z.enum(['STRONG_QUANT', 'CONCEDE_PMR', 'WEAK_DEFENSE']);
const redline = z.enum(['APPROVE_AS_WRITTEN', 'REDLINE_FIX_ERROR']);
const actionSchema = z.discriminatedUnion('stage', [
  z.strictObject({ stage: z.literal(1), decision: z.strictObject({
    startingDoseStrategy: z.enum(['MABEL_CONSERVATIVE', 'ALLOMETRIC_BALANCED', 'AGGRESSIVE_HNSTD']),
    escalationDesign: z.enum(['TRADITIONAL_3_PLUS_3', 'ATD_TO_BOIN', 'STEP_UP_PRIMING']),
    samplingStrategy: z.enum(['STRICT_INTENSIVE', 'D_OPTIMAL_BALANCED', 'SPARSE_MINIMAL']),
  }) }),
  z.strictObject({ stage: z.literal(2),
    choice: z.enum(['OPTIMAL', 'SUBOPTIMAL', 'RECKLESS']),
    backfill: z.enum(['BACKFILL_LOWER_DOSES_PD', 'NO_BACKFILL_FAST_MTD', 'OVER_SIZED_EXPANSION']),
  }),
  z.strictObject({ stage: z.literal(3), decision: z.strictObject({
    includeWtAllometry: z.boolean(), includeFormulationF1: z.boolean(), includeFoodF1: z.boolean(),
    includeMetabolicOrAdaCl: z.boolean(), includeRenalOrWeightCl: z.boolean(), includeCroAssayOffset: z.boolean(),
    estimationMethod: z.enum(['FOCE_I_M1_DROP', 'SAEM_IMP_M3_BLQ']).optional(),
  }) }),
  z.strictObject({ stage: z.literal(4),
    decision: z.strictObject({
      cmcChoice: z.enum(['RBA_BRIDGE_POPPK_POOL', 'BLIND_SAME_DOSE_SWAP', 'PAUSE_REMAKE_FFP']),
      clinOpsChoice: z.enum(['D_OPTIMAL_ACTUAL_TIME', 'ALLOW_NOMINAL_TIME', 'REFUSE_KEEP_STRICT']),
      extraChoice: z.enum(['STRATEGIC_QUANT', 'COMPROMISE_PASSIVE', 'IGNORE_PUSH_THROUGH']),
    }),
    portfolio: z.enum(['QUANT_MIDD_SHARE', 'HOARD_FOR_LEAD', 'SPLIT_EVENLY_DELAY_BOTH']).nullable(),
  }),
  z.strictObject({ stage: z.literal(5), decision: z.strictObject({
    selectedTier: z.enum(['LOW', 'MID', 'HIGH', 'MODIFIED']),
    optimusDesign: z.enum(['RANDOMIZED_2_DOSE_SEAMLESS', 'SINGLE_ARM_MTD', 'STANDALONE_3_DOSE']),
  }) }),
  z.strictObject({ stage: z.literal(6), decision: z.strictObject({
    ddiStrategy: z.enum(['CLINICAL_DDI_PLUS_PBPK', 'PBPK_WAIVER_ONLY', 'DEFER_TO_PMR']),
    qtcStrategy: z.enum(['CQTC_WAIVER', 'STANDALONE_TQT', 'MINIMAL_ECG']),
    renalStrategy: z.enum(['UNBOUND_RENAL_POPPK', 'EXCLUDE_MOD_SEVERE_RI']),
    hepaticStrategy: z.enum(['UNBOUND_HEPATIC_2026', 'TOTAL_EXPOSURE_ONLY']),
    pediatricStrategy: z.enum(['ICH_E11A_ALLOMETRY_IPSP', 'DEFER_PEDIATRIC_LATE']),
    mrctStrategy: z.enum(['ICH_E17_UNIFIED_PGX', 'REGIONAL_SPLIT_DOSE']),
  }) }),
  z.strictObject({ stage: z.literal(7),
    responses: z.strictObject({ IR_OCP_POPPK: response, IR_OCE_DOSE: response, IR_LABEL_NEGOTIATION: response }),
    uspi: z.strictObject({ USPI_SEC2_DOSAGE: redline, USPI_SEC7_DDI: redline, USPI_SEC8_ORGAN: redline }),
  }),
]);

export type CampaignAction = z.infer<typeof actionSchema>;
export type StageNumber = CampaignAction['stage'];

export type CampaignDrafts = { [N in StageNumber]: Extract<CampaignAction, { stage: N }> };

export function initialCampaignDrafts(portfolioMode: boolean, fmMajorPathway: number): CampaignDrafts {
  return {
    1: { stage: 1, decision: {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED', escalationDesign: 'ATD_TO_BOIN', samplingStrategy: 'D_OPTIMAL_BALANCED',
    } },
    2: { stage: 2, choice: 'OPTIMAL', backfill: 'BACKFILL_LOWER_DOSES_PD' },
    3: { stage: 3, decision: {
      includeWtAllometry: false, includeFormulationF1: false, includeFoodF1: false,
      includeMetabolicOrAdaCl: false, includeRenalOrWeightCl: false, includeCroAssayOffset: false,
      estimationMethod: 'FOCE_I_M1_DROP',
    } },
    4: { stage: 4, portfolio: portfolioMode ? 'QUANT_MIDD_SHARE' : null, decision: {
      cmcChoice: 'RBA_BRIDGE_POPPK_POOL', clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME', extraChoice: 'STRATEGIC_QUANT',
    } },
    5: { stage: 5, decision: { selectedTier: 'MODIFIED', optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS' } },
    6: { stage: 6, decision: {
      ddiStrategy: fmMajorPathway < 0.1 ? 'PBPK_WAIVER_ONLY' : 'CLINICAL_DDI_PLUS_PBPK',
      qtcStrategy: 'CQTC_WAIVER', renalStrategy: 'UNBOUND_RENAL_POPPK',
      hepaticStrategy: 'UNBOUND_HEPATIC_2026', pediatricStrategy: 'ICH_E11A_ALLOMETRY_IPSP',
      mrctStrategy: 'ICH_E17_UNIFIED_PGX',
    } },
    7: { stage: 7, responses: {
      IR_OCP_POPPK: 'STRONG_QUANT', IR_OCE_DOSE: 'STRONG_QUANT', IR_LABEL_NEGOTIATION: 'STRONG_QUANT',
    }, uspi: {
      USPI_SEC2_DOSAGE: 'APPROVE_AS_WRITTEN', USPI_SEC7_DDI: 'APPROVE_AS_WRITTEN', USPI_SEC8_ORGAN: 'APPROVE_AS_WRITTEN',
    } },
  };
}

function validateOrder(config: CampaignConfig, actions: CampaignAction[]) {
  const first = CAMPAIGN_STARTS[config.startStage].first;
  actions.forEach((action, index) => {
    if (action.stage !== first + index) throw new Error('动作顺序与开局不符，存在缺失、重复或乱序阶段。');
    if (action.stage === 4 && config.portfolioMode !== (action.portfolio !== null)) {
      throw new Error('组合模式与 Stage 4 组合选择不符。');
    }
  });
}

export function lockCampaignStage(config: CampaignConfig, actions: CampaignAction[], draft: CampaignAction) {
  // Zod copies nested objects, so subsequent edits cannot mutate a locked stage.
  const next = [...actions, actionSchema.parse(draft)];
  validateOrder(config, next);
  return next;
}

export function reopenCampaignStage(actions: CampaignAction[], stage: StageNumber) {
  const index = actions.findIndex((action) => action.stage === stage);
  if (index < 0) throw new Error('无法重做未锁定或跳过的阶段。');
  return actions.slice(0, index);
}

interface Deltas {
  monthsElapsed?: number; budgetSpentM?: number; regTrustDelta?: number;
  clinOpsTrustDelta?: number; modelCredibilityDelta?: number;
}

export function runCampaign(config: CampaignConfig, actions: CampaignAction[], language: Language = 'zh', verifyArchivedText = false) {
  validateOrder(config, actions);
  const { archetype, seed, difficulty, startStage } = config;
  const archiveMode = config.engineVersion === LEGACY_CAMPAIGN_ENGINE
    ? (verifyArchivedText ? 'verify' : 'replay')
    : config.engineVersion === PREVIOUS_CAMPAIGN_ENGINE ? PREVIOUS_CAMPAIGN_ENGINE : undefined;
  const asset = generateCampaignAsset(archetype, seed, difficulty, language, archiveMode);
  const a1 = actions.find((a) => a.stage === 1);
  const a2 = actions.find((a) => a.stage === 2);
  const a3 = actions.find((a) => a.stage === 3);
  const a4 = actions.find((a) => a.stage === 4);
  const a5 = actions.find((a) => a.stage === 5);
  const a6 = actions.find((a) => a.stage === 6);
  const a7 = actions.find((a) => a.stage === 7);
  const stage1 = a1 ? evaluateStage1Fih(asset, a1.decision, language) : null;
  const stage2 = a2 ? evaluateStage2SadMad(asset, a2.choice, a2.backfill, language) : null;
  const stage3 = a3 ? evaluateStage3PopPkLab(asset, a3.decision, { stage1, stage2 }, language) : null;
  const stage4 = a4 ? evaluateStage4Crises(asset, a4.decision, language) : null;
  const portfolioOutcome = a4?.portfolio ? evaluatePortfolioTradeoff(a4.portfolio, language) : null;
  const early = { asset, stage1, stage2, stage3, stage4 };
  const stage5 = a5 ? evaluateStage5Optimus(asset, a5.decision, deriveEvidenceState(early, language), language) : null;
  const stage6 = a6 ? evaluateStage6ClinPharm(asset, a6.decision, deriveEvidenceState({ ...early, stage5 }, language), language) : null;
  const evidenceState = deriveEvidenceState({ ...early, stage5, stage6 }, language);
  const stage7Irs = stage5 && stage6 ? generateStage7FdaIrs({ ...early, stage5, stage6, evidence: evidenceState }, language) : [];
  const uspiClauses = stage5 ? generateUspiRedlineClauses(asset, stage5, language) : [];
  const stage7 = a7 ? evaluateStage7FdaIrs(a7.responses, stage7Irs, language) : null;
  const uspiAudit = a7 ? evaluateUspiRedlineAudit(uspiClauses, a7.uspi, language) : null;

  const start = CAMPAIGN_STARTS[startStage];
  const hard = difficulty === 'PRINCIPAL_HARDCORE';
  const outcomes: (Deltas | null)[] = [stage1, stage2, stage3, stage4, stage5, stage6, stage7, uspiAudit, portfolioOutcome];
  const sum = (key: keyof Deltas) => outcomes.reduce((total, outcome) => total + (outcome?.[key] ?? 0), 0);
  const points = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const hud = {
    months: Number((start.months + sum('monthsElapsed') + (portfolioOutcome?.monthsDelta ?? 0)).toFixed(1)),
    budget: Number((start.budget + sum('budgetSpentM') + (portfolioOutcome?.budgetDeltaM ?? 0)).toFixed(1)),
    regTrust: points((hard ? 54 : 62) + sum('regTrustDelta')),
    opsTrust: points((hard ? 58 : 65) + sum('clinOpsTrustDelta')),
    modelCred: points((hard ? 56 : 64) + sum('modelCredibilityDelta')),
  };
  const scorecard = stage5 && stage6 && stage7 ? computeCampaignScorecard({
    ...early, startStage, stage5, stage6, stage7, portfolioOutcome, uspiAudit,
    totalMonths: hud.months, totalBudgetM: hud.budget, regulatoryTrust: hud.regTrust,
    clinOpsTrust: hud.opsTrust, modelCredibility: hud.modelCred,
  }, language) : null;
  return {
    ...early, stage5, stage6, stage7, uspiAudit, portfolioOutcome, evidenceState,
    stage7Irs, uspiClauses, scorecard, hud,
  };
}

export function exportCampaignRun(config: CampaignConfig, actions: CampaignAction[], exportedAt = new Date().toISOString(), language: Language = 'zh') {
  return buildReport(config, actions, exportedAt, language, true);
}

function buildReport(config: CampaignConfig, actions: CampaignAction[], exportedAt: string, language: Language, verifyArchivedText: boolean) {
  const run = runCampaign(config, actions, language, verifyArchivedText);
  if (!run.scorecard) throw new Error('动作不完整，无法重演终局。');
  const summary = buildCampaignReplaySnapshot({
    asset: run.asset, difficulty: config.difficulty, startStage: config.startStage,
    portfolioMode: config.portfolioMode, scorecard: run.scorecard,
    uspiAudit: run.uspiAudit, portfolioOutcome: run.portfolioOutcome,
  });
  return {
    // Keep the original field names for V5. Untagged reports use the original Chinese text.
    ...summary, ...(language === 'en' ? { language } : {}), schemaVersion: 'WAR_ROOM_V5' as const, exportedAt,
    engineVersion: config.engineVersion ?? CAMPAIGN_ENGINE_VERSION, actions, pmrEvents: run.scorecard.pmrEvents,
    holdEvents: run.evidenceState.holdEvents,
  };
}

export type ImportedCampaign = CampaignReplaySnapshot | ReturnType<typeof exportCampaignRun>;

// Key order in JSON objects is irrelevant, action order and all result fields are not.
function canonical(value: unknown) {
  return JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]))
    : v);
}

export function importCampaignRun(json: string): ImportedCampaign {
  if (json.length > 256_000) throw new Error('战报超出大小限制。');
  let raw;
  try { raw = JSON.parse(json); } catch { throw new Error('无法读取 JSON 战报。'); }
  if (raw?.schemaVersion === 'WAR_ROOM_V4') {
    const legacy = parseCampaignReplaySnapshot(json);
    if (!legacy) throw new Error('旧战报格式不完整。');
    return legacy;
  }
  if (raw?.schemaVersion !== 'WAR_ROOM_V5' || !supportedVersions.includes(raw.engineVersion)) {
    throw new Error('战报格式或引擎版本不兼容，无法重演。');
  }
  const config = configSchema.safeParse(raw);
  const actions = z.array(actionSchema).max(7).safeParse(raw.actions);
  if (!config.success || !actions.success || !z.iso.datetime().safeParse(raw.exportedAt).success) {
    throw new Error('战报配置或动作参数无效。');
  }
  const verified = exportCampaignRun({ ...config.data, engineVersion: raw.engineVersion }, actions.data, raw.exportedAt, raw.language === 'en' ? 'en' : 'zh');
  if (canonical(verified) !== canonical(raw)) throw new Error('重演结果与战报不一致，请检查原文件。');
  return verified;
}

const runErrors: Record<string, string> = {
  '动作顺序与开局不符，存在缺失、重复或乱序阶段。': 'Actions contain missing, duplicate or out-of-order stages for this setup.',
  '组合模式与 Stage 4 组合选择不符。': 'Portfolio mode does not match the Stage 4 choice.',
  '无法重做未锁定或跳过的阶段。': 'Only a completed, locked stage can be reopened.',
  '动作不完整，无法重演终局。': 'Incomplete actions. The final outcome cannot be replayed.',
  '战报超出大小限制。': 'Run report exceeds the size limit.',
  '无法读取 JSON 战报。': 'Could not read the JSON run report.',
  '旧战报格式不完整。': 'Incomplete legacy report.',
  '战报格式或引擎版本不兼容，无法重演。': 'Unsupported report format or engine version. Replay is unavailable.',
  '战报配置或动作参数无效。': 'Invalid setup or action parameters.',
  '重演结果与战报不一致，请检查原文件。': 'Replay results differ from the report. Check the original file.',
  '战报读取失败。': 'Could not read the run report.',
};

export function campaignErrorText(message: string, language: Language) {
  const known = Object.hasOwn(runErrors, message) ? message : '战报读取失败。';
  return language === 'en' ? runErrors[known] : known;
}

// Recreate the display text from verified actions. Legacy V4 snapshots have no actions.
export function displayCampaignReplay(report: ImportedCampaign, language: Language): ImportedCampaign {
  if (report.schemaVersion === 'WAR_ROOM_V4') return report;
  if (report.engineVersion === CAMPAIGN_ENGINE_VERSION && (report.language ?? 'zh') === language) return report;
  // Recompute with the report's original scoring rules, but always show the
  // corrected regimen labels. The verified download stays untouched.
  return buildReport(report, report.actions, report.exportedAt, language, false);
}
