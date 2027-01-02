import { pick, type Language } from '../i18n';
// ============================================================================
// Quantitative Drug Development Campaign Simulator Engine v4.0 ("因果叠加 · PMx 诊断 · USPI 标审 · 组合博弈")
// 9 Market-Competitor Archetypes (All 7 Modalities + Non-Oncology)
// 8 Full Lifecycle Stages · Mutually Cross-Consistent Ground-Truth Physics Core
// True Cross-Stage Compounding Evidence & Causal Inference State (Stage 1 -> 8)
// Stage 3 uses teaching proxies for diagnostics. It does not fit a NONMEM model.
// Stage 5 uses a normal approximation and a finite grid of total sample sizes.
// Stage 7B Interactive USPI Section 2/7/8.6-8.7 Redline Audit · Dual-Asset Portfolio Mode · JSON Replay Export
// ============================================================================

export type CampaignArchetypeId =
  | 'ORAL_KINASE'
  | 'TOPO1_ADC'
  | 'CD3_TCE'
  | 'ORAL_PROTAC'
  | 'ALPHA_RLT'
  | 'AUTOIMMUNE_MAB'
  | 'GALNAC_SIRNA'
  | 'CNS_BBB_MAB'
  | 'ANTIMICROBIAL_PKPD';

export type CampaignDifficulty = 'STANDARD' | 'PRINCIPAL_HARDCORE';

export type CampaignStartStage =
  | 'STAGE_1_FIH'
  | 'STAGE_3_POPPK_LAB'
  | 'STAGE_5_OPTIMUS_FILING';

// The HUD shows the full project. Efficiency compares only the stages played.
export const CAMPAIGN_STARTS = {
  STAGE_1_FIH: { first: 1, months: 0, budget: 0, remainingMonths: 52, remainingBudget: 52 },
  STAGE_3_POPPK_LAB: { first: 3, months: 18.5, budget: 9, remainingMonths: 39, remainingBudget: 43 },
  STAGE_5_OPTIMUS_FILING: { first: 5, months: 26, budget: 14.5, remainingMonths: 27, remainingBudget: 38 },
} as const satisfies Record<CampaignStartStage, object>;

export type CohortConfounderCause =
  | 'FORMULATION_SHIFT'
  | 'FOOD_EFFECT_FED'
  | 'METABOLIC_OR_ADA_CL_SHIFT'
  | 'BIOANALYTICAL_ASSAY_DRIFT'
  | 'WEIGHT_OR_RENAL_CL_SHIFT'
  | 'NONLINEAR_SAT_OR_TMDD';

export interface SeededRng {
  next: () => number;
  randn: () => number;
  range: (min: number, max: number) => number;
  pick: <T>(arr: readonly T[]) => T;
}

export function createSeededRng(seed: number): SeededRng {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const randn = () => {
    const u1 = Math.max(next(), 1e-12);
    const u2 = next();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
  const range = (min: number, max: number) => min + (max - min) * next();
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)];
  return { next, randn, range, pick };
}

export interface ArchetypeMeta {
  id: CampaignArchetypeId;
  titleZh: string;
  competitor: string;
  modality: string;
  ta: string;
  summaryZh: string;
}

export const campaignArchetypes = (language: Language): ArchetypeMeta[] => [
  {
    id: 'ORAL_KINASE',
    titleZh: pick(language, '下一代口服激酶抑制剂（BCS II 弱碱）', 'Next-generation oral kinase inhibitor (BCS II weak base)'),
    competitor: pick(language, '对标 Lumakras / Tagrisso', 'Comparators include Lumakras and Tagrisso'),
    modality: 'Small Molecule',
    ta: 'Oncology',
    summaryZh: pick(language, '高 CYP3A4 fm、FFP→商业片 F_rel 漂移、正食物效应与 Project Optimus 吸收饱和博弈。', 'High CYP3A4 fm, shifts in relative bioavailability from FFP to commercial tablets, a positive food effect, and saturable absorption in Project Optimus dose selection.'),
  },
  {
    id: 'TOPO1_ADC',
    titleZh: pick(language, '下一代 Topo-I 载荷 ADC（DAR 8）', 'Next-generation topoisomerase I ADC (DAR 8)'),
    competitor: pick(language, '对标 Enhertu / Trodelvy', 'Comparators include Enhertu and Trodelvy'),
    modality: 'ADC',
    ta: 'Oncology',
    summaryZh: pick(language, '三分析物耦合 PK、游离载荷 UGT1A1/CYP3A 清除差异、ILD 安全窗与 Process B 桥接。', 'Linked PK for three analytes, UGT1A1/CYP3A differences in free payload clearance, the safety margin for ILD, and bridging to Process B.'),
  },
  {
    id: 'CD3_TCE',
    titleZh: pick(language, '下一代 CD3 双抗 TCE（T 细胞衔接器）', 'Next-generation CD3 bispecific T-cell engager'),
    competitor: pick(language, '对标 Imdelltra / Tecvayli', 'Comparators include Imdelltra and Tecvayli'),
    modality: 'BsAb / TCE',
    ta: 'Oncology',
    summaryZh: pick(language, '人/猴 CD3 亲和力差 20×+ 引发 NOAEL vs MABEL 鸿沟、Cycle 1 CRS 阶梯削峰与 SC 切换。', 'A >20-fold human–monkey difference in CD3 affinity separates NOAEL and MABEL estimates. Explore step-up dosing to reduce cycle 1 CRS and a switch to SC dosing.'),
  },
  {
    id: 'ORAL_PROTAC',
    titleZh: pick(language, '口服异双功能 PROTAC 蛋白降解剂（bRo5）', 'Oral heterobifunctional PROTAC degrader (bRo5)'),
    competitor: pick(language, '对标 Vepdegestrant (ARV-471)', 'Compare with vepdegestrant (ARV-471)'),
    modality: 'Small Molecule',
    ta: 'Oncology',
    summaryZh: pick(language, 'MW ~750 Da 超低溶解度、高剂量三元钩状自抑制（Hook Effect）、慢蛋白周转与 MIST 裂解代谢物！', 'Very low solubility at ~750 Da, the ternary-complex hook effect at high doses, slow protein turnover, and assessment of a cleavage metabolite under MIST.'),
  },
  {
    id: 'ALPHA_RLT',
    titleZh: pick(language, '靶向 α 核药（Ac-225 配体疗法）', 'Targeted alpha therapy (Ac-225 ligand)'),
    competitor: pick(language, '对标 Pluvicto 下一代 α 核药', 'Alpha therapy compared with Pluvicto'),
    modality: 'Radiopharmaceutical',
    ta: 'Oncology',
    summaryZh: pick(language, '高 LET α 射线 RBE=5、100–200 keV 反冲子体（Bi-213）肾脏重分布、重度口干与肾损剂量学。', 'High-LET alpha radiation with assumed RBE 5, renal redistribution of daughters such as Bi-213 after 100–200 keV recoil, severe xerostomia, and renal dosimetry.'),
  },
  {
    id: 'AUTOIMMUNE_MAB',
    titleZh: pick(language, '自免长效单抗（TMDD + 儿科分段外推）', 'Long-acting antibody for autoimmunity (TMDD and pediatric weight tiers)'),
    competitor: pick(language, '对标 Dupixent / Skyrizi', 'Comparators include Dupixent and Skyrizi'),
    modality: 'mAb',
    ta: 'Immunology',
    summaryZh: pick(language, '低剂量 TMDD 非线性清除、高滴度 NAb 药效衰减、SC 预充笔与 ICH E11A 儿科暴露匹配。', 'Nonlinear clearance from TMDD at low doses, loss of effect with high-titer NAbs, SC prefilled pens, and ICH E11A pediatric exposure matching.'),
  },
  {
    id: 'GALNAC_SIRNA',
    titleZh: pick(language, '肝靶向 GalNAc-siRNA（Q6M 超长效）', 'Liver-targeted GalNAc-siRNA (every 6 months)'),
    competitor: pick(language, '对标 Leqvio (Inclisiran)', 'Compare with Leqvio (inclisiran)'),
    modality: 'Oligonucleotide',
    ta: 'Cardiometabolic',
    summaryZh: pick(language, '9 小时血浆清零 vs 半年肝内 RISC 催化解耦、M3 负荷加强针、肝损 ASGPR 摄取与 FDA 2024 指南。', 'A 9-hour plasma half-life with months of hepatic RISC activity, a month 3 loading dose, ASGPR uptake in hepatic impairment, and 2024 FDA guidance.'),
  },
  {
    id: 'CNS_BBB_MAB',
    titleZh: pick(language, 'CNS 抗 Aβ 神经退行单抗（ARIA-E 管控）', 'Anti-Aβ antibody for neurodegeneration (ARIA-E risk)'),
    competitor: pick(language, '对标 Leqembi / Kisunla', 'Comparators include Leqembi and Kisunla'),
    modality: 'mAb',
    ta: 'CNS',
    summaryZh: pick(language, '血脑屏障 CSF/血浆比 ~0.2%、Cmax 驱动 APOE ε4 纯合子 ARIA-E 水肿与 IV→SC 削峰桥接！', 'A CSF/plasma ratio near 0.2%, modeled Cmax-related ARIA-E in APOE ε4 homozygotes, and IV-to-SC bridging to lower peak exposure.'),
  },
  {
    id: 'ANTIMICROBIAL_PKPD',
    titleZh: pick(language, '耐药菌 β-内酰胺/抑制剂复方（重症 ICU）', 'β-lactam/inhibitor combination for resistant infections in the ICU'),
    competitor: pick(language, '对标 Avycaz / Fetroja', 'Comparators include Avycaz and Fetroja'),
    modality: 'Small Molecule',
    ta: 'Infectious Disease',
    summaryZh: pick(language, '蒙特卡洛 %fT>MIC 达标概率（PTA ≥90%）、重症 ICU 肾功能亢进（ARC）与延长输注定标！', 'Monte Carlo estimates of %fT>MIC target attainment (PTA ≥90%), augmented renal clearance (ARC) in the ICU, and extended infusion design.'),
  },
];

export const ARCHETYPE_CATALOG = campaignArchetypes('zh');

export interface PreclinicalSpeciesPk {
  species: 'Mouse' | 'Rat' | 'Dog' | 'Cynomolgus Monkey';
  bw_kg: number;
  cl_mLMinKg: number;
  cl_Lhr: number;
  vss_Lkg: number;
  vss_L: number;
  tHalf_hr: number;
  bioavailabilityPct: number;
  fuPlasma: number;
}

interface ToxFinding {
  species: string;
  findingZh: string;
  classification: 'NOAEL' | 'LOAEL' | 'HNSTD' | 'STD10' | 'TOXIC';
}

export type GlpToxRow = ToxFinding & ({
  kind: 'mass';
  dose_mgKg: number;
  exposureMultiplier: number;
  aucInfinity_ugHrMl: number;
  unboundAuc_ugHrMl: number;
} | {
  kind: 'dosimetry';
  activity_kBqKg: number;
  kidney_GyRbe: number;
  redMarrow_GyRbe: number;
  salivary_GyRbe: number;
});

// Illustrative rat organ absorbed doses in Gy per (kBq/kg) for this exercise only.
export const RAT_ALPHA_DOSIMETRY = { kidney: 0.03, redMarrow: 0.002, salivary: 0.05, rbe: 5 } as const;

export interface CmcBiopharmProfile {
  bcsOrModalityClass: string;
  pH12Solubility_ugMl: number;
  pH68Solubility_ugMl: number;
  ffpStockWeeksLeft: number;
  trueTabletFrelVsFfp: number;
  trueLowFatFoodMult: number;
  trueHighFatFoodMult: number;
  cmcAlertSummaryZh: string;
}

export interface TrueDrugPhysics {
  seed: number;
  difficulty: CampaignDifficulty;
  archetype: CampaignArchetypeId;
  codeName: string;
  competitorBenchmark: string;
  modalityLabel: string;
  taLabel: string;
  route: 'PO' | 'IV' | 'SC';
  humanCl_Lhr: number;
  humanV_L: number;
  humanKa_perHr: number;
  humanF_ffp: number;
  humanFu: number;
  allometricExponentTrue: number;
  // Nonlinearity exponent in SAD/MAD: <0.85 absorption saturation, ~1.0 linear, >1.18 TMDD
  dosePropBetaTrue: number;
  // Mechanistic efficacy/safety parameters
  referenceDose: number; // mg or MBq per administration, never a daily total
  referenceExposure: number; // single dose F·D/CL in mg·h/L or MBq·h/L
  exposureUnit: 'mg·h/L' | 'MBq·h/L';
  fmMajorPathway: number; // CYP3A/UGT1A1 fm (0 for pure mAb/siRNA/renal abx)
  feRenal: number; // Renal unchanged excretion fraction
  hergMarginRatio: number;
  humanVsCynoAffinityRatio: number;
  doseUnit: string;
  noaelMrsd_mg: number;
  hnstdOrStd10_mg: number;
  mabel_mg: number;
  trueOptimalDose_mg: number;
  // 4 candidate regimens: [LOW, MID_OPTIMAL, HIGH_MTD, MODIFIED_SCHEDULE]
  candidateDoses_mg: [number, number, number, number];
  modifiedScheduleLabel: string;
  // Stage 3 PopPK Lab: TWO independent hidden confounders across Cohort B and Cohort C!
  cohortBConfounder: CohortConfounderCause;
  cohortBMagnitude: number;
  cohortCConfounder: CohortConfounderCause;
  cohortCMagnitude: number;
  // Stage 2 Early-Phase Shock Event ID
  stage2EventId: Stage2ShockEventId;
  // Stage 4 Third Operational Escalation ID
  stage4ExtraCrisisId: Stage4ExtraCrisisId;
}

export type Stage2ShockEventId =
  | 'MIST_METABOLITE_ALERT'
  | 'BIOANALYTICAL_ISR_FAIL'
  | 'PPI_GASTRIC_PH_CRASH'
  | 'EARLY_HIGH_TITER_ADA'
  | 'EX_VIVO_LINKER_DRIFT'
  | 'ICU_ARC_UNDEREXPOSURE';

export type Stage4ExtraCrisisId =
  | 'ADA_DRUG_TOLERANCE_BLINDSPOT'
  | 'MRCT_REGIONAL_IMBALANCE'
  | 'COMMERCIAL_Q6W_SC_PRESSURE'
  | 'LATE_CYCLE_TOLERABILITY_PUSHBACK';

export interface SadMadDosePoint {
  doseLabel: string;
  doseVal: number;
  aucObserved: number;
  aucLinearExpected: number;
  cmaxObserved: number;
  doseNormAuc: number;
}

export interface CohortPkObservation {
  id: number;
  subjectId: string;
  cohort: 'Cohort A (Base Ph1)' | 'Cohort B (New Ph1b)' | 'Cohort C (Global/Special)';
  bodyWeight_kg: number;
  time_hr: number;
  dv_ngMl: number;
  predBase_ngMl: number;
  cwresBase: number;
  blq: boolean;
}

export interface CohortDiagnosticClue {
  metric: string;
  cohortA: string;
  cohortB: string;
  cohortC: string;
  flaggedB: boolean;
  flaggedC: boolean;
}

export interface CampaignAsset {
  archiveMode?: 'verify' | 'replay' | '5.1.0';
  physics: TrueDrugPhysics;
  preclinicalPk: PreclinicalSpeciesPk[];
  allometricPrediction: {
    predictedHumanCl_Lhr: number;
    exponent: number;
    rSquared: number;
    plotPoints: Array<{ species: string; logBw: number; logCl: number; bw_kg: number; cl_Lhr: number }>;
  };
  glpToxTable: GlpToxRow[];
  cmcProfile: CmcBiopharmProfile;
  sadMadData: {
    points: SadMadDosePoint[];
    scenarioBeta: number;
    interpretationZh: string;
  };
  cohortObservations: CohortPkObservation[];
  cohortClues: CohortDiagnosticClue[];
  baseDiagnostics: {
    cohortAMeanCwres: number;
    cohortBMeanCwres: number;
    cohortCMeanCwres: number;
    baseOfv: number;
    baseOmegaClPct: number;
    baseRmsePct: number;
  };
}

// ============================================================================
// 1. Mutually Cross-Consistent 9-Archetype Asset Generator
// ============================================================================

// Exact one-compartment response to a single extravascular dose, per unit
// of F·D/V. Use the slower exponent and expm1 to retain precision near ka = k.
// No division by zero, sign reversal in flip-flop kinetics, or arbitrary rate floor.
export function absorbedFractionAt(t: number, ka: number, k: number) {
  const gap = Math.abs(ka - k);
  const integral = gap === 0 ? t : -Math.expm1(-gap * t) / gap;
  return ka * Math.exp(-Math.min(ka, k) * t) * integral;
}

export function campaignDoseBasis(dose: number, unit: string, weightKg = 70) {
  if (unit === 'mg/kg') return dose * weightKg;
  if (unit === 'g' || unit === 'g Q8H') return dose * 1000;
  if (unit === 'mg' || unit === 'MBq') return dose;
  throw new RangeError('Unknown campaign dose unit');
}

function isV50Archive(mode: CampaignAsset['archiveMode']) {
  return mode === 'verify' || mode === 'replay';
}

const COHORT_SD = { logCl: 0.22, logV: 0.16, proportional: 0.11 } as const;

// E = −∂ln C / ∂ln CL, evaluated before the concentration floor. For first-order
// absorption, the series avoids cancellation when ka ≈ k, including flip-flop PK.
export function clearanceSensitivity(t: number, k: number, ka: number) {
  if (ka === 0) return k * t; // IV bolus
  const x = (ka - k) * t;
  const fraction = Math.abs(x) < 1e-3
    ? 0.5 + x / 12 - x ** 3 / 720
    : -1 / Math.expm1(-x) - 1 / x;
  return k * t * fraction;
}

function stage3Diagnostic(
  observed: number, predicted: number, t: number, k: number, ka: number, archive: CampaignAsset['archiveMode']
) {
  if (archive) {
    const sd = isV50Archive(archive) ? predicted * 0.28 : Math.max(predicted * 0.28, 1);
    return { sd, residual: (observed - predicted) / Math.max(sd, 1) };
  }
  // First-order propagation of independent log CL, log V and proportional
  // errors. A fixed relative SD misses the growing variability in the tail.
  const e = clearanceSensitivity(t, k, ka);
  const sd = Math.max(1 / predicted, Math.hypot(
    COHORT_SD.proportional, COHORT_SD.logCl * e, COHORT_SD.logV * (e - 1)
  ));
  // Compare the same log observations. The Jacobian 2 Σ ln(DV) is common
  // to both objectives and cancels in their difference.
  return { sd, residual: Math.log(observed / predicted) / sd };
}

// The data generator and the interactive predictions use the same single-dose
// model. Omit random effects for typical predictions. Only 5.0 reports use the
// original absorption approximation and fixed 70 kg dose for mg/kg regimens.
function cohortConcentration(p: TrueDrugPhysics, t: number, {
  weightRatio = 1, cause, magnitude = 1, etaCl = 0, etaV = 0, legacyPk = false,
}: {
  weightRatio?: number; cause?: CohortConfounderCause; magnitude?: number;
  etaCl?: number; etaV?: number; legacyPk?: boolean;
}) {
  let cl = p.humanCl_Lhr * weightRatio ** 0.75 * Math.exp(etaCl);
  const v = p.humanV_L * weightRatio * Math.exp(etaV);
  let input = !legacyPk && p.doseUnit === 'mg/kg' ? weightRatio : 1;
  let assay = 1;
  if (cause === 'FORMULATION_SHIFT' || cause === 'FOOD_EFFECT_FED') input *= magnitude;
  else if (cause === 'BIOANALYTICAL_ASSAY_DRIFT') assay = magnitude;
  else if (cause) cl /= magnitude;

  const k = cl / v;
  let concentration: number;
  // Convert mg/L to ng/mL or MBq/L to Bq/mL before applying the assay bias.
  if (p.route === 'IV') {
    concentration = ((p.referenceDose * input) / v) * Math.exp(-k * t) * 1000;
  } else if (legacyPk) {
    const ka = Math.max(p.humanKa_perHr, 0.015);
    const denom = Math.max(Math.abs(ka - k), 0.005);
    concentration = ((p.referenceDose * p.humanF_ffp * input * ka) / (v * denom)) *
      (Math.exp(-k * t) - Math.exp(-ka * t)) * 1000;
  } else {
    const initial = (p.referenceDose / v) * p.humanF_ffp * input;
    concentration = 1000 * initial * absorbedFractionAt(t, p.humanKa_perHr, k);
  }
  return { concentration: Math.max(1, concentration) * assay, k };
}

