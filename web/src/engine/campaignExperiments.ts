import { getStage2ShockInfo, getStage4CmcCrisisCopy, getStage4ExtraCrisisCopy, getStage6ModalityPillarCopy,
  type CampaignAsset, STAGE3_RULES, PHASE3_RULES } from './campaignEngine';
import { runCampaign, type CampaignAction, type CampaignConfig } from './campaignRun';
import { pick, type Language } from '../i18n';

export type CampaignResult = ReturnType<typeof runCampaign>;
export interface Alternative {
  id: string;
  field: string;
  before: string;
  after: string;
  action: CampaignAction;
}

// Use scenario-specific option text where one decision code represents different studies.
// Identifiers are language-independent, so switching languages retains the experiment.
export function alternatives(action: CampaignAction, asset: CampaignAsset, language: Language) {
  const t = (zh: string, en: string) => pick(language, zh, en);
  const list: Alternative[] = [];
  function vary<T extends string | boolean>(
    key: string, field: string, value: T, options: { id: T; label: string }[], make: (next: T) => CampaignAction,
  ) {
    const before = options.find(o => o.id === value)!.label;
    for (const { id, label } of options) {
      if (id !== value) list.push({ id: `${key}/${id}`, field, before, after: label, action: make(id) });
    }
  }
  const option = <T extends string>(id: T, label: string) => ({ id, label });
  switch (action.stage) {
    case 1: {
      const d = action.decision;
      vary('start', t('起始依据', 'Starting dose'), d.startingDoseStrategy, [
        option('MABEL_CONSERVATIVE', 'MABEL'), option('ALLOMETRIC_BALANCED', t('异速缩放与 NOAEL', 'Allometry and NOAEL')),
        option('AGGRESSIVE_HNSTD', 'HNSTD / STD10'),
      ], startingDoseStrategy => ({ ...action, decision: { ...d, startingDoseStrategy } }));
      vary('escalation', t('递增', 'Escalation'), d.escalationDesign, [
        option('ATD_TO_BOIN', 'ATD → BOIN'), option('TRADITIONAL_3_PLUS_3', '3 + 3'),
        option('STEP_UP_PRIMING', t('阶梯给药', 'Step-up dosing')),
      ], escalationDesign => ({ ...action, decision: { ...d, escalationDesign } }));
      vary('sampling', t('采样', 'Sampling'), d.samplingStrategy, [
        option('STRICT_INTENSIVE', t('全员密集采样', 'Intensive')),
        option('D_OPTIMAL_BALANCED', t('混合 D 最优设计', 'Hybrid D-optimal')),
        option('SPARSE_MINIMAL', t('稀疏采样', 'Sparse')),
      ], samplingStrategy => ({ ...action, decision: { ...d, samplingStrategy } }));
      break;
    }
    case 2:
      vary('event', t('事件处置', 'Event response'), action.choice, getStage2ShockInfo(asset, language).options,
        choice => ({ ...action, choice }));
      vary('backfill', t('补充入组', 'Backfill'), action.backfill, [
        option('BACKFILL_LOWER_DOSES_PD', t('在较低剂量补充 PD 数据', 'Collect PD at lower doses')),
        option('NO_BACKFILL_FAST_MTD', t('不补充入组', 'No backfill')),
        option('OVER_SIZED_EXPANSION', t('扩大队列', 'Large expansion')),
      ], backfill => ({ ...action, backfill }));
      break;
    case 3: {
      const d = action.decision;
      const flags = {
        includeWtAllometry: t('体重异速缩放', 'Weight scaling'), includeFormulationF1: t('制剂', 'Formulation'),
        includeFoodF1: t('食物', 'Food'), includeMetabolicOrAdaCl: t('代谢、ADA 或 TMDD', 'Metabolism, ADA or TMDD'),
        includeRenalOrWeightCl: asset.archiveMode
          ? t('肾功能或低体重', 'Renal function or low weight')
          : t('肾功能（eGFR 或 ARC）', 'Renal function (eGFR or ARC)'),
        includeCroAssayOffset: t('实验室偏倚', 'Assay offset'),
      };
      for (const key of Object.keys(flags) as (keyof typeof flags)[]) {
        vary(key, flags[key], d[key], [{ id: true, label: t('纳入', 'Include') }, { id: false, label: t('排除', 'Exclude') }],
          v => ({ ...action, decision: { ...d, [key]: v } }));
      }
      vary('estimation', t('估计情景', 'Estimation scenario'), d.estimationMethod ?? 'FOCE_I_M1_DROP', [
        option('FOCE_I_M1_DROP', 'FOCE-I / M1'), option('SAEM_IMP_M3_BLQ', 'SAEM-IMP / M3'),
      ], estimationMethod => ({ ...action, decision: { ...d, estimationMethod } }));
      break;
    }
    case 4: {
      const d = action.decision;
      const cmc = getStage4CmcCrisisCopy(asset, language);
      const extra = getStage4ExtraCrisisCopy(asset.physics.stage4ExtraCrisisId, language);
      vary('cmc', 'CMC', d.cmcChoice, [
        option('RBA_BRIDGE_POPPK_POOL', cmc.optBridgeLabel), option('BLIND_SAME_DOSE_SWAP', cmc.optBlindLabel),
        option('PAUSE_REMAKE_FFP', cmc.optPauseLabel),
      ], cmcChoice => ({ ...action, decision: { ...d, cmcChoice } }));
      vary('times', t('采样时间', 'Sampling times'), d.clinOpsChoice, [
        option('D_OPTIMAL_ACTUAL_TIME', t('记录实际时刻', 'Actual times')),
        option('ALLOW_NOMINAL_TIME', t('填写计划时刻', 'Nominal times')),
        option('REFUSE_KEEP_STRICT', t('严格限时', 'Strict windows')),
      ], clinOpsChoice => ({ ...action, decision: { ...d, clinOpsChoice } }));
      vary('crisis', t('额外事件', 'Additional event'), d.extraChoice, [
        option('STRATEGIC_QUANT', extra.optBest), option('COMPROMISE_PASSIVE', extra.optMid),
        option('IGNORE_PUSH_THROUGH', extra.optBad),
      ], extraChoice => ({ ...action, decision: { ...d, extraChoice } }));
      if (action.portfolio) vary('resources', t('资源', 'Resources'), action.portfolio, [
        option('QUANT_MIDD_SHARE', t('共享建模资源', 'Share modeling resources')),
        option('HOARD_FOR_LEAD', t('主项目优先', 'Prioritize the lead')),
        option('SPLIT_EVENLY_DELAY_BOTH', t('平均分配', 'Even split')),
      ], portfolio => ({ ...action, portfolio }));
      break;
    }
    case 5: {
      const d = action.decision;
      vary('arm', t('方案', 'Regimen'), d.selectedTier, [
        option('LOW', t('低剂量', 'Low')), option('MID', t('中剂量', 'Mid')),
        option('HIGH', t('高剂量', 'High')), option('MODIFIED', t('调整方案', 'Modified')),
      ], selectedTier => ({ ...action, decision: { ...d, selectedTier } }));
      vary('design', t('试验设计', 'Trial design'), d.optimusDesign, [
        option('RANDOMIZED_2_DOSE_SEAMLESS', t('双剂量无缝设计', 'Seamless two-dose study')),
        option('SINGLE_ARM_MTD', t('单臂', 'Single arm')),
        option('STANDALONE_3_DOSE', t('独立三剂量试验', 'Separate three-dose study')),
      ], optimusDesign => ({ ...action, decision: { ...d, optimusDesign } }));
      break;
    }
    case 6: {
      const d = action.decision;
      const choices = getStage6ModalityPillarCopy(asset, language);
      vary('ddi', t('相互作用', 'Interactions'), d.ddiStrategy, choices.ddiOptions,
        ddiStrategy => ({ ...action, decision: { ...d, ddiStrategy } }));
      vary('ecg', t('心脏安全性', 'Cardiac safety'), d.qtcStrategy, choices.qtcOptions,
        qtcStrategy => ({ ...action, decision: { ...d, qtcStrategy } }));
      vary('renal', t('肾功能', 'Renal impairment'), d.renalStrategy, [
        option('UNBOUND_RENAL_POPPK', t('评估游离暴露', 'Assess unbound exposure')),
        option('EXCLUDE_MOD_SEVERE_RI', t('排除中重度患者', 'Exclude moderate and severe impairment')),
      ], renalStrategy => ({ ...action, decision: { ...d, renalStrategy } }));
      vary('hepatic', t('肝功能', 'Hepatic impairment'), d.hepaticStrategy, [
        option('UNBOUND_HEPATIC_2026', t('游离暴露', 'Unbound exposure')),
        option('TOTAL_EXPOSURE_ONLY', t('仅总暴露', 'Total exposure only')),
      ], hepaticStrategy => ({ ...action, decision: { ...d, hepaticStrategy } }));
      vary('ped', t('儿科', 'Pediatrics'), d.pediatricStrategy, [
        option('ICH_E11A_ALLOMETRY_IPSP', t('提前规划外推', 'Plan extrapolation early')),
        option('DEFER_PEDIATRIC_LATE', t('推迟计划', 'Defer planning')),
      ], pediatricStrategy => ({ ...action, decision: { ...d, pediatricStrategy } }));
      vary('mrct', t('多区域试验', 'Multiregional trial'), d.mrctStrategy, [
        option('ICH_E17_UNIFIED_PGX', t('统一方案并评估 PGx', 'Common protocol with PGx')),
        option('REGIONAL_SPLIT_DOSE', t('分地区选剂量', 'Region-specific dosing')),
      ], mrctStrategy => ({ ...action, decision: { ...d, mrctStrategy } }));
      break;
    }
    case 7: {
      const questions = { IR_OCP_POPPK: 'PopPK', IR_OCE_DOSE: t('剂量论证', 'Dose rationale'), IR_LABEL_NEGOTIATION: t('说明书协商', 'Label negotiation') };
      for (const key of Object.keys(questions) as (keyof typeof questions)[]) {
        vary(key, questions[key], action.responses[key], [
          option('STRONG_QUANT', t('定量答复', 'Quantitative response')),
          option('CONCEDE_PMR', t('接受上市后要求', 'Accept PMR')),
          option('WEAK_DEFENSE', t('定性答复', 'Qualitative response')),
        ], v => ({ ...action, responses: { ...action.responses, [key]: v } }));
      }
      const sections = { USPI_SEC2_DOSAGE: 2, USPI_SEC7_DDI: 7, USPI_SEC8_ORGAN: 8 };
      for (const key of Object.keys(sections) as (keyof typeof sections)[]) {
        vary(key, `USPI ` + sections[key], action.uspi[key], [
          option('APPROVE_AS_WRITTEN', t('保留', 'Keep wording')),
          option('REDLINE_FIX_ERROR', t('修订', 'Revise')),
        ], v => ({ ...action, uspi: { ...action.uspi, [key]: v } }));
      }
    }
  }
  return list;
}

