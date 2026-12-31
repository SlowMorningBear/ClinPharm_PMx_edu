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

export interface GlpToxRow {
  species: string;
  dose_mgKg: number;
  auc0to24_ugHrMl: number;
  unboundAuc_ugHrMl: number;
  cmax_ugMl: number;
  findingZh: string;
  classification: 'NOAEL' | 'LOAEL' | 'HNSTD' | 'STD10' | 'TOXIC';
}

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
  ec50Unbound_ngMl: number;
  toxCeilingAuc_ugHrMl: number;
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

export function generateCampaignAsset(
  archetype: CampaignArchetypeId,
  seed: number,
  difficulty: CampaignDifficulty = 'STANDARD',
  language: Language = 'zh'
): CampaignAsset {
  const rng = createSeededRng(seed);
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
      feRenal = Number(rng.range(0.15, 0.30).toFixed(2));
      hergMargin = Number(rng.range(35, 65).toFixed(1));
      doseUnit = 'mg/kg';
      optimalDose = Number((Math.round(rng.range(4.8, 6.4) * 2) / 2).toFixed(1));
      candidateDoses = [
        Number((optimalDose * 0.6).toFixed(1)),
        optimalDose,
        Number((optimalDose * 1.45).toFixed(1)),
        Number((optimalDose * 1.15).toFixed(1)),
      ];
      modSchedLabel = (language === 'en' ? `${candidateDoses[3]} mg/kg Q4W (longer interval to limit pulmonary toxicity)` : `${candidateDoses[3]} mg/kg Q4W (延长间隔减肺毒)`);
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
      modSchedLabel = `1→4→${optimalDose} mg Step-Up + Q2W→Q4W`;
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
      modSchedLabel = (language === 'en' ? `${optimalDose} mg QD with food (avoid the hook region)` : `${optimalDose} mg QD 随餐 (避开钩状区)`);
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
      modSchedLabel = (language === 'en' ? `${optimalDose} MBq Q8W ×4 with a renal dosimetry ceiling of 23 Sv` : `${optimalDose} MBq Q8W ×4 + 肾脏剂量学封顶 23 Sv`);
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
      modSchedLabel = pick(language, `SC QW 固定剂量 (压低 Cmax 降 ARIA-E)`, 'Fixed-dose SC QW to lower Cmax and ARIA-E risk');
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
      doseUnit = 'g Q8H';
      optimalDose = 2.0;
      candidateDoses = [1.0, 2.0, 3.0, 2.0];
      modSchedLabel = pick(language, `2.0 g Q8H 3-hr 延长输注 (ICU ARC PTA >95%)`, '2.0 g Q8H over 3 hours (ICU ARC PTA >95%)');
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

  const optAucProxy =
    route === 'PO'
      ? (optimalDose * humanF) / humanCl
      : (optimalDose * (doseUnit === 'mg/kg' ? 70 : doseUnit === 'g Q8H' ? 1000 : 1)) / Math.max(humanCl * 24, 0.2);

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
    ec50Unbound_ngMl: Number((optAucProxy * humanFu * 18).toFixed(1)),
    toxCeilingAuc_ugHrMl: Number((optAucProxy * 1.48).toFixed(2)),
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
    const cl_mLMinKg = (cl_Lhr * 1000) / (60 * sp.bw);
    const vss_Lkg = vss_L / sp.bw;
    const tHalf_hr = (Math.LN2 * vss_L) / cl_Lhr;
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
      cl_Lhr: Number(cl_Lhr.toFixed(5)),
      vss_Lkg: Number(vss_Lkg.toFixed(2)),
      vss_L: Number(vss_L.toFixed(4)),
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
  const r2 = Math.min(0.999, (sxy * sxy) / Math.max(sxx * syy, 1e-9));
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

  // --- 1B. Mutually Consistent GLP 4-Week Tox TK Table ---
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
    const cmax = ((totalDose_mg * f) / sp.vss_L) * (route === 'PO' ? 0.72 : 1.0);
    return {
      species: sp.species,
      dose_mgKg: Number(doseMgKg.toFixed(2)),
      auc0to24_ugHrMl: Number(auc.toFixed(1)),
      unboundAuc_ugHrMl: Number((auc * sp.fuPlasma).toFixed(2)),
      cmax_ugMl: Number(cmax.toFixed(2)),
      findingZh,
      classification,
    };
  };

  const glpToxTable: GlpToxRow[] =
    archetype === 'CD3_TCE'
      ? [
          makeTkRow(nonRodent, 0.3, 1.0, (language === 'en' ? `No clear CRS in cynomolgus monkeys. Their CD3 affinity is ${physics.humanVsCynoAffinityRatio}-fold lower.` : `食蟹猴无明显 CRS（⚠️ 猴 CD3 亲和力低 ${physics.humanVsCynoAffinityRatio}×！）`), 'NOAEL'),
          makeTkRow(nonRodent, 1.5, 1.0, pick(language, '轻度一过性 IL-6 升高，可耐受', 'Mild transient IL-6 elevation, tolerated'), 'HNSTD'),
          makeTkRow(nonRodent, 5.0, 1.0, pick(language, '中重度淋巴细胞减少与细胞因子升高', 'Moderate to severe lymphopenia and elevated cytokines'), 'TOXIC'),
        ]
      : [
          makeTkRow(rodent, 15, 1.0, pick(language, '无毒性发现，器官病理正常', 'No toxicity and normal organ histology'), 'NOAEL'),
          makeTkRow(rodent, 45, 0.92, pick(language, '轻度可逆性靶点相关反应 / 肝酶轻升', 'Mild reversible on-target effects and slight liver enzyme elevations'), 'STD10'),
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
  const sampleTimes = route === 'PO' ? [1, 4, 12, 24] : [1, 24, 168, 336];
  const refDoseMg = optimalDose * (doseUnit === 'mg/kg' ? 70 : doseUnit === 'g Q8H' ? 1000 : 1);

  const evalConc = (t: number, cl: number, v: number, fMult: number): number => {
    const k = cl / v;
    if (route === 'PO' || route === 'SC') {
      const ka = Math.max(humanKa, 0.015);
      const denom = Math.max(Math.abs(ka - k), 0.005);
      const val =
        ((refDoseMg * humanF * fMult * ka) / (v * denom)) *
        (Math.exp(-k * t) - Math.exp(-ka * t));
      return Math.max(1.0, val * 1000);
    }
    return Math.max(1.0, ((refDoseMg * fMult) / v) * Math.exp(-k * t) * 1000);
  };

  const cohortObservations: CohortPkObservation[] = [];
  let obsId = 1;
  const cwresMap: Record<string, number[]> = { A: [], B: [], C: [] };
  let baseOfv = 0;
  let sqErrSum = 0;
  const etaClList: number[] = [];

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

      const etaCl = rng.randn() * 0.22;
      const etaV = rng.randn() * 0.16;
      etaClList.push(etaCl);

      let trueCl = humanCl * Math.pow(wt / 70, 0.75) * Math.exp(etaCl);
      const trueV = humanV * Math.pow(wt / 70, 1.0) * Math.exp(etaV);
      let fMult = 1.0;
      let assayMult = 1.0;

      const applyConfounder = (cause: CohortConfounderCause, mag: number) => {
        if (cause === 'FORMULATION_SHIFT' || cause === 'FOOD_EFFECT_FED') fMult *= mag;
        else if (cause === 'BIOANALYTICAL_ASSAY_DRIFT') assayMult *= mag;
        else if (cause === 'METABOLIC_OR_ADA_CL_SHIFT' || cause === 'NONLINEAR_SAT_OR_TMDD') trueCl /= mag;
        else if (cause === 'WEIGHT_OR_RENAL_CL_SHIFT') trueCl /= mag;
      };

      if (cKey === 'B') applyConfounder(cohortBConfounder, cohortBMagnitude);
      if (cKey === 'C') applyConfounder(cohortCConfounder, cohortCMagnitude);

      for (const t of sampleTimes) {
        const predBase = evalConc(t, humanCl, humanV, 1.0);
        const trueIp = evalConc(t, trueCl, trueV, fMult) * assayMult;
        const eps = rng.randn() * 0.11;
        const dv = Math.max(1.2, trueIp * (1 + eps));
        // Use the same stored precision as the interactive model, including for ΔOFV.
        const observed = Number(dv.toFixed(1));
        const predicted = Number(predBase.toFixed(1));
        const sdPred = predicted * 0.28;
        const cwres = (observed - predicted) / Math.max(sdPred, 1.0);

        cwresMap[cKey].push(cwres);
        baseOfv += Math.log(sdPred * sdPred) + cwres * cwres;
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
      metric: pick(language, '生物分析实验室与质控 (Bioanalytical CRO)', 'Bioanalytical laboratory and quality control (CRO)'),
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
      metric: pick(language, '基线 ECOG / 既往线数 (Clinical Baseline)', 'Baseline ECOG status and prior lines of therapy'),
      cohortA: 'ECOG 0: 45% | Median 2 prior lines',
      cohortB: 'ECOG 0: 40% | Median 2 prior lines',
      cohortC: 'ECOG 0: 48% | Median 3 prior lines',
      flaggedB: false,
      flaggedC: false,
    },
  ];

  return {
    physics,
    preclinicalPk,
    allometricPrediction: {
      predictedHumanCl_Lhr: Number(predictedHumanCl_Lhr.toFixed(4)),
      exponent: Number(slope.toFixed(2)),
      rSquared: Number(r2.toFixed(3)),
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
      (language === 'en' ? `Human and monkey CD3 affinity differ by a factor of ${physics.humanVsCynoAffinityRatio}. Starting at the monkey NOAEL/HNSTD-based dose (${startDose} vs MABEL ${physics.mabel_mg} mg) led to severe cohort 1 CRS and an FDA clinical hold.` : `🚨 致命误判：CD3 双抗人/猴亲和力相差 ${physics.humanVsCynoAffinityRatio}×，用食蟹猴 NOAEL/HNSTD 起步（${startDose} vs MABEL ${physics.mabel_mg} mg）触发 Cohort 1 重度 CRS 与 FDA Clinical Hold！`)
    );
  } else if (!isTce && dec.startingDoseStrategy === 'AGGRESSIVE_HNSTD') {
    dltPct = 26;
    regDelta -= 8;
    notes.push(pick(language, '起始剂量紧贴 HNSTD 上限，早期队列即出现 DLT，被 FDA 要求追加安全观察窗。', 'Starting close to the HNSTD limit caused early DLTs. FDA requested additional safety observation.'));
  } else if (!isTce && dec.startingDoseStrategy === 'MABEL_CONSERVATIVE') {
    cohorts += 2;
    months += 2.5;
    budget += 1.2;
    regDelta += 5;
    notes.push(pick(language, '极保守起始剂量确保零 DLT，但多爬 2 个低亚治疗队列略微拉长耗时。', 'The conservative start avoided DLTs but added two low, subtherapeutic cohorts and a small delay.'));
  } else {
    regDelta += 10;
    notes.push(
      isTce
        ? (language === 'en' ? `Human in vitro MABEL (${startDose} mg) accounted for species differences. The simulated IND cleared the 30-day review.` : `精准锁定人源体外 MABEL（${startDose} mg），规避食蟹猴盲区，IND 30 天一次性放行！`)
        : (language === 'en' ? `Multispecies allometry (R²=${asset.allometricPrediction.rSquared}) and the GLP unbound safety margin supported the starting dose. No additional IND questions arose.` : `基于多物种异速缩放（R²=${asset.allometricPrediction.rSquared}）+ GLP 游离安全窗锚定起始剂量，首轮 IND 零发补！`)
    );
  }

  if (dec.escalationDesign === 'STEP_UP_PRIMING') {
    if (isTce) {
      dltPct = Math.max(6, dltPct - 18);
      regDelta += 12;
      notes.push(pick(language, 'Cycle 1 阶梯脱敏（Step-Up）削平 IL-6 峰值 >60%，重度 CRS 骤降！', 'Cycle 1 step-up dosing reduced peak IL-6 by >60% and markedly reduced severe CRS.'));
    } else {
      months += 1.5;
      notes.push(pick(language, '非 TCE 分子采用阶梯脱敏略显复杂，但安全性优良。', 'Step-up dosing adds complexity for a non-TCE molecule but performed well on safety.'));
    }
  } else if (dec.escalationDesign === 'ATD_TO_BOIN') {
    cohorts = Math.max(3, cohorts - 1);
    months -= 2;
    budget -= 0.7;
    regDelta += 6;
    opsDelta += 6;
    notes.push(pick(language, 'ATD→BOIN 无缝递增减少无效暴露并提速 2 个月。', 'Switching from ATD to BOIN reduced exposure to ineffective doses and saved 2 months.'));
  } else {
    months += 2;
    budget += 0.8;
    regDelta -= 2;
    notes.push(pick(language, '传统 3+3 爬坡效率偏低。', 'Conventional 3+3 escalation was slow.'));
  }

  let clRse = 11;
  if (dec.samplingStrategy === 'STRICT_INTENSIVE') {
    clRse = 7.4;
    opsDelta -= 8;
    budget += 1.0;
    modelDelta += 10;
    notes.push(pick(language, '全密集 12 点采血精度极佳（CL RSE 7.4%），但站点负担重。', 'Dense sampling at 12 points provided high precision (CL RSE 7.4%) but added site burden.'));
  } else if (dec.samplingStrategy === 'D_OPTIMAL_BALANCED') {
    clRse = 10.2;
    opsDelta += 8;
    modelDelta += 8;
    notes.push(pick(language, 'D-Optimal 混合采样兼顾高精度（CL RSE 10.2%）与 ClinOps 高依从性。', 'A mixed D-optimal design balanced precision (CL RSE 10.2%) and site adherence.'));
  } else {
    clRse = 29.0;
    opsDelta += 10;
    modelDelta -= 14;
    regDelta -= 6;
    notes.push(pick(language, '过度精简采样导致参数共线性（CL RSE 29%），削弱后续 PopPK 底座！', 'Very sparse sampling introduced parameter collinearity (CL RSE 29%) and weakened the PopPK analysis.'));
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
        alertZh: pick(language, 'Phase 1 MAD 血浆代谢物鉴定检出接头断裂产生的 E3 配体片段占人体总药物相关暴露 14%（大鼠仅 1.8%），瞬间触及 FDA 2020 MIST 指南 >10% 红线！', 'Phase 1 MAD plasma profiling identified an E3 ligand fragment released by linker cleavage. It represents 14% of total drug-related exposure in humans and 1.8% in rats, exceeding the >10% screening threshold in FDA\'s 2020 MIST guidance.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '核查犬/猴非啮齿类 GLP 留样稳态覆盖 + 体外新底物蛋白组学筛查，提前 EOP1 对齐', 'Check steady-state coverage in archived dog/monkey GLP samples, screen for new substrates by in vitro proteomics and discuss at EOP1'), desc: pick(language, '依据 ICH M3(R2)/FDA MIST 原则先验证现有非啮齿类毒理种属覆盖度，再决定是否补做独立代谢物毒理。', 'Under ICH M3(R2) and FDA MIST principles, assess coverage in the existing nonrodent species before deciding on dedicated metabolite toxicology.') },
          { id: 'SUBOPTIMAL', label: pick(language, '先基于大鼠 <2% 暴露立即暂停入组，启动 6–9 个月独立合成代谢物 GLP 毒理桥接', 'Pause enrollment based on <2% exposure in rats and start a 6–9-month GLP study with synthesized metabolite'), desc: pick(language, '彻底规避监管质询，不依赖非啮齿类留样验证，优先建立该代谢物的独立动物 NOAEL。', 'Establish a separate animal NOAEL without relying on archived nonrodent samples to address regulatory concerns.') },
          { id: 'RECKLESS', label: pick(language, '归类为晚期肿瘤 ICH S9 豁免范畴，将代谢物定量与毒理评估并入 Phase 3 hADME 阶段', 'Claim an ICH S9 exemption for advanced cancer and defer quantitation and toxicology until phase 3 hADME'), desc: pick(language, '保持 Phase 1b/2 零中断推进，待 III 期放射性质量平衡研究确认最终占比后再递交。', 'Keep phase 1b/2 on schedule and submit after the phase 3 radiolabeled mass balance study confirms the fraction.') },
        ],
      };
    case 'BIOANALYTICAL_ISR_FAIL':
      return {
        id,
        titleZh: pick(language, '生物分析质控危机：Phase 1 复测（ISR）通过率仅 54%（低于 ICH M10 67% 红线）！', 'Bioanalysis alert — phase 1 ISR passes in just 54% of samples, below the ICH M10 two-thirds criterion'),
        department: 'Bioanalytical / QA',
        alertZh: pick(language, 'ICH M10 要求至少 67% 复测样本偏差在 ±20% 内，但新 CRO 报告 ISR 仅 54% 通过，疑似葡糖醛酸结合代谢物在冻融过程反向水解为原型药！', 'ICH M10 expects at least two thirds of chromatographic ISR results within ±20%. The new CRO reports 54%. A glucuronide may hydrolyze back to parent during freeze–thaw cycles.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '立刻启动根因排查（酸化稳定剂 + 冰浴前处理）并按 ICH M10 重新验证方法与复测留样', 'Investigate sample handling, including acid stabilization and cooling, then revalidate under ICH M10 and reanalyze archived samples'), desc: pick(language, '定位酰基葡糖醛酸反向水解机制，建立经重新验证的生物分析方法并复测关键样本。', 'Identify acyl glucuronide back-conversion, revalidate the assay and reanalyze key samples.') },
          { id: 'SUBOPTIMAL', label: pick(language, '对 46% 偏差超限样本实施离群值标记并剔除，以通过的 54% 样本维持原计划锁库', 'Flag and exclude the 46% outside limits as outliers, then lock the database using the remaining 54%'), desc: pick(language, '保证 EOP1 里程碑不延误，并在方法学报告中附注偏差样本的统计学敏感性说明。', 'Keep EOP1 on schedule and add a statistical sensitivity analysis of discrepant samples to the method report.') },
          { id: 'RECKLESS', label: pick(language, '在 PopPK 中引入“复测批次比例残差项”吸收差异，待 Phase 2 再切换新 CRO', 'Add batch-specific proportional residual error in PopPK and change CROs in phase 2'), desc: pick(language, '借助混合效应模型残差方差项消化分析波动，保持 Phase 1 队列进度连续性。', 'Use a mixed-effects residual variance term to absorb assay variability and keep phase 1 on schedule.') },
        ],
      };
    case 'PPI_GASTRIC_PH_CRASH':
      return {
        id,
        titleZh: pick(language, '胃酸抑制剂（ARA/PPI）暴雷：合并奥美拉唑使弱碱口服药 AUC 暴跌 68%！', 'Acid-reducing agents — omeprazole lowers AUC of the oral weak base by 68%'),
        department: 'CMC / Biopharmaceutics',
        alertZh: pick(language, 'Phase 1 探索队列显示肿瘤患者高发联用 PPI（奥美拉唑）后，pH 6.8 溶解度塌方导致 AUC 下降 68%（Cmax 降 75%）！', 'In an exploratory phase 1 cohort, PPI use was common in oncology patients. With omeprazole, low solubility at pH 6.8 reduced AUC by 68% and Cmax by 75%.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '按 FDA 2023 ARA 指南启动“错开给药 / 酸性饮料 / H2RA 替代”缓解队列 + 联动 CMC 评估 SDD 剂型', 'Study dose separation, acidic beverages and H2RA substitution under the 2023 FDA ARA guidance. Evaluate an SDD with CMC.'), desc: pick(language, '探索可落地的临床缓解策略并与 CMC 同步评估 pH 非依赖增溶技术。', 'Test practical mitigation strategies and evaluate pH-independent solubilization with CMC.') },
          { id: 'SUBOPTIMAL', label: pick(language, '在 Phase 2/3 方案与未来标签中明文禁用一切 PPI/H2RA 抑酸剂，彻底隔离混杂因素', 'Ban all PPIs and H2RAs in phase 2/3 and future labeling to avoid confounding'), desc: pick(language, '从源头确保胃内低 pH 环境与高吸收一致性，免去额外 ARA 缓解队列经费。', 'Maintain low gastric pH and consistent absorption while avoiding the cost of another ARA cohort.') },
          { id: 'RECKLESS', label: pick(language, '放开患者自由联用 PPI，依靠 Phase 2/3 群体 PK 中将 PPI 设为协变量事后校正', 'Allow PPIs and adjust retrospectively using a PPI covariate in phase 2/3 PopPK'), desc: pick(language, '降低临床入组门槛，计划在 NDA 阶段用群体模型说明胃药影响。', 'Relax enrollment restrictions and address the interaction in a population model for the NDA.') },
        ],
      };
    case 'EARLY_HIGH_TITER_ADA':
      return {
        id,
        titleZh: pick(language, '早研免疫原性突变：MAD 队列第 8 周 ADA 阳性率飙升至 42%！', 'Immunogenicity alert — 42% ADA positivity at week 8 of MAD'),
        department: 'Bioanalytical / Immunology',
        alertZh: pick(language, '第 8 周检出 42% 患者出现抗药抗体，其中 1/3 为高滴度并伴随谷浓度骤降 65%，且高剂量组疑似因药物耐受不足出现假阴性！', 'At week 8, 42% were ADA positive. One third of these had high titers and a 65% trough decline. Insufficient assay drug tolerance may have caused false negatives at high doses.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '升级酸解离高药物耐受性 ADA + NAb 确证法，并将滴度分层作为时变协变量纳入 PopPK', 'Use acid dissociation for a drug-tolerant ADA assay, confirm NAbs and model time-varying titer categories in PopPK'), desc: pick(language, '投入 6 周方法学升级以区分一过性低滴度 vs 持久中和性抗体对清除率的真实影响。', 'Spend 6 weeks distinguishing the clearance effects of transient low titers and persistent neutralizing antibodies.') },
          { id: 'SUBOPTIMAL', label: pick(language, '维持现有已验证试剂盒以保证历史数据可比性，在统计分析中按二元 ADA 阳性/阴性分层', 'Keep the current validated kit for historical comparability and analyze ADA as positive or negative'), desc: pick(language, '避免中途更换分析平台引入跨批次桥接负担，直接按常规二元标签汇报。', 'Avoid cross-batch bridging after a platform change and report binary ADA status.') },
          { id: 'RECKLESS', label: pick(language, '将 Phase 2 起始剂量上调 50% 以“压过”免疫清除，暂不改造生物分析方法', 'Increase the phase 2 starting dose by 50% to offset immune clearance and defer assay changes'), desc: pick(language, '通过提高给药剂量诱导免疫耐受并维持血浆谷浓度在有效阈值之上。', 'Aim to induce immune tolerance and keep trough concentrations above the efficacy threshold by increasing dose.') },
        ],
      };
    case 'EX_VIVO_LINKER_DRIFT':
      return {
        id,
        titleZh: pick(language, 'ADC 体外断链伪影：采血管室温放置 2 小时导致游离载荷假性飙升 2.4×！', 'ADC processing artifact — 2 hours at room temperature inflate free payload by 2.4-fold'),
        department: 'Bioanalytical / ClinOps',
        alertZh: pick(language, '部分医院未按要求冰浴离心，ADC 偶联接头在全血中发生 ex-vivo 降解，导致游离载荷实测浓度虚高 2.4 倍，误导安全团队以为已触及骨髓毒性红线！', 'Some hospitals skipped cold centrifugation. Ex vivo linker cleavage in whole blood raised measured free payload 2.4-fold, suggesting a spurious marrow toxicity signal.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '下发全中心冰浴离心 + 稳定剂 SOP，验证 ex-vivo 断链动力学并在 PopPK 中隔离违例批次', 'Implement cold centrifugation and stabilizer SOPs, validate ex vivo cleavage kinetics and stratify affected batches in PopPK'), desc: pick(language, '从采血前处理源头止损，并基于受控稳态样本重算真实游离载荷暴露窗。', 'Address sample handling and re-estimate the free payload exposure window from controlled steady-state samples.') },
          { id: 'SUBOPTIMAL', label: pick(language, '尊重实测游离载荷数据，立即提前封顶当前剂量为 MTD 并转入 Phase 2', 'Accept measured free payload, declare the current dose the MTD and enter phase 2 early'), desc: pick(language, '遵循安全第一保守原则，宁可基于高估的游离载荷锁定较低剂量以确保零骨髓毒性。', 'Favor a lower dose based on potentially inflated free payload to limit marrow toxicity.') },
          { id: 'RECKLESS', label: pick(language, '停测易受干扰的游离载荷，后续队列仅以稳定的 Total Antibody 作为核心 PK/E-R 指标', 'Stop measuring free payload and use only total antibody as the main PK and exposure–response measure'), desc: pick(language, '大幅简化中心采血操作并降低 CRO 分析成本，聚焦抗体总浓度曲线。', 'Simplify site procedures, reduce CRO assay costs and focus on total antibody profiles.') },
        ],
      };
    case 'ICU_ARC_UNDEREXPOSURE':
      return {
        id,
        titleZh: pick(language, '重症 ICU 肾功能亢进（ARC）暴雷：CLcr >140 mL/min 患者 %fT>MIC 跌破 45%！', 'ICU augmented renal clearance — %fT>MIC falls below 45% at CLcr >140 mL/min'),
        department: 'Infectious Disease MD / ClinPharm',
        alertZh: pick(language, '早期危重症感染队列中 30% 年轻创伤/脓毒症患者存在肾功能亢进（ARC），标准 30 分钟快速静滴导致游离浓度掉出 MIC，临床治愈率骤降！', 'In the early critical infection cohort, 30% of young trauma/sepsis patients had ARC. A standard 30-minute infusion left free concentrations below MIC and cure rates fell.'),
        options: [
          { id: 'OPTIMAL', label: pick(language, '维持原日剂量不变，基于 PTA 模型将 30 分钟静滴改为“3 小时延长输注（Extended Infusion）”', 'Keep the daily dose fixed and use PTA modeling to extend the infusion from 30 minutes to 3 hours'), desc: pick(language, '拉平峰谷波动以最大化游离浓度高于 MIC 的时间占比（%fT>MIC）。', 'Reduce peak-to-trough variation to maximize the fraction of time free concentrations exceed MIC (%fT>MIC).') },
          { id: 'SUBOPTIMAL', label: pick(language, '维持 30 分钟快速静滴方便 ICU 输液通道，但将所有 ICU 患者剂量翻倍至 4 g Q8H', 'Retain the 30-minute infusion but double the dose for all ICU patients to 4 g Q8H'), desc: pick(language, '以更高 Cmax 与总暴露直接拉高全人群谷值覆盖，避免占用危重患者输液泵 3 小时。', 'Use a higher Cmax and total exposure to raise trough coverage without tying up an infusion pump for 3 hours.') },
          { id: 'RECKLESS', label: pick(language, '在 Phase 3 入排标准中排除 CLcr > 130 mL/min 的 ARC 人群，聚焦常规肾功能患者', 'Exclude patients with ARC and CLcr >130 mL/min from phase 3 and focus on conventional renal function'), desc: pick(language, '收窄人群异质性以保护 III 期主要临床治愈率终点的统计把握度。', 'Reduce heterogeneity to protect statistical power for the phase 3 clinical cure endpoint.') },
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
    notes.push((language === 'en' ? `Resolved — ${info.titleZh}. The early database and bioanalytical results remain reliable.` : `✅ 精准化解【${info.titleZh}】，早研数据库与生物分析质量保持洁净。`));
  } else if (choice === 'SUBOPTIMAL') {
    months += 3.5;
    budget += 1.8;
    regDelta -= 2;
    opsDelta -= 6;
    modelDelta -= 4;
    notes.push((language === 'en' ? `Conservative response — ${info.titleZh}. You avoided the worst safety outcome at the cost of time and commercial flexibility.` : `⚠️ 保守处置【${info.titleZh}】：规避了最坏安全事故，但额外耗费时间与商业灵活性。`));
  } else {
    months -= 0.5;
    budget -= 0.6;
    regDelta -= 18;
    opsDelta -= 4;
    modelDelta -= 18;
    notes.push((language === 'en' ? `Deferred — ${info.titleZh}. Regulatory and data risks carry into stages 3, 5 and 7.` : `🚨 强行搁置【${info.titleZh}】：已向 Stage 3/5/7 注入真实未解决监管与数据隐患！`));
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
    notes.push(pick(language, '前瞻开启低剂量 Backfill 队列（n=10–12 + 配对靶点 PD 活检/生物标志物）：显著收窄 Stage 5 E-R 置信区间并防患 EOP1/2 发补！', 'Prospective low-dose backfill (n=10–12 plus paired target PD biopsies/biomarkers) narrowed stage 5 exposure–response intervals and reduced the risk of EOP1/2 follow-up questions.'));
  } else if (backfillStrategy === 'OVER_SIZED_EXPANSION') {
    months += 5.0;
    budget += 4.5;
    regDelta -= 2;
    opsDelta -= 8;
    modelDelta += 2;
    backfillEvidenceStrength = 'MODERATE';
    notes.push(pick(language, '非随机大队列三剂量扩展（n=30/组）：耗费 5 个月与 $4.5M，但因缺乏前瞻随机化仍存在入组选择偏倚（Adagrasib/KRYSTAL-1 教训）。', 'Nonrandomized expansion across three doses (n=30 per arm) cost 5 months and $4.5M. Selection bias remains a concern, as in the adagrasib/KRYSTAL-1 example.'));
  } else {
    months -= 1.0;
    budget -= 0.8;
    regDelta -= 8;
    modelDelta -= 6;
    backfillEvidenceStrength = 'DEFICIENT';
    notes.push(pick(language, '跳过低剂量 Backfill 直冲 MTD：短期省时 1 个月，但低暴露区严重缺数据，若 Stage 5 再选单臂 MTD 将叠加触发 FDA EOP2 强制补做延迟！', 'Skipping low-dose backfill to reach the MTD saved 1 month but left limited low-exposure data. A single-arm MTD choice in stage 5 will also trigger a simulated EOP2 delay.'));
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
    uncertaintyOmega += 6.5;
    trace.push({
      stage: pick(language, 'Stage 1 (PK 采样)', 'Stage 1 (PK sampling)'),
      eventZh: (language === 'en' ? `Sparse sampling raised CL RSE to ${stage1.clRsePct}%` : `极简稀疏采样导致 CL RSE 飙升至 ${stage1.clRsePct}%`),
      downstreamImpactZh: pick(language, '向 Stage 3 PopPK 与 Stage 5 E-R 传导 +6.5% 残余方差，削弱 ICH M15 模型可信度分级。', 'Adds 6.5% residual variance in stage 3 PopPK and stage 5 exposure–response analyses, lowering the modeled ICH M15 credibility rating.'),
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
    uncertaintyOmega += 8.5;
    trace.push({
      stage: pick(language, 'Stage 2 (早研突发事件)', 'Stage 2 (early development event)'),
      eventZh: (language === 'en' ? `Unresolved issue — ${getStage2ShockInfo(asset, language).titleZh}` : `未妥善处置 ${getStage2ShockInfo(asset, language).titleZh}`),
      downstreamImpactZh: pick(language, '向 Stage 3/5 注入 +8.5% 观测噪音，并在 Stage 7 必然触发针对该事件的 48h FDA 质询且封堵纯模型诡辩！', 'Adds 8.5% observation noise in stages 3 and 5. Stage 7 brings a 48-hour FDA question that modeling alone cannot resolve.'),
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
        downstreamImpactZh: pick(language, 'E-R 斜率发生严重衰减失真（+8% 不确定度），破坏 ICH M15 高可信度豁免资格。', 'Attenuates the exposure–response slope (+8% uncertainty) and removes eligibility for the modeled high-credibility waiver.'),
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
  includeRenalOrWeightCl: boolean;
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

function matchesCause(spec: PopPkModelSpec, cause: CohortConfounderCause): boolean {
  switch (cause) {
    case 'FORMULATION_SHIFT':
      return spec.includeFormulationF1;
    case 'FOOD_EFFECT_FED':
      return spec.includeFoodF1;
    case 'METABOLIC_OR_ADA_CL_SHIFT':
    case 'NONLINEAR_SAT_OR_TMDD':
      return spec.includeMetabolicOrAdaCl;
    case 'WEIGHT_OR_RENAL_CL_SHIFT':
      return spec.includeRenalOrWeightCl || spec.includeWtAllometry;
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
  const estimationMethod: PopPkEstimationMethod = spec.estimationMethod ?? 'FOCE_I_M1_DROP';
  const foundB = matchesCause(spec, physics.cohortBConfounder);
  const foundC = matchesCause(spec, physics.cohortCConfounder);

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

  const multB = foundB ? physics.cohortBMagnitude : 1.0;
  const multC = foundC ? physics.cohortCMagnitude : 1.0;

  let newOfv = 0;
  let sqErrSum = 0;
  const cwA: number[] = [];
  const cwB: number[] = [];
  const cwC: number[] = [];
  const allCwres: number[] = [];
  const maxTimeHr = Math.max(...cohortObservations.map((o) => o.time_hr));

  const updatedScatter: Stage3PopPkPoint[] = cohortObservations.map((obs) => {
    const wtFactor = spec.includeWtAllometry ? Math.pow(obs.bodyWeight_kg / 70, -0.75) : 1.0;
    let predNew = obs.predBase_ngMl * wtFactor;
    if (obs.cohort === 'Cohort B (New Ph1b)') predNew *= multB;
    if (obs.cohort === 'Cohort C (Global/Special)') predNew *= multC;
    // Both teaching scenarios retain all observations. Only the last prediction is shifted.
    if (obs.time_hr === maxTimeHr && m1ResidualBiasShift > 0) {
      predNew *= 1 + m1ResidualBiasShift * 0.35;
    }

    const sdPred = predNew * 0.28;
    const cwresNew = (obs.dv_ngMl - predNew) / Math.max(sdPred, 1.0);
    if (obs.cohort === 'Cohort A (Base Ph1)') cwA.push(cwresNew);
    else if (obs.cohort === 'Cohort B (New Ph1b)') cwB.push(cwresNew);
    else cwC.push(cwresNew);
    allCwres.push(cwresNew);

    newOfv += Math.log(sdPred * sdPred) + cwresNew * cwresNew;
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
  const rmsePct = Number(
    (
      Math.sqrt(sqErrSum / cohortObservations.length) * 100 +
      stage2ShockNoise * 0.8 -
      (m3BiasRescued ? 1.8 : 0)
    ).toFixed(1)
  );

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
        descZh: pick(language, 'Phase 2 现行检测法药物耐受限仅 5 μg/mL，而高剂量谷浓达 28 μg/mL——医学总监欢呼“高剂量 ADA 降到 2%”，但你敏锐察觉可能是严重假阴性！', 'The phase 2 assay tolerates only 5 μg/mL, while high-dose troughs reach 28 μg/mL. The medical director welcomes a 2% ADA rate, but false negatives could explain it.'),
        optBest: pick(language, '立即切换高耐受酸解离法复测留样并做滴度-清除率 E-R 评估', 'Reanalyze samples with drug-tolerant acid dissociation and assess the titer–clearance relationship'),
        optMid: pick(language, '暂不复测历史样本，在 Phase 3 方案中切换高耐受试剂盒', 'Defer retesting and introduce a drug-tolerant kit in phase 3'),
        optBad: pick(language, '沿用现行已验证方法结果，将低 ADA 率直接写入 EOP2 简报', 'Use the current validated assay and report low ADA incidence in the EOP2 briefing'),
      };
    case 'MRCT_REGIONAL_IMBALANCE':
      return {
        titleZh: pick(language, '突发危机 D：全球 MRCT 东亚队列 3–4 级毒性高出欧美 20%！', 'Crisis D — grade 3–4 toxicity is 20% higher in the East Asian MRCT cohort than in Western cohorts'),
        descZh: pick(language, '日本/亚洲法规要求把亚洲起始剂量单方面下调 25%；统计师发现东亚平均体重低 18 kg 且 G-CSF 支持治疗率仅为欧美 1/4！', 'Regional regulatory staff propose a 25% lower starting dose in Asia. Mean body weight is 18 kg lower in East Asia and G-CSF use is one quarter of the Western rate.'),
        optBest: pick(language, '按 ICH E17 拆分体重/PGx 内在因素与 G-CSF 外在因素，维持全球统一起始剂量 + 统一支持治疗护栏', 'Separate intrinsic weight/PGx factors from extrinsic G-CSF use per ICH E17. Keep one starting dose and harmonize supportive care.'),
        optMid: pick(language, '将日本/东亚拆出独立桥接队列评估低剂量耐受性，分区递交注册', 'Use a separate Japanese/East Asian cohort to bridge tolerability at lower doses and file regionally'),
        optBad: pick(language, '直接将亚洲 III 期起始剂量下调 25% 与欧美并行入组，以快速压低当地 AE 发生率', 'Lower phase 3 starting doses in Asia by 25% and enroll alongside Western cohorts to limit local AEs'),
      };
    case 'COMMERCIAL_Q6W_SC_PRESSURE':
      return {
        titleZh: pick(language, '突发危机 D：商业部临时要求 Phase 3 同步推出 Q6W/SC 便捷给药方案！', 'Crisis D — the commercial team wants a Q6W or SC option in phase 3'),
        descZh: pick(language, '竞品刚获批皮下/长间隔剂型，商业 VP 施压要求立刻把所有患者改成便捷给药，否则商业净现值（NPV）暴跌 30%！', 'A competitor just gained approval for SC or longer-interval dosing. The commercial VP forecasts a 30% drop in NPV unless all patients switch now.'),
        optBest: pick(language, '借 ICH M15 MIDD 桥接护栏（匹配 Cavg & Ctrough ≥0.80 且 Cmax 低于上限）嵌入精简 PK 桥接子队列', 'Embed a small PK cohort using model-informed bridging criteria (Cavg and Ctrough ratios ≥0.80, Cmax below the ceiling)'),
        optMid: pick(language, '维持原方案冲刺首轮批准，将便捷剂型立项为上市后独立 III 期桥接试验', 'Pursue initial approval on the existing regimen and run a separate postmarketing phase 3 bridge'),
        optBad: pick(language, '按总月暴露守恒直接把 Phase 3 给药间隔拉长一倍，省略独立 PK 桥接子队列', 'Double the phase 3 dosing interval at constant monthly exposure and omit the PK cohort'),
      };
    case 'LATE_CYCLE_TOLERABILITY_PUSHBACK':
      return {
        titleZh: pick(language, '突发危机 D：研究者反馈 Cycle 3+ 迟发 2–3 级耐受崩塌，被迫减量率达 38%！', 'Crisis D — delayed grade 2–3 intolerance from cycle 3 requires dose reductions in 38%'),
        descZh: pick(language, 'Cycle 1 DLT 看似完美，但进入第 3–4 周期后大量患者因持续腹泻/疲劳/皮疹自行停药——商业部仍想用高 MTD 冲刺！', 'Cycle 1 DLTs looked reassuring. By cycles 3–4, persistent diarrhea, fatigue and rash are driving treatment interruptions. The commercial team still favors the MTD.'),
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
      optPauseDesc: pick(language, '确保 III 期前批次绝对单一，避免任何工艺/糖型差异混入主终点分析。', 'Use one process until phase 3 to avoid confounding the primary endpoint with process or glycoform changes.'),
    };
  }
  if (arch === 'TOPO1_ADC') {
    return {
      titleZh: (language === 'en' ? `Crisis B — ADC conjugation changes may affect DAR and free payload. Stock lasts ${asset.cmcProfile.ffpStockWeeksLeft} weeks.` : `危机 B：ADC 偶联工艺升级（DAR 分布与游离载荷微量偏移）${asset.cmcProfile.ffpStockWeeksLeft} 周后断供！`),
      alertPrefixZh: pick(language, '早期小试偶联批次即将耗尽，商业化放大批次的 DAR 均值与连接子稳定性存在潜在暴露偏移风险。', 'Pilot conjugation batches are nearly exhausted. Differences in mean DAR and linker stability at commercial scale may shift exposure.'),
      groupTitleZh: pick(language, 'ADC 商业放大工艺桥接决策', 'Bridge commercial ADC scale-up'),
      optBridgeLabel: pick(language, '同步采血监测完整 ADC / 游离载荷三分析物 + PopPK 工艺批次协变量桥接池化', 'Monitor three analytes including intact ADC and free payload. Pool PopPK data with a batch covariate.'),
      optBridgeDesc: pick(language, '平滑切入商业放大批次并精准定量游离载荷偏移，确保 III 期剂量与 ILD 安全窗无缝衔接。', 'Switch to commercial batches, quantify any free payload shift and check the phase 3 dose against the ILD safety margin.'),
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
      optBridgeDesc: pick(language, '零中断切换商业注射笔，同步锁定皮下吸收速率与 90 天靶蛋白敲低等效性。', 'Maintain supply and assess comparability of SC absorption and target protein knockdown at day 90.'),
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
    optPauseDesc: pick(language, '彻底杜绝 Phase 2 内部剂型混杂，以最纯粹单一剂型锁定 EOP2 疗效终点。', 'Use a single formulation to avoid confounding phase 2 efficacy at EOP2.'),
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
  const isPureBiologic = asset.physics.fmMajorPathway < 0.1;
  const isRlt = asset.physics.archetype === 'ALPHA_RLT';
  const isAbx = asset.physics.archetype === 'ANTIMICROBIAL_PKPD';

  if (isPureBiologic) {
    return {
      ddiTitleZh: isRlt
        ? pick(language, '1. 核药 DDI 与合用肾保护/螯合机制评估（ICH M12 非 CYP 路径）', '1. Radiopharmaceutical interactions with renal protection and chelation (non-CYP pathways)')
        : isAbx
        ? pick(language, '1. 肾排抗感染药转运体/非 CYP DDI 策略（ICH M12 低 fm 门槛）', '1. Transporter and non-CYP interactions for a renally cleared antibiotic (low fm)')
        : pick(language, '1. 生物药/核酸机制 DDI 与细胞因子间接 DDI 策略（ICH M12 Biologics）', '1. Mechanistic and cytokine-mediated interactions for biologics and oligonucleotides'),
      ddiOptions: [
        {
          id: 'PBPK_WAIVER_ONLY',
          label: pick(language, '依托 ICH M12（fm<0.10）科学豁免小分子强抑制剂临床 DDI，提交机制/细胞因子定量评估', 'Request a waiver of a strong-inhibitor study at fm <0.10 and submit a mechanistic/cytokine assessment under ICH M12'),
          desc: pick(language, '精准规避无科学必要的伊曲康唑/利福平临床试验，省去冗余经费与审评周期。', 'Avoid unnecessary clinical itraconazole/rifampin studies and limit review time and cost.'),
        },
        {
          id: 'CLINICAL_DDI_PLUS_PBPK',
          label: pick(language, '仍按传统小分子模板补做健康人强 CYP3A4 抑制剂临床 DDI + PBPK', 'Follow a small-molecule template with a strong CYP3A4 inhibitor study in healthy volunteers plus PBPK'),
          desc: pick(language, '最保守的“全套补齐”做法，但对非 CYP 清除模态存在过度临床试验与预算浪费风险。', 'A full program may waste resources on a modality cleared by non-CYP pathways.'),
        },
        {
          id: 'DEFER_TO_PMR',
          label: pick(language, '未提交机制与细胞因子评估材料，直接推迟至上市后 PMR', 'Defer to a PMR without submitting a mechanistic or cytokine assessment'),
          desc: pick(language, '缺少 ICH M12 豁免科学论证依据，易引发审评发补或标签警示。', 'Lack of evidence for a waiver may lead to further questions or labeling warnings.'),
        },
      ],
      qtcTitleZh: pick(language, '2. 非小分子心脏安全与 QTc 豁免策略（ICH E14 Q&A）', '2. Cardiac safety and QTc waivers for other modalities (ICH E14 Q&A)'),
      qtcOptions: [
        {
          id: 'CQTC_WAIVER',
          label: pick(language, '依据大分子/低 hERG 风险机制提交高质量 C-QTc / 集中 ECG 科学豁免独立 TQT', 'Use mechanistic risk, high-quality C-QTc and centrally read ECGs to request a waiver of a separate TQT study'),
          desc: pick(language, '依托上游洁净 PK 与高安全窗，按 ICH E14 Q&A 直接豁免 $2.8M 独立 TQT 试验。', 'Reliable PK and an adequate safety margin can support an ICH E14 waiver and save $2.8M in this exercise.'),
        },
        {
          id: 'STANDALONE_TQT',
          label: pick(language, '额外开展 4 臂阳性对照（莫西沙星）独立 TQT 临床试验', 'Add a four-arm TQT study with a positive control (moxifloxacin)'),
          desc: pick(language, '绝对稳妥但耗资 $2.8M 且拖慢 2 个月，对大分子/高 hERG 安全窗分子性价比偏低。', 'This costs $2.8M and 2 months and may add little for a large molecule or a drug with a wide hERG margin.'),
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
    ddiTitleZh: pick(language, '1. ICH M12 CYP/转运体 DDI 策略（需结合本分子隐藏 fm 占比权衡）', '1. ICH M12 CYP and transporter DDIs. Consider the compound’s hidden fm.'),
    ddiOptions: [
      {
        id: 'CLINICAL_DDI_PLUS_PBPK',
        label: pick(language, '强抑制剂临床 DDI 锚定 + 验证型 PBPK 外推中弱抑制/诱导（ICH M12 标准闭环）', 'Anchor PBPK in a clinical strong-inhibitor study and extrapolate to weaker inhibitors and inducers'),
        desc: pick(language, '高 fm 通路金标准：以临床强抑制剂锚定模型并一次性覆盖全谱合用药标签。', 'With high fm, a strong-inhibitor study can anchor labeling for a range of concomitant drugs.'),
      },
      {
        id: 'PBPK_WAIVER_ONLY',
        label: pick(language, '仅提交体外数据 + 纯 PBPK 仿真申请豁免全部临床 DDI 试验', 'Request a waiver of all clinical DDI studies using in vitro data and PBPK alone'),
        desc: pick(language, '仅当 fm 极低（<0.25）且模型可信度极高时方可成立；高 fm 分子直接豁免极易被拒。', 'The simulation requires very low fm (<0.25) and a highly credible model. At high fm, denial is likely.'),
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
        label: pick(language, '高质 C-QTc 联合非临床 S7B 双阴性申报豁免独立 TQT', 'Seek a TQT waiver with high-quality concentration–QTc data and double-negative S7B results'),
        desc: pick(language, 'hERG 窗宽且上游 PK/采血模型可信度达标时可省 $2.8M；窄窗或低可信模型将被驳回！', 'Saves $2.8M with a wide hERG margin and reliable PK and sampling data. Otherwise, the simulation denies the waiver.'),
      },
      {
        id: 'STANDALONE_TQT',
        label: pick(language, '开展独立 TQT（含莫西沙星阳性对照）彻底消除 QTc 审评争议', 'Run a dedicated TQT study with moxifloxacin as a positive control'),
        desc: pick(language, '当 hERG 安全边际偏窄（<25×）或 PK 存在偏倚时，独立 TQT 是避免 PMR 的必选项。', 'In this scenario, choose a TQT study to avoid a PMR if the hERG margin is narrow (<25×) or PK estimates are biased.'),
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
    crisisBSummaryZh = pick(language, '停摆 8.5 个月重做旧剂型，耗费 $4.2M 且进 III 期前仍需二次换型！', 'Remaking the old formulation costs $4.2M and 8.5 months, and another switch is still due before Phase III.');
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
    crisisCSummaryZh = (language === 'en' ? `Five D-optimal samples, ±30 min windows and mandatory actual times limit Cmax bias to ${cmaxBiasPct}% and η-shrinkage to 13.8%.` : `D-Optimal 5 点 + ±30 min 宽窗 + 强制精确实际时间（Actual Time）：Cmax 偏倚仅 ${cmaxBiasPct}%、η-Shrinkage 13.8%，双赢典范！`);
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
    crisisCSummaryZh = (language === 'en' ? `Nominal times misalign samples. Cmax bias reaches ${cmaxBiasPct}% and CL η-shrinkage reaches 37.2%, above the 25% teaching threshold.` : `允许计划时间（Nominal Time）填表导致时间错位：Cmax 偏倚飙至 ${cmaxBiasPct}%，CL η-Shrinkage 爆表 37.2%（>25% 教学阈值）！`);
  } else {
    cmaxBiasPct = 1.7;
    etaShrinkagePct = 9.2;
    months += 2.5;
    opsDelta -= 15;
    modelDelta += 4;
    crisisCSummaryZh = pick(language, '寸步不让死守 ±5 min：数据极完美，但站点偏离激增且入组延误 2.5 个月。', 'Strict ±5 min windows improve data quality but increase site deviations and delay enrollment by 2.5 months.');
  }

  // Crisis D: Dynamic Extra Cross-Functional Escalation
  const extraCopy = getStage4ExtraCrisisCopy(physics.stage4ExtraCrisisId, language);
  let extraCrisisSummaryZh = '';
  if (dec.extraChoice === 'STRATEGIC_QUANT') {
    regDelta += 10;
    opsDelta += 8;
    modelDelta += 8;
    budget += 0.8;
    extraCrisisSummaryZh = (language === 'en' ? `✅ Resolved ${extraCopy.titleZh}. Mechanistic evidence and regulatory precedent won support across teams.` : `✅ 定量破局【${extraCopy.titleZh}】：用机理证据与监管先例一次性达成跨部门共识！`);
  } else if (dec.extraChoice === 'COMPROMISE_PASSIVE') {
    months += 2.5;
    regDelta += 1;
    opsDelta -= 2;
    extraCrisisSummaryZh = (language === 'en' ? `⚠️ Compromise on ${extraCopy.titleZh}. Delays and commercial or regulatory risks remain.` : `⚠️ 被动折中【${extraCopy.titleZh}】：拖延了时间窗口并留下部分商业/监管隐患。`);
  } else {
    regDelta -= 16;
    modelDelta -= 12;
    extraCrisisSummaryZh = (language === 'en' ? `🚨 Ignored ${extraCopy.titleZh}. A major evidence gap triggers an FDA information request later.` : `🚨 强行忽视【${extraCopy.titleZh}】：留下重大科学盲区，直接引爆后续 FDA 审评发补！`);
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

export function estimatePhase3Plan(expectedIttPct: number, uncertaintyOmegaPct: number): Phase3Plan {
  const { comparatorPct, targetPct, minTotalN, maxTotalN, step } = PHASE3_RULES;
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

  const delta = expectedIttPct - comparatorPct;
  // Use the scenario's variance bounds only in the SE term. Preserve the signed effect.
  const pT = Math.min(0.95, Math.max(0.08, expectedIttPct / 100));
  const pS = comparatorPct / 100;
  const se = (totalN: number) => Math.sqrt((pT * (1 - pT) + pS * (1 - pS)) / (totalN / 2)) * 100;
  const parameterSd = Math.max(2.5, (uncertaintyOmegaPct - 14) * 0.28);
  const fixedSd = Math.hypot(parameterSd, 4);
  const assurance = (standardError: number) =>
    100 * stdNormalCdf((delta - 1.96 * standardError) / Math.hypot(fixedSd, standardError));
  const metrics = {
    expectedIttPct,
    phase3PowerAtN400Pct: 100 * stdNormalCdf(delta / se(400) - 1.96),
    bayesianAssurancePct: assurance(se(400)),
    assuranceAtMaxNPct: assurance(se(maxTotalN)),
    assuranceLimitPct: assurance(0),
  };

  // For nonpositive effects z < 0. For positive effects assurance increases strictly
  // with total N, approaching (but never reaching) the zero-SE limit.
  if (delta <= 0 || metrics.assuranceLimitPct <= targetPct) {
    return { ...metrics, phase3PlanStatus: 'UNREACHABLE', ...noRecommendation };
  }
  for (let n = minTotalN; n <= maxTotalN; n += step) {
    const achieved = assurance(se(n));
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
  medianAuc_ugHrMl: number;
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

  const specs: Array<{ tier: DoseTierV2; dose: number; label: string; isMod?: boolean }> = [
    { tier: 'LOW', dose: physics.candidateDoses_mg[0], label: `${physics.candidateDoses_mg[0]} ${physics.doseUnit}` },
    { tier: 'MID', dose: physics.candidateDoses_mg[1], label: `${physics.candidateDoses_mg[1]} ${physics.doseUnit}` },
    { tier: 'HIGH', dose: physics.candidateDoses_mg[2], label: `${physics.candidateDoses_mg[2]} ${physics.doseUnit}` },
    { tier: 'MODIFIED', dose: physics.candidateDoses_mg[3], label: physics.modifiedScheduleLabel, isMod: true },
  ];

  return specs.map((sp) => {
    const rawRatio = sp.dose / Math.max(optDose, 0.01);
    const satRatio =
      sp.tier === 'HIGH' && physics.dosePropBetaTrue < 0.85
        ? Math.pow(rawRatio, physics.dosePropBetaTrue)
        : rawRatio;
    const effRatio = satRatio * biasMult;
    const medAuc = (physics.toxCeilingAuc_ugHrMl / 1.48) * effRatio;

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
      medianAuc_ugHrMl: Number(medAuc.toFixed(1)),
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
      (language === 'en' ? `At the high MTD (${selectedArm.doseLabel}), grade 3 toxicity reaches ${selectedArm.grade3ToxPct}%, dose reductions reach ${selectedArm.doseReductionPct}% and PTRS scores ${selectedArm.ptrsPct}. The decision risks rejection as in PI3K ODAC reviews.` : `选择高 MTD 剂量【${selectedArm.doseLabel}】：3 级毒性飙至 ${selectedArm.grade3ToxPct}%（减量率 ${selectedArm.doseReductionPct}%，PTRS 模拟分 ${selectedArm.ptrsPct}），面临 PI3K ODAC 式审评否决危机！`)
    );
  } else {
    regDelta -= 10;
    notes.push(
      (language === 'en' ? `At the low dose (${selectedArm.doseLabel}), efficacy is only ${selectedArm.efficacyPct}%. Phase III may fail to show superiority.` : `选择偏低剂量【${selectedArm.doseLabel}】：疗效仅 ${selectedArm.efficacyPct}%，III 期优效风险高！`)
    );
  }

  if (dec.optimusDesign === 'RANDOMIZED_2_DOSE_SEAMLESS') {
    months = 11;
    budget = 14.5;
    regDelta += 14;
    opsDelta += 6;
    notes.push(pick(language, '无缝随机双剂量 II/III 期设计完美契合 FDA 2024 Project Optimus！', 'A seamless randomized two-dose Phase II/III design supports the goals of FDA’s 2024 Project Optimus guidance.'));
  } else if (dec.optimusDesign === 'SINGLE_ARM_MTD') {
    if (backfillDeficient) {
      // Compounded Causal Failure: Stage 2 skipped backfill + Stage 5 Single-Arm MTD => FDA EOP2 Mandatory Backfill Hold!
      compoundedBackfillHold = true;
      months = 15.0;
      budget = 15.5;
      regDelta -= 32;
      opsDelta -= 8;
      notes.push(
        pick(language, '🚨 因果叠加灾难：因 Stage 2 跳过低剂量 Backfill 且 Stage 5 仍强推单臂 MTD，FDA OCE 在 EOP2 签发强制暂停，责令补做随机双剂量 Backfill（额外延误 +7 月、多花 $5.5M）！', '🚨 Skipping low-dose backfill in Stage 2 and selecting single-arm MTD in Stage 5 trigger an FDA OCE hold at EOP2. Randomized two-dose backfill adds 7 months and $5.5M.')
      );
    } else {
      months = 8;
      budget = 10.0;
      regDelta -= 22;
      notes.push(pick(language, '强推单臂 MTD 抢跑：FDA OCE 在 EOP2 发出严肃红牌警告！', 'Fast-tracking a single-arm MTD design prompts a serious FDA OCE warning at EOP2.'));
    }
  } else {
    months = 18;
    budget = 21.0;
    regDelta += 8;
    opsDelta -= 6;
    notes.push(pick(language, '独立三剂量 II 期数据极扎实，但延误 7 个月并多烧 $6.5M。', 'A separate three-dose Phase II trial yields strong evidence but costs 7 months and $6.5M more.'));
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
  const isPureBiologic = physics.fmMajorPathway < 0.1;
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
    notes.push(pick(language, '🏆 本局模型可信度达到模拟高等级，获得规则奖励（预算减少 $2.2M、用时缩短 1.5 月）。', '🏆 High model credibility earns a simulation bonus of $2.2M and 1.5 months saved.'));
  }

  // 1. DDI (True modality + fm threshold branching: over-testing pure biologics wastes time/budget!)
  if (isPureBiologic) {
    if (dec.ddiStrategy === 'PBPK_WAIVER_ONLY') {
      regDelta += 10;
      budget -= 1.8;
      months -= 1.0;
      npvBonus += 0.2;
      notes.push(pick(language, '生物药/非 CYP 分子（fm<0.10）精准依据 ICH M12 豁免不必要的小分子强抑剂临床 DDI，省 $1.8M 并提速 1 月。', 'For a biologic or non-CYP drug (fm <0.10), waiving the small-molecule strong-inhibitor study under the ICH M12 scenario saves $1.8M and 1 month.'));
    } else if (dec.ddiStrategy === 'CLINICAL_DDI_PLUS_PBPK') {
      budget += 2.5;
      months += 1.5;
      regDelta += 2;
      notes.push(pick(language, '⚠️ 非 CYP 清除模态强行按小分子模板补做临床强抑制剂 DDI，属于过度开发（多花 $2.5M、拖慢 1.5 月）。', '⚠️ An unnecessary strong-inhibitor study for a non-CYP modality costs an extra $2.5M and 1.5 months.'));
    } else {
      regDelta -= 6;
      pmrEvents.push({ source: 'Stage 6 / DDI', reasonZh: pick(language, '机制论证缺失', 'Missing mechanistic rationale'), count: 1 });
      notes.push(pick(language, '缺少机制/细胞因子 DDI 科学豁免论证导致审评发补并遗留 PMR。', 'No mechanistic or cytokine-mediated DDI waiver rationale was provided. Reviewers request more information and a PMR.'));
    }
  } else {
    if (dec.ddiStrategy === 'CLINICAL_DDI_PLUS_PBPK') {
      regDelta += 10;
      budget += 1.6;
      npvBonus += 0.25;
      notes.push((language === 'en' ? `A clinical strong-inhibitor study and PBPK extrapolation support the ICH M12 strategy for a high-fm pathway (fm = ${physics.fmMajorPathway}).` : `高 fm=${physics.fmMajorPathway} 通路以强抑制剂临床 DDI + PBPK 外推完美闭环（ICH M12）。`));
    } else if (dec.ddiStrategy === 'PBPK_WAIVER_ONLY' && highFm) {
      regDelta -= 10;
      pmrEvents.push({ source: 'Stage 6 / DDI', reasonZh: pick(language, '豁免依据不足', 'Insufficient waiver rationale'), count: 1 });
      unanchoredWaiverRejected = true;
      notes.push(pick(language, '高 fm 分子无临床锚定纯 PBPK 豁免被 FDA 驳回，追加 PMR。', 'FDA denies the PBPK-only waiver for a high-fm drug without clinical data and issues a PMR.'));
    } else {
      regDelta -= 16;
      pmrEvents.push({ source: 'Stage 6 / DDI', reasonZh: pick(language, '推迟核心相互作用评估', 'Key interaction assessment deferred'), count: 2 });
      npvBonus -= 0.4;
      notes.push(pick(language, '推迟核心 DDI 导致黑框禁用与多项 PMR！', 'Deferring key DDI studies leads to a boxed warning, a contraindication and multiple PMRs.'));
    }
  }

  // 2. QTc (Coupled to BOTH hERG margin AND upstream model credibility — flips optimal strategy!)
  if (dec.qtcStrategy === 'CQTC_WAIVER') {
    if (insufficientModel) {
      regDelta -= 12;
      pmrEvents.push({ source: 'Stage 6 / QTc', reasonZh: pick(language, '模型依据不足', 'Insufficient model support'), count: 1 });
      unanchoredWaiverRejected = true;
      notes.push(pick(language, '🚨 上游模型依据不足或未提供模型评审记录，FDA 拒绝 C-QTc 豁免并责令补做心脏安全 PMR！', '🚨 Weak evidence or a missing model review leads FDA to deny the concentration–QTc waiver and require a cardiac safety PMR.'));
    } else if (!lowHerg) {
      regDelta += 9;
      budget -= 1.4;
      notes.push((language === 'en' ? `The hERG margin (${physics.hergMarginRatio}×) and reliable PK support a concentration–QTc waiver of a separate TQT study, saving $2.8M.` : `hERG 安全窗充足（${physics.hergMarginRatio}×）且 PK 模型洁净，C-QTc 成功豁免独立 TQT 省 $2.8M！`));
    } else {
      regDelta -= 10;
      pmrEvents.push({ source: 'Stage 6 / QTc', reasonZh: pick(language, '模拟安全窗未达到豁免条件', 'Simulated safety margin below waiver threshold'), count: 1 });
      notes.push((language === 'en' ? `🚨 The narrow hERG margin (${physics.hergMarginRatio}× <25×) limits concentration–QTc assessment. FDA denies the waiver and requires a cardiac safety PMR. A dedicated TQT study was the better choice here.` : `🚨 本分子 hERG 安全窗偏窄（${physics.hergMarginRatio}× < 25×），C-QTc 难以达标，FDA 驳回豁免并追加心脏安全 PMR（本案应选独立 TQT）！`));
    }
  } else if (dec.qtcStrategy === 'STANDALONE_TQT') {
    budget += 2.8;
    months += 2;
    if (lowHerg) {
      regDelta += 12;
      npvBonus += 0.15;
      notes.push((language === 'en' ? `🎯 You anticipated the narrow hERG margin (${physics.hergMarginRatio}× <25×). A dedicated TQT study resolves the concern.` : `🎯 精准预判窄 hERG 安全窗（${physics.hergMarginRatio}× < 25×），果断部署独立 TQT 彻底消除心脏安全审评风险！`));
    } else {
      regDelta += 5;
      notes.push(pick(language, '独立 TQT 虽可消除争议，但本分子 hERG 安全窗宽裕，若上游 PK 模型洁净本可用 C-QTc 豁免省 $2.8M。', 'The TQT study resolves the concern. With this wide hERG margin and reliable PK, a concentration–QTc waiver could save $2.8M.'));
    }
  } else {
    regDelta -= 16;
    pmrEvents.push({ source: 'Stage 6 / QTc', reasonZh: pick(language, '缺少心脏安全数据', 'Missing cardiac safety data'), count: 1 });
    notes.push(pick(language, '缺少 ICH E14/S7B QTc 数据引发心脏安全重大发补！', 'Missing ICH E14/S7B QTc data trigger a major cardiac safety information request.'));
  }

  // 3. Renal (Coupled to PopPK credibility!)
  if (dec.renalStrategy === 'UNBOUND_RENAL_POPPK') {
    if (insufficientModel) {
      regDelta -= 6;
      pmrEvents.push({ source: 'Stage 6 / Renal', reasonZh: pick(language, '模型依据不足', 'Insufficient model support'), count: 1 });
      unanchoredWaiverRejected = true;
      notes.push(pick(language, '⚠️ 上游 PopPK 依据不足或未提供模型评审记录，FDA 驳回基于群体模型的肾损豁免，追加中重度肾损独立研究 PMR！', '⚠️ Weak PopPK evidence or missing model review leads FDA to deny the renal study waiver and require a separate PMR study in moderate to severe renal impairment.'));
    } else {
      regDelta += 8;
      npvBonus += 0.2;
      notes.push(pick(language, '依托 FDA 2024 肾损指南游离暴露 + 验证型 PopPK 覆盖中重度肾损，保住 ~18% 真实世界患者群！', 'Unbound exposure and validated PopPK support coverage of moderate to severe renal impairment under FDA’s 2024 guidance, retaining about 18% of the simulated real-world population.'));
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
    notes.push(pick(language, '按 FDA 肝损游离暴露指南基于游离 AUC_u 定标，避免低白蛋白 fu 漂移陷阱！', 'Unbound AUC (AUCᵤ) accounts for changes in fu due to hypoalbuminemia in hepatic impairment.'));
  } else {
    regDelta -= 10;
    pmrEvents.push({ source: 'Stage 6 / Hepatic', reasonZh: pick(language, '暴露评估不完整', 'Incomplete exposure assessment'), count: 1 });
    notes.push(pick(language, '仅用总暴露评估肝损，遭 FDA OCP 针对 fu 升高发补！', 'Using total exposure alone in hepatic impairment prompts an FDA OCP request about increased fu.'));
  }

  // 5. Pediatric
  if (dec.pediatricStrategy === 'ICH_E11A_ALLOMETRY_IPSP') {
    regDelta += 6;
    npvBonus += 0.25;
    notes.push(pick(language, '前置 ICH E11A 儿科外推 iPSP/PIP，锁定 6 个月儿科专利独占期延长（Pediatric Exclusivity）！', 'Early ICH E11A pediatric extrapolation planning in the iPSP/PIP earns 6 months of pediatric exclusivity in this simulation.'));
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
      notes.push(pick(language, 'ICH E17 + 日本 PMDA 2023.12 通知（PSB/PED No. 1225-2）豁免独立日本一期，加速全球同步申报 2 个月！', 'ICH E17 and the December 2023 PMDA notice (PSB/PED No. 1225-2) support waiving a separate Japanese Phase I study. Global filing is 2 months earlier.'));
    } else {
      notes.push(pick(language, 'ICH E17 全球统一剂量 + 前瞻 PGx 与肿瘤日本哨兵安全队列，实现美欧日同步首轮申报！', 'A common global dose under ICH E17, prospective PGx and a Japanese oncology sentinel cohort support simultaneous initial US, EU and Japanese filings.'));
    }
  } else {
    regDelta -= 10;
    months += 3;
    npvBonus -= 0.3;
    notes.push(pick(language, '按地区分裂剂量引发 FDA/PMDA 一致性审查质疑并拖慢亚洲上市。', 'Region-specific dosing prompts FDA and PMDA consistency questions and delays launch in Asia.'));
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
        label: pick(language, '呈递减量患者纵向暴露-疗效维持分析（RDI + E-R 平台证明减量后仍覆盖 EC80），锁定清晰阶梯减量标签并拒绝 PMR', 'Submit longitudinal exposure–efficacy data after reductions, using RDI and the E–R plateau to demonstrate EC80 coverage and support stepwise reductions without a PMR'),
        desc: pick(language, '利用已观测减量亚组的纵向时间依赖 E-R 数据证明减量不损核心疗效，支撑 Section 2.3 定稿。', 'Time-dependent E–R data in the subgroup with dose reductions can support maintained efficacy and final wording in Section 2.3.'),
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
        label: pick(language, '接受 FDA 首轮批注的保守“禁用”措辞并承接 sNDA 补强 PMR，确保标审零往复按期锁定批准函', 'Accept FDA’s initial avoidance wording and a PMR supporting an sNDA to minimize labeling delays'),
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
          noteZh: pick(language, '✅ 上游实证完整，定量仿真回复获 FDA OCP/OCE 全盘采纳！', '✅ FDA OCP/OCE accepts the quantitative response backed by evidence from earlier stages.'),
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
          noteZh: (language === 'en' ? `🚨 FDA rejects your quantitative defense. ${meta?.missingEvidenceReasonZh ?? 'Supporting empirical data are missing.'} Two additional PMRs or labeling restrictions apply.` : `🚨 强硬定量辩护被 FDA 当场识破并驳回！原因：${meta?.missingEvidenceReasonZh ?? '缺少上游实证数据支撑'}（追加 2 项 PMR / 标签限制）。`),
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
          ? pick(language, '⚠️ 本可凭扎实数据硬刚胜出，主动退让虽保审批但平白多背 1 项 PMR。', '⚠️ Your evidence could have supported a stronger defense. The compromise preserves approval but adds one avoidable PMR.')
          : pick(language, '🛡️ 止损得当：因上游确有实证缺口，坦诚承接定向 PMR 避免了更严厉的 CRL 拒批。', '🛡️ Accepting a targeted PMR addresses real gaps in the evidence and averts a CRL.'),
      });
    } else {
      regDelta -= 10;
      pmrEvents.push({ source: `Stage 7 / ${irId}`, reasonZh: pick(language, '回复未获认可', 'Response rejected'), count: 1 });
      npvBonus -= 0.25;
      weakCnt += 1;
      irAudits.push({
        id: irId,
        status: 'WEAK_REJECTED',
        noteZh: pick(language, '🚨 缺乏定量支撑的笼统答复遭审评团队严厉否决！', '🚨 Reviewers reject a general response with insufficient quantitative support.'),
      });
    }
  }

  const summaryZh =
    strongWon === 3
      ? pick(language, '🏆 全部 3 封 48 小时 FDA IR 均依托扎实上游实证与硬核定量仿真漂亮破局，守住洁净商业 USPI 标签并零新增 PMR！', '🏆 Evidence and simulations resolve all three 48-hour FDA requests. No new PMRs or labeling restrictions apply.')
      : bluffRejections > 0
      ? (language === 'en' ? `🚨 FDA rejects model-only replies that lack supporting data, triggering PMR penalties. Replies affected — ${bluffRejections}.` : `🚨 有 ${bluffRejections} 封 FDA IR 试图在缺少上游实证时强行用纯模型“空手套白狼”，被 FDA 审评官识破驳回并重罚 PMR！`)
      : weakCnt > 0
      ? (language === 'en' ? `🚨 Inadequate quantitative support undermines confidence and raises CRL and PMR risk. Replies affected — ${weakCnt}.` : `🚨 有 ${weakCnt} 封 FDA IR 回复缺乏定量依据，严重削弱 FDA 审评信任并推高 CRL/PMR 风险！`)
      : (language === 'en' ? `✅ Quantitative responses resolved ${strongWon} requests. Targeted PMRs address the remainder. Proceed to FDA’s final decision.` : `✅ 审评回复务实稳健（${strongWon} 项定量胜出，其余通过定向 PMR 有效止损），顺利进入 FDA 终审裁决！`);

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
    verdictSubtitleZh = pick(language, 'FIH 转化安全红线或核心模型严重失真触发监管强干预，项目被迫停摆复盘。', 'A first-in-human safety issue or serious model misspecification halts the program for review.');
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
          ? pick(language, '6 大临药支柱（ICH M12、C-QTc、游离肾/肝损、ICH E11A 儿科与 ICH E17 全球一致）全线零缺陷通关！', 'All six pillars passed review with no deficiencies — ICH M12, concentration–QTc, unbound exposure in renal and hepatic impairment, ICH E11A pediatrics and ICH E17 global consistency.')
          : (language === 'en' ? `The six clinical pharmacology pillars generated ${stage6.pmrCountAdded} PMRs or restrictions.` : `临药 6 大支柱累计产生 ${stage6.pmrCountAdded} 项 PMR 或限制条款。`),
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
  draftTextEn: string;
  hasQuantitativeDefect: boolean;
  defectExplanationZh: string;
  correctedTextEn: string;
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
  const { physics, cmcProfile } = asset;
  // Deterministic non-predictable defect allocation across the 3 clauses based on seed
  const sec2Defective = physics.seed % 2 === 0;
  const sec7Defective = (physics.seed >> 1) % 2 === 0 || !sec2Defective; // Ensure at least 1 real defect!
  const sec8Defective = (physics.seed >> 2) % 2 === 1;

  // Clause 1: Section 2.1 Recommended Dosage & Administration
  const sec2Clean = `Section 2.1: The recommended dosage of ${physics.codeName} is ${stage5.selectedArm.doseLabel}.${
    physics.route === 'PO'
      ? ` Administer consistently per validated low-fat/fasted guidance (high-fat meal increases exposure ${cmcProfile.trueHighFatFoodMult}×).`
      : ' Monitor patients during initial priming/loading cycles per Section 5.'
  }`;
  const sec2Flawed =
    physics.route === 'PO'
      ? `Section 2.1: The recommended dosage of ${physics.codeName} is ${stage5.selectedArm.doseLabel}. Take unconditionally with a high-fat meal or on an empty stomach without regard to food (ignore ${cmcProfile.trueHighFatFoodMult}× high-fat exposure jump).`
      : `Section 2.1: Administer ${physics.codeName} directly at full target maintenance dose (${physics.trueOptimalDose_mg} ${physics.doseUnit}) on Day 1 without step-up priming or loading doses.`;

  // Clause 2: Section 7.1 Drug Interactions
  const highFm = physics.fmMajorPathway >= 0.45;
  const sec7Clean = highFm
    ? `Section 7.1: ${physics.codeName} is predominantly metabolized via CYP3A4/UGT (fm = ${physics.fmMajorPathway}). Avoid concomitant strong inhibitors or reduce dose by 50% per verified PBPK/clinical DDI table.`
    : `Section 7.1: ${physics.codeName} is a ${physics.modalityLabel} with negligible CYP enzymatic clearance (fm = ${physics.fmMajorPathway}). No direct CYP3A4 inhibitor/inducer dose adjustments are required.`;
  const sec7Flawed = highFm
    ? `Section 7.1: Although fm = ${physics.fmMajorPathway}, no dose adjustment is required when co-administered with strong CYP3A4 inhibitors (itraconazole / ritonavir) based on static systemic R1 screening alone.`
    : `Section 7.1: Contraindicate concomitant strong CYP3A4 inhibitors (ketoconazole, clarithromycin) with this ${physics.modalityLabel} (fm = ${physics.fmMajorPathway}) due to high hepatic CYP metabolic DDI risk.`;

  // Clause 3: Section 8.6 / 8.7 Renal & Hepatic Impairment
  const highBound = physics.humanFu < 0.15;
  const highRenal = physics.feRenal >= 0.5;
  const sec8Clean = highRenal
    ? `Section 8.6 (Renal Impairment): Because renal excretion accounts for ${Math.round(physics.feRenal * 100)}% of clearance (fe = ${physics.feRenal}), adjust dose based on eGFR/CLcr in moderate-to-severe renal impairment.`
    : highBound
    ? `Section 8.7 (Hepatic Impairment): Because ${physics.codeName} is highly protein-bound (fu = ${physics.humanFu}), Child-Pugh B/C dosing recommendations are anchored strictly to unbound exposure (AUC_u) rather than Total AUC.`
    : `Section 8.6/8.7 (Organ Impairment): Mild-to-moderate renal impairment (fe = ${physics.feRenal}) does not require dose modification based on PopPK covariate forest plot [0.80, 1.25].`;
  const sec8Flawed = highRenal
    ? `Section 8.6 (Renal Impairment): No dose adjustment is required in severe renal impairment (eGFR <30 mL/min) despite dominant renal clearance (fe = ${physics.feRenal}).`
    : highBound
    ? `Section 8.7 (Hepatic Impairment): Because Total Plasma AUC increased only 1.35× in Child-Pugh C cirrhosis, no hepatic dose adjustment is required (unbound fu = ${physics.humanFu} was not evaluated despite hypoalbuminemia).`
    : `Section 8.6 (Renal Impairment): Reduce dose by 50% in mild renal impairment (eGFR 60–89 mL/min) even though fe_renal = ${physics.feRenal} and PopPK 90% CI sits within [0.80, 1.25].`;

  return [
    {
      id: 'USPI_SEC2_DOSAGE',
      sectionLabel: pick(language, 'USPI Section 2.1 · 推荐剂量与给药方法', 'USPI Section 2.1 · Recommended dosage and administration'),
      draftTextEn: sec2Defective ? sec2Flawed : sec2Clean,
      hasQuantitativeDefect: sec2Defective,
      defectExplanationZh: sec2Defective
        ? physics.route === 'PO'
          ? (language === 'en' ? `Critical error. A high-fat meal increases exposure to ${cmcProfile.trueHighFatFoodMult}×. The label cannot permit dosing without regard to food.` : `存在致命标审错误：高脂餐放大暴露达 ${cmcProfile.trueHighFatFoodMult}×，绝不可写“无视餐食随意服用”！`)
          : pick(language, '存在致命标审错误：直接 Day 1 全量给药省略阶梯/负荷策略会诱发严重 CRS/毒性或欠暴露！', 'Critical error. Giving the full dose on Day 1 without step-up or loading could cause severe CRS, toxicity or underexposure.')
        : pick(language, '条款定量表述准确，与验证的 rBA/食物效应或负荷策略完全一致，应予批准。', 'The quantitative wording matches the validated rBA, food effect or loading strategy. Approve this clause.'),
      correctedTextEn: sec2Clean,
    },
    {
      id: 'USPI_SEC7_DDI',
      sectionLabel: pick(language, 'USPI Section 7.1 · 药物相互作用（DDI）', 'USPI Section 7.1 · Drug interactions'),
      draftTextEn: sec7Defective ? sec7Flawed : sec7Clean,
      hasQuantitativeDefect: sec7Defective,
      defectExplanationZh: sec7Defective
        ? highFm
          ? (language === 'en' ? `Critical error. At fm = ${physics.fmMajorPathway}, strong inhibitors can sharply increase the AUC ratio. “No dose adjustment” is inappropriate here.` : `存在致命标审错误：本分子 fm = ${physics.fmMajorPathway}（高代谢占比），合用强抑剂必导致显著 AUCR 飙升，绝不能写“无需调量”！`)
          : (language === 'en' ? `Critical error. This modality (${physics.modalityLabel}, fm = ${physics.fmMajorPathway}) has no direct CYP3A4 clearance. A CYP contraindication would needlessly limit use.` : `存在致命标审错误：本分子为 ${physics.modalityLabel}（fm = ${physics.fmMajorPathway}），无直接 CYP3A4 代谢清除，乱加 CYP 禁用会无端误伤临床用药！`)
        : pick(language, '条款准确匹配 ICH M12 与分子代谢通路 fm 物理属性，应予批准。', 'The wording is consistent with ICH M12 and the fraction metabolized via the relevant pathway. Approve this clause.'),
      correctedTextEn: sec7Clean,
    },
    {
      id: 'USPI_SEC8_ORGAN',
      sectionLabel: pick(language, 'USPI Section 8.6 / 8.7 · 肝肾损伤特殊人群', 'USPI Sections 8.6 and 8.7 · Renal and hepatic impairment'),
      draftTextEn: sec8Defective ? sec8Flawed : sec8Clean,
      hasQuantitativeDefect: sec8Defective,
      defectExplanationZh: sec8Defective
        ? highRenal
          ? (language === 'en' ? `Critical error. With renal fraction fe = ${physics.feRenal}, this scenario requires eGFR-based dose adjustment in severe renal impairment.` : `存在致命标审错误：本分子肾排占比 fe = ${physics.feRenal}，重度肾损必须按 eGFR 调量！`)
          : highBound
          ? (language === 'en' ? `Critical error. High protein binding (fu = ${physics.humanFu}) and hypoalbuminemia in cirrhosis call for assessment of unbound AUC (AUCᵤ). Total AUC alone is inadequate.` : `存在致命标审错误：高蛋白结合分子（fu = ${physics.humanFu}）在肝硬化低白蛋白下必须按游离 AUC_u 定标，不可单看总浓度 Total AUC！`)
          : pick(language, '存在过度保守标审错误：fe_renal 极低且暴露 90% CI 落在 [0.80, 1.25]，轻度肾损绝不应盲目减半剂量！', 'Overly conservative. The renal fraction is very low and the 90% exposure CI falls within [0.80, 1.25]. There is no basis here for halving the dose in mild renal impairment.')
        : pick(language, '条款准确锚定游离暴露 AUC_u / 肾排比例与 FFEM 等效区间，应予批准。', 'The wording reflects unbound AUC, the renal fraction and FFEM equivalence bounds. Approve this clause.'),
      correctedTextEn: sec8Clean,
    },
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