export function generateCampaignAsset(
  archetype: CampaignArchetypeId,
  seed: number,
  difficulty: CampaignDifficulty = 'STANDARD',
  language: Language = 'zh',
  archiveMode?: CampaignAsset['archiveMode']
): CampaignAsset {
  const rng = createSeededRng(seed);
  const legacyPk = isV50Archive(archiveMode);
  const suffix = String(100 + Math.floor(rng.next() * 899));
  const catalog = campaignArchetypes(language);
  const meta = catalog.find((a) => a.id === archetype) ?? catalog[0];

  // Configure realistic domain physics per archetype
  let route: TrueDrugPhysics['route'] = 'PO';
  let humanCl = 24;
  let humanV = 240;
  let humanKa = 0.9;
  let humanF = 0.48;
  let humanFu = 0.04;
  let dosePropBeta = 0.88;
  let fmMajor = 0.72;
  let feRenal = 0.08;
  let hergMargin = 28;
  let affinityGap = 1.0;
  let doseUnit = 'mg';
  let optimalDose = 200;
  let candidateDoses: [number, number, number, number] = [100, 200, 320, 240];
  let modSchedLabel = pick(language, '240 mg 间歇 2w-on/1w-off', '240 mg intermittently, 2 weeks on and 1 week off');
  let stage2Event: Stage2ShockEventId = 'PPI_GASTRIC_PH_CRASH';
  let stage4Extra: Stage4ExtraCrisisId = 'LATE_CYCLE_TOLERABILITY_PUSHBACK';
  let causePoolB: CohortConfounderCause[] = ['FORMULATION_SHIFT', 'FOOD_EFFECT_FED', 'BIOANALYTICAL_ASSAY_DRIFT'];
  let causePoolC: CohortConfounderCause[] = ['METABOLIC_OR_ADA_CL_SHIFT', 'WEIGHT_OR_RENAL_CL_SHIFT'];

  switch (archetype) {
    case 'ORAL_KINASE': {
      route = 'PO';
      humanCl = Number(rng.range(18, 36).toFixed(1));
      humanV = Number(rng.range(180, 340).toFixed(0));
      humanKa = Number(rng.range(0.7, 1.3).toFixed(2));
      humanF = Number(rng.range(0.38, 0.56).toFixed(2));
      humanFu = Number(rng.range(0.025, 0.065).toFixed(3));
      dosePropBeta = Number(rng.range(0.70, 0.84).toFixed(2)); // Solubility-limited saturation!
      fmMajor = Number(rng.range(0.62, 0.86).toFixed(2));
      feRenal = Number(rng.range(0.04, 0.14).toFixed(2));
      hergMargin = Number(rng.range(16, 42).toFixed(1));
      optimalDose = Math.round(rng.range(180, 280) / 20) * 20;
      candidateDoses = [
        Math.round((optimalDose * 0.5) / 20) * 20,
        optimalDose,
        Math.round((optimalDose * 1.65) / 20) * 20,
        Math.round((optimalDose * 1.2) / 20) * 20,
      ];
      modSchedLabel = (language === 'en' ? `${candidateDoses[3]} mg QD (5 days on, 2 days off)` : `${candidateDoses[3]} mg QD (5d-on/2d-off 间歇)`);
      stage2Event = rng.pick(['PPI_GASTRIC_PH_CRASH', 'BIOANALYTICAL_ISR_FAIL']);
      stage4Extra = rng.pick(['LATE_CYCLE_TOLERABILITY_PUSHBACK', 'MRCT_REGIONAL_IMBALANCE']);
      break;
    }
    case 'TOPO1_ADC': {
      route = 'IV';
      humanCl = Number(rng.range(0.016, 0.028).toFixed(4));
      humanV = Number(rng.range(3.6, 5.2).toFixed(2));
      humanKa = 0;
      humanF = 1.0;
      humanFu = Number(rng.range(0.08, 0.16).toFixed(3));
      dosePropBeta = Number(rng.range(0.95, 1.06).toFixed(2));
      fmMajor = Number(rng.range(0.58, 0.82).toFixed(2)); // Payload CYP3A/UGT1A1
      // Treat metabolism and renal loss as disjoint fractions of payload
      // clearance. Retain the original draw only for archived reviews.
      feRenal = Number(rng.range(0.15, legacyPk ? 0.30 : Math.min(0.30, 1 - fmMajor)).toFixed(2));
      hergMargin = Number(rng.range(35, 65).toFixed(1));
      doseUnit = 'mg/kg';
      optimalDose = Number((Math.round(rng.range(4.8, 6.4) * 2) / 2).toFixed(1));
      candidateDoses = [
        Number((optimalDose * 0.6).toFixed(1)),
        optimalDose,
        Number((optimalDose * 1.45).toFixed(1)),
        Number((optimalDose * 1.15).toFixed(1)),
      ];
      modSchedLabel = archiveMode === 'verify'
        ? (language === 'en' ? `${candidateDoses[3]} mg/kg Q4W (longer interval to limit pulmonary toxicity)` : `${candidateDoses[3]} mg/kg Q4W (延长间隔减肺毒)`)
        : pick(language, `${candidateDoses[3]} mg/kg，每 4 周一次`, `${candidateDoses[3]} mg/kg every 4 weeks`);
      stage2Event = rng.pick(['EX_VIVO_LINKER_DRIFT', 'BIOANALYTICAL_ISR_FAIL']);
      stage4Extra = rng.pick(['MRCT_REGIONAL_IMBALANCE', 'LATE_CYCLE_TOLERABILITY_PUSHBACK']);
      causePoolB = ['FORMULATION_SHIFT', 'BIOANALYTICAL_ASSAY_DRIFT'];
      causePoolC = ['METABOLIC_OR_ADA_CL_SHIFT', 'WEIGHT_OR_RENAL_CL_SHIFT'];
      break;
    }
    case 'CD3_TCE': {
      route = 'IV';
      humanCl = Number(rng.range(0.022, 0.042).toFixed(4));
      humanV = Number(rng.range(4.0, 5.8).toFixed(2));
      humanKa = 0;
      humanF = 1.0;
      humanFu = 1.0;
      dosePropBeta = Number(rng.range(1.18, 1.35).toFixed(2)); // TMDD super-proportionality!
      fmMajor = 0.0;
      feRenal = 0.0;
      hergMargin = 100;
      affinityGap = Number(rng.range(18, 34).toFixed(1));
      optimalDose = Math.round(rng.range(10, 24) / 2) * 2;
      candidateDoses = [
        Math.max(2, Math.round((optimalDose * 0.4) / 2) * 2),
        optimalDose,
        Math.round((optimalDose * 2.0) / 2) * 2,
        optimalDose,
      ];
      modSchedLabel = archiveMode === 'verify'
        ? `1→4→${optimalDose} mg Step-Up + Q2W→Q4W`
        : pick(language, `1 → 4 → ${optimalDose} mg 阶梯给药，间隔从 2 周延长至 4 周`,
          `1 → 4 → ${optimalDose} mg step-up dosing, then every 2 weeks followed by every 4 weeks`);
      stage2Event = 'EARLY_HIGH_TITER_ADA';
      stage4Extra = rng.pick(['ADA_DRUG_TOLERANCE_BLINDSPOT', 'COMMERCIAL_Q6W_SC_PRESSURE']);
      causePoolB = ['FORMULATION_SHIFT', 'BIOANALYTICAL_ASSAY_DRIFT'];
      causePoolC = ['METABOLIC_OR_ADA_CL_SHIFT', 'NONLINEAR_SAT_OR_TMDD'];
      break;
    }
    case 'ORAL_PROTAC': {
      route = 'PO';
      humanCl = Number(rng.range(14, 28).toFixed(1));
      humanV = Number(rng.range(240, 380).toFixed(0));
      humanKa = Number(rng.range(0.45, 0.85).toFixed(2));
      humanF = Number(rng.range(0.25, 0.42).toFixed(2));
      humanFu = Number(rng.range(0.015, 0.045).toFixed(3));
      dosePropBeta = Number(rng.range(0.65, 0.80).toFixed(2)); // bRo5 poor solubility
      fmMajor = Number(rng.range(0.68, 0.88).toFixed(2));
      feRenal = 0.03;
      hergMargin = Number(rng.range(26, 55).toFixed(1));
      optimalDose = Math.round(rng.range(160, 240) / 20) * 20;
      candidateDoses = [
        Math.round((optimalDose * 0.45) / 20) * 20,
        optimalDose,
        Math.round((optimalDose * 2.5) / 20) * 20, // High dose hits Hook Zone!
        optimalDose,
      ];
      modSchedLabel = archiveMode === 'verify'
        ? (language === 'en' ? `${optimalDose} mg QD with food (avoid the hook region)` : `${optimalDose} mg QD 随餐 (避开钩状区)`)
        : pick(language, `${optimalDose} mg 每日一次，随餐（食物效应待验证）`, `${optimalDose} mg once daily with food (food effect to be verified)`);
      stage2Event = 'MIST_METABOLITE_ALERT';
      stage4Extra = 'LATE_CYCLE_TOLERABILITY_PUSHBACK';
      causePoolB = ['FOOD_EFFECT_FED', 'FORMULATION_SHIFT'];
      causePoolC = ['METABOLIC_OR_ADA_CL_SHIFT', 'BIOANALYTICAL_ASSAY_DRIFT'];
      break;
    }
    case 'ALPHA_RLT': {
      route = 'IV';
      humanCl = Number(rng.range(3.2, 5.6).toFixed(2));
      humanV = Number(rng.range(16, 26).toFixed(1));
      humanKa = 0;
      humanF = 1.0;
      humanFu = 0.45;
      dosePropBeta = Number(rng.range(0.96, 1.04).toFixed(2));
      fmMajor = 0.05;
      feRenal = Number(rng.range(0.75, 0.90).toFixed(2)); // Dominantly renal!
      hergMargin = 100;
      doseUnit = 'MBq';
      optimalDose = Number((Math.round(rng.range(6.5, 8.5) * 2) / 2).toFixed(1));
      candidateDoses = [
        Number((optimalDose * 0.55).toFixed(1)),
        optimalDose,
        Number((optimalDose * 1.55).toFixed(1)),
        optimalDose,
      ];
      modSchedLabel = archiveMode === 'verify'
        ? (language === 'en' ? `${optimalDose} MBq Q8W ×4 with a renal dosimetry ceiling of 23 Sv` : `${optimalDose} MBq Q8W ×4 + 肾脏剂量学封顶 23 Sv`)
        : pick(language, `${optimalDose} MBq，每 8 周一次，共 4 次，另评估肾脏吸收剂量`,
          `${optimalDose} MBq every 8 weeks for 4 doses with separate renal dosimetry`);
      stage2Event = 'BIOANALYTICAL_ISR_FAIL';
      stage4Extra = 'LATE_CYCLE_TOLERABILITY_PUSHBACK';
      causePoolB = ['BIOANALYTICAL_ASSAY_DRIFT', 'FORMULATION_SHIFT'];
      causePoolC = ['WEIGHT_OR_RENAL_CL_SHIFT'];
      break;
    }
    case 'AUTOIMMUNE_MAB': {
      route = 'SC';
      humanCl = Number(rng.range(0.006, 0.013).toFixed(4)); // ~0.15-0.31 L/day
      humanV = Number(rng.range(4.2, 6.2).toFixed(2));
      humanKa = 0.012; // ~0.28 /day
      humanF = Number(rng.range(0.58, 0.72).toFixed(2));
      humanFu = 1.0;
      dosePropBeta = Number(rng.range(1.22, 1.42).toFixed(2)); // Strong TMDD!
      fmMajor = 0.0;
      feRenal = 0.0;
      hergMargin = 100;
      optimalDose = Math.round(rng.range(200, 340) / 20) * 20;
      candidateDoses = [
        Math.round((optimalDose * 0.4) / 20) * 20,
        optimalDose,
        Math.round((optimalDose * 1.75) / 20) * 20,
        optimalDose,
      ];
      modSchedLabel = (language === 'en' ? `${optimalDose} mg Q2W loading → Q4W maintenance` : `${optimalDose} mg Q2W 负荷 → Q4W 维持`);
      stage2Event = 'EARLY_HIGH_TITER_ADA';
      stage4Extra = rng.pick(['ADA_DRUG_TOLERANCE_BLINDSPOT', 'COMMERCIAL_Q6W_SC_PRESSURE']);
      causePoolB = ['FORMULATION_SHIFT', 'BIOANALYTICAL_ASSAY_DRIFT'];
      causePoolC = ['METABOLIC_OR_ADA_CL_SHIFT', 'WEIGHT_OR_RENAL_CL_SHIFT'];
      break;
    }
    case 'GALNAC_SIRNA': {
      route = 'SC';
      humanCl = Number(rng.range(18, 32).toFixed(1)); // Rapid plasma clearance!
      humanV = Number(rng.range(180, 260).toFixed(0));
      humanKa = 0.45;
      humanF = 0.85;
      humanFu = 0.15;
      dosePropBeta = Number(rng.range(0.95, 1.08).toFixed(2));
      fmMajor = 0.0;
      feRenal = 0.18;
      hergMargin = 100;
      optimalDose = Math.round(rng.range(240, 320) / 20) * 20;
      candidateDoses = [
        Math.round((optimalDose * 0.4) / 20) * 20,
        optimalDose,
        Math.round((optimalDose * 1.7) / 20) * 20,
        optimalDose,
      ];
      modSchedLabel = (language === 'en' ? `${optimalDose} mg on day 1 and at month 3 → Q6M maintenance` : `${optimalDose} mg D1/M3 负荷 → Q6M 维持`);
      stage2Event = 'BIOANALYTICAL_ISR_FAIL';
      stage4Extra = 'COMMERCIAL_Q6W_SC_PRESSURE';
      causePoolB = ['FORMULATION_SHIFT', 'BIOANALYTICAL_ASSAY_DRIFT'];
      causePoolC = ['WEIGHT_OR_RENAL_CL_SHIFT', 'METABOLIC_OR_ADA_CL_SHIFT'];
      break;
    }
    case 'CNS_BBB_MAB': {
      route = 'IV';
      humanCl = Number(rng.range(0.012, 0.020).toFixed(4)); // ~0.3-0.48 L/day
      humanV = Number(rng.range(4.8, 6.6).toFixed(2));
      humanKa = 0;
      humanF = 1.0;
      humanFu = 1.0;
      dosePropBeta = Number(rng.range(0.96, 1.06).toFixed(2));
      fmMajor = 0.0;
      feRenal = 0.0;
      hergMargin = 100;
      doseUnit = 'mg/kg';
      optimalDose = Number((Math.round(rng.range(8, 12))).toFixed(0));
      candidateDoses = [
        Number((optimalDose * 0.5).toFixed(0)),
        optimalDose,
        Number((optimalDose * 1.6).toFixed(0)),
        optimalDose,
      ];
      modSchedLabel = archiveMode === 'verify'
        ? pick(language, `SC QW 固定剂量 (压低 Cmax 降 ARIA-E)`, 'Fixed-dose SC QW to lower Cmax and ARIA-E risk')
        : pick(language, '每周皮下给药（固定剂量待桥接研究确定）', 'Weekly SC dosing (fixed dose pending bridging data)');
      stage2Event = 'EARLY_HIGH_TITER_ADA';
      stage4Extra = 'COMMERCIAL_Q6W_SC_PRESSURE';
      causePoolB = ['FORMULATION_SHIFT', 'BIOANALYTICAL_ASSAY_DRIFT'];
      causePoolC = ['WEIGHT_OR_RENAL_CL_SHIFT', 'METABOLIC_OR_ADA_CL_SHIFT'];
      break;
    }
    case 'ANTIMICROBIAL_PKPD': {
      route = 'IV';
      humanCl = Number(rng.range(6.5, 11.5).toFixed(2)); // Renal glomerular CL
      humanV = Number(rng.range(18, 28).toFixed(1));
      humanKa = 0;
      humanF = 1.0;
      humanFu = Number(rng.range(0.75, 0.92).toFixed(2));
      dosePropBeta = Number(rng.range(0.96, 1.03).toFixed(2));
      fmMajor = 0.05;
      feRenal = Number(rng.range(0.82, 0.95).toFixed(2));
      hergMargin = 85;
      doseUnit = archiveMode === 'verify' ? 'g Q8H' : 'g';
      optimalDose = 2.0;
      candidateDoses = [1.0, 2.0, 3.0, 2.0];
      modSchedLabel = archiveMode === 'verify'
        ? pick(language, `2.0 g Q8H 3-hr 延长输注 (ICU ARC PTA >95%)`, '2.0 g Q8H over 3 hours (ICU ARC PTA >95%)')
        : pick(language, '每 8 小时 2 g，每次输注 3 小时', '2 g every 8 hours infused over 3 hours');
      stage2Event = 'ICU_ARC_UNDEREXPOSURE';
      stage4Extra = 'MRCT_REGIONAL_IMBALANCE';
      causePoolB = ['WEIGHT_OR_RENAL_CL_SHIFT', 'BIOANALYTICAL_ASSAY_DRIFT'];
      causePoolC = ['WEIGHT_OR_RENAL_CL_SHIFT', 'FORMULATION_SHIFT'];
      break;
    }
  }

  const cohortBConfounder = rng.pick(causePoolB);
  const filteredC = causePoolC.filter((c) => c !== cohortBConfounder);
  const cohortCConfounder = rng.pick(filteredC.length > 0 ? filteredC : causePoolC);

  const cohortBMagnitude =
    cohortBConfounder === 'FORMULATION_SHIFT'
      ? Number(rng.range(1.32, 1.50).toFixed(2))
      : cohortBConfounder === 'FOOD_EFFECT_FED'
      ? Number(rng.range(1.62, 2.05).toFixed(2))
      : cohortBConfounder === 'WEIGHT_OR_RENAL_CL_SHIFT'
      ? Number(rng.range(0.60, 0.72).toFixed(2))
      : Number(rng.range(1.28, 1.44).toFixed(2));

  const cohortCMagnitude =
    cohortCConfounder === 'METABOLIC_OR_ADA_CL_SHIFT'
      ? archetype === 'CD3_TCE' || archetype === 'AUTOIMMUNE_MAB' || archetype === 'CNS_BBB_MAB'
        ? Number(rng.range(0.56, 0.70).toFixed(2)) // ADA increases CL -> lowers exposure
        : Number(rng.range(1.42, 1.68).toFixed(2)) // CYP/UGT inhibition lowers CL -> raises exposure
      : cohortCConfounder === 'WEIGHT_OR_RENAL_CL_SHIFT'
      ? Number(rng.range(1.38, 1.62).toFixed(2)) // Renal impairment or low-BW raises exposure
      : Number(rng.range(1.30, 1.48).toFixed(2));

  const referenceDose = campaignDoseBasis(optimalDose, doseUnit);

  const codePrefix = archetype.slice(0, 3);
  const physics: TrueDrugPhysics = {
    seed,
    difficulty,
    archetype,
    codeName: `PMX-${codePrefix}${suffix}`,
    competitorBenchmark: `${meta.competitor} · ${meta.titleZh}`,
    modalityLabel: meta.modality,
    taLabel: meta.ta,
    route,
    humanCl_Lhr: humanCl,
    humanV_L: humanV,
    humanKa_perHr: humanKa,
    humanF_ffp: humanF,
    humanFu,
    allometricExponentTrue: Number(rng.range(0.73, 0.82).toFixed(2)),
    dosePropBetaTrue: dosePropBeta,
    referenceDose,
    referenceExposure: referenceDose * humanF / humanCl,
    exposureUnit: doseUnit === 'MBq' ? 'MBq·h/L' : 'mg·h/L',
    fmMajorPathway: fmMajor,
    feRenal,
    hergMarginRatio: hergMargin,
    humanVsCynoAffinityRatio: affinityGap,
    doseUnit,
    noaelMrsd_mg: Number(Math.max(0.1, optimalDose * 0.16).toFixed(2)),
    hnstdOrStd10_mg: Number(Math.max(0.2, optimalDose * 0.28).toFixed(2)),
    mabel_mg:
      archetype === 'CD3_TCE'
        ? Number((optimalDose * 0.012).toFixed(3))
        : Number(Math.max(0.08, optimalDose * 0.12).toFixed(2)),
    trueOptimalDose_mg: optimalDose,
    candidateDoses_mg: candidateDoses,
    modifiedScheduleLabel: modSchedLabel,
    cohortBConfounder,
    cohortBMagnitude,
    cohortCConfounder,
    cohortCMagnitude,
    stage2EventId: stage2Event,
    stage4ExtraCrisisId: stage4Extra,
  };

  // --- 1A. Mutually Consistent Multi-Species Preclinical PK ---
  const speciesSpecs: Array<{ species: PreclinicalSpeciesPk['species']; bw: number }> =
    route === 'PO' || archetype === 'ANTIMICROBIAL_PKPD'
      ? [
          { species: 'Mouse', bw: 0.025 },
          { species: 'Rat', bw: 0.25 },
          { species: 'Dog', bw: 10.0 },
        ]
      : [
          { species: 'Mouse', bw: 0.025 },
          { species: 'Rat', bw: 0.25 },
          { species: 'Cynomolgus Monkey', bw: 4.0 },
        ];

  const preclinicalPk: PreclinicalSpeciesPk[] = speciesSpecs.map((sp) => {
    const clNoise = Math.exp(rng.randn() * 0.07);
    const vNoise = Math.exp(rng.randn() * 0.06);
    const cl_Lhr = physics.humanCl_Lhr * Math.pow(sp.bw / 70, physics.allometricExponentTrue) * clNoise;
    const vss_L = physics.humanV_L * Math.pow(sp.bw / 70, 0.98) * vNoise;
    // Derive the displayed PK values from the very same inputs used for TK and regression.
    const cl = Number(cl_Lhr.toFixed(5));
    const vss = Number(vss_L.toFixed(4));
    const cl_mLMinKg = (cl * 1000) / (60 * sp.bw);
    const vss_Lkg = vss / sp.bw;
    const tHalf_hr = (Math.LN2 * vss) / cl;
    const fSp =
      route === 'PO'
        ? Math.min(0.88, Math.max(0.2, physics.humanF_ffp * rng.range(0.85, 1.2)))
        : route === 'SC'
        ? Math.min(0.88, physics.humanF_ffp * rng.range(0.9, 1.1))
        : 1.0;
    const fuSp =
      physics.humanFu < 0.95
        ? Number(Math.min(0.95, physics.humanFu * rng.range(0.85, 1.22)).toFixed(3))
        : 1.0;

    return {
      species: sp.species,
      bw_kg: sp.bw,
      cl_mLMinKg: Number(cl_mLMinKg.toFixed(2)),
      cl_Lhr: cl,
      vss_Lkg: Number(vss_Lkg.toFixed(2)),
      vss_L: vss,
      tHalf_hr: Number(tHalf_hr.toFixed(1)),
      bioavailabilityPct: Math.round(fSp * 100),
      fuPlasma: fuSp,
    };
  });

  // OLS Allometry log10(CL) = a + b*log10(BW)
  const xs = preclinicalPk.map((p) => Math.log10(p.bw_kg));
  const ys = preclinicalPk.map((p) => Math.log10(p.cl_Lhr));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const sxx = xs.reduce((acc, x) => acc + (x - mx) ** 2, 0);
  const sxy = xs.reduce((acc, x, i) => acc + (x - mx) * (ys[i] - my), 0);
  const syy = ys.reduce((acc, y) => acc + (y - my) ** 2, 0);
  const slope = sxy / Math.max(sxx, 1e-9);
  const intercept = my - slope * mx;
  const r2 = Math.min(legacyPk ? 0.999 : 1, (sxy * sxy) / Math.max(sxx * syy, 1e-9));
  const predictedHumanCl_Lhr = Math.pow(10, intercept + slope * Math.log10(70));

  const plotPoints = [
    ...preclinicalPk.map((p) => ({
      species: p.species,
      logBw: Number(Math.log10(p.bw_kg).toFixed(2)),
      logCl: Number(Math.log10(p.cl_Lhr).toFixed(2)),
      bw_kg: p.bw_kg,
      cl_Lhr: p.cl_Lhr,
    })),
    {
      species: 'Human (Allometry Pred)',
      logBw: Number(Math.log10(70).toFixed(2)),
      logCl: Number(Math.log10(predictedHumanCl_Lhr).toFixed(2)),
      bw_kg: 70,
      cl_Lhr: Number(predictedHumanCl_Lhr.toFixed(4)),
    },
  ];

  // --- 1B. Single-dose toxicokinetic exercise with illustrative findings ---
  const rodent = preclinicalPk[1];
  const nonRodent = preclinicalPk[2];
  const makeTkRow = (
    sp: PreclinicalSpeciesPk,
    doseMgKg: number,
    satFactor: number,
    findingZh: string,
    classification: GlpToxRow['classification']
  ): GlpToxRow => {
    const f = (sp.bioavailabilityPct / 100) * satFactor;
    const totalDose_mg = doseMgKg * sp.bw_kg;
    const auc = (totalDose_mg * f) / sp.cl_Lhr;
    return {
      kind: 'mass',
      species: sp.species,
      dose_mgKg: Number(doseMgKg.toFixed(2)),
      exposureMultiplier: satFactor,
      aucInfinity_ugHrMl: Number(auc.toFixed(1)),
      unboundAuc_ugHrMl: Number((auc * sp.fuPlasma).toFixed(2)),
      findingZh,
      classification,
    };
  };

  const makeDosimetryRow = (
    activity_kBqKg: number, findingZh: string, classification: GlpToxRow['classification']
  ): GlpToxRow => {
    const { kidney, redMarrow, salivary, rbe } = RAT_ALPHA_DOSIMETRY;
    const weighted = (coefficient: number) => Number((activity_kBqKg * coefficient * rbe).toFixed(2));
    return {
      kind: 'dosimetry', species: rodent.species, activity_kBqKg, findingZh, classification,
      kidney_GyRbe: weighted(kidney), redMarrow_GyRbe: weighted(redMarrow), salivary_GyRbe: weighted(salivary),
    };
  };

  const glpToxTable: GlpToxRow[] =
    archetype === 'ALPHA_RLT'
      ? [
          makeDosimetryRow(20, pick(language, '未见明显器官损伤', 'No apparent organ injury'), 'NOAEL'),
          makeDosimetryRow(60, pick(language, '轻度唾液腺损伤', 'Mild salivary gland injury'), 'LOAEL'),
          makeDosimetryRow(120, pick(language, '肾小管损伤、骨髓抑制与唾液腺萎缩', 'Renal tubular injury, marrow suppression and salivary gland atrophy'), 'TOXIC'),
        ]
      : archetype === 'CD3_TCE'
      ? [
          makeTkRow(nonRodent, 0.3, 1.0, (language === 'en' ? `No clear CRS in cynomolgus monkeys. Their CD3 affinity is ${physics.humanVsCynoAffinityRatio}-fold lower.` : `食蟹猴无明显 CRS（⚠️ 猴 CD3 亲和力低 ${physics.humanVsCynoAffinityRatio}×！）`), 'NOAEL'),
          makeTkRow(nonRodent, 1.5, 1.0, pick(language, '轻度一过性 IL-6 升高，可耐受', 'Mild transient IL-6 elevation, tolerated'), 'HNSTD'),
          makeTkRow(nonRodent, 5.0, 1.0, pick(language, '中重度淋巴细胞减少与细胞因子升高', 'Moderate to severe lymphopenia and elevated cytokines'), 'TOXIC'),
        ]
      : [
          makeTkRow(rodent, 15, 1.0, pick(language, '无毒性发现，器官病理正常', 'No toxicity and normal organ histology'), 'NOAEL'),
          makeTkRow(rodent, 45, 0.92, pick(language, '首次出现轻度可逆性肝损伤', 'First evidence of mild, reversible liver injury'), 'LOAEL'),
          makeTkRow(nonRodent, 5, 1.0, pick(language, '无不良反应，ECG/QTc 正常', 'No adverse reactions and normal ECG/QTc'), 'NOAEL'),
          makeTkRow(nonRodent, 15, 0.88, pick(language, '中度可逆性毒性（非严重致死）', 'Moderate reversible, nonlethal toxicity'), 'HNSTD'),
          makeTkRow(nonRodent, 35, 0.78, pick(language, '重度靶器官毒性（超出耐受上限）', 'Severe target-organ toxicity above the tolerability limit'), 'TOXIC'),
        ];

  // --- 1C. CMC & Biopharmaceutics Profile ---
  const cmcProfile: CmcBiopharmProfile = {
    bcsOrModalityClass:
      route === 'PO'
        ? archetype === 'ORAL_PROTAC'
          ? 'BCS Class IV bRo5 PROTAC (MW 750 Da, SDD Enabling Tablet)'
          : 'BCS Class II Weak Base (pH-Dependent Solubility)'
        : `${meta.modality} (${route} Sterile Clinical Formulation)`,
    pH12Solubility_ugMl: route === 'PO' ? Math.round(rng.range(450, 1200)) : 20000,
    pH68Solubility_ugMl: route === 'PO' ? Math.round(rng.range(2, 16)) : 20000,
    ffpStockWeeksLeft: Math.round(rng.range(8, 12)),
    trueTabletFrelVsFfp:
      route === 'PO'
        ? Number(rng.range(1.26, 1.46).toFixed(2))
        : archetype === 'CD3_TCE' || archetype === 'CNS_BBB_MAB'
        ? Number(rng.range(0.66, 0.76).toFixed(2))
        : Number(rng.range(1.18, 1.32).toFixed(2)),
    trueLowFatFoodMult: route === 'PO' ? Number(rng.range(1.75, 2.4).toFixed(2)) : 1.0,
    trueHighFatFoodMult: route === 'PO' ? Number(rng.range(2.8, 3.8).toFixed(2)) : 1.0,
    cmcAlertSummaryZh:
      route === 'PO'
        ? pick(language, 'CDMO 紧急通告：Phase 1 粉装胶囊（FFP）稳定性不达标停产，仅剩 ~10 周库存；新商业微粉化/SDD 片空腹暴露高 ~35% 且伴强正食物效应！', 'The CDMO halted production of phase 1 powder-filled capsules (FFP) after stability failures. About 10 weeks of stock remain. The commercial micronized/SDD tablet raises fasted exposure by ~35% and has a strong positive food effect.')
        : archetype === 'CD3_TCE' || archetype === 'CNS_BBB_MAB'
        ? pick(language, '商业团队与 CMC 要求停止早期 IV 冻干粉供应，全面切换高浓度皮下（SC rHuPH20）剂型（F_sc ≈ 70%）！', 'Commercial and CMC teams plan to discontinue the early IV lyophilized product and switch entirely to concentrated SC rHuPH20 (Fsc ≈70%).')
        : pick(language, 'CMC 临床 Phase 1 工艺批（Process A）告罄，必须切至商业放大 Process B（批次暴露漂移 ~25%）！', 'Phase 1 Process A supplies are exhausted. Commercial-scale Process B shifts exposure by ~25%.'),
  };

  // --- 2. SAD / MAD Dose Proportionality Power-Model Data ---
  const sadMults = [0.25, 0.5, 1.0, 2.0, 3.0];
  const baseAucAt1 = 100;
  const sadPoints: SadMadDosePoint[] = sadMults.map((m) => {
    const dVal = Number((optimalDose * m).toFixed(2));
    const aucObs = baseAucAt1 * Math.pow(m, dosePropBeta) * Math.exp(rng.randn() * 0.04);
    const aucLin = baseAucAt1 * m;
    const cmaxObs = aucObs * (route === 'PO' ? 0.14 : 0.22);
    return {
      doseLabel: `${dVal} ${doseUnit}`,
      doseVal: dVal,
      aucObserved: Number(aucObs.toFixed(1)),
      aucLinearExpected: Number(aucLin.toFixed(1)),
      cmaxObserved: Number(cmaxObs.toFixed(1)),
      doseNormAuc: Number((aucObs / m).toFixed(1)),
    };
  });

  const trend = dosePropBeta < 0.85 ? pick(language, '亚比例', 'less than dose proportional') : dosePropBeta > 1.15 ? pick(language, '超比例', 'more than dose proportional') : pick(language, '近似成比例', 'approximately dose proportional');
  const sadInterp = (language === 'en' ? `The simulation uses β = ${dosePropBeta}, giving exposure that is ${trend}. The plotted observations include random noise and were not used to refit β.` : `生成参数 β = ${dosePropBeta}，情景设为${trend}。图中模拟观测含随机扰动，未用这些点重新拟合 β。`);

  // --- 3. Virtual 3-Cohort PopPK Dataset (180 Observations: 15 subj × 3 cohorts × 4 times) ---
  // Short-lived plasma profiles need early samples. The two-week schedule was
  // assigning many entire bins to the numerical floor rather than the terminal phase.
  const sampleTimes = route === 'PO' ? [1, 4, 12, 24]
    : legacyPk ? [1, 24, 168, 336]
    : archetype === 'GALNAC_SIRNA' ? [1, 4, 12, 72]
    : archetype === 'ANTIMICROBIAL_PKPD' ? [1, 3, 6, 12]
    : archetype === 'ALPHA_RLT' ? [1, 4, 12, 24]
    : [1, 24, 168, 336];
  const baseline = sampleTimes.map(t => {
    const { concentration, k } = cohortConcentration(physics, t, { legacyPk });
    return { t, k, predicted: Number(concentration.toFixed(1)) };
  });

  const cohortObservations: CohortPkObservation[] = [];
  let obsId = 1;
  const cwresMap: Record<string, number[]> = { A: [], B: [], C: [] };
  let baseOfv = 0;
  let sqErrSum = 0;

  for (const cKey of ['A', 'B', 'C'] as const) {
    const label: CohortPkObservation['cohort'] =
      cKey === 'A'
        ? 'Cohort A (Base Ph1)'
        : cKey === 'B'
        ? 'Cohort B (New Ph1b)'
        : 'Cohort C (Global/Special)';

    for (let subj = 1; subj <= 15; subj++) {
      // Realistic body weight distribution (Cohort C skewed if WEIGHT_OR_RENAL_CL_SHIFT!)
      const wt =
        cKey === 'C' && cohortCConfounder === 'WEIGHT_OR_RENAL_CL_SHIFT'
          ? Number(rng.range(48, 62).toFixed(1))
          : Number(rng.range(60, 88).toFixed(1));

      const etaCl = rng.randn() * COHORT_SD.logCl;
      const etaV = rng.randn() * COHORT_SD.logV;

      const subject = {
        weightRatio: wt / 70, etaCl, etaV, legacyPk,
        cause: cKey === 'B' ? cohortBConfounder : cKey === 'C' ? cohortCConfounder : undefined,
        magnitude: cKey === 'B' ? cohortBMagnitude : cKey === 'C' ? cohortCMagnitude : 1,
      };
      for (const { t, k, predicted } of baseline) {
        const { concentration } = cohortConcentration(physics, t, subject);
        const eps = rng.randn() * COHORT_SD.proportional;
        const dv = Math.max(1.2, concentration * (1 + eps));
        // Use the same stored precision as the interactive model, including for ΔOFV.
        const observed = Number(dv.toFixed(1));
        const { sd, residual: cwres } = stage3Diagnostic(observed, predicted, t, k, humanKa, archiveMode);

        cwresMap[cKey].push(cwres);
        baseOfv += Math.log(sd * sd) + cwres * cwres;
        sqErrSum += ((observed - predicted) / Math.max(predicted, 1.0)) ** 2;

        cohortObservations.push({
          id: obsId++,
          subjectId: `${cKey}-${String(subj).padStart(2, '0')}`,
          cohort: label,
          bodyWeight_kg: wt,
          time_hr: t,
          dv_ngMl: observed,
          predBase_ngMl: predicted,
          cwresBase: Number(cwres.toFixed(2)),
          blq: dv < 2.2,
        });
      }
    }
  }

  const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / Math.max(arr.length, 1);

  const isFlagged = (cause: CohortConfounderCause, target: CohortConfounderCause) => cause === target;
  // Include realistic subtle red-herring rows (e.g., minor age/sex differences) and NO visual cheat ⚠️ flags!
  const cohortClues: CohortDiagnosticClue[] = [
    {
      metric: pick(language, '受试者人口学基线（Age / Sex）', 'Baseline demographics (age and sex)'),
      cohortA: 'Median 61 yr (52% Male)',
      cohortB: 'Median 64 yr (47% Male)',
      cohortC: 'Median 59 yr (55% Male)',
      flaggedB: false,
      flaggedC: false,
    },
    {
      metric: pick(language, '剂型 / 工艺批次 (Formulation / Process)', 'Formulation and process batch'),
      cohortA: 'Phase 1 FFP / Process A (#01)',
      cohortB: isFlagged(cohortBConfounder, 'FORMULATION_SHIFT')
        ? 'Commercial Tablet / SC / Process B (#C04)'
        : 'Phase 1 FFP / Process A (#02)',
      cohortC: isFlagged(cohortCConfounder, 'FORMULATION_SHIFT')
        ? 'Commercial Batch (#C05)'
        : 'Phase 1 FFP / Process A (#03)',
      flaggedB: isFlagged(cohortBConfounder, 'FORMULATION_SHIFT'),
      flaggedC: isFlagged(cohortCConfounder, 'FORMULATION_SHIFT'),
    },
    {
      metric: pick(language, '进餐状态 (Fed vs Fasted eCRF)', 'Meal status (fed or fasted in the eCRF)'),
      cohortA: '98% Fasted (overnight ≥8h)',
      cohortB: isFlagged(cohortBConfounder, 'FOOD_EFFECT_FED')
        ? '85% Dosed 30 min post-meal (Standard Breakfast)'
        : '95% Fasted (overnight ≥8h)',
      cohortC: isFlagged(cohortCConfounder, 'FOOD_EFFECT_FED')
        ? '80% Dosed with High-Fat Meal'
        : '94% Fasted (overnight ≥8h)',
      flaggedB: isFlagged(cohortBConfounder, 'FOOD_EFFECT_FED'),
      flaggedC: isFlagged(cohortCConfounder, 'FOOD_EFFECT_FED'),
    },
    {
      metric: pick(language, '代谢抑制 / UGT1A1 PGx / 高滴度 ADA', 'Metabolic inhibition, UGT1A1 genotype or high-titer ADA'),
      cohortA: 'CYP Inh 2% | PGx PM 4% | ADA+ 3%',
      cohortB: isFlagged(cohortBConfounder, 'METABOLIC_OR_ADA_CL_SHIFT')
        ? '60% Concomitant CYP3A/UGT PM or High-Titer ADA+'
        : 'CYP Inh 4% | PGx PM 5% | ADA+ 4%',
      cohortC: isFlagged(cohortCConfounder, 'METABOLIC_OR_ADA_CL_SHIFT')
        ? '65% Concomitant CYP3A/UGT PM or High-Titer ADA+'
        : 'CYP Inh 3% | PGx PM 5% | ADA+ 5%',
      flaggedB: isFlagged(cohortBConfounder, 'METABOLIC_OR_ADA_CL_SHIFT'),
      flaggedC: isFlagged(cohortCConfounder, 'METABOLIC_OR_ADA_CL_SHIFT'),
    },
    {
      metric: pick(language, '体重 / 肾功能 (BW / eGFR / ARC)', 'Body weight and renal function (BW, eGFR, ARC)'),
      cohortA: 'Median BW 74 kg | eGFR 92 mL/min',
      cohortB: isFlagged(cohortBConfounder, 'WEIGHT_OR_RENAL_CL_SHIFT')
        ? 'Median BW 75 kg | eGFR 146 mL/min (ICU ARC)'
        : 'Median BW 73 kg | eGFR 90 mL/min',
      cohortC: isFlagged(cohortCConfounder, 'WEIGHT_OR_RENAL_CL_SHIFT')
        ? 'Median BW 54 kg | eGFR 42 mL/min (Mod RI)'
        : 'Median BW 71 kg | eGFR 87 mL/min',
      flaggedB: isFlagged(cohortBConfounder, 'WEIGHT_OR_RENAL_CL_SHIFT'),
      flaggedC: isFlagged(cohortCConfounder, 'WEIGHT_OR_RENAL_CL_SHIFT'),
    },
    {
      metric: pick(language, '生物分析实验室与质量控制（CRO）', 'Bioanalytical laboratory and quality control (CRO)'),
      cohortA: 'US Central Lab (ISR 96%, Bias +1.1%)',
      cohortB: isFlagged(cohortBConfounder, 'BIOANALYTICAL_ASSAY_DRIFT')
        ? 'Regional CRO Lab B (Cross-Val Pending, ISR N/A)'
        : 'US Central Lab (ISR 94%, Bias -1.3%)',
      cohortC: isFlagged(cohortCConfounder, 'BIOANALYTICAL_ASSAY_DRIFT')
        ? 'Regional Subcontract Lab C (QC Drift +32%)'
        : 'US Central Lab (ISR 95%, Bias +1.8%)',
      flaggedB: isFlagged(cohortBConfounder, 'BIOANALYTICAL_ASSAY_DRIFT'),
      flaggedC: isFlagged(cohortCConfounder, 'BIOANALYTICAL_ASSAY_DRIFT'),
    },
    {
      metric: pick(language, '基线 ECOG 体能状态与既往治疗线数', 'Baseline ECOG status and prior lines of therapy'),
      cohortA: 'ECOG 0: 45% | Median 2 prior lines',
      cohortB: 'ECOG 0: 40% | Median 2 prior lines',
      cohortC: 'ECOG 0: 48% | Median 3 prior lines',
      flaggedB: false,
      flaggedC: false,
    },
  ];
  if (archetype === 'CD3_TCE') {
    const tmdd = cohortCConfounder === 'NONLINEAR_SAT_OR_TMDD';
    const reference = pick(language, '靶点未饱和', 'Unsaturated target');
    cohortClues.push({
      metric: pick(language, '靶点介导的药物处置（TMDD）', 'Target-mediated drug disposition (TMDD)'),
      cohortA: reference, cohortB: reference,
      cohortC: tmdd ? pick(language, '提示靶点饱和', 'Evidence of target saturation') : reference,
      flaggedB: false, flaggedC: tmdd,
    });
  }

  return {
    archiveMode,
    physics,
    preclinicalPk,
    allometricPrediction: {
      predictedHumanCl_Lhr: Number(predictedHumanCl_Lhr.toFixed(4)),
      exponent: Number(slope.toFixed(2)),
      rSquared: Number(r2.toFixed(legacyPk ? 3 : 5)),
      plotPoints,
    },
    glpToxTable,
    cmcProfile,
    sadMadData: {
      points: sadPoints,
      scenarioBeta: dosePropBeta,
      interpretationZh: sadInterp,
    },
    cohortObservations,
    cohortClues,
    baseDiagnostics: {
      cohortAMeanCwres: Number(mean(cwresMap.A).toFixed(2)),
      cohortBMeanCwres: Number(mean(cwresMap.B).toFixed(2)),
      cohortCMeanCwres: Number(mean(cwresMap.C).toFixed(2)),
      baseOfv: Number(baseOfv.toFixed(2)),
      baseOmegaClPct: 44.5,
      baseRmsePct: Number((Math.sqrt(sqErrSum / cohortObservations.length) * 100).toFixed(1)),
    },
  };
}