// Replay both branches with identical scenario and downstream decision codes.
// Recompute derived evidence, including any changed questions and label clauses.
export function comparePlans(config: CampaignConfig, actions: CampaignAction[], current: CampaignAction,
  alternative: CampaignAction, language: Language) {
  if (current.stage !== alternative.stage) throw new Error('The stages must match.');
  const locked = actions.some(a => a.stage === current.stage);
  const baseline = locked ? actions : [...actions, current];
  const edited = baseline.map(a => a.stage === current.stage ? alternative : a);
  return { locked, before: runCampaign(config, baseline, language), after: runCampaign(config, edited, language) };
}

// Independent planning assumptions never enter the campaign record.
export function doseSlope(asset: CampaignAsset, count: number) {
  if (!Number.isInteger(count) || count < 2 || count > asset.sadMadData.points.length) {
    throw new RangeError('Choose at least two available dose levels.');
  }
  const points = asset.sadMadData.points.slice(0, count);
  const xs = points.map(p => Math.log(p.aucLinearExpected / 100));
  const ys = points.map(p => Math.log(p.aucObserved));
  const mean = (a: number[]) => a.reduce((sum, v) => sum + v, 0) / a.length;
  const xBar = mean(xs);
  const yBar = mean(ys);
  return xs.reduce((s, x, i) => s + (x - xBar) * (ys[i] - yBar), 0) /
    xs.reduce((s, x) => s + (x - xBar) ** 2, 0);
}
export const cohortDays = (n: number, review: number, assay: number, sampleDay = 0) => {
  if (!Number.isFinite(sampleDay) || sampleDay < 0 || sampleDay > review) {
    throw new RangeError('Samples must be available within the observation window.');
  }
  return { serial: n * (review + assay), parallel: n * Math.max(review, sampleDay + assay) };
};
export const blqThreshold = (n: number) => Math.ceil(n * STAGE3_RULES.blqPct / 100);
export const supplyGap = (weeks: number, bridge: number, release: number) => Math.max(0, bridge + release - weeks);
export const accrualMonths = (n: number, sites: number, monthly: number) => Math.ceil(n / (sites * monthly));
export const unboundRatio = (aucRatio: number, fuRef: number, fuTest: number) => aucRatio * fuTest / fuRef;
export const responseHours = (a: number, b: number, qc: number) => Math.max(a, b) + qc;

export function displayPct(pct: number | null): string {
  if (pct == null || !Number.isFinite(pct)) return '—';
  const rounded = Number(pct.toFixed(2));
  // Keep just-missed targets distinguishable from exact equality.
  for (const edge of [PHASE3_RULES.targetPct, PHASE3_RULES.comparatorPct]) {
    if (rounded === edge && pct !== edge) return `${pct < edge ? '<' : '>'}${edge}%`;
  }
  return `${rounded}%`;
}