// ============================================================================
// 2. Stage 1 — Pre-IND / FIH Translation Evaluator
// ============================================================================

export interface Stage1Decisions {
  startingDoseStrategy: 'MABEL_CONSERVATIVE' | 'ALLOMETRIC_BALANCED' | 'AGGRESSIVE_HNSTD';
  escalationDesign: 'TRADITIONAL_3_PLUS_3' | 'ATD_TO_BOIN' | 'STEP_UP_PRIMING';
  samplingStrategy: 'STRICT_INTENSIVE' | 'D_OPTIMAL_BALANCED' | 'SPARSE_MINIMAL';
}

export interface Stage1Outcome {
  startingDose_mg: number;
  dltOrCrsRatePct: number;
  clinicalHoldTriggered: boolean;
  cohortsNeeded: number;
  monthsElapsed: number;
  budgetSpentM: number;
  clRsePct: number;
  regTrustDelta: number;
  clinOpsTrustDelta: number;
  modelCredibilityDelta: number;
  verdictTone: 'emerald' | 'amber' | 'rose';
  summaryZh: string;
}

export function evaluateStage1Fih(asset: CampaignAsset, dec: Stage1Decisions, language: Language = 'zh'): Stage1Outcome {
  const { physics } = asset;
  const isTce = physics.archetype === 'CD3_TCE';
  const startDose =
    dec.startingDoseStrategy === 'MABEL_CONSERVATIVE'
      ? physics.mabel_mg
      : dec.startingDoseStrategy === 'ALLOMETRIC_BALANCED'
      ? physics.noaelMrsd_mg
      : physics.hnstdOrStd10_mg;

  let clinicalHold = false;
  let dltPct = 8;
  let cohorts = 5;
  let months = 13;
  let budget = 6.2;
  let regDelta = 0;
  let opsDelta = 0;
  let modelDelta = 0;
  const notes: string[] = [];

  if (isTce && dec.startingDoseStrategy !== 'MABEL_CONSERVATIVE') {
    clinicalHold = true;
    dltPct = 48;
    months += 8;
    budget += 4.5;
    regDelta -= 28;
    notes.push(
      (language === 'en' ? `Binding affinity for human and cynomolgus monkey CD3 differs by a factor of ${physics.humanVsCynoAffinityRatio}. The starting dose based on monkey toxicology was ${startDose} mg, compared with ${physics.mabel_mg} mg based on MABEL. In this scenario, severe CRS in the first cohort led to an FDA clinical hold.` : `该双抗对人和食蟹猴 CD3 的亲和力相差 ${physics.humanVsCynoAffinityRatio} 倍。按猴毒理数据选择 ${startDose} mg 起始剂量（MABEL 对应 ${physics.mabel_mg} mg）后，模拟中首个队列出现重度 CRS，FDA 暂停了试验。`)
    );
  } else if (!isTce && dec.startingDoseStrategy === 'AGGRESSIVE_HNSTD') {
    dltPct = 26;
    regDelta -= 8;
    notes.push(pick(language, '按毒理学指标选择较高的起始剂量后，早期队列出现剂量限制性毒性（DLT）。本情景中 FDA 要求延长安全观察期。', 'Early cohorts had dose-limiting toxicities (DLTs) at the higher toxicology-based starting dose. In this scenario, FDA requested longer safety follow-up.'));
  } else if (!isTce && dec.startingDoseStrategy === 'MABEL_CONSERVATIVE') {
    cohorts += 2;
    months += 2.5;
    budget += 1.2;
    regDelta += 5;
    notes.push(pick(language, '采用基于 MABEL 的保守起始剂量，在原计划上增加了 2 个低剂量队列和 2.5 个月。模拟的 DLT 或 CRS 发生率仍为 8%。', 'The conservative MABEL-based start added 2 low-dose cohorts and 2.5 months to the initial plan. The simulated rate of DLT or CRS remained 8%.'));
  } else {
    regDelta += 10;
    notes.push(
      isTce
        ? (language === 'en' ? `The MABEL-based dose (${startDose} mg) used human in vitro data to account for species differences. In this scenario, the trial could proceed 30 days after IND submission.` : `根据人源体外数据估算 MABEL 对应的剂量（${startDose} mg），以考虑种属差异。模拟中，IND 提交 30 天后试验可以启动。`)
        : pick(language, '本局选用以 NOAEL 为依据的预设起始方案。异速缩放仅用于外推清除率，起始剂量未由动物数据计算。', 'The scenario uses a preset NOAEL-based start. Allometry extrapolates clearance only. The animal data do not determine the starting dose.')
    );
  }

  if (dec.escalationDesign === 'STEP_UP_PRIMING') {
    if (isTce) {
      dltPct = Math.max(6, dltPct - 18);
      regDelta += 12;
      notes.push(pick(language, '首周期采用阶梯给药，模拟的 DLT 或 CRS 发生率较原方案下降。', 'Cycle 1 step-up dosing lowered the simulated rate of DLT or CRS relative to the original regimen.'));
    } else {
      months += 1.5;
      notes.push(pick(language, '该分子并非 T 细胞衔接器。阶梯给药增加了 1.5 个月，模拟的 DLT 或 CRS 发生率不变。', 'For this non-TCE molecule, step-up dosing added 1.5 months without changing the simulated rate of DLT or CRS.'));
    }
  } else if (dec.escalationDesign === 'ATD_TO_BOIN') {
    cohorts = Math.max(3, cohorts - 1);
    months -= 2;
    budget -= 0.7;
    regDelta += 6;
    opsDelta += 6;
    notes.push(pick(language, '从加速滴定设计（ATD）过渡到 BOIN 设计，较初始方案减少 1 个队列，节省 2 个月。', 'Switching from accelerated titration (ATD) to BOIN saved 1 cohort and 2 months relative to the initial plan.'));
  } else {
    months += 2;
    budget += 0.8;
    regDelta -= 2;
    notes.push(pick(language, '传统 3+3 剂量递增设计比初始方案多用 2 个月。', 'The conventional 3+3 design added 2 months to the initial plan.'));
  }

  let clRse = 11;
  if (dec.samplingStrategy === 'STRICT_INTENSIVE') {
    clRse = 7.4;
    opsDelta -= 8;
    budget += 1.0;
    modelDelta += 10;
    notes.push(pick(language, '密集采样设 12 个时间点，清除率估计精度较高（CL RSE 7.4%），但研究中心负担较重。', 'Dense sampling at 12 points provided high precision (CL RSE 7.4%) but added site burden.'));
  } else if (dec.samplingStrategy === 'D_OPTIMAL_BALANCED') {
    clRse = 10.2;
    opsDelta += 8;
    modelDelta += 8;
    notes.push(pick(language, '混合 D 最优采样设计兼顾清除率估计精度（CL RSE 10.2%）和研究中心的执行能力。', 'A mixed D-optimal design balanced precision (CL RSE 10.2%) and site adherence.'));
  } else {
    clRse = 29.0;
    opsDelta += 10;
    modelDelta -= 14;
    regDelta -= 6;
    notes.push(pick(language, '采样过于稀疏，清除率估计精度下降（CL RSE 29%），增加了后续群体药代动力学分析的不确定性。', 'Very sparse sampling reduced the precision of the clearance estimate (CL RSE 29%) and increased uncertainty in the subsequent population PK analysis.'));
  }

  return {
    startingDose_mg: startDose,
    dltOrCrsRatePct: dltPct,
    clinicalHoldTriggered: clinicalHold,
    cohortsNeeded: cohorts,
    monthsElapsed: Number(Math.max(8, months).toFixed(1)),
    budgetSpentM: Number(Math.max(4, budget).toFixed(1)),
    clRsePct: clRse,
    regTrustDelta: regDelta,
    clinOpsTrustDelta: opsDelta,
    modelCredibilityDelta: modelDelta,
    verdictTone: clinicalHold ? 'rose' : regDelta >= 10 ? 'emerald' : 'amber',
    summaryZh: notes.join(' '),
  };
}

// ============================================================================
// 3. Stage 2 — SAD/MAD Nonlinearity & Early-Phase Department Shock Event
// ============================================================================

export interface Stage2ShockInfo {
  id: Stage2ShockEventId;
  titleZh: string;
  department: string;
  alertZh: string;
  options: Array<{
    id: 'OPTIMAL' | 'SUBOPTIMAL' | 'RECKLESS';
    label: string;
    desc: string;
  }>;
}

export function getStage2ShockInfo(asset: CampaignAsset, language: Language = 'zh'): Stage2ShockInfo {
  const id = asset.physics.stage2EventId;
  switch (id) {
    case 'MIST_METABOLITE_ALERT':
      return {
        id,
        titleZh: pick(language, '早研 MetID 警报：发现占人体总暴露 14% 的 CRBN 裂解代谢物！', 'Metabolite alert — a CRBN cleavage product accounts for 14% of human exposure'),
        department: 'DMPK / Toxicology',
        alertZh: pick(language, 'I 期多次递增给药研究发现，接头裂解释放的 E3 配体片段占人体总药物相关暴露的 14%，大鼠中为 1.8%。人体占比超过 FDA MIST 指南讨论的 10% 水平。还需比较人体与毒理研究动物的实际暴露量。', 'In the phase 1 multiple ascending dose study, an E3 ligase ligand fragment accounted for 14% of total drug-related exposure in humans versus 1.8% in rats. The human fraction exceeds the 10% level discussed in FDA’s MIST guidance. Compare actual metabolite exposures in humans and toxicology species.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '用犬或猴 GLP 研究留样核对稳态暴露，开展体外蛋白质组学筛查，并在 I 期结束时讨论结果', 'Check steady-state exposure in archived dog or monkey GLP samples, screen for new substrates in vitro and discuss the results at the end of phase 1'), desc: pick(language, '根据 ICH M3(R2) 和 FDA MIST 指南，先评估现有毒理研究的代谢物暴露能否覆盖人体暴露，再决定是否需要单独开展毒理研究。', 'Use ICH M3(R2) and FDA MIST principles to assess whether existing toxicology studies cover human exposure to the metabolite before deciding on a separate study.') },
          { id: 'SUBOPTIMAL', label: pick(language, '仅根据大鼠中占比低于 2% 的结果暂停入组，用合成的代谢物开展 6–9 个月的 GLP 毒理研究', 'Pause enrollment based on the rat fraction below 2% and start a 6–9 month GLP study with the synthesized metabolite'), desc: pick(language, '优先确定该代谢物在动物中的 NOAEL，暂不核对非啮齿类动物留样。', 'Establish a separate animal NOAEL without relying on archived nonrodent samples to address regulatory concerns.') },
          { id: 'RECKLESS', label: pick(language, '主张按 ICH S9 晚期肿瘤情形豁免，将定量与毒理评估推迟至 III 期人体物质平衡研究', 'Claim an ICH S9 exemption for advanced cancer and defer quantitation and toxicology until the phase 3 human mass balance study'), desc: pick(language, '按计划推进 Ib/II 期研究，待 III 期放射性标记物质平衡研究确认占比后再提交资料。', 'Keep phase 1b/2 on schedule and submit after the phase 3 radiolabeled mass balance study confirms the fraction.') },
        ],
      };
    case 'BIOANALYTICAL_ISR_FAIL':
      return {
        id,
        titleZh: pick(language, '生物分析质控危机：Phase 1 复测（ISR）通过率仅 54%（低于 ICH M10 67% 红线）！', 'Bioanalysis alert — phase 1 ISR passes in just 54% of samples, below the ICH M10 two-thirds criterion'),
        department: 'Bioanalytical / QA',
        alertZh: pick(language, '按 ICH M10，本例的色谱法至少应有三分之二的样本对满足以下标准。初测与复测结果之差的绝对值不超过两次测定均值的 20%。新实验室仅有 54% 达标，需排查冻融时葡萄糖醛酸结合物是否水解为原形药。', 'For this chromatographic assay, ICH M10 expects at least two thirds of pairs to have an absolute difference no greater than 20% of the mean of the original and repeat results. Only 54% met this criterion. Investigate whether a glucuronide converts back to the parent drug during freezing and thawing.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '调查样本处理过程，评估酸化、低温等措施，并按调查结果确定方法再验证和留样复测范围', 'Investigate sample handling, test acidification and cooling, and use the findings to plan revalidation and reanalysis'), desc: pick(language, '检查是否发生酰基葡萄糖醛酸结合物水解，记录调查结论及复测关键样本的依据。', 'Test for back-conversion of the acyl glucuronide. Document the findings and the rationale for reanalyzing key samples.') },
          { id: 'SUBOPTIMAL', label: pick(language, '把超限的 46% 标记为离群值并剔除，仅用达标的 54% 按原计划锁库', 'Flag and exclude the 46% outside limits as outliers, then lock the database using the remaining 54%'), desc: pick(language, '维持 I 期结束会议的时间表，在方法学报告中补充对偏差样本的敏感性分析。', 'Keep EOP1 on schedule and add a statistical sensitivity analysis of discrepant samples to the method report.') },
          { id: 'RECKLESS', label: pick(language, '在 PopPK 模型中加入批次特异的比例残差项，到 II 期再更换实验室', 'Add batch-specific proportional residual error in PopPK and change CROs in phase 2'), desc: pick(language, '用混合效应模型的残差项解释测定波动，维持 I 期队列进度。', 'Use a mixed-effects residual variance term to absorb assay variability and keep phase 1 on schedule.') },
        ],
      };
    case 'PPI_GASTRIC_PH_CRASH':
      return {
        id,
        titleZh: pick(language, '胃酸抑制剂（ARA/PPI）暴雷：合并奥美拉唑使弱碱口服药 AUC 暴跌 68%！', 'Acid-reducing agents — omeprazole lowers AUC of the oral weak base by 68%'),
        department: 'CMC / Biopharmaceutics',
        alertZh: pick(language, 'I 期探索队列中，肿瘤患者常用质子泵抑制剂（PPI）。合用奥美拉唑时，AUC 下降 68%，Cmax 下降 75%。药物在 pH 6.8 时溶解度低，可能是原因之一。', 'Proton pump inhibitor (PPI) use was common in this exploratory phase 1 oncology cohort. With omeprazole, AUC fell by 68% and Cmax by 75%. Low solubility at pH 6.8 may help explain the difference.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '评估错开给药、酸性饮料或改用 H2 受体拮抗剂的效果，并与制剂团队评估喷雾干燥分散体', 'Test dose separation, acidic beverages or an H2 receptor antagonist as alternatives. Assess a spray-dried dispersion with the formulation team.'), desc: pick(language, '分别验证各方案的效果，并评估能否降低制剂溶出对 pH 的依赖。', 'Check which strategies work for each acid reducer and whether reformulation can reduce pH dependence.') },
          { id: 'SUBOPTIMAL', label: pick(language, '在 II/III 期方案和拟议说明书中禁止合用 PPI 和 H2 受体拮抗剂', 'Ban all PPIs and H2RAs in phase 2/3 and future labeling to avoid confounding'), desc: pick(language, '限制抑酸剂联用，以减少胃内 pH 变化并节省额外研究费用。', 'Restrict acid reducers to limit changes in gastric pH and avoid the cost of another cohort.') },
          { id: 'RECKLESS', label: pick(language, '允许合用 PPI，在 II/III 期群体 PK 分析中事后加入 PPI 协变量', 'Allow PPIs and adjust retrospectively using a PPI covariate in phase 2/3 PopPK'), desc: pick(language, '放宽入组条件，计划在 NDA 申报时用群体模型解释抑酸剂的影响。', 'Relax enrollment restrictions and address the interaction in a population model for the NDA.') },
        ],
      };
    case 'EARLY_HIGH_TITER_ADA':
      return {
        id,
        titleZh: pick(language, '早研免疫原性突变：MAD 队列第 8 周 ADA 阳性率飙升至 42%！', 'Immunogenicity alert — 42% ADA positivity at week 8 of MAD'),
        department: 'Bioanalytical / Immunology',
        alertZh: pick(language, '第 8 周有 42% 的患者抗药抗体（ADA）阳性，其中三分之一滴度较高，且药物谷浓度下降 65%。高剂量组可能因检测方法的药物耐受性不足而出现假阴性。', 'At week 8, 42% were ADA positive. One third of these had high titers and a 65% trough decline. Insufficient assay drug tolerance may have caused false negatives at high doses.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '采用酸解离提高 ADA 检测的药物耐受性，检测中和抗体（NAb），并将滴度分层作为时变协变量纳入 PopPK 模型', 'Use acid dissociation for a drug-tolerant ADA assay, confirm NAbs and model time-varying titer categories in PopPK'), desc: pick(language, '用 6 周改进检测方法，分别评估短暂低滴度 ADA 和持续性中和抗体与清除率变化的关系。', 'Spend 6 weeks improving the assay and assess how transient low-titer ADA and persistent neutralizing antibodies relate to changes in clearance.') },
          { id: 'SUBOPTIMAL', label: pick(language, '维持现有已验证试剂盒以保证历史数据可比性，在统计分析中按二元 ADA 阳性/阴性分层', 'Keep the current validated kit for historical comparability and analyze ADA as positive or negative'), desc: pick(language, '保持分析平台不变，避免方法桥接工作，仅按 ADA 阳性或阴性报告。', 'Avoid cross-batch bridging after a platform change and report binary ADA status.') },
          { id: 'RECKLESS', label: pick(language, '把 II 期起始剂量提高 50%，尝试补偿清除率升高，暂不更改检测方法', 'Increase the phase 2 starting dose by 50% to offset immune clearance and defer assay changes'), desc: pick(language, '假设增加剂量能诱导免疫耐受，并使谷浓度保持在目标值以上。', 'Assume that a higher dose will induce immune tolerance and maintain trough concentrations above target.') },
        ],
      };
    case 'EX_VIVO_LINKER_DRIFT':
      return {
        id,
        titleZh: pick(language, 'ADC 体外断链伪影：采血管室温放置 2 小时导致游离载荷假性飙升 2.4×！', 'ADC processing artifact — 2 hours at room temperature inflate free payload by 2.4-fold'),
        department: 'Bioanalytical / ClinOps',
        alertZh: pick(language, '部分中心未按要求低温离心。全血中的 ADC 接头在采血后裂解，游离载荷测定值达到规范处理样本的 2.4 倍，可能让人高估骨髓毒性风险。', 'Some sites omitted refrigerated centrifugation. Ex vivo ADC linker cleavage in whole blood raised measured free payload to 2.4 times the level in properly handled samples. This could overstate the risk of myelotoxicity.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '统一低温离心和稳定剂操作规程，验证离体裂解动力学，在 PopPK 分析中单独评估偏离规程的批次', 'Standardize cooling and stabilization, characterize ex vivo cleavage and assess affected batches separately in the PopPK analysis'), desc: pick(language, '先控制样本处理引入的偏差，再用规范处理的稳态样本重新估计游离载荷暴露。', 'Address sample handling and re-estimate the free payload exposure window from controlled steady-state samples.') },
          { id: 'SUBOPTIMAL', label: pick(language, '按现有游离载荷测定值将当前剂量定为最大耐受剂量（MTD），转入 II 期', 'Accept measured free payload, declare the current dose the MTD and enter phase 2 early'), desc: pick(language, '即使测定值可能偏高，仍选择较低剂量以降低骨髓毒性风险。', 'Choose a lower dose to limit the risk of myelotoxicity even if measured concentrations may be biased upward.') },
          { id: 'RECKLESS', label: pick(language, '停测游离载荷，后续队列仅用总抗体浓度分析 PK 和暴露–反应关系', 'Stop measuring free payload and use only total antibody as the main PK and exposure–response measure'), desc: pick(language, '大幅简化中心采血操作并降低 CRO 分析成本，聚焦抗体总浓度曲线。', 'Simplify site procedures, reduce CRO assay costs and focus on total antibody profiles.') },
        ],
      };
    case 'ICU_ARC_UNDEREXPOSURE':
      return {
        id,
        titleZh: pick(language, '重症 ICU 肾功能亢进（ARC）暴雷：CLcr >140 mL/min 患者 %fT>MIC 跌破 45%！', 'ICU augmented renal clearance — %fT>MIC falls below 45% at CLcr >140 mL/min'),
        department: 'Infectious Disease MD / ClinPharm',
        alertZh: pick(language, '在早期重症感染队列中，30% 的年轻创伤或脓毒症患者出现 ARC。输注 30 分钟时，游离浓度高于 MIC 的时间占给药间隔的比例低于本例设定的 45% 目标，临床治愈率也较低。', 'In this early cohort, 30% of young patients with trauma or sepsis had ARC. With a 30-minute infusion, free concentrations exceeded the MIC for less than the scenario target of 45% of the dosing interval. Clinical cure rates were also lower.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '维持每日总剂量不变，根据达标概率（PTA）模型将输注时间从 30 分钟延长至 3 小时', 'Keep the daily dose fixed and use PTA modeling to extend the infusion from 30 minutes to 3 hours'), desc: pick(language, '减少峰谷波动，延长游离药物浓度高于 MIC 的时间。', 'Reduce peak-to-trough variation to maximize the fraction of time free concentrations exceed MIC (%fT>MIC).') },
          { id: 'SUBOPTIMAL', label: pick(language, '保持输注 30 分钟，将所有 ICU 患者的剂量加倍至每 8 小时 4 g', 'Retain the 30-minute infusion but double the dose for all ICU patients to 4 g Q8H'), desc: pick(language, '尝试通过提高峰浓度与总暴露改善谷浓度，同时缩短输液泵占用时间。', 'Use a higher Cmax and total exposure to raise trough coverage without tying up an infusion pump for 3 hours.') },
          { id: 'RECKLESS', label: pick(language, '在 III 期研究中排除 CLcr >130 mL/min 的患者，聚焦肾功能正常人群', 'Exclude patients with ARC and CLcr >130 mL/min from phase 3 and focus on conventional renal function'), desc: pick(language, '减少人群异质性，以维持 III 期临床治愈率主要终点的统计把握度。', 'Reduce heterogeneity to protect statistical power for the phase 3 clinical cure endpoint.') },
        ],
      };
  }
}

export type Stage2BackfillChoice =
  | 'BACKFILL_LOWER_DOSES_PD'
  | 'NO_BACKFILL_FAST_MTD'
  | 'OVER_SIZED_EXPANSION';

export interface Stage2SadMadOutcome {
  shockChoice: 'OPTIMAL' | 'SUBOPTIMAL' | 'RECKLESS';
  backfillStrategy: Stage2BackfillChoice;
  backfillEvidenceStrength: 'STRONG' | 'MODERATE' | 'DEFICIENT';
  unmitigatedShockFlag: boolean;
  monthsElapsed: number;
  budgetSpentM: number;
  regTrustDelta: number;
  clinOpsTrustDelta: number;
  modelCredibilityDelta: number;
  summaryZh: string;
}

export function evaluateStage2SadMad(
  asset: CampaignAsset,
  choice: 'OPTIMAL' | 'SUBOPTIMAL' | 'RECKLESS',
  backfillStrategy: Stage2BackfillChoice = 'BACKFILL_LOWER_DOSES_PD',
  language: Language = 'zh'
): Stage2SadMadOutcome {
  const info = getStage2ShockInfo(asset, language);
  let months = 5.5;
  let budget = 2.8;
  let regDelta = 0;
  let opsDelta = 0;
  let modelDelta = 0;
  const notes: string[] = [];

  if (choice === 'OPTIMAL') {
    regDelta += 10;
    opsDelta += 8;
    modelDelta += 12;
    notes.push((language === 'en' ? `Resolved · ${info.titleZh}. No additional data quality risk was assigned in this run.` : `已处理“${info.titleZh}”。本次模拟未因此增加数据质量风险。`));
  } else if (choice === 'SUBOPTIMAL') {
    months += 3.5;
    budget += 1.8;
    regDelta -= 2;
    opsDelta -= 6;
    modelDelta -= 4;
    notes.push((language === 'en' ? `Conservative response · ${info.titleZh}. This reduced risk but took more time and limited later options.` : `对“${info.titleZh}”采取保守方案，降低了风险，但增加了用时，也限制了后续选择。`));
  } else {
    months -= 0.5;
    budget -= 0.6;
    regDelta -= 18;
    opsDelta -= 4;
    modelDelta -= 18;
    notes.push((language === 'en' ? `Deferred · ${info.titleZh}. Data quality and review risks remain in later stages.` : `暂缓处理“${info.titleZh}”。后续阶段仍需应对数据质量和审评风险。`));
  }

  // Phase 1 Backfill & Translational PD Biomarker Strategy (FDA 2024 Project Optimus / BF-BOIN-ET)
  let backfillEvidenceStrength: 'STRONG' | 'MODERATE' | 'DEFICIENT' = 'STRONG';
  if (backfillStrategy === 'BACKFILL_LOWER_DOSES_PD') {
    months += 1.5;
    budget += 1.4;
    regDelta += 8;
    opsDelta += 4;
    modelDelta += 8;
    backfillEvidenceStrength = 'STRONG';
    notes.push(pick(language, '前瞻性补充低剂量队列（10–12 人），采集配对活检样本或测定药效生物标志物，为阶段 5 的低暴露区间分析提供数据。', 'A prospective low-dose backfill cohort of 10–12 participants with paired biopsies or PD biomarkers provides data at lower exposures for stage 5.'));
  } else if (backfillStrategy === 'OVER_SIZED_EXPANSION') {
    months += 5.0;
    budget += 4.5;
    regDelta -= 2;
    opsDelta -= 8;
    modelDelta += 2;
    backfillEvidenceStrength = 'MODERATE';
    notes.push(pick(language, '三个剂量组非随机扩展（每组 30 人），耗时 5 个月，花费 450 万美元。非随机分组仍可能引入选择偏倚。', 'Nonrandomized expansion at three doses (30 participants per group) took 5 months and cost $4.5M. Selection bias remains possible.'));
  } else {
    months -= 1.0;
    budget -= 0.8;
    regDelta -= 8;
    modelDelta -= 6;
    backfillEvidenceStrength = 'DEFICIENT';
    notes.push(pick(language, '未补充低剂量队列，节省了 1 个月，但低暴露区间的数据有限。如果阶段 5 仍选择单臂 MTD 方案，模拟中将推迟 II 期结束后的下一步研究。', 'Skipping low-dose backfill to reach the MTD saved 1 month but left limited low-exposure data. A single-arm MTD choice in stage 5 will also trigger a simulated EOP2 delay.'));
  }

  return {
    shockChoice: choice,
    backfillStrategy,
    backfillEvidenceStrength,
    unmitigatedShockFlag: choice === 'RECKLESS',
    monthsElapsed: Number(Math.max(4.0, months).toFixed(1)),
    budgetSpentM: Number(Math.max(1.8, budget).toFixed(1)),
    regTrustDelta: regDelta,
    clinOpsTrustDelta: opsDelta,
    modelCredibilityDelta: modelDelta,
    summaryZh: notes.join(' '),
  };
}

// ============================================================================
// 3B. Cross-Stage Compounding Causal Inference Engine (War Room v3 Core!)
// ============================================================================

export type CausalDeficiencyFlag =
  | 'STAGE1_CLINICAL_HOLD'
  | 'STAGE1_SPARSE_PK_COLLINEARITY'
  | 'STAGE2_UNMITIGATED_SHOCK'
  | 'STAGE2_NO_BACKFILL_GAP'
  | 'STAGE3_UNSOLVED_POPPK_BIAS'
  | 'STAGE4_BLIND_CMC_SWAP'
  | 'STAGE4_NOMINAL_TIME_SHRINKAGE'
  | 'STAGE4_UNRESOLVED_EXTRA_CRISIS'
  | 'STAGE5_SUBOPTIMAL_DOSE_OR_SINGLE_ARM'
  | 'STAGE6_UNANCHORED_WAIVER_OR_GAP';

export interface CausalTraceStep {
  stage: string;
  eventZh: string;
  downstreamImpactZh: string;
  severity: 'POSITIVE' | 'WARNING' | 'CRITICAL';
}

export interface CampaignEvidenceState {
  holdEvents: Array<'STAGE1_CLINICAL_HOLD' | 'STAGE5_BACKFILL_HOLD'>;
  popPkEvidence: 'UNAVAILABLE' | 'LIMITED' | 'REVIEWED';
  signedExposureBiasPct: number; // SIGNED: negative = under-exposure, positive = over-exposure!
  absExposureBiasPct: number;
  effectiveUncertaintyOmegaPct: number;
  backfillEvidenceStrength: 'STRONG' | 'MODERATE' | 'DEFICIENT';
  middCredibilityTier: 'ICH_M15_HIGH' | 'MODERATE' | 'LOW_DEFICIENT';
  activeDeficiencies: CausalDeficiencyFlag[];
  causalChainTrace: CausalTraceStep[];
}

export function deriveEvidenceState(params: {
  asset: CampaignAsset;
  stage1?: Stage1Outcome | null;
  stage2?: Stage2SadMadOutcome | null;
  stage3?: Stage3PopPkOutcome | null;
  stage4?: Stage4Outcome | null;
  stage5?: Stage5Outcome | null;
  stage6?: Stage6Outcome | null;
}, language: Language = 'zh'): CampaignEvidenceState {
  const { asset, stage1, stage2, stage3, stage4, stage5, stage6 } = params;
  const deficiencies: CausalDeficiencyFlag[] = [];
  const trace: CausalTraceStep[] = [];
  const holdEvents: CampaignEvidenceState['holdEvents'] = [];
  if (stage1?.clinicalHoldTriggered) holdEvents.push('STAGE1_CLINICAL_HOLD');
  if (stage5?.compoundedBackfillHold) holdEvents.push('STAGE5_BACKFILL_HOLD');

  let signedBiasPct = 0;
  let uncertaintyOmega = stage3 ? stage3.omegaClPct : 30.0;

  // Stage 1 compounding
  if (holdEvents.includes('STAGE1_CLINICAL_HOLD')) {
    deficiencies.push('STAGE1_CLINICAL_HOLD');
    trace.push({
      stage: 'Stage 1 (FIH)',
      eventZh: pick(language, 'FIH 起始剂量越过 MABEL 安全红线触发 FDA Clinical Hold', 'FIH dose above the MABEL threshold led to an FDA clinical hold'),
      downstreamImpactZh: pick(language, '永久拉低 FDA 初始审评信任基线，并在终审环节触发严格安全复核。', 'Lower baseline confidence throughout the FDA review and trigger a stringent final safety review.'),
      severity: 'CRITICAL',
    });
  }
  if (stage1 && stage1.clRsePct >= 25) {
    deficiencies.push('STAGE1_SPARSE_PK_COLLINEARITY');
    // Stage 3 already includes this sampling penalty when modeled upstream.
    if (isV50Archive(asset.archiveMode) || !stage3?.sparseSamplingPenalty) uncertaintyOmega += 6.5;
    trace.push({
      stage: pick(language, 'Stage 1 (PK 采样)', 'Stage 1 (PK sampling)'),
      eventZh: (language === 'en' ? `Sparse sampling raised CL RSE to ${stage1.clRsePct}%` : `极简稀疏采样导致 CL RSE 飙升至 ${stage1.clRsePct}%`),
      downstreamImpactZh: asset.archiveMode === 'verify' ? pick(language, '向 Stage 3 PopPK 与 Stage 5 E-R 传导 +6.5% 残余方差，削弱 ICH M15 模型可信度分级。', 'Adds 6.5% residual variance in stage 3 PopPK and stage 5 exposure–response analyses, lowering the modeled ICH M15 credibility rating.')
        : pick(language, '稀疏采样使第 3 阶段的不确定性指标增加 6.5 个百分点，这一增量延续至第 5 阶段。', 'Sparse sampling adds 6.5 percentage points to the stage 3 uncertainty index. That increment carries through to stage 5.'),
      severity: 'WARNING',
    });
  } else if (stage1) {
    trace.push({
      stage: pick(language, 'Stage 1 (PK 采样)', 'Stage 1 (PK sampling)'),
      eventZh: (language === 'en' ? `Sampling precision meets the stage criterion (CL RSE ${stage1.clRsePct}%)` : `采样精度达到本关标准（CL RSE ${stage1.clRsePct}%）`),
      downstreamImpactZh: pick(language, '为 Stage 3 PopPK 与 Stage 6 MIDD 建模豁免奠定可靠先验底座。', 'Supports stage 3 PopPK and the stage 6 model-informed waiver request.'),
      severity: 'POSITIVE',
    });
  }

  // Stage 2 compounding
  const backfillEvidenceStrength: 'STRONG' | 'MODERATE' | 'DEFICIENT' =
    stage2?.backfillEvidenceStrength ?? 'MODERATE';
  if (stage2?.unmitigatedShockFlag) {
    deficiencies.push('STAGE2_UNMITIGATED_SHOCK');
    uncertaintyOmega += 8.5 - (isV50Archive(asset.archiveMode) ? 0 : stage3?.eventPenalty ?? 0);
    trace.push({
      stage: pick(language, 'Stage 2 (早研突发事件)', 'Stage 2 (early development event)'),
      eventZh: (language === 'en' ? `Unresolved issue — ${getStage2ShockInfo(asset, language).titleZh}` : `未妥善处置 ${getStage2ShockInfo(asset, language).titleZh}`),
      downstreamImpactZh: asset.archiveMode === 'verify' ? pick(language, '向 Stage 3/5 注入 +8.5% 观测噪音，并在 Stage 7 必然触发针对该事件的 48h FDA 质询且封堵纯模型诡辩！', 'Adds 8.5% observation noise in stages 3 and 5. Stage 7 brings a 48-hour FDA question that modeling alone cannot resolve.')
        : pick(language, '未解决的事件使不确定性指标在第 3 阶段增加 4.5 个百分点，到第 5 阶段累计增加 8.5 个百分点，并触发审评问询。', 'The unresolved event adds 4.5 percentage points to the stage 3 uncertainty index and 8.5 in total by stage 5. It also triggers a review question.'),
      severity: 'CRITICAL',
    });
  }
  if (stage2?.backfillStrategy === 'NO_BACKFILL_FAST_MTD') {
    deficiencies.push('STAGE2_NO_BACKFILL_GAP');
    uncertaintyOmega += 5.5;
    trace.push({
      stage: 'Stage 2 (Phase 1 Backfill)',
      eventZh: pick(language, '跳过低剂量 Backfill 与配对 PD 生物标志物采集', 'Skipped low-dose backfill and paired PD biomarker sampling'),
      downstreamImpactZh: pick(language, '削弱 Stage 5 E-R 下尾估计精度（PTRS 受损），若 Stage 5 再选单臂 MTD 将叠加触发 FDA 强制补做延迟！', 'Reduces stage 5 precision at low exposures and lowers PTRS. Selecting single-arm MTD in stage 5 adds a mandatory follow-up delay in this simulation.'),
      severity: 'WARNING',
    });
  } else if (stage2?.backfillStrategy === 'BACKFILL_LOWER_DOSES_PD') {
    uncertaintyOmega = Math.max(15, uncertaintyOmega - 4.5);
    trace.push({
      stage: 'Stage 2 (Phase 1 Backfill)',
      eventZh: pick(language, '前瞻完成低剂量 Backfill + 配对 PD 靶点占有率采样', 'Prospective low-dose backfill with paired target occupancy sampling'),
      downstreamImpactZh: pick(language, 'Stage 5 虚拟 Phase 2b 的 PTRS 模拟分获得加成。', 'Increases the simulated PTRS score in stage 5 virtual phase 2b.'),
      severity: 'POSITIVE',
    });
  }

  // Stage 3 compounding
  if (stage3) {
    if (!stage3.foundCohortB || !stage3.foundCohortC) {
      deficiencies.push('STAGE3_UNSOLVED_POPPK_BIAS');
      if (!stage3.foundCohortB) {
        signedBiasPct += (asset.physics.cohortBMagnitude - 1) * 35;
      }
      if (!stage3.foundCohortC) {
        signedBiasPct += (asset.physics.cohortCMagnitude - 1) * 35;
      }
      trace.push({
        stage: pick(language, 'Stage 3 (PopPK 工坊)', 'Stage 3 (PopPK lab)'),
        eventZh: (language === 'en' ? `Missed at least one hidden covariate (B ${stage3.foundCohortB ? '✓' : '✕'}, C ${stage3.foundCohortC ? '✓' : '✕'})` : `未完全识别双队列隐藏协变量（B:${stage3.foundCohortB ? '✓' : '✕'}, C:${stage3.foundCohortC ? '✓' : '✕'}）`),
        downstreamImpactZh: pick(language, `残留有符号暴露偏倚传导至 Stage 5 剂量预测，并导致 Stage 6 模型豁免被 FDA OCP 否决！`, 'Residual directional exposure bias affects stage 5 dose predictions and leads FDA OCP to reject the stage 6 model-based waiver.'),
        severity: 'CRITICAL',
      });
    } else if (stage3.reviewPassed) {
      trace.push({
        stage: pick(language, 'Stage 3 (PopPK 工坊)', 'Stage 3 (PopPK lab)'),
        eventZh: (language === 'en' ? `Met the teaching criteria (ΔOFV proxy ${stage3.deltaOfv}, simulated ω_CL ${stage3.omegaClPct}%)` : `达到本关教学标准（ΔOFV 代理值 ${stage3.deltaOfv}，ω_CL 模拟值 ${stage3.omegaClPct}%）`),
        downstreamImpactZh: pick(language, '模拟盘将结合其他阶段的证据评定模型可信度。', 'Model credibility depends on evidence across stages.'),
        severity: 'POSITIVE',
      });
    } else {
      trace.push({
        stage: pick(language, 'Stage 3 (PopPK 工坊)', 'Stage 3 (PopPK lab)'),
        eventZh: stage3.summaryZh,
        downstreamImpactZh: pick(language, '已识别两个因素，但模型仍需复核。暂不计入本关高可信度奖励。', 'Both factors identified. The model still needs review and earns no high-credibility bonus.'),
        severity: 'WARNING',
      });
    }
  }

  // Stage 4 compounding
  if (stage4) {
    signedBiasPct += stage4.signedExposureBiasPct;
    if (Math.abs(stage4.signedExposureBiasPct) > 8) {
      deficiencies.push('STAGE4_BLIND_CMC_SWAP');
      const dirText = stage4.signedExposureBiasPct < 0 ? pick(language, '系统性暴露不足（疗效塌方）', 'systematic underexposure and loss of efficacy') : pick(language, '系统性超额暴露（毒性飙升）', 'systematic overexposure and increased toxicity');
      trace.push({
        stage: pick(language, 'Stage 4 (CMC 剂型切换)', 'Stage 4 (CMC formulation switch)'),
        eventZh: (language === 'en' ? `An unbridged switch shifted exposure by ${stage4.signedExposureBiasPct > 0 ? '+' : ''}${stage4.signedExposureBiasPct}%` : `盲换商业剂型引入 ${stage4.signedExposureBiasPct > 0 ? '+' : ''}${stage4.signedExposureBiasPct}% 有符号暴露偏移`),
        downstreamImpactZh: (language === 'en' ? `Changes stage 5 AUC, causing ${dirText} and a stage 8 ONDP biopharmaceutics deficiency.` : `直接改写 Stage 5 真实 AUC 导致${dirText}，并在 Stage 8 触发 ONDP 生物药剂学缺陷。`),
        severity: 'CRITICAL',
      });
    }
    if (stage4.etaShrinkagePct > 25) {
      deficiencies.push('STAGE4_NOMINAL_TIME_SHRINKAGE');
      uncertaintyOmega += 8.0;
      trace.push({
        stage: pick(language, 'Stage 4 (ClinOps 采血)', 'Stage 4 (site sampling)'),
        eventZh: (language === 'en' ? `Nominal sampling times led to η-shrinkage of ${stage4.etaShrinkagePct}% (above the 25% teaching threshold)` : `Nominal Time 填表引发 η-Shrinkage=${stage4.etaShrinkagePct}%（>25% 教学阈值）`),
        downstreamImpactZh: asset.archiveMode === 'verify' ? pick(language, 'E-R 斜率发生严重衰减失真（+8% 不确定度），破坏 ICH M15 高可信度豁免资格。', 'Attenuates the exposure–response slope (+8% uncertainty) and removes eligibility for the modeled high-credibility waiver.')
        : pick(language, '记录计划时间可能影响暴露估计。本局将不确定性指标提高 8 个百分点，实际暴露–效应斜率未重新拟合。', 'Using nominal times could bias exposure estimates. The exercise adds 8 percentage points to the uncertainty index without refitting an exposure–response slope.'),
        severity: 'CRITICAL',
      });
    }
    if (stage4.extraCrisisDeficiency) {
      deficiencies.push('STAGE4_UNRESOLVED_EXTRA_CRISIS');
      trace.push({
        stage: pick(language, 'Stage 4 (专项危机 D)', 'Stage 4 (crisis D)'),
        eventZh: (language === 'en' ? `Ignored — ${stage4.extraCrisisTitleZh}` : `强行忽视【${stage4.extraCrisisTitleZh}】`),
        downstreamImpactZh: pick(language, '留下严重审评盲区，显著增加 Stage 7 IR 发补与 PMR 风险。', 'Leaves a major review gap and increases the risk of stage 7 requests for information and PMRs.'),
        severity: 'CRITICAL',
      });
    }
  }

  // Stage 5 & Stage 6 compounding
  if (stage5 && (stage5.selectedArm.tier === 'HIGH' || stage5.selectedArm.tier === 'LOW' || stage5.compoundedBackfillHold)) {
    deficiencies.push('STAGE5_SUBOPTIMAL_DOSE_OR_SINGLE_ARM');
    trace.push({
      stage: 'Stage 5 (Project Optimus)',
      eventZh: holdEvents.includes('STAGE5_BACKFILL_HOLD')
        ? pick(language, '无 Backfill + 单臂 MTD 叠加触发 FDA EOP2 强制补做延迟（+7 月 / +$5.5M）', 'No backfill plus single-arm MTD leads to a mandatory follow-up at FDA EOP2 (+7 months, +$5.5M)')
        : (language === 'en' ? `Registration dose ${stage5.selectedArm.doseLabel} missed the preferred range (simulated PTRS ${stage5.selectedArm.ptrsPct})` : `注册剂量 ${stage5.selectedArm.doseLabel} 偏离甜点区（PTRS 模拟分 ${stage5.selectedArm.ptrsPct}）`),
      downstreamImpactZh: pick(language, 'Stage 7 OCE 剂量质疑无法用纯仿真敷衍，面临 PMR 或 CRL 风险。', 'Simulation alone cannot address the stage 7 OCE dose question. A PMR or CRL may follow.'),
      severity: 'CRITICAL',
    });
  }
  if (stage6 && (stage6.pmrCountAdded > 0 || stage6.unanchoredWaiverRejected)) {
    deficiencies.push('STAGE6_UNANCHORED_WAIVER_OR_GAP');
    trace.push({
      stage: pick(language, 'Stage 6 (6 大临药支柱)', 'Stage 6 (six clinical pharmacology areas)'),
      eventZh: stage6.unanchoredWaiverRejected
        ? pick(language, '上游模型可信度不足导致 FDA OCP 驳回 Stage 6 模型豁免请求', 'Low model credibility led FDA OCP to reject the stage 6 model-based waiver')
        : (language === 'en' ? `${stage6.pmrCountAdded} evidence gaps across six clinical pharmacology areas` : `6 大临药支柱累计遗留 ${stage6.pmrCountAdded} 项证据缺口`),
      downstreamImpactZh: pick(language, '削减商业 USPI 标签可用性，并在 Stage 7 限制强硬标签谈判筹码。', 'Restricts the USPI and reduces leverage in stage 7 labeling discussions.'),
      severity: 'WARNING',
    });
  }

  // Determine ICH M15 MIDD Credibility Tier strictly from compounded upstream evidence
  const hasCoreModelFlaw =
    deficiencies.includes('STAGE1_SPARSE_PK_COLLINEARITY') ||
    deficiencies.includes('STAGE2_UNMITIGATED_SHOCK') ||
    deficiencies.includes('STAGE3_UNSOLVED_POPPK_BIAS') ||
    deficiencies.includes('STAGE4_BLIND_CMC_SWAP') ||
    deficiencies.includes('STAGE4_NOMINAL_TIME_SHRINKAGE');

  const middCredibilityTier: 'ICH_M15_HIGH' | 'MODERATE' | 'LOW_DEFICIENT' =
    !hasCoreModelFlaw && stage3?.reviewPassed
      ? 'ICH_M15_HIGH'
      : deficiencies.length <= 2 && !deficiencies.includes('STAGE3_UNSOLVED_POPPK_BIAS')
      ? 'MODERATE'
      : 'LOW_DEFICIENT';

  return {
    holdEvents,
    popPkEvidence: !stage3 ? 'UNAVAILABLE' : stage3.reviewPassed ? 'REVIEWED' : 'LIMITED',
    signedExposureBiasPct: Number(signedBiasPct.toFixed(1)),
    absExposureBiasPct: Number(Math.abs(signedBiasPct).toFixed(1)),
    effectiveUncertaintyOmegaPct: Number(Math.min(75, Math.max(15, uncertaintyOmega)).toFixed(1)),
    backfillEvidenceStrength,
    middCredibilityTier,
    activeDeficiencies: deficiencies,
    causalChainTrace: trace,
  };
}

// ============================================================================
// 4. Stage 3 — Interactive Multi-Covariate NONMEM-Style PopPK Workbench + VPC
// ============================================================================

export type PopPkEstimationMethod = 'FOCE_I_M1_DROP' | 'SAEM_IMP_M3_BLQ';

// Scenario thresholds only. The proxy objective below has no calibrated p-value.
export const STAGE3_RULES = { blqPct: 15, deltaOfv: -10.83 } as const;

export interface PopPkModelSpec {
  includeWtAllometry: boolean;
  includeFormulationF1: boolean;
  includeFoodF1: boolean;
  includeMetabolicOrAdaCl: boolean;
  includeRenalOrWeightCl: boolean; // V5 action key. The eGFR term is separate from allometry.
  includeCroAssayOffset: boolean;
  estimationMethod?: PopPkEstimationMethod;
}

export interface VpcBinPoint {
  time_hr: number;
  obsP50: number;
  predP50: number;
  predP05: number;
  predP95: number;
}

export interface Stage3PopPkPoint {
  subjectId: string;
  cohort: CohortPkObservation['cohort'];
  time_hr: number;
  dv_ngMl: number;
  predUpdated_ngMl: number;
  cwresUpdated: number;
}

export interface Stage3PopPkOutcome {
  estimationMethod: PopPkEstimationMethod;
  ofv: number;
  deltaOfv: number;
  ofvRuleMet: boolean;
  reviewPassed: boolean;
  nParamsAdded: number;
  omegaClPct: number;
  sparseSamplingPenalty: number;
  eventPenalty: number;
  rmsePct: number;
  conditionNumber: number; // Parameter-count proxy, not an eigenvalue calculation.
  clEtaShrinkagePct: number;
  epsShrinkagePct: number;
  residualMean: number;
  residualSd: number;
  inside90Count: number;
  coveragePct: number;
  observationCount: number;
  blqCount: number;
  blqFractionPct: number; // All times and cohorts, rounded only for display.
  m3Required: boolean; // Teaching branch selected by unrounded row counts.
  m3BiasRescued: boolean; // M3 scenario bonus, not an estimate of bias.
  cohortAMeanCwres: number;
  cohortBMeanCwres: number;
  cohortCMeanCwres: number;
  foundCohortB: boolean;
  foundCohortC: boolean;
  overParameterized: boolean;
  updatedScatter: Stage3PopPkPoint[];
  vpcBins: VpcBinPoint[];
  regTrustDelta: number;
  modelCredibilityDelta: number;
  summaryZh: string;
}

function matchesCause(spec: PopPkModelSpec, cause: CohortConfounderCause, legacyStage3: boolean): boolean {
  switch (cause) {
    case 'FORMULATION_SHIFT':
      return spec.includeFormulationF1;
    case 'FOOD_EFFECT_FED':
      return spec.includeFoodF1;
    case 'METABOLIC_OR_ADA_CL_SHIFT':
    case 'NONLINEAR_SAT_OR_TMDD':
      return spec.includeMetabolicOrAdaCl;
    case 'WEIGHT_OR_RENAL_CL_SHIFT':
      // Both ARC (B) and the low-eGFR stratum (C) have an extra CL shift
      // beyond the weight scaling applied to every simulated participant.
      return spec.includeRenalOrWeightCl || (legacyStage3 && spec.includeWtAllometry);
    case 'BIOANALYTICAL_ASSAY_DRIFT':
      return spec.includeCroAssayOffset;
  }
}

export function evaluateStage3PopPkLab(
  asset: CampaignAsset,
  spec: PopPkModelSpec,
  upstream?: { stage1?: Stage1Outcome | null; stage2?: Stage2SadMadOutcome | null },
  language: Language = 'zh'
): Stage3PopPkOutcome {
  const { physics, cohortObservations, baseDiagnostics } = asset;
  const legacyStage3 = Boolean(asset.archiveMode);
  const estimationMethod: PopPkEstimationMethod = spec.estimationMethod ?? 'FOCE_I_M1_DROP';
  const foundB = matchesCause(spec, physics.cohortBConfounder, legacyStage3);
  const foundC = matchesCause(spec, physics.cohortCConfounder, legacyStage3);

  const stage1SparsePenalty = upstream?.stage1 && upstream.stage1.clRsePct >= 25 ? 6.5 : 0;
  const stage2ShockNoise = upstream?.stage2?.unmitigatedShockFlag ? 4.5 : 0;

  const observationCount = cohortObservations.length;
  if (!observationCount) throw new RangeError(pick(language, 'Stage 3 缺少观测记录，无法计算 BLQ 比例。', 'No observations in stage 3. The BLQ fraction cannot be estimated.'));
  const blqCount = cohortObservations.filter((o) => o.blq).length;
  const blqFractionPct = Number(((blqCount * 100) / observationCount).toFixed(1));
  const m3Required = blqCount * 100 >= STAGE3_RULES.blqPct * observationCount;
  const m3BiasRescued = m3Required && estimationMethod === 'SAEM_IMP_M3_BLQ';
  const m1ResidualBiasShift = m3Required && !m3BiasRescued ? 0.24 : 0;

  const nParamsAdded = [
    spec.includeWtAllometry,
    spec.includeFormulationF1,
    spec.includeFoodF1,
    spec.includeMetabolicOrAdaCl,
    spec.includeRenalOrWeightCl,
    spec.includeCroAssayOffset,
  ].filter(Boolean).length;

  const effects = {
    'Cohort A (Base Ph1)': { cause: undefined, magnitude: 1 },
    'Cohort B (New Ph1b)': { cause: physics.cohortBConfounder, magnitude: foundB ? physics.cohortBMagnitude : 1 },
    'Cohort C (Global/Special)': { cause: physics.cohortCConfounder, magnitude: foundC ? physics.cohortCMagnitude : 1 },
  };

  let newOfv = 0;
  let sqErrSum = 0;
  const cwA: number[] = [];
  const cwB: number[] = [];
  const cwC: number[] = [];
  const allCwres: number[] = [];
  const maxTimeHr = Math.max(...cohortObservations.map((o) => o.time_hr));

  const updatedScatter: Stage3PopPkPoint[] = cohortObservations.map((obs) => {
    const { cause, magnitude } = effects[obs.cohort];
    const weightRatio = spec.includeWtAllometry ? obs.bodyWeight_kg / 70 : 1;
    let predNew = obs.predBase_ngMl;
    let k = physics.humanCl_Lhr / physics.humanV_L;
    if (legacyStage3) {
      // Preserve 5.0 and 5.1 scores when verifying and replaying old reports.
      const weightPower = !isV50Archive(asset.archiveMode) && physics.doseUnit === 'mg/kg' ? 0.25 : -0.75;
      predNew *= weightRatio ** weightPower;
      predNew *= magnitude;
    } else if (weightRatio !== 1 || magnitude !== 1) {
      const prediction = cohortConcentration(physics, obs.time_hr, { weightRatio, cause, magnitude });
      predNew = Number(prediction.concentration.toFixed(1));
      k = prediction.k;
    }
    // Both teaching scenarios retain all observations. Only the last prediction is shifted.
    if (obs.time_hr === maxTimeHr && m1ResidualBiasShift > 0) {
      predNew *= 1 + m1ResidualBiasShift * 0.35;
    }

    const { sd, residual: cwresNew } = stage3Diagnostic(
      obs.dv_ngMl, predNew, obs.time_hr, k, physics.humanKa_perHr, asset.archiveMode
    );
    if (obs.cohort === 'Cohort A (Base Ph1)') cwA.push(cwresNew);
    else if (obs.cohort === 'Cohort B (New Ph1b)') cwB.push(cwresNew);
    else cwC.push(cwresNew);
    allCwres.push(cwresNew);

    newOfv += Math.log(sd * sd) + cwresNew * cwresNew;
    sqErrSum += ((obs.dv_ngMl - predNew) / Math.max(predNew, 1.0)) ** 2;

    return {
      subjectId: obs.subjectId,
      cohort: obs.cohort,
      time_hr: obs.time_hr,
      dv_ngMl: obs.dv_ngMl,
      predUpdated_ngMl: Number(predNew.toFixed(1)),
      cwresUpdated: Number(cwresNew.toFixed(2)),
    };
  });

  // Fixed pedagogical adjustments for extra parameters and the high-BLQ M3 scenario.
  const trueNeededCount =
    (physics.cohortBConfounder === physics.cohortCConfounder ? 1 : 2) +
    (spec.includeWtAllometry ? 1 : 0);
  const extraUnneeded = Math.max(0, nParamsAdded - trueNeededCount);
  const overParameterized = extraUnneeded >= 2;
  newOfv += extraUnneeded * 3.8;
  if (m3BiasRescued) newOfv -= 11.4;

  const ofv = Number(newOfv.toFixed(2));
  const deltaOfv = Number((ofv - baseDiagnostics.baseOfv).toFixed(2));
  const ofvRuleMet = deltaOfv <= STAGE3_RULES.deltaOfv;
  const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / Math.max(arr.length, 1);
  const cAMean = Number(mean(cwA).toFixed(2));
  const cBMean = Number(mean(cwB).toFixed(2));
  const cCMean = Number(mean(cwC).toFixed(2));

  const omegaClPct = Number(
    Math.max(
      18.5,
      baseDiagnostics.baseOmegaClPct -
        (foundB ? 9.5 : 0) -
        (foundC ? 10.5 : 0) -
        (spec.includeWtAllometry ? 4.0 : 0) -
        (m3BiasRescued ? 2.0 : 0) +
        stage1SparsePenalty +
        stage2ShockNoise
    ).toFixed(1)
  );
  // Actual relative prediction error. Penalties affect the uncertainty
  // score, not the statistic calculated from the observations.
  const rmsePct = Number((Math.sqrt(sqErrSum / observationCount) * 100).toFixed(1));

  // Rule-based proxies for conditioning and shrinkage, plus descriptive residual statistics.
  const baseKappa = 28 + nParamsAdded * 24;
  const collinearitySpike =
    extraUnneeded === 0 ? 1.0 : extraUnneeded === 1 ? 4.2 : extraUnneeded === 2 ? 16.5 : 44.0;
  const sparseKappaMult = stage1SparsePenalty > 0 ? 1.85 : 1.0;
  const saemStabFactor = m3BiasRescued ? 0.88 : 1.0;
  const conditionNumber = Math.round(baseKappa * collinearitySpike * sparseKappaMult * saemStabFactor);

  const clEtaShrinkagePct = Number(
    Math.min(
      52,
      Math.max(
        7.5,
        12.4 +
          stage1SparsePenalty * 2.1 +
          extraUnneeded * 3.4 -
          (foundB ? 1.5 : 0) -
          (foundC ? 1.5 : 0) -
          (m3BiasRescued ? 1.6 : 0)
      )
    ).toFixed(1)
  );
  const epsShrinkagePct = Number(
    Math.min(34, Math.max(9.0, 14.2 + extraUnneeded * 2.2 + (stage1SparsePenalty > 0 ? 4.5 : 0))).toFixed(1)
  );

  const meanResidual = mean(allCwres);
  const residualVariance =
    allCwres.reduce((acc, v) => acc + (v - meanResidual) ** 2, 0) / Math.max(allCwres.length - 1, 1);

  // Descriptive time-bin medians and simulated intervals, without replicate VPC fits.
  const uniqueTimes = Array.from(new Set(updatedScatter.map((p) => p.time_hr))).sort((a, b) => a - b);
  const median = (sorted: number[]) => {
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };
  const sigmaBand = Math.sqrt((omegaClPct / 100) ** 2 + 0.14 ** 2);
  let inside90Count = 0;
  const vpcBins: VpcBinPoint[] = uniqueTimes.map((t) => {
    const bin = updatedScatter.filter((p) => p.time_hr === t);
    const dvs = bin.map((p) => p.dv_ngMl).sort((a, b) => a - b);
    const preds = bin.map((p) => p.predUpdated_ngMl).sort((a, b) => a - b);
    const p50Pred = median(preds);
    // Count pointwise coverage. The chart summarizes bands around the median prediction.
    for (const pt of bin) {
      const lo = pt.predUpdated_ngMl * Math.exp(-1.645 * sigmaBand);
      const hi = pt.predUpdated_ngMl * Math.exp(1.645 * sigmaBand);
      if (pt.dv_ngMl >= lo && pt.dv_ngMl <= hi) inside90Count++;
    }
    return {
      time_hr: t,
      obsP50: Number(median(dvs).toFixed(1)),
      predP50: Number(p50Pred.toFixed(1)),
      predP05: Number((p50Pred * Math.exp(-1.645 * sigmaBand)).toFixed(1)),
      predP95: Number((p50Pred * Math.exp(1.645 * sigmaBand)).toFixed(1)),
    };
  });
  const coveragePct = Number(((inside90Count / observationCount) * 100).toFixed(1));

  const bothFound = foundB && foundC;
  const reviewPassed = bothFound && ofvRuleMet && !overParameterized && (!m3Required || m3BiasRescued);
  // Recognizing the scenario factors earns partial credit even if the proxy objective worsens.
  const modelDelta = reviewPassed ? 22 + (m3BiasRescued ? 5 : 0)
    : bothFound ? 12 + (m3BiasRescued ? 4 : 0)
    : foundB || foundC ? 2 + (m3BiasRescued ? 3 : 0) : -18;
  const regDelta = reviewPassed ? 12 + (m3BiasRescued ? 3 : 0)
    : bothFound ? 5 + (m3BiasRescued ? 2 : 0)
    : foundB || foundC ? -2 + (m3BiasRescued ? 2 : 0) : -12;
  const blqFeedback = !m3Required
    ? (language === 'en' ? `original fraction below ${STAGE3_RULES.blqPct}%, M3 rule inactive` : `原始比例低于 ${STAGE3_RULES.blqPct}%，不触发 M3 规则`)
    : m3BiasRescued ? pick(language, '已应用高 BLQ 情景的 M3 规则', 'M3 rule applied to high BLQ') : pick(language, '高 BLQ 情景尚未选择 M3', 'M3 still required for high BLQ');
  const summaryZh = [
    (language === 'en' ? `Prespecified factors in B ${foundB ? 'identified' : 'missed'}, C ${foundC ? 'identified' : 'missed'}.` : `预设因素识别情况为 B ${foundB ? '命中' : '未命中'}、C ${foundC ? '命中' : '未命中'}。`),
    (language === 'en' ? `ΔOFV proxy ${deltaOfv}, ${ofvRuleMet ? 'meeting' : 'missing'} the teaching threshold (≤ ${STAGE3_RULES.deltaOfv}).` : `ΔOFV 代理值 ${deltaOfv}，${ofvRuleMet ? '达到' : '未达'}教学阈值（≤ ${STAGE3_RULES.deltaOfv}）。`),
    (language === 'en' ? `BLQ across all times ${blqCount}/${observationCount} (~${blqFractionPct}%), ${blqFeedback}.` : `全时段 BLQ ${blqCount}/${observationCount}（约 ${blqFractionPct}%），${blqFeedback}。`),
    overParameterized ? pick(language, '冗余参数过多。', 'Too many redundant parameters.') : '',
    (language === 'en' ? `Stage ${reviewPassed ? 'passed' : 'requires review'}. Model suitability requires separate validation.` : `本关${reviewPassed ? '通过' : '需复核'}。模型适用性需另行验证。`),
  ].filter(Boolean).join(language === 'en' ? ' ' : '');

  return {
    estimationMethod,
    ofv,
    deltaOfv,
    ofvRuleMet,
    reviewPassed,
    nParamsAdded,
    omegaClPct,
    sparseSamplingPenalty: stage1SparsePenalty,
    eventPenalty: stage2ShockNoise,
    rmsePct,
    conditionNumber,
    clEtaShrinkagePct,
    epsShrinkagePct,
    residualMean: Number(meanResidual.toFixed(2)),
    residualSd: Number(Math.sqrt(residualVariance).toFixed(2)),
    inside90Count,
    coveragePct,
    observationCount,
    blqCount,
    blqFractionPct,
    m3Required,
    m3BiasRescued,
    cohortAMeanCwres: cAMean,
    cohortBMeanCwres: cBMean,
    cohortCMeanCwres: cCMean,
    foundCohortB: foundB,
    foundCohortC: foundC,
    overParameterized,
    updatedScatter,
    vpcBins,
    regTrustDelta: regDelta,
    modelCredibilityDelta: modelDelta,
    summaryZh,
  };
}

// ============================================================================
// 5. Stage 4 — Cross-Functional Crisis War Room (3 Simultaneous Escalations)
// ============================================================================

export type CmcCrisisChoice = 'RBA_BRIDGE_POPPK_POOL' | 'BLIND_SAME_DOSE_SWAP' | 'PAUSE_REMAKE_FFP';
export type ClinOpsToleranceChoice = 'D_OPTIMAL_ACTUAL_TIME' | 'ALLOW_NOMINAL_TIME' | 'REFUSE_KEEP_STRICT';
export type ExtraCrisisChoice = 'STRATEGIC_QUANT' | 'COMPROMISE_PASSIVE' | 'IGNORE_PUSH_THROUGH';

export interface Stage4Decisions {
  cmcChoice: CmcCrisisChoice;
  clinOpsChoice: ClinOpsToleranceChoice;
  extraChoice: ExtraCrisisChoice;
}

export interface Stage4Outcome {
  signedExposureBiasPct: number; // SIGNED: negative = tablet lower F_rel than FFP, positive = higher!
  residualExposureBiasPct: number; // Absolute magnitude for summary display
  cmaxBiasPct: number;
  etaShrinkagePct: number;
  extraCrisisDeficiency: boolean;
  crisisBSummaryZh: string;
  crisisCSummaryZh: string;
  extraCrisisTitleZh: string;
  extraCrisisSummaryZh: string;
  monthsElapsed: number;
  budgetSpentM: number;
  regTrustDelta: number;
  clinOpsTrustDelta: number;
  modelCredibilityDelta: number;
}

export function getStage4ExtraCrisisCopy(id: Stage4ExtraCrisisId, language: Language = 'zh') {
  switch (id) {
    case 'ADA_DRUG_TOLERANCE_BLINDSPOT':
      return {
        titleZh: pick(language, '突发危机 D：生物分析高药物耐受性 ADA 盲区 vs 医学总监质疑', 'Crisis D — could poor assay drug tolerance mask ADA?'),
        descZh: pick(language, 'II 期研究的 ADA 检测方法可耐受的药物浓度上限为 5 μg/mL，高剂量组谷浓度却达到 28 μg/mL。该组观察到的 ADA 阳性率为 2%，需评估药物干扰。', 'The phase 2 ADA assay tolerates drug concentrations up to 5 μg/mL. The high-dose trough is 28 μg/mL. Assess whether drug interference could explain the observed 2% ADA positivity rate.'),
        optBest: pick(language, '改用耐药物干扰能力更强的酸解离法复测留样，评估滴度与清除率的关系', 'Retest stored samples with a more drug-tolerant acid dissociation assay and assess the relationship between titer and clearance'),
        optMid: pick(language, '暂不复测历史样本，在 Phase 3 方案中切换高耐受试剂盒', 'Defer retesting and introduce a drug-tolerant kit in phase 3'),
        optBad: pick(language, '沿用现行已验证方法结果，将低 ADA 率直接写入 EOP2 简报', 'Use the current validated assay and report low ADA incidence in the EOP2 briefing'),
      };
    case 'MRCT_REGIONAL_IMBALANCE':
      return {
        titleZh: pick(language, '突发危机 D：全球 MRCT 东亚队列 3–4 级毒性高出欧美 20%！', 'Crisis D — grade 3–4 toxicity is 20% higher in the East Asian MRCT cohort than in Western cohorts'),
        descZh: pick(language, '区域注册团队建议将亚洲受试者的起始剂量降低 25%。东亚队列的平均体重比欧美队列低 18 kg，G-CSF 使用率仅为后者的四分之一。', 'The regional regulatory affairs team proposes a 25% lower starting dose in Asia. Mean weight in the East Asian cohort is 18 kg lower than in the European and US cohorts. G-CSF use is one quarter as frequent.'),
        optBest: pick(language, '按 ICH E17 的思路区分体重、药物基因组学等内在因素和 G-CSF 使用等外在因素，维持统一起始剂量并统一支持治疗方案', 'Separate intrinsic weight/PGx factors from extrinsic G-CSF use per ICH E17. Keep one starting dose and harmonize supportive care.'),
        optMid: pick(language, '将日本/东亚拆出独立桥接队列评估低剂量耐受性，分区递交注册', 'Use a separate Japanese/East Asian cohort to bridge tolerability at lower doses and file regionally'),
        optBad: pick(language, '将亚洲 III 期起始剂量下调 25%，与欧美同步入组，期望降低当地不良事件发生率', 'Lower phase 3 starting doses in Asia by 25% and enroll alongside Western cohorts to limit local AEs'),
      };
    case 'COMMERCIAL_Q6W_SC_PRESSURE':
      return {
        titleZh: pick(language, '突发危机 D：商业部临时要求 Phase 3 同步推出 Q6W/SC 便捷给药方案！', 'Crisis D — the commercial team wants a Q6W or SC option in phase 3'),
        descZh: pick(language, '竞争产品已获批皮下注射或延长给药间隔。商业团队预计，如不立即切换给药方案，项目净现值可能下降 30%。', 'A competing product has gained approval for SC or less frequent dosing. The commercial team forecasts a 30% drop in net present value without an immediate switch.'),
        optBest: pick(language, '加入小型 PK 桥接队列，采用本情景预设标准（Cavg 与 Ctrough 比值均 ≥0.80，Cmax 低于上限）', 'Embed a small PK bridging cohort. In this exercise both Cavg and Ctrough ratios must be ≥0.80 and Cmax must stay below the upper limit.'),
        optMid: pick(language, '维持现有方案申报，获批后再开展新方案的独立 III 期桥接试验', 'Pursue initial approval on the existing regimen and run a separate postmarketing phase 3 bridge'),
        optBad: pick(language, '按每月总暴露相同的假设，将 III 期给药间隔延长至原来的两倍，不另设 PK 桥接队列', 'Double the phase 3 dosing interval at constant monthly exposure and omit the PK cohort'),
      };
    case 'LATE_CYCLE_TOLERABILITY_PUSHBACK':
      return {
        titleZh: pick(language, '突发危机 D：研究者反馈 Cycle 3+ 迟发 2–3 级耐受崩塌，被迫减量率达 38%！', 'Crisis D — delayed grade 2–3 intolerance from cycle 3 requires dose reductions in 38%'),
        descZh: pick(language, '首周期 DLT 结果看似可接受。第 3–4 周期，多名患者因持续腹泻、疲劳或皮疹停药，商业团队仍希望采用最大耐受剂量。', 'Cycle 1 DLTs looked reassuring. By cycles 3–4, persistent diarrhea, fatigue and rash are driving treatment interruptions. The commercial team still favors the MTD.'),
        optBest: pick(language, '量化多周期 RDI、PRO-CTCAE 与暴露四分位迟发毒性，将减量/间歇方案纳入无缝双剂量优化', 'Analyze multicycle RDI, PRO-CTCAE and delayed toxicity by exposure quartile. Include lower or intermittent dosing in a seamless two-dose study.'),
        optMid: pick(language, '保持高起始剂量不变，在方案中扩充允许医师按需减量与预防性支持用药条款', 'Keep the high starting dose and allow more reductions and preventive supportive care'),
        optBad: pick(language, '以 Cycle 1 经典 DLT 窗口零超标为据，向高管与监管维持高剂量单臂推进计划', 'Use cycle 1 DLT results to defend a high-dose single-arm program to management and regulators'),
      };
  }
}

export interface Stage4CmcCopy {
  titleZh: string;
  alertPrefixZh: string;
  groupTitleZh: string;
  optBridgeLabel: string;
  optBridgeDesc: string;
  optBlindLabel: string;
  optBlindDesc: string;
  optPauseLabel: string;
  optPauseDesc: string;
}

export function getStage4CmcCrisisCopy(asset: CampaignAsset, language: Language = 'zh'): Stage4CmcCopy {
  const arch = asset.physics.archetype;
  if (arch === 'AUTOIMMUNE_MAB' || arch === 'CD3_TCE' || arch === 'CNS_BBB_MAB') {
    return {
      titleZh: (language === 'en' ? `Crisis B — CMC cell line/process switch to a concentrated prefilled syringe (Process 1 → 2). Stock lasts ${asset.cmcProfile.ffpStockWeeksLeft} weeks.` : `危机 B：CMC 细胞株/工艺转场（Process 1 → Process 2 高浓度预充针）${asset.cmcProfile.ffpStockWeeksLeft} 周后耗尽旧批！`),
      alertPrefixZh: pick(language, '原 Phase 1/2 临床用液态冻存制剂库存告急，需切入商业化 Process 2 工艺或高浓度皮下预充注射器（糖型/黏度略有漂移）。', 'Phase 1/2 frozen liquid stock is low. Commercial Process 2 or a concentrated SC prefilled syringe could change glycosylation or viscosity.'),
      groupTitleZh: pick(language, '生物药工艺/给药装置桥接决策', 'Bridge a biologic process or device change'),
      optBridgeLabel: pick(language, '按体外释放与早期 PK 微调切换 + 并行 PK/ADA 可比性桥接 + PopPK 工艺协变量池化', 'Adjust using release data and early PK, compare PK/ADA in parallel and add process to pooled PopPK'),
      optBridgeDesc: pick(language, '不中断入组，强制在 eCRF 标注工艺批次与注射部位并并行完成 ICH Q5E PK/免疫原性桥接。', 'Keep enrolling, record batch and injection site in the eCRF, and assess PK and immunogenicity comparability under ICH Q5E.'),
      optBlindLabel: pick(language, '维持原标称剂量直接切入 Process 2 / 商业预充针，保持临床盲态连贯', 'Switch to Process 2 or the commercial prefilled syringe at the same nominal dose to maintain blinding'),
      optBlindDesc: pick(language, '假设分析表征相似即可等效替换，计划在 BLA 获批后再视情况补充上市后可比性。', 'Assume analytical similarity permits substitution and consider further comparability work after BLA approval.'),
      optPauseLabel: pick(language, '暂停全球入组，由 CDMO 应急加急重排一批旧 Process 1 临床工艺原液', 'Pause global enrollment and have the CDMO expedite another Process 1 clinical batch'),
      optPauseDesc: pick(language, 'III 期前仅使用一种工艺，避免工艺或糖型差异干扰主要终点分析。', 'Use one process until phase 3 to avoid confounding the primary endpoint with process or glycoform changes.'),
    };
  }
  if (arch === 'TOPO1_ADC') {
    return {
      titleZh: (language === 'en' ? `Crisis B — ADC conjugation changes may affect DAR and free payload. Stock lasts ${asset.cmcProfile.ffpStockWeeksLeft} weeks.` : `危机 B：ADC 偶联工艺升级（DAR 分布与游离载荷微量偏移）${asset.cmcProfile.ffpStockWeeksLeft} 周后断供！`),
      alertPrefixZh: pick(language, '早期小试偶联批次即将耗尽，商业化放大批次的 DAR 均值与连接子稳定性存在潜在暴露偏移风险。', 'Pilot conjugation batches are nearly exhausted. Differences in mean DAR and linker stability at commercial scale may shift exposure.'),
      groupTitleZh: pick(language, 'ADC 商业放大工艺桥接决策', 'Bridge commercial ADC scale-up'),
      optBridgeLabel: pick(language, '同步采血监测完整 ADC / 游离载荷三分析物 + PopPK 工艺批次协变量桥接池化', 'Monitor three analytes including intact ADC and free payload. Pool PopPK data with a batch covariate.'),
      optBridgeDesc: pick(language, '切换至商业规模生产的批次，量化游离载荷暴露变化，并核查 III 期剂量与间质性肺病相关风险。', 'Switch to commercial batches, quantify any free payload shift and check the phase 3 dose against the ILD safety margin.'),
      optBlindLabel: pick(language, '直接按原 mg/kg 标称剂量盲切商业放大批次，仅保留原稀疏总抗体采血', 'Switch at the same nominal mg/kg dose and keep only sparse total antibody sampling'),
      optBlindDesc: pick(language, '减少中心实验室多分析物检测开销，依赖 CMC 放行标准替代临床 PK 桥接。', 'Reduce multianalyte testing costs and rely on CMC release specifications in place of a clinical PK bridge.'),
      optPauseLabel: pick(language, '暂停临床入组并加急返工小试偶联工艺补产临床样品', 'Pause enrollment and expedite more clinical supply using the pilot conjugation process'),
      optPauseDesc: pick(language, '彻底避免商业放大工艺差异引入 Phase 2 混杂，承担长时间停摆与高额返工成本。', 'Avoid confounding phase 2 with scale-up differences at the cost of delay and rework.'),
    };
  }
  if (arch === 'GALNAC_SIRNA') {
    return {
      titleZh: (language === 'en' ? `Crisis B — switch from vials to commercial autoinjectors. Stock lasts ${asset.cmcProfile.ffpStockWeeksLeft} weeks.` : `危机 B：核酸注射剂由西林瓶切入商业化自动注射笔（Auto-Injector）${asset.cmcProfile.ffpStockWeeksLeft} 周后断供！`),
      alertPrefixZh: pick(language, '早期临床西林瓶库存见底，商业自动注射笔在皮下注射深度与高浓度溶液黏度上可能影响局部吸收速率。', 'Early clinical vials are running out. Changes in SC injection depth and viscosity with the commercial pen may affect absorption.'),
      groupTitleZh: pick(language, '核酸装置切换桥接决策', 'Bridge an oligonucleotide delivery device'),
      optBridgeLabel: pick(language, '并行开展健康人单剂装置 PK/PD 桥接 + 在患者队列中标记装置协变量联合建模', 'Run a single-dose PK/PD bridge in healthy volunteers and model device use as a patient covariate'),
      optBridgeDesc: pick(language, '在维持供应的同时，评估皮下吸收速率和第 90 天靶蛋白水平下降幅度是否具有可比性。', 'Maintain supply and assess comparability of SC absorption and target protein knockdown at day 90.'),
      optBlindLabel: pick(language, '直接无桥接切入商业自动注射笔，仅依赖体外注射推力测试放行', 'Switch to the commercial pen without bridging, relying on in vitro force testing'),
      optBlindDesc: pick(language, '省去健康人装置桥接研究费用，假设皮下注射装置不影响肝内 RISC 终末药效。', 'Save the volunteer study cost and assume the device has no effect on late hepatic RISC activity.'),
      optPauseLabel: pick(language, '暂停患者入组，应急重灌装传统 Phase 1 西林瓶维持试验', 'Pause enrollment and refill the original phase 1 vials'),
      optPauseDesc: pick(language, '延后商业注射笔切换至上市后补充申请（PAS），牺牲早期上市商业竞争力。', 'Defer the pen to a postapproval supplement (PAS) and give up a competitive advantage at launch.'),
    };
  }
  if (arch === 'ALPHA_RLT') {
    return {
      titleZh: (language === 'en' ? `Crisis B — the radionuclide supplier moves to no-carrier-added production with different specific activity in ${asset.cmcProfile.ffpStockWeeksLeft} weeks` : `危机 B：核药同位素供源切换（有载体 → 无载体 NCA 工艺与螯合比活度变化）${asset.cmcProfile.ffpStockWeeksLeft} 周后生效！`),
      alertPrefixZh: pick(language, '核心放射性核素上游供源切入商业化高比活度路线，可能微调肿瘤摄取饱和度与肾脏停留清除速率。', 'A commercial high-specific-activity process may alter tumor uptake saturation, renal residence time and clearance.'),
      groupTitleZh: pick(language, '核药供源与剂量学桥接决策', 'Bridge the radionuclide source and dosimetry'),
      optBridgeLabel: pick(language, '切入新核素供源并嵌入前 12 例 SPECT/CT 器官剂量学子队列 + PopPK 供源协变量校准', 'Switch supply, add SPECT/CT organ dosimetry for the first 12 patients and model source as a PopPK covariate'),
      optBridgeDesc: pick(language, '不中断患者治疗，同步量化肾脏/红骨髓吸收剂量变化以满足 FDA 核药 CMC/剂量学审评。', 'Keep treating patients while quantifying changes in kidney and red marrow absorbed doses for FDA CMC and dosimetry review.'),
      optBlindLabel: pick(language, '按相同 MBq 标称活度直接切换新供源，取消额外 SPECT/CT 影像剂量学采集', 'Switch at the same nominal activity in MBq without additional SPECT/CT dosimetry'),
      optBlindDesc: pick(language, '降低核医学中心扫描排期负担，默认相同 MBq 活度对应完全一致的器官吸收剂量。', 'Reduce scanning burden by assuming equal activity in MBq yields identical organ absorbed doses.'),
      optPauseLabel: pick(language, '暂停入组等待旧供源反应堆检修重启以维持同源核素', 'Pause enrollment pending maintenance and restart of the original reactor'),
      optPauseDesc: pick(language, '避免核素比活度差异混入队列，承受反应堆排期不确定性导致的长期停摆。', 'Avoid pooling different specific activities but accept an uncertain delay.'),
    };
  }
  if (arch === 'ANTIMICROBIAL_PKPD') {
    return {
      titleZh: (language === 'en' ? `Crisis B — switch from lyophilized vials to commercial premixed IV bags. Production ends in ${asset.cmcProfile.ffpStockWeeksLeft} weeks.` : `危机 B：静注冻干粉针切入商业预混输液袋（Premix Bag）${asset.cmcProfile.ffpStockWeeksLeft} 周后停产旧批！`),
      alertPrefixZh: pick(language, '旧冻干粉针即将断供，新预混输液袋的输注体积与稳定缓冲体系改变可能影响 ICU 延长输注的游离浓度达标曲线。', 'The new premix changes infusion volume and buffer composition. These could affect free drug target attainment during extended ICU infusions.'),
      groupTitleZh: pick(language, '静注剂型与输注相容性桥接决策', 'Bridge the IV formulation and infusion compatibility'),
      optBridgeLabel: pick(language, '并行开展交叉输注 PK 桥接 + PopPK 剂型/输注时长协变量校准确证 %fT>MIC', 'Run a crossover infusion PK study and estimate %fT>MIC using PopPK formulation and infusion duration effects'),
      optBridgeDesc: pick(language, '无缝切入 ICU 预混输液袋并证明 3 小时延长输注的游离暴露与 PTA 完全等效。', 'Switch ICU sites to premixed bags and evaluate free exposure and PTA during 3-hour infusions.'),
      optBlindLabel: pick(language, '直接按同等克数切换预混袋并缩短输注检查记录，免做 PK 桥接', 'Switch at the same dose in grams, simplify infusion records and omit PK bridging'),
      optBlindDesc: pick(language, '假设静注药物 100% 入血无需任何输注曲线与稳定降解实测校验。', 'Assume 100% IV bioavailability eliminates the need to assess infusion profiles or degradation.'),
      optPauseLabel: pick(language, '暂停重症 ICU 入组，加急复产旧冻干粉针', 'Pause ICU enrollment and expedite production of lyophilized vials'),
      optPauseDesc: pick(language, '规避一切剂型变更风险，但导致重症耐药菌临床中心大量流失。', 'Avoid formulation risk but lose sites treating severe resistant infections.'),
    };
  }
  return {
    titleZh: (language === 'en' ? `Crisis B — production of early FFP capsules ends in ${asset.cmcProfile.ffpStockWeeksLeft} weeks` : `危机 B：CMC ${asset.cmcProfile.ffpStockWeeksLeft} 周后停产早期 FFP 胶囊！`),
    alertPrefixZh: asset.cmcProfile.cmcAlertSummaryZh,
    groupTitleZh: pick(language, 'CMC 剂型桥接决策', 'Bridge the CMC formulation change'),
    optBridgeLabel: pick(language, '暴露等效微调换药 + 并行交叉 rBA + PopPK 剂型协变量池化', 'Adjust for equivalent exposure, run crossover relative BA and pool PopPK with a formulation covariate'),
    optBridgeDesc: pick(language, '按试算比例调整商业片剂量继续入组，强制记录 FORM/餐态并并行完成正式 rBA 研究。', 'Continue enrollment at an adjusted tablet dose, record FORM and meal status, and conduct a formal relative BA study.'),
    optBlindLabel: pick(language, '维持原标称毫克数平滑切入新商业剂型，保持中心盲态与给药连贯', 'Switch at the same nominal dose in mg to preserve blinding and continuity'),
    optBlindDesc: pick(language, '避免频繁更改片剂规格引起研究者混淆，计划在 III 期前再补做商业片 BE 验证。', 'Avoid confusion over tablet strengths and test commercial tablet BE before phase 3.'),
    optPauseLabel: pick(language, '暂停入组并由 CDMO 应急加急重产一批 Phase 1 FFP 胶囊', 'Pause enrollment and have the CDMO expedite another batch of phase 1 FFP capsules'),
    optPauseDesc: pick(language, '在 II 期仅使用一种剂型，避免剂型差异干扰疗效终点分析。', 'Use a single formulation to avoid confounding phase 2 efficacy at EOP2.'),
  };
}

export interface Stage6PillarCopy {
  ddiTitleZh: string;
  ddiOptions: Array<{ id: Stage6Decisions['ddiStrategy']; label: string; desc: string }>;
  qtcTitleZh: string;
  qtcOptions: Array<{ id: Stage6Decisions['qtcStrategy']; label: string; desc: string }>;
  renalTitleZh: string;
  hepaticTitleZh: string;
}

export function getStage6ModalityPillarCopy(asset: CampaignAsset, language: Language = 'zh'): Stage6PillarCopy {
  const lowFm = asset.physics.fmMajorPathway < 0.1;
  const isRlt = asset.physics.archetype === 'ALPHA_RLT';
  const isAbx = asset.physics.archetype === 'ANTIMICROBIAL_PKPD';

  if (lowFm) {
    return {
      ddiTitleZh: isRlt
        ? pick(language, '1. 放射性药物与肾保护措施或螯合剂的相互作用（非 CYP 途径）', '1. Radiopharmaceutical interactions with renal protection and chelation (non-CYP pathways)')
        : isAbx
        ? pick(language, '1. 经肾排泄抗感染药的转运体及其他非 CYP 相互作用（低 fm）', '1. Transporter and non-CYP interactions for a renally cleared antibiotic (low fm)')
        : pick(language, '1. 生物药和寡核苷酸的作用机制与细胞因子介导的相互作用', '1. Mechanistic and cytokine-mediated interactions for biologics and oligonucleotides'),
      ddiOptions: [
        {
          id: 'PBPK_WAIVER_ONLY',
          label: pick(language, '本情景中 fm <0.10，提交机制及细胞因子相关评估，申请免做强抑制剂临床研究', 'For this scenario with fm <0.10, request a waiver of a clinical strong-inhibitor study and submit a mechanistic and cytokine assessment'),
          desc: pick(language, '减少不必要的临床相互作用研究，节省时间和费用。', 'Avoid unnecessary clinical interaction studies and reduce time and cost.'),
        },
        {
          id: 'CLINICAL_DDI_PLUS_PBPK',
          label: pick(language, '仍按传统小分子模板补做健康人强 CYP3A4 抑制剂临床 DDI + PBPK', 'Follow a small-molecule template with a strong CYP3A4 inhibitor study in healthy volunteers plus PBPK'),
          desc: pick(language, '最保守的“全套补齐”做法，但对非 CYP 清除模态存在过度临床试验与预算浪费风险。', 'A full program may waste resources on a modality cleared by non-CYP pathways.'),
        },
        {
          id: 'DEFER_TO_PMR',
          label: pick(language, '未提交机制与细胞因子评估材料，直接推迟至上市后 PMR', 'Defer to a PMR without submitting a mechanistic or cytokine assessment'),
          desc: pick(language, '豁免依据不足，可能收到补充资料要求或需要在说明书中增加警示。', 'Lack of evidence for a waiver may lead to further questions or labeling warnings.'),
        },
      ],
      qtcTitleZh: pick(language, '2. 心脏安全性与单独开展 TQT 研究的必要性', '2. Cardiac safety and the need for a separate thorough QT (TQT) study'),
      qtcOptions: [
        {
          id: 'CQTC_WAIVER',
          label: pick(language, '依据大分子/低 hERG 风险机制提交高质量 C-QTc / 集中 ECG 科学豁免独立 TQT', 'Use mechanistic risk, high-quality C-QTc and centrally read ECGs to request a waiver of a separate TQT study'),
          desc: pick(language, '在本模拟中，PK 证据和安全裕度满足条件时，基础预算减少 140 万美元。', 'In this simulation, adequate PK evidence and a sufficient safety margin reduce the base budget by $1.4M.'),
        },
        {
          id: 'STANDALONE_TQT',
          label: pick(language, '单独开展四臂 TQT 研究，以莫西沙星为阳性对照', 'Add a four-arm TQT study with a positive control (moxifloxacin)'),
          desc: pick(language, '这会增加 280 万美元和 2 个月。对部分大分子或 hERG 安全裕度较大的药物，额外信息可能有限。', 'This adds $2.8M and 2 months. It may provide little additional information for some large molecules or drugs with a wide hERG margin.'),
        },
        {
          id: 'MINIMAL_ECG',
          label: pick(language, '仅保留站点常规单次心电图，不做中心判读与暴露-QTc 关联分析', 'Keep only routine site ECGs without central reading or exposure–QTc analysis'),
          desc: pick(language, '缺少符合 ICH E14 规范的心脏安全论证包，触发审评缺陷风险。', 'Insufficient cardiac safety evidence under ICH E14 could lead to review deficiencies.'),
        },
      ],
      renalTitleZh: isRlt
        ? pick(language, '3. 核药肾损与器官吸收剂量分层（Section 8.6 肾保护边界）', '3. Renal impairment and organ absorbed dose for radiopharmaceuticals (Section 8.6)')
        : pick(language, '3. 肾功能不全标签策略（FDA 2024 肾损指南 / PopPK 外推）', '3. Renal impairment labeling (2024 FDA guidance and PopPK extrapolation)'),
      hepaticTitleZh: pick(language, '4. 肝功能不全标签策略（FDA 肝损游离暴露与机理评估）', '4. Hepatic impairment labeling (unbound exposure and mechanistic evaluation)'),
    };
  }

  return {
    ddiTitleZh: pick(language, '1. CYP 酶和转运体介导的相互作用（ICH M12）。考虑主要途径的代谢分数 fm。', '1. CYP- and transporter-mediated interactions (ICH M12). Consider the fraction metabolized by the main pathway (fm).'),
    ddiOptions: [
      {
        id: 'CLINICAL_DDI_PLUS_PBPK',
        label: pick(language, '以临床强抑制剂研究为基础，用经过评估的 PBPK 模型预测较弱抑制剂的影响，另行评估诱导作用', 'Use a clinical strong-inhibitor study to inform PBPK predictions for weaker inhibitors. Assess induction separately.'),
        desc: pick(language, '高 fm 通路金标准：以临床强抑制剂锚定模型并一次性覆盖全谱合用药标签。', 'With high fm, a strong-inhibitor study can anchor labeling for a range of concomitant drugs.'),
      },
      {
        id: 'PBPK_WAIVER_ONLY',
        label: pick(language, '用体外数据与 PBPK 分析申请免做该途径的强抑制剂临床研究，另行评估诱导作用', 'Use in vitro data and PBPK to request a waiver of a strong-inhibitor study for this pathway. Assess induction separately.'),
        desc: pick(language, '本模拟在 0.10 ≤ fm < 0.45 时要求模型可信度高、PK 评审通过，并假定 PBPK 已针对该用途验证。fm ≥ 0.45 时需临床数据。这些分界仅用于教学。', 'For 0.10 ≤ fm < 0.45, the simulation requires high model credibility and a successful PK review and assumes PBPK verification for this use. It requires clinical data at fm ≥ 0.45. These cutoffs are teaching assumptions.'),
      },
      {
        id: 'DEFER_TO_PMR',
        label: pick(language, '跳过临床 DDI 与定量外推，申请上市后 PMR 并在说明书暂写禁用合用', 'Defer DDI studies and modeling to a PMR with an interim contraindication'),
        desc: pick(language, '短期省钱提速，但会在 Section 7 引入严格禁忌限制商业放量。', 'Saves time and money up front but restricts use under Section 7.'),
      },
    ],
    qtcTitleZh: pick(language, '2. ICH E14 / S7B 心脏安全策略（需结合 hERG 安全窗与上游 PK 可信度权衡）', '2. ICH E14/S7B cardiac safety. Consider the hERG margin and PK data quality.'),
    qtcOptions: [
      {
        id: 'CQTC_WAIVER',
        label: pick(language, '提交高质量浓度–QTc 分析及两项阴性的核心非临床研究结果，申请免做独立 TQT 研究', 'Request a waiver of a separate TQT study using high-quality concentration–QTc data and negative results in both core S7B assays'),
        desc: pick(language, '在本模拟中，hERG 安全裕度达到 25 倍且 PK 模型依据充分时，基础预算减少 140 万美元。否则申请不获接受。', 'In this simulation, an hERG margin of at least 25-fold and adequate PK model support reduce the base budget by $1.4M. Otherwise the request is denied.'),
      },
      {
        id: 'STANDALONE_TQT',
        label: pick(language, '开展独立 TQT（含莫西沙星阳性对照）彻底消除 QTc 审评争议', 'Run a dedicated TQT study with moxifloxacin as a positive control'),
        desc: pick(language, '本情景中，hERG 安全裕度低于 25 倍或 PK 模型依据不足时，可考虑单独开展 TQT 研究以减少追加研究的风险。', 'In this scenario, choose a TQT study to avoid a PMR if the hERG margin is narrow (<25×) or PK estimates are biased.'),
      },
      {
        id: 'MINIMAL_ECG',
        label: pick(language, '仅靠常规安全心电图申报，不做 C-QTc 也不做 TQT', 'Submit routine safety ECGs alone without concentration–QTc analysis or TQT'),
        desc: pick(language, '违反 ICH E14 心脏安全底线，大概率触发重大发补或 PMR。', 'Insufficient evidence under ICH E14 may lead to a major information request or a PMR.'),
      },
    ],
    renalTitleZh: pick(language, '3. 肾功能不全标签策略（FDA 2024 肾损指南游离暴露 + PopPK）', '3. Renal impairment labeling under FDA’s 2024 guidance using unbound exposure and PopPK'),
    hepaticTitleZh: pick(language, '4. 肝功能不全标签策略（FDA 肝损游离暴露 AUCu 定标）', '4. Hepatic impairment labeling based on unbound AUC (AUCᵤ)'),
  };
}

export function evaluateStage4Crises(asset: CampaignAsset, dec: Stage4Decisions, language: Language = 'zh'): Stage4Outcome {
  const { physics } = asset;
  let months = 5.5;
  let budget = 3.2;
  let regDelta = 0;
  let opsDelta = 0;
  let modelDelta = 0;

  // Crisis B: CMC FFP (SIGNED exposure bias preserves direction: F_rel < 1 => under-exposure!)
  let signedExposureBiasPct = 0;
  let residualExposureBiasPct = 3.2;
  let crisisBSummaryZh = '';
  if (dec.cmcChoice === 'RBA_BRIDGE_POPPK_POOL') {
    months += 1.5;
    budget += 1.4;
    regDelta += 12;
    opsDelta += 8;
    modelDelta += 8;
    signedExposureBiasPct = 0;
    residualExposureBiasPct = 3.2;
    crisisBSummaryZh =
      pick(language, '暴露等效微调换药 + 交叉 rBA + PopPK 剂型协变量（F_rel/Ka）无损池化：试验零中断，残余暴露误差仅 3.2%！', 'A dose adjustment, crossover rBA study and formulation covariates (Frel/Ka) let you pool data without interrupting the trial. Residual exposure error is 3.2%.');
  } else if (dec.cmcChoice === 'BLIND_SAME_DOSE_SWAP') {
    signedExposureBiasPct = Math.round((asset.cmcProfile.trueTabletFrelVsFfp - 1) * 100);
    residualExposureBiasPct = Math.abs(signedExposureBiasPct);
    opsDelta += 4;
    regDelta -= 18;
    modelDelta -= 16;
    const signStr = signedExposureBiasPct >= 0 ? (language === 'en' ? `+${signedExposureBiasPct}% (risk of overexposure)` : `+${signedExposureBiasPct}%（超额暴露风险）`) : (language === 'en' ? `${signedExposureBiasPct}% (severe underexposure)` : `${signedExposureBiasPct}%（严重暴露不足）`);
    crisisBSummaryZh = (language === 'en' ? `Switching formulations without calibration introduces a systematic bias of ${signStr}, distorting Stage 5 exposure and NDA CTD 2.7.1.` : `盲换商业剂型引入 ${signStr} 未校准系统偏倚，直接扭曲 Stage 5 真实暴露与 NDA CTD 2.7.1！`);
  } else {
    signedExposureBiasPct = 0;
    residualExposureBiasPct = 2.0;
    months += 8.5;
    budget += 4.2;
    opsDelta -= 14;
    regDelta += 2;
    crisisBSummaryZh = pick(language, '重新生产旧剂型需 8.5 个月，耗资 420 万美元，进入 III 期前仍需再次更换剂型。', 'Remaking the old formulation costs $4.2M and 8.5 months, and another switch is still due before Phase III.');
  }

  // Crisis C: ClinOps Tolerance Monte Carlo
  const jitterRng = createSeededRng(physics.seed + 777);
  let cmaxBiasPct = 2.1;
  let etaShrinkagePct = 13.8;
  let crisisCSummaryZh = '';
  if (dec.clinOpsChoice === 'D_OPTIMAL_ACTUAL_TIME') {
    let sumErr = 0;
    for (let i = 0; i < 40; i++) sumErr += Math.abs(jitterRng.randn() * 0.032);
    cmaxBiasPct = Number(((sumErr / 40) * 100).toFixed(1));
    etaShrinkagePct = 13.8;
    opsDelta += 14;
    modelDelta += 6;
    regDelta += 6;
    crisisCSummaryZh = (language === 'en' ? `Five D-optimal samples, ±30 min windows and mandatory actual times limit Cmax bias to ${cmaxBiasPct}% and η-shrinkage to 13.8%.` : `D 最优设计设 5 个采样点，允许 ±30 分钟偏差并记录实际时间。Cmax 偏倚为 ${cmaxBiasPct}%，η 收缩率为 13.8%。`);
  } else if (dec.clinOpsChoice === 'ALLOW_NOMINAL_TIME') {
    let sumErr = 0;
    for (let i = 0; i < 40; i++) {
      const dtMin = jitterRng.range(-42, 42);
      sumErr += Math.abs(Math.exp(-0.45 * (dtMin / 60)) - 1);
    }
    cmaxBiasPct = Number(((sumErr / 40) * 100 + 8.6).toFixed(1));
    etaShrinkagePct = 37.2;
    opsDelta += 10;
    modelDelta -= 20;
    regDelta -= 12;
    crisisCSummaryZh = (language === 'en' ? `Nominal times misalign samples. Cmax bias reaches ${cmaxBiasPct}% and CL η-shrinkage reaches 37.2%, above the 25% teaching threshold.` : `使用计划采样时间造成时间错位。Cmax 偏倚为 ${cmaxBiasPct}%，清除率的 η 收缩率为 37.2%，超过本例 25% 的阈值。`);
  } else {
    cmaxBiasPct = 1.7;
    etaShrinkagePct = 9.2;
    months += 2.5;
    opsDelta -= 15;
    modelDelta += 4;
    crisisCSummaryZh = pick(language, '严格限定 ±5 分钟采样窗提高了数据质量，但研究中心的方案偏离增多，入组延迟了 2.5 个月。', 'Strict ±5 min windows improve data quality but increase site deviations and delay enrollment by 2.5 months.');
  }

  // Crisis D: Dynamic Extra Cross-Functional Escalation
  const extraCopy = getStage4ExtraCrisisCopy(physics.stage4ExtraCrisisId, language);
  let extraCrisisSummaryZh = '';
  if (dec.extraChoice === 'STRATEGIC_QUANT') {
    regDelta += 10;
    opsDelta += 8;
    modelDelta += 8;
    budget += 0.8;
    extraCrisisSummaryZh = (language === 'en' ? `Resolved · ${extraCopy.titleZh}. Mechanistic evidence and prior regulatory experience helped the teams agree.` : `已处理“${extraCopy.titleZh}”。机制证据和既往审评经验支持团队达成一致。`);
  } else if (dec.extraChoice === 'COMPROMISE_PASSIVE') {
    months += 2.5;
    regDelta += 1;
    opsDelta -= 2;
    extraCrisisSummaryZh = (language === 'en' ? `Compromise · ${extraCopy.titleZh}. Delays and commercial or regulatory risks remain.` : `对“${extraCopy.titleZh}”采取折中方案。仍有延期及商业或审评风险。`);
  } else {
    regDelta -= 16;
    modelDelta -= 12;
    extraCrisisSummaryZh = (language === 'en' ? `Unresolved · ${extraCopy.titleZh}. The simulated review will request more information.` : `未处理“${extraCopy.titleZh}”。本次模拟将在后续审评中要求补充资料。`);
  }

  return {
    signedExposureBiasPct,
    residualExposureBiasPct,
    cmaxBiasPct,
    etaShrinkagePct,
    extraCrisisDeficiency: dec.extraChoice === 'IGNORE_PUSH_THROUGH',
    crisisBSummaryZh,
    crisisCSummaryZh,
    extraCrisisTitleZh: extraCopy.titleZh,
    extraCrisisSummaryZh,
    monthsElapsed: Number(months.toFixed(1)),
    budgetSpentM: Number(budget.toFixed(1)),
    regTrustDelta: regDelta,
    clinOpsTrustDelta: opsDelta,
    modelCredibilityDelta: modelDelta,
  };
}

// ============================================================================
// 6. Stage 5 — Virtual Phase 2b Trial & Project Optimus Simulator (4 Regimens!)
// ============================================================================

export type DoseTierV2 = 'LOW' | 'MID' | 'HIGH' | 'MODIFIED';

export const PHASE3_RULES = {
  comparatorPct: 34,
  targetPct: 80,
  minTotalN: 220,
  maxTotalN: 960,
  step: 10,
} as const;

export interface Phase3Plan {
  phase3PlanStatus: 'REACHED' | 'OUT_OF_RANGE' | 'UNREACHABLE' | 'INVALID_INPUT';
  expectedIttPct: number | null;
  phase3PowerAtN400Pct: number | null;
  bayesianAssurancePct: number | null; // Predictive probability at total N=400.
  assuranceAtMaxNPct: number | null;
  assuranceLimitPct: number | null;
  recommendedPhase3N: number | null;
  assuranceAtRecommendedNPct: number | null;
}

// Normal CDF approximation. Keep the raw probabilities until display.
function stdNormalCdf(z: number): number {
  if (z === 0) return 0.5;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) * t) * Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

// Both the N search and the interactive planning exercise call this model.
// The percentages returned to the UI are not rounded for decision-making.
function phase3Model(expectedIttPct: number, uncertaintyOmegaPct: number) {
  const { comparatorPct } = PHASE3_RULES;
  const delta = expectedIttPct - comparatorPct;
  // Use the scenario's variance bounds only in the SE term. Preserve the signed effect.
  const pT = Math.min(0.95, Math.max(0.08, expectedIttPct / 100));
  const pS = comparatorPct / 100;
  const se = (totalN: number) => Math.sqrt((pT * (1 - pT) + pS * (1 - pS)) / (totalN / 2)) * 100;
  const parameterSd = Math.max(2.5, (uncertaintyOmegaPct - 14) * 0.28);
  const fixedSd = Math.hypot(parameterSd, 4);
  const assurance = (standardError: number) =>
    100 * stdNormalCdf((delta - 1.96 * standardError) / Math.hypot(fixedSd, standardError));
  const atSize = (totalN: number) => {
    const sePctPoints = se(totalN);
    return {
      sePctPoints,
      powerPct: 100 * stdNormalCdf(delta / sePctPoints - 1.96),
      assurancePct: assurance(sePctPoints),
    };
  };
  return { atSize, delta, limitPct: assurance(0) };
}

export function phase3AtSize(ittPct: number, omegaPct: number, totalN: number) {
  if (!Number.isFinite(ittPct) || ittPct < 0 || ittPct > 100 ||
    !Number.isFinite(omegaPct) || omegaPct < 0 || !Number.isSafeInteger(totalN) || totalN < 2 || totalN % 2 !== 0) {
    throw new RangeError('Expected valid response, uncertainty and equal allocation to two nonempty arms.');
  }
  return phase3Model(ittPct, omegaPct).atSize(totalN);
}

export function estimatePhase3Plan(expectedIttPct: number, uncertaintyOmegaPct: number): Phase3Plan {
  const { targetPct, minTotalN, maxTotalN, step } = PHASE3_RULES;
  const noRecommendation = { recommendedPhase3N: null, assuranceAtRecommendedNPct: null };
  if (!Number.isFinite(expectedIttPct) || expectedIttPct < 0 || expectedIttPct > 100 ||
      !Number.isFinite(uncertaintyOmegaPct) || uncertaintyOmegaPct < 0) {
    return {
      phase3PlanStatus: 'INVALID_INPUT',
      expectedIttPct: null,
      phase3PowerAtN400Pct: null,
      bayesianAssurancePct: null,
      assuranceAtMaxNPct: null,
      assuranceLimitPct: null,
      ...noRecommendation,
    };
  }

  const { atSize, delta, limitPct } = phase3Model(expectedIttPct, uncertaintyOmegaPct);
  const baseline = atSize(400);
  const metrics = {
    expectedIttPct,
    phase3PowerAtN400Pct: baseline.powerPct,
    bayesianAssurancePct: baseline.assurancePct,
    assuranceAtMaxNPct: atSize(maxTotalN).assurancePct,
    assuranceLimitPct: limitPct,
  };

  // For nonpositive effects z < 0. For positive effects assurance increases strictly
  // with total N, approaching (but never reaching) the zero-SE limit.
  if (delta <= 0 || metrics.assuranceLimitPct <= targetPct) {
    return { ...metrics, phase3PlanStatus: 'UNREACHABLE', ...noRecommendation };
  }
  for (let n = minTotalN; n <= maxTotalN; n += step) {
    const achieved = atSize(n).assurancePct;
    if (achieved >= targetPct) {
      return {
        ...metrics,
        phase3PlanStatus: 'REACHED',
        recommendedPhase3N: n,
        assuranceAtRecommendedNPct: achieved,
      };
    }
  }
  return { ...metrics, phase3PlanStatus: 'OUT_OF_RANGE', ...noRecommendation };
}

export interface DoseArmSummary extends Phase3Plan {
  tier: DoseTierV2;
  doseLabel: string;
  doseValue: number;
  exposureIndex: number; // dimensionless relative to the scenario reference
  exposureProxy: number; // referenceExposure × index, in physics.exposureUnit
  efficacyPct: number;
  grade3ToxPct: number;
  doseReductionPct: number;
  ptrsPct: number; // Rule-based teaching score.
  netUtility: number;
  expectedAeDropoutPct: number;
}

export interface Stage5Decisions {
  selectedTier: DoseTierV2;
  optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS' | 'SINGLE_ARM_MTD' | 'STANDALONE_3_DOSE';
}

export interface Stage5Outcome {
  arms: DoseArmSummary[];
  selectedArm: DoseArmSummary;
  compoundedBackfillHold: boolean;
  monthsElapsed: number;
  budgetSpentM: number;
  regTrustDelta: number;
  clinOpsTrustDelta: number;
  summaryZh: string;
}

export function simulateStage5DoseArms(
  asset: CampaignAsset,
  evidenceOrSignedBias: number | CampaignEvidenceState
): DoseArmSummary[] {
  const { physics } = asset;
  const signedBiasPct =
    typeof evidenceOrSignedBias === 'number'
      ? evidenceOrSignedBias
      : evidenceOrSignedBias.signedExposureBiasPct;
  const uncertaintyOmega =
    typeof evidenceOrSignedBias === 'number'
      ? 24.0
      : evidenceOrSignedBias.effectiveUncertaintyOmegaPct;
  const backfillBonus =
    typeof evidenceOrSignedBias === 'number'
      ? 0
      : evidenceOrSignedBias.backfillEvidenceStrength === 'STRONG'
      ? 5
      : evidenceOrSignedBias.backfillEvidenceStrength === 'DEFICIENT'
      ? -7
      : 0;

  // Signed bias multiplier clamped strictly positive: -28% drops exposure to 0.72x, +28% raises to 1.28x!
  const biasMult = Number.isFinite(signedBiasPct)
    ? Math.max(0.45, Math.min(1.85, 1 + signedBiasPct / 100))
    : NaN;
  // E-R attenuation / uncertainty penalty from inflated upstream variance & shrinkage
  const uncertaintyPtrsPenalty = Math.max(0, (uncertaintyOmega - 25) * 0.45);
  const optDose = physics.trueOptimalDose_mg;

  const regimenUnit = physics.doseUnit === 'g' && physics.archetype === 'ANTIMICROBIAL_PKPD' ? 'g Q8H' : physics.doseUnit;
  const specs: Array<{ tier: DoseTierV2; dose: number; label: string; isMod?: boolean }> = [
    { tier: 'LOW', dose: physics.candidateDoses_mg[0], label: `${physics.candidateDoses_mg[0]} ${regimenUnit}` },
    { tier: 'MID', dose: physics.candidateDoses_mg[1], label: `${physics.candidateDoses_mg[1]} ${regimenUnit}` },
    { tier: 'HIGH', dose: physics.candidateDoses_mg[2], label: `${physics.candidateDoses_mg[2]} ${regimenUnit}` },
    { tier: 'MODIFIED', dose: physics.candidateDoses_mg[3], label: physics.modifiedScheduleLabel, isMod: true },
  ];

  return specs.map((sp) => {
    const rawRatio = sp.dose / Math.max(optDose, 0.01);
    const satRatio =
      sp.tier === 'HIGH' && physics.dosePropBetaTrue < 0.85
        ? Math.pow(rawRatio, physics.dosePropBetaTrue)
        : rawRatio;
    const effRatio = satRatio * biasMult;

    // PROTAC Hook Effect penalty at HIGH dose!
    const hookPenalty = physics.archetype === 'ORAL_PROTAC' && sp.tier === 'HIGH' ? 0.78 : 1.0;
    const effBoost = sp.isMod ? 1.04 : 1.0;
    const toxRelief = sp.isMod ? 0.62 : 1.0;

    const effPct = Math.min(
      95,
      ((68 * Math.pow(effRatio, 1.45)) / (Math.pow(0.55, 1.45) + Math.pow(effRatio, 1.45))) *
        hookPenalty *
        effBoost
    );
    const logitTox = -2.25 + 2.15 * (effRatio - 0.58);
    const grade3Tox = Math.min(78, (1 / (1 + Math.exp(-logitTox))) * 100 * toxRelief);
    const doseRed = Math.min(72, grade3Tox * 1.12);
    const netUtility = effPct - 0.85 * grade3Tox - 0.22 * doseRed;
    const ptrs = Math.max(
      10,
      Math.min(
        94,
        48 + netUtility * 0.92 + backfillBonus - uncertaintyPtrsPenalty - (sp.tier === 'HIGH' ? 18 : 0)
      )
    );

    // Virtual Phase 3 CTS (Clinical Trial Simulation): Conditional Power vs Bayesian Assurance
    // Compares arm ITT efficacy (diluted by AE-driven discontinuation) vs SOC benchmark (34%)
    const expectedAeDropoutPct = Number(Math.min(48, grade3Tox * 0.42).toFixed(1));
    const ittEff = effPct * (1 - (expectedAeDropoutPct / 100) * 0.35);
    return {
      tier: sp.tier,
      doseLabel: sp.label,
      doseValue: sp.dose,
      exposureIndex: effRatio,
      exposureProxy: physics.referenceExposure * effRatio,
      efficacyPct: Number(effPct.toFixed(1)),
      grade3ToxPct: Number(grade3Tox.toFixed(1)),
      doseReductionPct: Number(doseRed.toFixed(1)),
      ptrsPct: Number(ptrs.toFixed(0)),
      netUtility: Number(netUtility.toFixed(1)),
      ...estimatePhase3Plan(ittEff, uncertaintyOmega),
      expectedAeDropoutPct,
    };
  });
}

export function evaluateStage5Optimus(
  asset: CampaignAsset,
  dec: Stage5Decisions,
  evidenceOrSignedBias: number | CampaignEvidenceState,
  language: Language = 'zh'
): Stage5Outcome {
  const arms = simulateStage5DoseArms(asset, evidenceOrSignedBias);
  const selectedArm = arms.find((a) => a.tier === dec.selectedTier) ?? arms[1];
  const backfillDeficient =
    typeof evidenceOrSignedBias !== 'number' &&
    evidenceOrSignedBias.backfillEvidenceStrength === 'DEFICIENT';

  let months = 11.5;
  let budget = 14.5;
  let regDelta = 0;
  let opsDelta = 0;
  let compoundedBackfillHold = false;
  const notes: string[] = [];

  if (dec.selectedTier === 'MODIFIED' || dec.selectedTier === 'MID') {
    regDelta += dec.selectedTier === 'MODIFIED' ? 16 : 14;
    notes.push(
      (language === 'en' ? `Your choice of ${selectedArm.doseLabel} matches the target. Simulated efficacy is ${selectedArm.efficacyPct}%, grade 3 toxicity is ${selectedArm.grade3ToxPct}% and the PTRS score is ${selectedArm.ptrsPct}.` : `选中【${selectedArm.doseLabel}】，符合本关预设档位。模拟疗效 ${selectedArm.efficacyPct}%，3 级毒性 ${selectedArm.grade3ToxPct}%，PTRS 模拟分 ${selectedArm.ptrsPct}。`)
    );
  } else if (dec.selectedTier === 'HIGH') {
    regDelta -= 18;
    notes.push(
      (language === 'en' ? `At the maximum tolerated dose (${selectedArm.doseLabel}), the simulated grade 3 toxicity rate is ${selectedArm.grade3ToxPct}%, the dose reduction rate is ${selectedArm.doseReductionPct}% and the PTRS score is ${selectedArm.ptrsPct}.` : `选择最大耐受剂量（${selectedArm.doseLabel}）时，模拟的 3 级毒性发生率为 ${selectedArm.grade3ToxPct}%，减量率为 ${selectedArm.doseReductionPct}%，PTRS 评分为 ${selectedArm.ptrsPct}。`)
    );
  } else {
    regDelta -= 10;
    notes.push(
      (language === 'en' ? `At the low dose (${selectedArm.doseLabel}), efficacy is only ${selectedArm.efficacyPct}%. Phase III may fail to show superiority.` : `选择较低剂量（${selectedArm.doseLabel}）时，模拟疗效为 ${selectedArm.efficacyPct}%，III 期可能无法证明优效性。`)
    );
  }

  if (dec.optimusDesign === 'RANDOMIZED_2_DOSE_SEAMLESS') {
    months = 11;
    budget = 14.5;
    regDelta += 14;
    opsDelta += 6;
    notes.push(pick(language, '采用两个剂量组的随机无缝 II/III 期设计，有助于比较剂量的获益与风险，符合 Project Optimus 的剂量优化目标。', 'A seamless randomized phase 2/3 design compares benefits and risks at two doses, consistent with the dose optimization goals of Project Optimus.'));
  } else if (dec.optimusDesign === 'SINGLE_ARM_MTD') {
    if (backfillDeficient) {
      // Compounded Causal Failure: Stage 2 skipped backfill + Stage 5 Single-Arm MTD => FDA EOP2 Mandatory Backfill Hold!
      compoundedBackfillHold = true;
      months = 15.0;
      budget = 15.5;
      regDelta -= 32;
      opsDelta -= 8;
      notes.push(
        pick(language, '阶段 2 未补充低剂量队列，阶段 5 又选择单臂 MTD 方案。模拟中，II 期结束后需补充两个剂量组的随机比较，增加 7 个月和 550 万美元。', 'Without low-dose backfill in stage 2, the single-arm MTD choice in stage 5 leads to a request for a randomized two-dose comparison at the end of phase 2. This adds 7 months and $5.5M in the simulation.')
      );
    } else {
      months = 8;
      budget = 10.0;
      regDelta -= 22;
      notes.push(pick(language, '单臂 MTD 方案缺乏随机剂量比较，模拟审评在 II 期结束时对剂量依据提出质疑。', 'The single-arm MTD design lacks a randomized dose comparison. Simulated reviewers question dose selection at the end of phase 2.'));
    }
  } else {
    months = 18;
    budget = 21.0;
    regDelta += 8;
    opsDelta -= 6;
    notes.push(pick(language, '单独开展三个剂量组的 II 期研究可补充剂量选择证据。与无缝设计相比，增加 7 个月和 650 万美元。', 'A separate three-dose phase 2 study adds dose selection evidence at a cost of 7 months and $6.5M relative to the seamless design.'));
  }

  return {
    arms,
    selectedArm,
    compoundedBackfillHold,
    monthsElapsed: months,
    budgetSpentM: budget,
    regTrustDelta: regDelta,
    clinOpsTrustDelta: opsDelta,
    summaryZh: notes.join(' '),
  };
}

// ============================================================================
// 7. Stage 6 — 6-Pillar Phase 3 Clinical Pharmacology & Global Labeling Matrix
// ============================================================================

export interface Stage6Decisions {
  ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK' | 'PBPK_WAIVER_ONLY' | 'DEFER_TO_PMR';
  qtcStrategy: 'CQTC_WAIVER' | 'STANDALONE_TQT' | 'MINIMAL_ECG';
  renalStrategy: 'UNBOUND_RENAL_POPPK' | 'EXCLUDE_MOD_SEVERE_RI';
  hepaticStrategy: 'UNBOUND_HEPATIC_2026' | 'TOTAL_EXPOSURE_ONLY';
  pediatricStrategy: 'ICH_E11A_ALLOMETRY_IPSP' | 'DEFER_PEDIATRIC_LATE';
  mrctStrategy: 'ICH_E17_UNIFIED_PGX' | 'REGIONAL_SPLIT_DOSE';
}

export interface CampaignPmrEvent {
  source: string;
  reasonZh: string;
  count: number;
}

function countPmrs(events: CampaignPmrEvent[]) {
  return events.reduce((sum, event) => sum + event.count, 0);
}

export interface Stage6Outcome {
  pmrEvents: CampaignPmrEvent[];
  monthsElapsed: number;
  budgetSpentM: number;
  regTrustDelta: number;
  clinOpsTrustDelta: number;
  pmrCountAdded: number;
  commercialNpvBonusB: number; // Billions $ peak sales delta from clean label!
  unanchoredWaiverRejected: boolean;
  middWaiverCreditGranted: boolean;
  summaryZh: string;
}

export function evaluateStage6ClinPharm(
  asset: CampaignAsset,
  dec: Stage6Decisions,
  evidence?: CampaignEvidenceState,
  language: Language = 'zh'
): Stage6Outcome {
  const { physics } = asset;
  const highFm = physics.fmMajorPathway >= 0.45;
  const lowFm = physics.fmMajorPathway < 0.1;
  const lowHerg = physics.hergMarginRatio < 25;
  const modelTier = evidence?.middCredibilityTier ?? 'MODERATE';
  const insufficientModel = modelTier === 'LOW_DEFICIENT' || evidence?.popPkEvidence === 'UNAVAILABLE';
  const lowEthnicPmdaEligible =
    physics.archetype === 'GALNAC_SIRNA' ||
    physics.archetype === 'AUTOIMMUNE_MAB' ||
    physics.archetype === 'ANTIMICROBIAL_PKPD';

  let months = 15;
  let budget = 22;
  let regDelta = 0;
  let opsDelta = 0;
  const pmrEvents: CampaignPmrEvent[] = [];
  let npvBonus = 0;
  let unanchoredWaiverRejected = false;
  let middWaiverCreditGranted = false;
  const notes: string[] = [];

  // ICH M15 MIDD Credibility Coupling: High upstream model credibility unlocks FDA MIDD Paired Meeting savings!
  if (modelTier === 'ICH_M15_HIGH') {
    middWaiverCreditGranted = true;
    months -= 1.5;
    budget -= 2.2;
    regDelta += 5;
    notes.push(pick(language, '本次模拟中，模型可信度评分较高，按规则节省 220 万美元和 1.5 个月。', 'A high model credibility rating saves $2.2M and 1.5 months under the rules of this simulation.'));
  }

  // 1. DDI. The fm cutoffs and credits are exercise rules, not ICH M12 criteria.
  if (lowFm) {
    if (dec.ddiStrategy === 'PBPK_WAIVER_ONLY') {
      regDelta += 10;
      budget -= 1.8;
      months -= 1.0;
      npvBonus += 0.2;
      notes.push(pick(language, '本情景以 fm <0.10 代表该代谢途径贡献较小。机制评估支持免做强抑制剂研究，模拟中节省 180 万美元和 1 个月。', 'In this scenario, fm <0.10 indicates a minor contribution from the pathway. A mechanistic assessment supports omitting a strong-inhibitor study, saving $1.8M and 1 month in the simulation.'));
    } else if (dec.ddiStrategy === 'CLINICAL_DDI_PLUS_PBPK') {
      budget += 2.5;
      months += 1.5;
      regDelta += 2;
      notes.push(pick(language, '在本例中额外开展强抑制剂研究，增加 250 万美元和 1.5 个月。', 'An additional strong-inhibitor study costs $2.5M and 1.5 months in this scenario.'));
    } else {
      regDelta -= 6;
      pmrEvents.push({ source: 'Stage 6 / DDI', reasonZh: pick(language, '机制论证缺失', 'Missing mechanistic rationale'), count: 1 });
      notes.push(pick(language, '缺少机制或细胞因子介导的相互作用评估，模拟审评要求补充资料并增加上市后研究要求。', 'No mechanistic or cytokine-mediated DDI waiver rationale was provided. Reviewers request more information and a PMR.'));
    }
  } else {
    if (dec.ddiStrategy === 'CLINICAL_DDI_PLUS_PBPK') {
      regDelta += 10;
      budget += 1.6;
      npvBonus += 0.25;
      notes.push((language === 'en' ? `The fraction metabolized by this pathway is ${physics.fmMajorPathway}. A clinical strong-inhibitor study and PBPK extrapolation support the interaction assessment.` : `该代谢途径的 fm 为 ${physics.fmMajorPathway}。以强抑制剂临床研究和 PBPK 外推支持相互作用评估。`));
    } else if (dec.ddiStrategy === 'PBPK_WAIVER_ONLY' && highFm) {
      regDelta -= 10;
      pmrEvents.push({ source: 'Stage 6 / DDI', reasonZh: pick(language, '豁免依据不足', 'Insufficient waiver rationale'), count: 1 });
      unanchoredWaiverRejected = true;
      notes.push(pick(language, '本情景中 fm 较高，仅凭 PBPK 外推不足以支持豁免，增加一项上市后研究要求。', 'With high fm in this scenario, PBPK alone did not support a waiver. The simulation adds one PMR.'));
    } else if (dec.ddiStrategy === 'PBPK_WAIVER_ONLY') {
      if (modelTier === 'ICH_M15_HIGH' && evidence?.popPkEvidence === 'REVIEWED') {
        regDelta += 5;
        notes.push(pick(language, '本模拟在 0.10 ≤ fm < 0.45 时假定 PBPK 已针对该用途验证。结合体外证据，支持免做该途径的强抑制剂临床研究。其他相互作用仍需评估。', 'For 0.10 ≤ fm < 0.45, this exercise assumes PBPK verification for the intended use. Together with in vitro evidence this supports waiving the strong-inhibitor study for this pathway. Assess other interactions separately.'));
      } else {
        regDelta -= 6;
        unanchoredWaiverRejected = true;
        pmrEvents.push({ source: 'Stage 6 / DDI', reasonZh: pick(language, 'PBPK 豁免的模型依据不足', 'Insufficient model support for the PBPK waiver'), count: 1 });
        notes.push(pick(language, '本模拟中 0.10 ≤ fm < 0.45，模型或 PK 评审证据不足以支持基于 PBPK 免做强抑制剂研究，增加一项上市后研究要求。', 'For 0.10 ≤ fm < 0.45, model or PK review evidence is insufficient for a PBPK waiver of the strong-inhibitor study. The simulation adds one PMR.'));
      }
    } else {
      regDelta -= 16;
      pmrEvents.push({ source: 'Stage 6 / DDI', reasonZh: pick(language, '推迟核心相互作用评估', 'Key interaction assessment deferred'), count: 2 });
      npvBonus -= 0.4;
      notes.push(pick(language, '关键相互作用证据不足，本模拟增加两项上市后研究要求，并限制说明书中的合用建议。', 'Insufficient evidence on key interactions adds two PMRs and limits coadministration recommendations in this simulation.'));
    }
  }

  // 2. QTc (Coupled to BOTH hERG margin AND upstream model credibility — flips optimal strategy!)
  if (dec.qtcStrategy === 'CQTC_WAIVER') {
    if (insufficientModel) {
      regDelta -= 12;
      pmrEvents.push({ source: 'Stage 6 / QTc', reasonZh: pick(language, '模型依据不足', 'Insufficient model support'), count: 1 });
      unanchoredWaiverRejected = true;
      notes.push(pick(language, '模型依据不足或缺少评审记录。本模拟未接受免做独立 TQT 研究的申请，增加了心脏安全性研究要求。', 'Model evidence is insufficient or the review is missing. This simulation denies the request to omit a separate TQT study and adds a cardiac safety PMR.'));
    } else if (!lowHerg) {
      regDelta += 9;
      budget -= 1.4;
      notes.push((language === 'en' ? `With an hERG margin of ${physics.hergMarginRatio}-fold and adequate PK model evidence, the concentration–QTc analysis supports omitting a separate TQT study in this simulation. The base budget falls by $1.4M.` : `hERG 安全裕度为 ${physics.hergMarginRatio} 倍，PK 模型依据充分。按本模拟规则，浓度–QTc 分析支持免做独立 TQT 研究，基础预算减少 140 万美元。`));
    } else {
      regDelta -= 10;
      pmrEvents.push({ source: 'Stage 6 / QTc', reasonZh: pick(language, '模拟安全窗未达到豁免条件', 'Simulated safety margin below waiver threshold'), count: 1 });
      notes.push((language === 'en' ? `The hERG margin of ${physics.hergMarginRatio}-fold falls below the 25-fold threshold used in this exercise. The simulation denies the request and adds a cardiac safety PMR.` : `hERG 安全裕度为 ${physics.hergMarginRatio} 倍，低于本例设定的 25 倍。按模拟规则，豁免申请未获接受，需增加心脏安全性研究。`));
    }
  } else if (dec.qtcStrategy === 'STANDALONE_TQT') {
    budget += 2.8;
    months += 2;
    if (lowHerg) {
      regDelta += 12;
      npvBonus += 0.15;
      notes.push((language === 'en' ? `The hERG margin is ${physics.hergMarginRatio}-fold, below the 25-fold threshold in this exercise. A separate TQT study provides additional cardiac safety evidence.` : `hERG 安全裕度为 ${physics.hergMarginRatio} 倍，低于本例设定的 25 倍。单独开展 TQT 研究补充了心脏安全性证据。`));
    } else {
      regDelta += 5;
      notes.push(pick(language, '独立 TQT 研究增加 280 万美元。本例 hERG 安全裕度较大，如 PK 模型依据充分，采用浓度–QTc 方案可使基础预算减少 140 万美元。', 'The separate TQT study adds $2.8M. With this wide hERG margin and adequate PK model evidence, the concentration–QTc option would reduce the base budget by $1.4M.'));
    }
  } else {
    regDelta -= 16;
    pmrEvents.push({ source: 'Stage 6 / QTc', reasonZh: pick(language, '缺少心脏安全数据', 'Missing cardiac safety data'), count: 1 });
    notes.push(pick(language, 'QTc 证据不足，模拟审评要求补充心脏安全性资料。', 'Missing ICH E14/S7B QTc data trigger a major cardiac safety information request.'));
  }

  // 3. Renal (Coupled to PopPK credibility!)
  if (dec.renalStrategy === 'UNBOUND_RENAL_POPPK') {
    if (insufficientModel) {
      regDelta -= 6;
      pmrEvents.push({ source: 'Stage 6 / Renal', reasonZh: pick(language, '模型依据不足', 'Insufficient model support'), count: 1 });
      unanchoredWaiverRejected = true;
      notes.push(pick(language, 'PopPK 依据不足或缺少模型评审记录。本次模拟要求补充一项中重度肾功能不全人群的上市后研究。', 'Insufficient population PK evidence or a missing model review leads to a PMR for a study in moderate to severe renal impairment in this simulation.'));
    } else {
      regDelta += 8;
      npvBonus += 0.2;
      notes.push(pick(language, '本例的游离药物暴露和 PopPK 分析支持评估中重度肾功能不全患者。', 'Unbound exposure and population PK analyses support the assessment of patients with moderate to severe renal impairment in this exercise.'));
    }
  } else {
    regDelta -= 8;
    pmrEvents.push({ source: 'Stage 6 / Renal', reasonZh: pick(language, '覆盖范围不足', 'Insufficient population coverage'), count: 1 });
    npvBonus -= 0.35;
    notes.push(pick(language, '排除中重度肾损导致 Section 8.6 限制标签，商业市场缩水。', 'Excluding moderate to severe renal impairment narrows Section 8.6 labeling and market access.'));
  }

  // 4. Hepatic
  if (dec.hepaticStrategy === 'UNBOUND_HEPATIC_2026') {
    regDelta += 8;
    npvBonus += 0.15;
    notes.push(pick(language, '评估肝功能不全时使用游离药物 AUC，考虑低白蛋白血症对游离分数的影响。', 'The hepatic impairment analysis uses unbound AUC to account for changes in the unbound fraction with hypoalbuminemia.'));
  } else {
    regDelta -= 10;
    pmrEvents.push({ source: 'Stage 6 / Hepatic', reasonZh: pick(language, '暴露评估不完整', 'Incomplete exposure assessment'), count: 1 });
    notes.push(pick(language, '仅评估总暴露量，未说明游离分数升高的影响，模拟审评要求补充资料。', 'Using total exposure alone in hepatic impairment prompts an FDA OCP request about increased fu.'));
  }

  // 5. Pediatric
  if (dec.pediatricStrategy === 'ICH_E11A_ALLOMETRY_IPSP') {
    regDelta += 6;
    npvBonus += 0.25;
    notes.push(pick(language, '在儿科研究计划中尽早考虑 ICH E11A 的外推原则，本模拟给予评分奖励。提前制定计划本身不能获得儿科独占期。', 'Early planning for pediatric extrapolation under ICH E11A improves the simulation score. Submitting a pediatric plan alone does not confer pediatric exclusivity.'));
  } else {
    regDelta -= 4;
    opsDelta -= 3;
  }

  // 6. MRCT + Japan PMDA Dec 25, 2023 Notification No. 1225-2
  if (dec.mrctStrategy === 'ICH_E17_UNIFIED_PGX') {
    regDelta += 8;
    opsDelta += 6;
    npvBonus += lowEthnicPmdaEligible ? 0.45 : 0.35;
    if (lowEthnicPmdaEligible) {
      months -= 2.0;
      notes.push(pick(language, '根据本情景的种族因素评估，无需单独开展日本 I 期研究，模拟申报时间提前 2 个月。实际决策须结合药物特性和现有证据。', 'In this scenario, the assessment of ethnic factors supports proceeding without a separate Japanese phase 1 study. The simulated filing is 2 months earlier. Actual decisions depend on the product and available evidence.'));
    } else {
      notes.push(pick(language, '采用统一剂量，前瞻性评估药物基因组学因素，并设置日本哨兵安全队列，以支持美欧日同步申报。', 'A common dose, prospective pharmacogenomic assessment and a Japanese sentinel safety cohort support simultaneous US, EU and Japanese filings.'));
    }
  } else {
    regDelta -= 10;
    months += 3;
    npvBonus -= 0.3;
    notes.push(pick(language, '本例的地区剂量差异引起一致性方面的质疑，模拟中亚洲上市时间推迟。', 'Region-specific dosing prompts FDA and PMDA consistency questions and delays launch in Asia.'));
  }

  return {
    monthsElapsed: Number(Math.max(8, months).toFixed(1)),
    budgetSpentM: Number(Math.max(12, budget).toFixed(1)),
    regTrustDelta: regDelta,
    clinOpsTrustDelta: opsDelta,
    pmrEvents,
    pmrCountAdded: countPmrs(pmrEvents),
    commercialNpvBonusB: Number(npvBonus.toFixed(2)),
    unanchoredWaiverRejected,
    middWaiverCreditGranted,
    summaryZh: notes.join(' '),
  };
}

// ============================================================================
// 8. Stage 7 — Dynamic Evidence-Linked 48h FDA IR Negotiation (Anti-Bluff!)
// ============================================================================

export interface DynamicFdaIrQuestion {
  id: string;
  discipline: string;
  subjectEn: string;
  bodyZh: string;
  canSupportStrongQuantDefense: boolean; // TRUE only if upstream evidence supports it!
  missingEvidenceReasonZh?: string;
  options: Array<{
    id: 'STRONG_QUANT' | 'CONCEDE_PMR' | 'WEAK_DEFENSE';
    label: string;
    desc: string;
  }>;
}

export function generateStage7FdaIrs(params: {
  asset: CampaignAsset;
  stage1?: Stage1Outcome | null;
  stage2?: Stage2SadMadOutcome | null;
  stage3: Stage3PopPkOutcome | null;
  stage4: Stage4Outcome | null;
  stage5: Stage5Outcome;
  stage6: Stage6Outcome;
  evidence?: CampaignEvidenceState;
}, language: Language = 'zh'): DynamicFdaIrQuestion[] {
  const { asset, stage2, stage3, stage4, stage5, stage6 } = params;
  const irs: DynamicFdaIrQuestion[] = [];

  // IR #1: Coupled to Stage 2 Unmitigated Shock OR Stage 3 PopPK / Stage 4 Shrinkage!
  const stage2Unmitigated = !!stage2?.unmitigatedShockFlag;
  const popPkWeak =
    stage2Unmitigated ||
    !stage3?.reviewPassed ||
    (stage4 && stage4.etaShrinkagePct > 25);

  const ir1Subject = stage2Unmitigated
    ? `48-Hour IR #1: Unresolved Early-Phase Deficiency (${getStage2ShockInfo(asset, language).id}) & Database Integrity (${asset.physics.codeName})`
    : popPkWeak
    ? `48-Hour IR #1: Review of Pooled PopPK Model Evidence (${asset.physics.codeName})`
    : `48-Hour IR #1: Extreme Body-Weight (>110 kg) & Exposure Sensitivity Verification (${asset.physics.codeName})`;

  const ir1Body = stage2Unmitigated
    ? (language === 'en' ? `FDA reviewers found that you deferred ${getStage2ShockInfo(asset, language).titleZh} in Stage 2. Explain the reliability of pivotal PK and safety data and the validity of model extrapolation within 48 hours.` : `FDA 审评官追溯发现你在 Stage 2 搁置了【${getStage2ShockInfo(asset, language).titleZh}】，直接质疑关键 PK/安全数据库的可靠性与模型外推有效性，要求 48 小时内说明！`)
    : !stage3
    ? pick(language, '当前开局缺少 Stage 3 模型评审记录，请说明证据边界。', 'There is no Stage 3 model review for this run. Describe the limits of the evidence.')
    : popPkWeak
    ? pick(language, '模拟审评要求在 48 小时内说明 PopPK 模型依据。请复核 Stage 3 的判定与 Stage 4 的收缩率。', 'Justify the PopPK model within 48 hours. Check the Stage 3 assessment and Stage 4 shrinkage.')
    : pick(language, 'FDA 审评官高度认可你的核心 PopPK 模型，但进一步追问极端高体重（>110 kg）患者谷浓度是否仍维持在有效阈值之上，要求 48 小时内提供定量亚组仿真证明！', 'Reviewers support the core PopPK model. Provide quantitative subgroup simulations within 48 hours to show whether trough levels remain above the efficacy threshold in patients weighing over 110 kg.');

  irs.push({
    id: 'IR_OCP_POPPK',
    discipline: 'FDA OCP / Division of Pharmacometrics',
    subjectEn: ir1Subject,
    bodyZh: ir1Body,
    canSupportStrongQuantDefense: !popPkWeak,
    missingEvidenceReasonZh: !stage3
      ? pick(language, '当前开局没有 Stage 3 模型评审记录，无法支持本项强定量辩护。', 'Without a Stage 3 model review, this run cannot support a strong quantitative defense.')
      : popPkWeak
      ? pick(language, '上游存在未解决的 Stage 2 数据隐患、Cohort B/C PopPK 残差偏倚或 Nominal Time 高 Shrinkage，纯仿真反驳无法通过 FDA 审查！', 'Unresolved Stage 2 issues, biased PopPK residuals in cohorts B/C or high shrinkage from nominal times make simulations alone insufficient for FDA review.')
      : undefined,
    options: [
      {
        id: 'STRONG_QUANT',
        label: pick(language, '连夜运行 1,000 次全协变量蒙特卡洛仿真 + Bootstrap/VPC 敏感性分析，给出极端体重亚组谷浓分布置信区间', 'Run 1,000 full-covariate Monte Carlo simulations plus bootstrap and VPC sensitivity analyses to estimate confidence intervals for trough levels at extreme body weights'),
        desc: pick(language, '以全协变量外推与非线性不确定性区间直接量化暴露边界，主张维持当前核心方案且不新增 PMR。', 'Use full-covariate extrapolation and nonlinear uncertainty intervals to quantify exposure limits and defend the regimen without a new PMR.'),
      },
      {
        id: 'CONCEDE_PMR',
        label: pick(language, '坦承当前亚组/数据边界，主动提议在 USPI 注明监测提示并承接一项上市后补强验证 PMR', 'Acknowledge data and subgroup limitations, propose USPI monitoring language and accept a postmarketing validation study'),
        desc: pick(language, '以透明的上市后补强承诺换取审评团队快速收口，降低因硬辩触发 CRL 的风险。', 'A transparent commitment may speed up review and reduce the risk of a complete response letter (CRL).'),
      },
      {
        id: 'WEAK_DEFENSE',
        label: pick(language, '引用 III 期原始实测均值表（未调整协变量）与同类竞品已获批标签先例，说明无需进一步仿真或补做', 'Cite unadjusted Phase III mean values and approved labels for similar drugs to argue against further simulation or studies'),
        desc: pick(language, '聚焦已有临床实测人群总体疗效一致性，避免在审评末期引入新模型版本引发二次质询。', 'Emphasize observed consistency of efficacy across the population. Avoid new questions about a revised model late in review.'),
      },
    ],
  });

  // IR #2: Coupled to Stage 2 Backfill + Stage 5 Dose Optimization & Safety
  const doseWeak =
    stage5.selectedArm.tier === 'HIGH' ||
    stage5.selectedArm.tier === 'LOW' ||
    stage5.compoundedBackfillHold;

  irs.push({
    id: 'IR_OCE_DOSE',
    discipline: 'FDA OCE / Clinical & Dose Optimization',
    subjectEn: doseWeak
      ? `48-Hour IR #2: Inadequate Project Optimus Justification for ${stage5.selectedArm.doseLabel} (High Toxicity / Missing Lower-Dose Data)`
      : `48-Hour IR #2: Proposed USPI Section 2.3 Stepwise Dose-Modification Rule Alignment`,
    bodyZh: doseWeak
      ? (language === 'en' ? `FDA questions the lack of lower-dose comparisons for ${stage5.selectedArm.doseLabel} (grade 3 toxicity ${stage5.selectedArm.grade3ToxPct}%, dose reductions ${stage5.selectedArm.doseReductionPct}%). A randomized postmarketing dose study or denial is under consideration.` : `FDA 质疑你选定的注册剂量 ${stage5.selectedArm.doseLabel}（3 级毒性 ${stage5.selectedArm.grade3ToxPct}%，减量率 ${stage5.selectedArm.doseReductionPct}%）缺乏充分低剂量对照证据，考虑签发上市后随机剂量重做 PMR 或拒批！`)
      : (language === 'en' ? `FDA accepts ${stage5.selectedArm.doseLabel} as the starting dose. Show within 48 hours whether one dose reduction after a grade 3 adverse reaction retains exposure associated with >80% efficacy for USPI Section 2.3.` : `FDA 认可 ${stage5.selectedArm.doseLabel} 作为起始剂量，要求 48 小时内论证 USPI Section 2.3 中出现 3 级不良反应后减量一档是否仍保留 >80% 疗效暴露！`),
    canSupportStrongQuantDefense: !doseWeak,
    missingEvidenceReasonZh: doseWeak
      ? pick(language, '注册方案处于高毒 MTD 或低效区（或缺少低剂量随机对照），FDA OCE 不会仅凭事后 E-R 模型免除剂量确证！', 'The regimen has high MTD toxicity, low efficacy or no randomized low-dose comparator. FDA OCE will require more than a post hoc E–R model for dose confirmation.')
      : undefined,
    options: [
      {
        id: 'STRONG_QUANT',
        label: pick(language, '提交减量后的纵向暴露–疗效分析，结合相对剂量强度和暴露–反应曲线评估是否仍达到 EC80，支持分级减量方案', 'Submit longitudinal exposure–efficacy data after dose reduction. Use relative dose intensity and the exposure–response curve to assess whether exposure still reaches EC80 and support a stepwise reduction plan'),
        desc: pick(language, '纵向亚组分析可为说明书第 2.3 节提供依据。解读时需考虑减量原因及时间相关混杂。', 'Longitudinal subgroup data can inform Section 2.3. Consider why doses were reduced and how confounding may change over time.'),
      },
      {
        id: 'CONCEDE_PMR',
        label: pick(language, '接受 FDA 提议的上市后随机低剂量对比 PMR，以保住当前起始剂量按 PDUFA 如期上市', 'Accept a randomized low-dose comparison PMR to retain the current starting dose and aim for approval by the PDUFA date'),
        desc: pick(language, '参照同类肿瘤加速审批先例，将随机低剂量确证安排在获批后并行推进。', 'Use accelerated oncology approval precedents to plan randomized low-dose confirmation after approval.'),
      },
      {
        id: 'WEAK_DEFENSE',
        label: pick(language, '重申 III 期主终点已达统计学显著（p<0.001），提议由临床医师按个体耐受自主裁量减量', 'Restate Phase III primary endpoint significance (p<0.001) and leave reductions to clinicians based on individual tolerability'),
        desc: pick(language, '强调随机对照 III 期总体获益已充分证实，反对在标签中固化刻板的暴露阈值限制。', 'Emphasize the overall benefit in a randomized Phase III trial and argue against rigid exposure thresholds in labeling.'),
      },
    ],
  });

  // IR #3: Coupled directly to Stage 6 Organ Impairment / DDI Evidence!
  const labelEvidenceStrong = stage6.pmrCountAdded === 0 && !stage6.unanchoredWaiverRejected;
  irs.push({
    id: 'IR_LABEL_NEGOTIATION',
    discipline: 'FDA Clinical Pharmacology Labeling Team',
    subjectEn: labelEvidenceStrong
      ? `48-Hour IR #3: USPI Section 7 (DDI) & Section 8.6/8.7 (Organ Impairment) Quantitative Dose-Tier Negotiation`
      : `48-Hour IR #3: Missing Unbound Organ-Impairment / Anchored DDI Data — Mandatory "Avoid Use" Restriction Proposed`,
    bodyZh: labelEvidenceStrong
      ? pick(language, 'FDA 标审官在首轮批注中提议将中度肝/肾损伤及中效 CYP 抑制剂保守写为“Avoid Concomitant Use（禁用）”，若接受将使商业可及市场萎缩 22%——你手握完整游离暴露与锚定 PBPK 数据，如何应战？', 'FDA’s initial labeling proposal advises avoidance in moderate hepatic or renal impairment and with moderate CYP inhibitors. That would shrink the market by 22%. How will you use the unbound exposure and clinically anchored PBPK data?')
      : (language === 'en' ? `Stage 6 left ${stage6.pmrCountAdded} evidence gaps in clinical pharmacology, DDIs or unbound exposure in organ impairment. FDA proposes “Avoid Use” in Sections 7 and 8.6/8.7 plus a PMR.` : `因 Stage 6 存在 ${stage6.pmrCountAdded} 项核心临床药理/DDI/游离肝肾损证据缺口，FDA 标审官拟在 Section 7 & 8.6/8.7 强制写入“Avoid Use（禁用）”并附带 PMR！`),
    canSupportStrongQuantDefense: labelEvidenceStrong,
    missingEvidenceReasonZh: !labelEvidenceStrong
      ? pick(language, 'Stage 6 未完成游离肝肾损测定或锚定临床 DDI，缺少实证游离暴露森林图支撑放宽标签！', 'Stage 6 lacks unbound exposure measurements in organ impairment or a clinical DDI anchor. The evidence cannot support a less restrictive label.')
      : undefined,
    options: [
      {
        id: 'STRONG_QUANT',
        label: pick(language, '递交游离暴露（AUC_u）森林图 + 商业片剂规格匹配模拟，谈判将“禁用”改写为“减量一档可安全使用”', 'Submit an unbound exposure (AUCᵤ) forest plot and simulations using marketed tablet strengths to support a one-step dose reduction instead of avoidance'),
        desc: pick(language, '展示减量后游离暴露 90% CI 完全落于 III 期已验证安全有效窗内，争取量化调量标签。', 'Demonstrate that the 90% CI for unbound exposure after dose reduction lies within the Phase III safety and efficacy window.'),
      },
      {
        id: 'CONCEDE_PMR',
        label: pick(language, '接受首轮审评建议的避免合用措辞和上市后研究要求，计划用新证据支持补充申请（sNDA）', 'Accept FDA’s initial avoidance wording and a PMR supporting an sNDA to minimize labeling delays'),
        desc: pick(language, '在证据不足时优先保住首轮批准窗口，后续再通过 sNDA 补充研究逐步放宽限制。', 'When evidence is limited, prioritize first-cycle approval and pursue fewer restrictions through an sNDA with new data.'),
      },
      {
        id: 'WEAK_DEFENSE',
        label: pick(language, '基于总暴露（Total AUC）均值升高 <2 倍的传统经验，要求直接写明“中度肝肾损无需调整剂量”', 'Request “No dose adjustment for moderate hepatic or renal impairment” based on a mean total AUC increase of less than twofold'),
        desc: pick(language, '争取最简洁无限制标签以方便一线处方，引用历史总血浆暴露倍数组间对比作为依据。', 'Seek simple prescribing instructions without restrictions using historical comparisons of total plasma exposure ratios.'),
      },
    ],
  });

  return irs;
}

export type Stage7IrResponses = Record<string, 'STRONG_QUANT' | 'CONCEDE_PMR' | 'WEAK_DEFENSE'>;

export interface Stage7IrAuditItem {
  id: string;
  status: 'WON_QUANT' | 'CONCEDED_PMR' | 'REJECTED_UNSUPPORTED_BLUFF' | 'WEAK_REJECTED';
  noteZh: string;
}

export interface Stage7Outcome {
  pmrEvents: CampaignPmrEvent[];
  regTrustDelta: number;
  pmrDelta: number;
  npvBonusB: number;
  bluffRejections: number;
  irAudits: Stage7IrAuditItem[];
  summaryZh: string;
}

export function evaluateStage7FdaIrs(
  responses: Stage7IrResponses,
  irs?: DynamicFdaIrQuestion[],
  language: Language = 'zh'
): Stage7Outcome {
  let regDelta = 0;
  const pmrEvents: CampaignPmrEvent[] = [];
  let npvBonus = 0;
  let strongWon = 0;
  let bluffRejections = 0;
  let weakCnt = 0;
  const irAudits: Stage7IrAuditItem[] = [];

  for (const [irId, val] of Object.entries(responses)) {
    const meta = irs?.find((x) => x.id === irId);
    const canSupport = meta ? meta.canSupportStrongQuantDefense : true;

    if (val === 'STRONG_QUANT') {
      if (canSupport) {
        regDelta += 6;
        npvBonus += 0.25;
        strongWon += 1;
        irAudits.push({
          id: irId,
          status: 'WON_QUANT',
          noteZh: pick(language, '前期数据支持定量答复，本次模拟审评接受了解释。', 'Earlier evidence supports the quantitative response. Simulated reviewers accept it.'),
        });
      } else {
        // ANTI-BLUFF CAUSAL ENFORCEMENT: You cannot bluff FDA without upstream evidence!
        regDelta -= 8;
        pmrEvents.push({ source: `Stage 7 / ${irId}`, reasonZh: pick(language, '强定量回复缺少依据', 'Insufficient support for the quantitative response'), count: 2 });
        npvBonus -= 0.35;
        bluffRejections += 1;
        irAudits.push({
          id: irId,
          status: 'REJECTED_UNSUPPORTED_BLUFF',
          noteZh: (language === 'en' ? `The simulation adds two PMRs because the quantitative response lacks support. ${meta?.missingEvidenceReasonZh ?? 'Supporting empirical data are missing.'}` : `定量答复缺乏支持，本次模拟新增两项上市后研究要求。${meta?.missingEvidenceReasonZh ?? '缺少前期实证数据。'}`),
        });
      }
    } else if (val === 'CONCEDE_PMR') {
      regDelta += canSupport ? 1 : -1;
      pmrEvents.push({ source: `Stage 7 / ${irId}`, reasonZh: pick(language, '主动承接补充要求', 'Additional requirements accepted'), count: 1 });
      npvBonus -= 0.1;
      irAudits.push({
        id: irId,
        status: 'CONCEDED_PMR',
        noteZh: canSupport
          ? pick(language, '现有证据本可支持定量答复。选择妥协增加了一项上市后研究要求。', 'The evidence could have supported a quantitative response. The compromise adds one PMR.')
          : pick(language, '接受一项针对性上市后研究要求，以补充现有证据。', 'You accepted a targeted PMR to address the evidence gap.'),
      });
    } else {
      regDelta -= 10;
      pmrEvents.push({ source: `Stage 7 / ${irId}`, reasonZh: pick(language, '回复未获认可', 'Response rejected'), count: 1 });
      npvBonus -= 0.25;
      weakCnt += 1;
      irAudits.push({
        id: irId,
        status: 'WEAK_REJECTED',
        noteZh: pick(language, '答复缺少定量依据，未获模拟审评接受。', 'Simulated reviewers reject the response because it lacks quantitative support.'),
      });
    }
  }

  const summaryZh =
    strongWon === 3
      ? pick(language, '三项限时 48 小时的问询均已用数据与模拟结果答复。本阶段未新增上市后研究要求。', 'Data and simulations resolved all three 48-hour requests. This stage adds no new PMRs.')
      : bluffRejections > 0
      ? (language === 'en' ? `The following replies relied on modeling without supporting data and led to additional PMRs. Affected requests · ${bluffRejections}.` : `以下回复仅依赖模型，缺少支持数据。本阶段增加了上市后研究要求。涉及的问询为 ${bluffRejections}。`)
      : weakCnt > 0
      ? (language === 'en' ? `Responses with insufficient quantitative support · ${weakCnt}. This increases the risk of a complete response letter or additional PMRs.` : `有 ${weakCnt} 项答复缺少定量依据，可能增加收到完整回复函或上市后研究要求的风险。`)
      : (language === 'en' ? `Quantitative responses resolved ${strongWon} requests. Targeted PMRs address the rest. Proceed to the simulated final review.` : `定量答复解决了 ${strongWon} 项问询，其余问题通过针对性上市后研究处理。下一步是模拟最终审评。`);

  return {
    regTrustDelta: regDelta,
    pmrEvents,
    pmrDelta: countPmrs(pmrEvents),
    npvBonusB: Number(npvBonus.toFixed(2)),
    bluffRejections,
    irAudits,
    summaryZh,
  };
}

// ============================================================================
// 9. Stage 8 — Final FDA Action Letter, Simulated USPI Label & Ground Truth
// ============================================================================

export type FdaVerdict =
  | 'FIRST_CYCLE_CLEAN_APPROVAL'
  | 'APPROVAL_WITH_PMR'
  | 'APPROVAL_WITH_LIMITATIONS'
  | 'COMPLETE_RESPONSE_LETTER'
  | 'CLINICAL_HOLD_FAILURE';

export interface CampaignFinalScorecard {
  verdict: FdaVerdict;
  verdictTitleZh: string;
  verdictSubtitleZh: string;
  letterGrade: 'S' | 'A' | 'B' | 'C' | 'D';
  overallScore: number;
  peakSalesEstimateB: number;
  uspiLabelSnippetEn: string;
  axes: {
    scientificAccuracy: number;
    regulatoryCompliance: number;
    crossFunctionalLeadership: number;
    efficiencyScore: number;
    commercialValue: number;
  };
  totalMonths: number;
  totalBudgetM: number;
  pmrCount: number;
  pmrEvents: CampaignPmrEvent[];
  evidenceState: CampaignEvidenceState;
  disciplineReviews: Array<{
    discipline: string;
    status: 'PASS' | 'CONDITIONAL' | 'DEFICIENCY';
    commentZh: string;
  }>;
}

export function computeCampaignScorecard(params: {
  startStage?: CampaignStartStage;
  asset: CampaignAsset;
  stage1: Stage1Outcome | null;
  stage2: Stage2SadMadOutcome | null;
  stage3: Stage3PopPkOutcome | null;
  stage4: Stage4Outcome | null;
  stage5: Stage5Outcome;
  stage6: Stage6Outcome;
  stage7: Stage7Outcome;
  uspiAudit?: UspiRedlineOutcome | null;
  portfolioOutcome?: PortfolioTradeoffOutcome | null;
  regulatoryTrust: number;
  clinOpsTrust: number;
  modelCredibility: number;
  totalMonths: number;
  totalBudgetM: number;
}, language: Language = 'zh'): CampaignFinalScorecard {
  const {
    asset,
    stage1,
    stage2,
    stage3,
    stage4,
    stage5,
    stage6,
    stage7,
    uspiAudit,
    portfolioOutcome,
    regulatoryTrust,
    clinOpsTrust,
    modelCredibility,
    totalMonths,
    totalBudgetM,
  } = params;

  const evidenceState = deriveEvidenceState({
    asset,
    stage1,
    stage2,
    stage3,
    stage4,
    stage5,
    stage6,
  }, language);

  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

  const scientificAccuracy = clamp(
    modelCredibility * 0.55 +
      (stage3?.reviewPassed ? 22 : stage3?.foundCohortB || stage3?.foundCohortC ? 8 : 0) +
      (stage5.selectedArm.tier === 'MID' || stage5.selectedArm.tier === 'MODIFIED' ? 22 : -10) -
      (stage2?.unmitigatedShockFlag ? 10 : 0)
  );
  const regulatoryCompliance = clamp(regulatoryTrust);
  const crossFunctionalLeadership = clamp(clinOpsTrust);

  const start = CAMPAIGN_STARTS[params.startStage ?? (stage1 ? 'STAGE_1_FIH' : stage3 ? 'STAGE_3_POPPK_LAB' : 'STAGE_5_OPTIMUS_FILING')];
  const expectedMonths = start.months + start.remainingMonths;
  const expectedBudget = start.budget + start.remainingBudget;
  const efficiencyScore = clamp(
    90 - Math.max(0, totalMonths - expectedMonths) * 2.0 - Math.max(0, totalBudgetM - expectedBudget) * 1.4
  );

  const rawPeakB = Number(
    Math.max(
      0.4,
      2.2 +
        stage6.commercialNpvBonusB +
        stage7.npvBonusB +
        (uspiAudit?.npvBonusB ?? 0) +
        (portfolioOutcome?.portfolioNpvDeltaB ?? 0) +
        (stage5.selectedArm.tier === 'MODIFIED' ? 0.45 : stage5.selectedArm.tier === 'HIGH' ? -0.6 : 0.15)
    ).toFixed(2)
  );
  const commercialValue = clamp((rawPeakB / 3.4) * 100);

  const overallScore = clamp(
    scientificAccuracy * 0.28 +
      regulatoryCompliance * 0.28 +
      crossFunctionalLeadership * 0.14 +
      efficiencyScore * 0.15 +
      commercialValue * 0.15
  );

  const pmrEvents: CampaignPmrEvent[] = [];
  if (stage2?.unmitigatedShockFlag) pmrEvents.push({ source: 'Stage 2', reasonZh: pick(language, '早期异常未解决', 'Unresolved early data anomaly'), count: 1 });
  if (stage4 && stage4.residualExposureBiasPct > 15) pmrEvents.push({ source: 'Stage 4', reasonZh: pick(language, '残余偏倚超过本关阈值', 'Residual bias above the stage threshold'), count: 1 });
  if (stage5.selectedArm.tier === 'HIGH') pmrEvents.push({ source: 'Stage 5', reasonZh: pick(language, '高档位复核', 'High-tier review'), count: 1 });
  pmrEvents.push(...stage6.pmrEvents, ...stage7.pmrEvents);
  for (const audit of uspiAudit?.clauseAudits ?? []) {
    if (audit.missedDefect) pmrEvents.push({ source: `Stage 7B / ${audit.id}`, reasonZh: pick(language, '标签缺陷未识别', 'Missed labeling error'), count: 1 });
  }
  const pmrCount = countPmrs(pmrEvents);

  let verdict: FdaVerdict = 'FIRST_CYCLE_CLEAN_APPROVAL';
  let verdictTitleZh = pick(language, '首轮洁净获批（First-Cycle Clean Approval）', 'First-cycle clean approval');
  let verdictSubtitleZh = pick(language, '无重大发补、无限制性黑框、商业标签清晰友好——VP 级美国药企临床药理与定量药理大师战绩！', 'No major information requests or restrictive boxed warning. Clear prescribing information supports broad use.');

  if (evidenceState.holdEvents.includes('STAGE1_CLINICAL_HOLD') && regulatoryCompliance < 45) {
    verdict = 'CLINICAL_HOLD_FAILURE';
    verdictTitleZh = pick(language, '临床叫停 / 重大研发受挫（Clinical Hold & Major Deficiencies）', 'Clinical hold and major deficiencies');
    verdictSubtitleZh = pick(language, '首次人体试验出现安全问题或模型存在严重设定偏差，项目暂停并接受复核。', 'A first-in-human safety issue or serious model misspecification halts the program for review.');
  } else if (
    overallScore < 58 ||
    regulatoryCompliance < 52 ||
    stage7.bluffRejections >= 2 ||
    evidenceState.activeDeficiencies.length >= 4
  ) {
    verdict = 'COMPLETE_RESPONSE_LETTER';
    verdictTitleZh = pick(language, '完全回复函拒批（Complete Response Letter, CRL）', 'Complete response letter (CRL)');
    verdictSubtitleZh = pick(language, 'FDA OCP/OCE 认定跨阶段证据链存在多项未解缺陷（PopPK/剂量优化/未锚定豁免或强辩被驳），首轮无法批准上市。', 'Unresolved concerns about PopPK, dose optimization, unsupported waivers or inadequate replies prevent FDA OCP/OCE from recommending first-cycle approval.');
  } else if (pmrCount > 0) {
    verdict = 'APPROVAL_WITH_PMR';
    verdictTitleZh = (language === 'en' ? `Approval with postmarketing requirements (${pmrCount})` : `获批上市但附带 ${pmrCount} 项 PMR（Approval with PMR）`);
    verdictSubtitleZh = pick(language, '本局附有上市后研究要求，来源和数量见下方记录。', 'See the record below for the number and sources of postmarketing requirements (PMRs).');
  } else if (overallScore < 78 || evidenceState.activeDeficiencies.length > 0 || !stage3?.reviewPassed) {
    verdict = 'APPROVAL_WITH_LIMITATIONS';
    verdictTitleZh = pick(language, '附限制获批（0 项 PMR）', 'Restricted approval (0 PMRs)');
    verdictSubtitleZh = pick(language, '仍有评审事项需要复核，本局未产生上市后研究要求。', 'Some issues need further review. This run has no postmarketing requirements.');
  }

  const letterGrade: CampaignFinalScorecard['letterGrade'] =
    overallScore >= 88 ? 'S' : overallScore >= 76 ? 'A' : overallScore >= 64 ? 'B' : overallScore >= 52 ? 'C' : 'D';

  const flags = (source: string) => pmrEvents.some((event) => event.source.endsWith(source));
  const uspiLabelSnippetEn = [
    `SIMULATED REVIEW — ${asset.physics.codeName} (${asset.physics.modalityLabel})`,
    `• Section 2. Selected scenario: ${stage5.selectedArm.doseLabel}.`,
    `• Section 7. ${flags('/ DDI') || flags('USPI_SEC7_DDI') ? 'Interaction review pending.' : 'No interaction-specific PMR recorded.'}`,
    `• Section 8.6 / 8.7. ${flags('/ Renal') || flags('/ Hepatic') || flags('USPI_SEC8_ORGAN') ? 'Organ impairment review pending.' : 'No organ-specific PMR recorded.'}`,
    `• Section 12.3. ${stage3 ? `Simulated PopPK review ${stage3.reviewPassed ? 'passed' : 'requires follow-up'} (proxy ω_CL=${stage3.omegaClPct}%, ΔOFV=${stage3.deltaOfv}).` : 'No PopPK review recorded.'}`,
    `• PMR total: ${pmrCount}. Recorded holds: ${evidenceState.holdEvents.length}.`,
  ].join('\n');

  const disciplineReviews: CampaignFinalScorecard['disciplineReviews'] = [
    {
      discipline: 'FDA OCP / Division of Pharmacometrics',
      status:
        modelCredibility >= 75 && stage3?.reviewPassed
          ? 'PASS'
          : modelCredibility >= 55
          ? 'CONDITIONAL'
          : 'DEFICIENCY',
      commentZh:
        !stage3 ? pick(language, '本次开局未提供 Stage 3 模型评审记录。', 'No Stage 3 model review is available for this run.') : modelCredibility >= 75 && stage3.reviewPassed
          ? pick(language, '本局 PopPK 评审通过，模型可信度积分达标。', 'PopPK passed review and the model credibility score met the target.')
          : pick(language, '请复核本局 PopPK 评审记录与模型可信度积分。', 'Check the PopPK review record and model credibility score.'),
    },
    {
      discipline: 'FDA OCE / Clinical & Project Optimus',
      status:
        (stage5.selectedArm.tier === 'MID' || stage5.selectedArm.tier === 'MODIFIED') && regulatoryCompliance >= 65
          ? 'PASS'
          : stage5.selectedArm.tier === 'HIGH'
          ? 'DEFICIENCY'
          : 'CONDITIONAL',
      commentZh:
        stage5.selectedArm.tier === 'MID' || stage5.selectedArm.tier === 'MODIFIED'
          ? (language === 'en' ? `The registration regimen (${stage5.selectedArm.doseLabel}, simulated PTRS score ${stage5.selectedArm.ptrsPct}) meets the target. Assess sample size separately.` : `注册方案（${stage5.selectedArm.doseLabel}，PTRS 模拟分 ${stage5.selectedArm.ptrsPct}）符合本关预设档位。样本量目标另行评估。`)
          : (language === 'en' ? `The selected regimen (${stage5.selectedArm.doseLabel}) raises major concerns about toxicity or lack of efficacy.` : `选定方案（${stage5.selectedArm.doseLabel}）面临显著高毒性或疗效不足争议。`),
    },
    {
      discipline: 'FDA ONDP / CMC Biopharmaceutics',
      status: !stage4 ? 'CONDITIONAL' : stage4.residualExposureBiasPct <= 8 ? 'PASS' : 'DEFICIENCY',
      commentZh:
        !stage4 ? pick(language, '本次开局未提供 Stage 4 桥接记录。', 'There is no Stage 4 bridging record for this run.') : stage4.residualExposureBiasPct <= 8
          ? pick(language, '早研至商业剂型 rBA 桥接、食物效应与溶出曲线无缝闭环，CTD 2.7.1 零发补。', 'Relative bioavailability, food effect and dissolution data support the commercial formulation switch. No CTD 2.7.1 queries.')
          : (language === 'en' ? `Unresolved exposure bias of ${stage4.residualExposureBiasPct}% after the commercial formulation switch raises a biopharmaceutics deficiency.` : `商业剂型切换残余 ${stage4.residualExposureBiasPct}% 暴露偏倚未桥接，触发生物药剂学缺陷。`),
    },
    {
      discipline: 'FDA Clinical Pharmacology (DDI / QTc / Organ / Ped)',
      status: stage6.pmrCountAdded === 0 ? 'PASS' : stage6.pmrCountAdded <= 2 ? 'CONDITIONAL' : 'DEFICIENCY',
      commentZh:
        stage6.pmrCountAdded === 0
          ? pick(language, '六项临床药理评估均达到本次模拟的要求，涵盖相互作用、QTc、肾功能、肝功能、儿科外推和多区域试验。', 'All six clinical pharmacology assessments met the simulation criteria for interactions, QTc, renal impairment, hepatic impairment, pediatric extrapolation and multiregional trials.')
          : (language === 'en' ? `The six clinical pharmacology pillars generated ${stage6.pmrCountAdded} PMRs or restrictions.` : `六项临床药理评估共新增 ${stage6.pmrCountAdded} 项上市后研究要求或说明书限制。`),
    },
    {
      discipline: 'Commercial & Global Market Access Impact',
      status: rawPeakB >= 2.6 ? 'PASS' : rawPeakB >= 1.8 ? 'CONDITIONAL' : 'DEFICIENCY',
      commentZh: (language === 'en' ? `Assuming approval, simulated peak annual sales reach $${rawPeakB}B versus a $2.2B benchmark. This metric contributes to the commercial score. See the final decision for approval status.` : `假设产品获批，本局的模拟峰值销售额为 $${rawPeakB}B/年（竞品基准 $2.2B/年）。该指标用于商业评分，获批与否以终审结果为准。`),
    },
  ];

  return {
    verdict,
    verdictTitleZh,
    verdictSubtitleZh,
    letterGrade,
    overallScore,
    peakSalesEstimateB: rawPeakB,
    uspiLabelSnippetEn,
    axes: {
      scientificAccuracy,
      regulatoryCompliance,
      crossFunctionalLeadership,
      efficiencyScore,
      commercialValue,
    },
    totalMonths: Number(totalMonths.toFixed(1)),
    totalBudgetM: Number(totalBudgetM.toFixed(1)),
    pmrCount,
    pmrEvents,
    evidenceState,
    disciplineReviews,
  };
}

// ============================================================================
// 10. War Room v4.0 — USPI Section 2/7/8 Interactive Label Redline Audit,
//     Dual-Asset Portfolio Contention Mode & JSON Replay Serializer
// ============================================================================

export type UspiAuditAction = 'APPROVE_AS_WRITTEN' | 'REDLINE_FIX_ERROR';

export interface UspiRedlineClause {
  id: 'USPI_SEC2_DOSAGE' | 'USPI_SEC7_DDI' | 'USPI_SEC8_ORGAN';
  sectionLabel: string;
  draftText: string;
  hasQuantitativeDefect: boolean;
  defectExplanationZh: string;
}

export interface UspiRedlineOutcome {
  totalClauses: number;
  correctCount: number;
  caughtDefects: number;
  missedDefects: number;
  falseAlarms: number;
  regTrustDelta: number;
  npvBonusB: number;
  clauseAudits: Array<{
    id: UspiRedlineClause['id'];
    sectionLabel: string;
    isCorrect: boolean;
    missedDefect: boolean;
    verdictZh: string;
  }>;
  summaryZh: string;
}

export function generateUspiRedlineClauses(
  asset: CampaignAsset,
  stage5: Stage5Outcome,
  language: Language = 'zh'
): UspiRedlineClause[] {
  const p = asset.physics;
  const t = (zh: string, en: string) => pick(language, zh, en);
  // Keep the original flags (and therefore the scoring of archived decisions).
  const doseError = p.seed % 2 === 0;
  const interactionError = (p.seed >> 1) % 2 === 0 || !doseError;
  const organError = (p.seed >> 2) % 2 === 1;
  const clause = (id: UspiRedlineClause['id'], sectionLabel: string, error: boolean,
    correctedText: string, flawed: string, reason: string): UspiRedlineClause => ({
    id, sectionLabel, draftText: error ? flawed : correctedText, hasQuantitativeDefect: error,
    defectExplanationZh: reason,
  });

  // These are draft quantitative evidence statements, not prescribing directions.
  const nominal = stage5.selectedArm.doseValue;
  const dose = campaignDoseBasis(nominal, p.doseUnit);
  const unit = p.doseUnit === 'MBq' ? 'MBq' : 'mg';
  const input = `${nominal} ${p.doseUnit}, F = ${p.humanF_ffp}, CL = ${p.humanCl_Lhr} L/h`;
  const auc = dose * p.humanF_ffp / p.humanCl_Lhr;
  const show = (value: number) => Number(value.toPrecision(5));
  const exposure = (value: number) => t(
    `沿用参照给药途径，按名义比较剂量单次给药（${input}），AUC₀–∞ 约为 ${show(value)} ${p.exposureUnit}。`,
    `With the reference route and one nominal comparison dose (${input}), AUC₀–∞ is about ${show(value)} ${p.exposureUnit}.`);
  const conversion = p.doseUnit === 'mg/kg' ? ' × 70 kg' : p.doseUnit === 'g' ? ' × 1000 mg/g' : '';
  const doseWork = `D = ${conversion ? `${nominal} ${p.doseUnit}${conversion} = ` : ''}${dose} ${unit}. AUC₀–∞ = D × F / CL ≈ ${show(auc)} ${p.exposureUnit}.`;

  // Isolate one pathway at a time. Amount, bioavailability and other
  // clearance pathways are held fixed. fm is for the released ADC payload.
  const ratio = (fraction: number, loss: number) => Number((1 / (1 - fraction * loss)).toFixed(2));
  const fm = p.fmMajorPathway;
  const fe = p.feRenal;
  const payload = p.archetype === 'TOPO1_ADC';
  const ddi = (value: number) => t(
    `${payload ? '释放载荷的' : ''}代谢通路占总清除的比例 fm = ${fm}。若该通路清除下降 80%，总 AUC 约为基线的 ${value} 倍。`,
    `The metabolic pathway accounts for fm = ${fm} of ${payload ? 'released payload ' : ''}clearance. An 80% decrease in pathway clearance gives about ${value} times the baseline AUC.`);
  const renal = (value: number) => t(
    `肾清除占比 fe = ${fe}。若肾清除下降 50%，总 AUC 约为基线的 ${value} 倍。`,
    `With renal fraction fe = ${fe}, a 50% decrease in renal clearance gives about ${value} times the baseline AUC.`);
  const binding = (value: number) => t(
    `假设总 AUC 为参照的 1.35 倍，血浆游离分数从 ${p.humanFu} 增至 ${2 * p.humanFu}，则游离 AUC 为参照的 ${value} 倍。`,
    `Assume total AUC rises to 1.35 times baseline and the unbound fraction doubles from ${p.humanFu} to ${2 * p.humanFu}. Unbound AUC is then ${value} times baseline.`);
  const useBinding = fe < 0.5 && p.humanFu < 0.15;
  const pathwayWork = (symbol: string, fraction: number, loss: number) =>
    `AUC′/AUC = CL/CL′ = 1/(1 − ${loss} × ${symbol}) ≈ ${ratio(fraction, loss)}. ` +
    t('仅该通路改变。此比值不能单独确定减量比例。', 'Only this pathway changes. The ratio alone cannot establish a dose adjustment.');

  return [
    clause('USPI_SEC2_DOSAGE', t('USPI Section 2.1 · 推荐剂量与给药方法', 'USPI Section 2.1 · Recommended dosage and administration'),
      doseError, exposure(auc), exposure(auc / 24),
      doseWork + ' ' + t('CL 已按小时表示，无须再乘 24。', 'CL is already in L/h. Do not multiply it by 24.')),
    clause('USPI_SEC7_DDI', t('USPI Section 7.1 · 药物相互作用（DDI）', 'USPI Section 7.1 · Drug interactions'),
      interactionError, ddi(ratio(fm, 0.8)), ddi(5), pathwayWork('fm', fm, 0.8)),
    clause('USPI_SEC8_ORGAN', t('USPI Section 8.6 / 8.7 · 肝肾损伤特殊人群', 'USPI Sections 8.6 and 8.7 · Renal and hepatic impairment'),
      organError, useBinding ? binding(2.7) : renal(ratio(fe, 0.5)), useBinding ? binding(1.35) : renal(2),
      useBinding ? 'AUCᵤ′/AUCᵤ = (AUC′/AUC) × (fu′/fu) = 1.35 × 2 = 2.7. ' +
        t('假设各组内的游离分数恒定。', 'Assume constant binding within each group.') : pathwayWork('fe', fe, 0.5)),
  ];
}

export function evaluateUspiRedlineAudit(
  clauses: UspiRedlineClause[],
  actions: Record<UspiRedlineClause['id'], UspiAuditAction>,
  language: Language = 'zh'
): UspiRedlineOutcome {
  let correctCount = 0;
  let caughtDefects = 0;
  let missedDefects = 0;
  let falseAlarms = 0;
  const clauseAudits: UspiRedlineOutcome['clauseAudits'] = [];

  for (const c of clauses) {
    const act = actions[c.id] ?? 'APPROVE_AS_WRITTEN';
    const shouldRedline = c.hasQuantitativeDefect;
    const didRedline = act === 'REDLINE_FIX_ERROR';
    const isCorrect = shouldRedline === didRedline;
    if (isCorrect) {
      correctCount++;
      if (shouldRedline) caughtDefects++;
    } else if (shouldRedline && !didRedline) {
      missedDefects++;
    } else {
      falseAlarms++;
    }
    clauseAudits.push({
      id: c.id,
      sectionLabel: c.sectionLabel,
      isCorrect,
      missedDefect: shouldRedline && !didRedline,
      verdictZh: isCorrect
        ? shouldRedline
          ? (language === 'en' ? `✅ Error detected and corrected. ${c.defectExplanationZh}` : `✅ 成功拦截并修正缺陷！${c.defectExplanationZh}`)
          : (language === 'en' ? `✅ Correctly approved. ${c.defectExplanationZh}` : `✅ 正确核准洁净条款！${c.defectExplanationZh}`)
        : shouldRedline
        ? (language === 'en' ? `🚨 Critical quantitative USPI error missed. ${c.defectExplanationZh}` : `🚨 漏查致命 USPI 定量错误！${c.defectExplanationZh}`)
        : (language === 'en' ? `⚠️ Valid clause flagged in error. ${c.defectExplanationZh}` : `⚠️ 误判健康条款（过度标红）：${c.defectExplanationZh}`),
    });
  }

  const regTrustDelta = correctCount === 3 ? 8 : -6 * missedDefects - 2 * falseAlarms;
  const npvBonusB = Number((correctCount === 3 ? 0.2 : -0.25 * missedDefects).toFixed(2));
  const summaryZh =
    correctCount === 3
      ? pick(language, '🏆 USPI 标审满分通关（3/3）！精准拦截全部定量错误且未误伤健康条款，赢得 FDA Labeling Team 高度信任（+8 监管信任 / +$0.2B 标签净值）！', '🏆 Perfect USPI review (3/3). You found every quantitative error without flagging valid clauses. The labeling team awards +8 trust and +$0.2B in label value.')
      : missedDefects > 0
      ? (language === 'en' ? `🚨 Serious quantitative errors missed in USPI review — ${missedDefects}. These may require labeling revisions and PMRs during final review.` : `🚨 USPI 标审漏放了 ${missedDefects} 处严重定量错误，将在终审触发标签缺陷修订与 PMR 风险！`)
      : (language === 'en' ? `⚠️ No serious errors missed. Incorrectly flagged clauses (${falseAlarms}) slow down labeling discussions.` : `⚠️ 未漏查严重错误，但有 ${falseAlarms} 处健康条款被误判标红（轻微拖慢标审沟通）。`);

  return {
    totalClauses: clauses.length,
    correctCount,
    caughtDefects,
    missedDefects,
    falseAlarms,
    regTrustDelta,
    npvBonusB,
    clauseAudits,
    summaryZh,
  };
}

export type PortfolioAllocationChoice =
  | 'QUANT_MIDD_SHARE'
  | 'HOARD_FOR_LEAD'
  | 'SPLIT_EVENLY_DELAY_BOTH';

export interface PortfolioTradeoffOutcome {
  choice: PortfolioAllocationChoice;
  monthsDelta: number;
  budgetDeltaM: number;
  clinOpsTrustDelta: number;
  portfolioNpvDeltaB: number;
  summaryZh: string;
}

export function evaluatePortfolioTradeoff(
  choice: PortfolioAllocationChoice,
  language: Language = 'zh'
): PortfolioTradeoffOutcome {
  if (choice === 'QUANT_MIDD_SHARE') {
    return {
      choice,
      monthsDelta: 0,
      budgetDeltaM: -1.5,
      clinOpsTrustDelta: 10,
      portfolioNpvDeltaB: 0.35,
      summaryZh:
        pick(language, '✅ VP 组合治理典范：在双管线共用生物分析与 D-Optimal 交错稀疏采样（砍减 40% 冗余采血量），两条重磅管线零延误同步达标，净省 $1.5M 并提升组合 NPV +$0.35B！', '✅ Shared bioanalysis and staggered D-optimal sparse sampling cut redundant blood draws by 40%. Both programs stay on track, saving $1.5M and increasing portfolio NPV by $0.35B.'),
    };
  }
  if (choice === 'HOARD_FOR_LEAD') {
    return {
      choice,
      monthsDelta: 0,
      budgetDeltaM: 1.0,
      clinOpsTrustDelta: -12,
      portfolioNpvDeltaB: -0.4,
      summaryZh:
        pick(language, '⚠️ 本位主义抢占资源：虽保住本管线进度，但强行抽空兄弟管线 CRO 团队导致其延误 9 个月、触发高管与跨部门信任骤降（组合 NPV -$0.40B）！', '⚠️ Reassigning the other program’s CRO team keeps your program on schedule but delays theirs by 9 months. Executive and cross-team trust falls and portfolio NPV drops by $0.40B.'),
    };
  }
  return {
    choice,
    monthsDelta: 4.0,
    budgetDeltaM: 2.0,
    clinOpsTrustDelta: 2,
    portfolioNpvDeltaB: -0.15,
    summaryZh:
      pick(language, '⚠️ 平均主义双双延期：未用 MIDD 减负而机械五五拆分资源，导致双管线齐延 4 个月并多耗 $2.0M。', '⚠️ Splitting resources equally without MIDD delays both programs by 4 months and adds $2.0M.'),
  };
}

export interface CampaignReplaySnapshot {
  schemaVersion: 'WAR_ROOM_V4';
  exportedAt: string;
  archetype: CampaignArchetypeId;
  difficulty: CampaignDifficulty;
  startStage: CampaignStartStage;
  portfolioMode: boolean;
  seed: number;
  codeName: string;
  overallScore: number;
  letterGrade: CampaignFinalScorecard['letterGrade'];
  verdict: FdaVerdict;
  verdictTitleZh: string;
  peakSalesEstimateB: number;
  totalMonths: number;
  totalBudgetM: number;
  pmrCount: number;
  uspiAuditSummaryZh?: string;
  portfolioSummaryZh?: string;
  causalChainTrace: CampaignEvidenceState['causalChainTrace'];
  uspiLabelSnippetEn: string;
}

export function buildCampaignReplaySnapshot(params: {
  asset: CampaignAsset;
  difficulty: CampaignDifficulty;
  startStage: CampaignStartStage;
  portfolioMode: boolean;
  scorecard: CampaignFinalScorecard;
  uspiAudit?: UspiRedlineOutcome | null;
  portfolioOutcome?: PortfolioTradeoffOutcome | null;
}): CampaignReplaySnapshot {
  return {
    schemaVersion: 'WAR_ROOM_V4',
    exportedAt: new Date().toISOString(),
    archetype: params.asset.physics.archetype,
    difficulty: params.difficulty,
    startStage: params.startStage,
    portfolioMode: params.portfolioMode,
    seed: params.asset.physics.seed,
    codeName: params.asset.physics.codeName,
    overallScore: params.scorecard.overallScore,
    letterGrade: params.scorecard.letterGrade,
    verdict: params.scorecard.verdict,
    verdictTitleZh: params.scorecard.verdictTitleZh,
    peakSalesEstimateB: params.scorecard.peakSalesEstimateB,
    totalMonths: params.scorecard.totalMonths,
    totalBudgetM: params.scorecard.totalBudgetM,
    pmrCount: params.scorecard.pmrCount,
    uspiAuditSummaryZh: params.uspiAudit?.summaryZh,
    portfolioSummaryZh: params.portfolioOutcome?.summaryZh,
    causalChainTrace: params.scorecard.evidenceState.causalChainTrace,
    uspiLabelSnippetEn: params.scorecard.uspiLabelSnippetEn,
  };
}

export function parseCampaignReplaySnapshot(rawJson: string): CampaignReplaySnapshot | null {
  try {
    const obj = JSON.parse(rawJson);
    if (
      !obj ||
      obj.schemaVersion !== 'WAR_ROOM_V4' ||
      !Number.isSafeInteger(obj.seed) ||
      !ARCHETYPE_CATALOG.some((item) => item.id === obj.archetype) ||
      !['STANDARD', 'PRINCIPAL_HARDCORE'].includes(obj.difficulty) ||
      typeof obj.startStage !== 'string' || !Object.hasOwn(CAMPAIGN_STARTS, obj.startStage) ||
      typeof obj.portfolioMode !== 'boolean' ||
      !['codeName', 'exportedAt', 'letterGrade', 'verdict', 'verdictTitleZh', 'uspiLabelSnippetEn']
        .every((key) => typeof obj[key] === 'string') ||
      !['uspiAuditSummaryZh', 'portfolioSummaryZh'].every((key) => obj[key] === undefined || typeof obj[key] === 'string') ||
      !['totalMonths', 'totalBudgetM', 'peakSalesEstimateB', 'overallScore']
        .every((key) => Number.isFinite(obj[key]) && obj[key] >= 0) ||
      obj.overallScore > 100 || !Number.isInteger(obj.pmrCount) || obj.pmrCount < 0 ||
      !Array.isArray(obj.causalChainTrace) ||
      !obj.causalChainTrace.every((step: CausalTraceStep) => step && typeof step.stage === 'string' &&
        typeof step.eventZh === 'string' && typeof step.downstreamImpactZh === 'string' &&
        ['POSITIVE', 'WARNING', 'CRITICAL'].includes(step.severity))
    ) {
      return null;
    }
    return obj as CampaignReplaySnapshot;
  } catch {
    return null;
  }
}
