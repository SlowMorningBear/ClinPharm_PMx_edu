// ============================================================================
// Quantitative Drug Development Campaign Simulator Engine ("模拟盘")
// Mutually cross-consistent Preclinical PK <-> GLP Tox TK <-> CMC/Biopharm <->
// Virtual Clinical Trial Cohorts + Stochastic Real-World Cross-Functional Crises
// ============================================================================

export type CampaignArchetypeId = 'ORAL_KINASE' | 'TOPO1_ADC' | 'CD3_TCE';
export type CampaignStartStage = 'STAGE_1_FIH' | 'STAGE_2_POPPK_CRISIS' | 'STAGE_3_OPTIMUS_FILING';
export type CohortMismatchCause =
  | 'FORMULATION_SHIFT'
  | 'FOOD_EFFECT_FED'
  | 'METABOLIC_CL_SHIFT'
  | 'BIOANALYTICAL_ASSAY_DRIFT';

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
  archetype: CampaignArchetypeId;
  codeName: string;
  competitorBenchmark: string;
  modalityLabel: string;
  route: 'PO' | 'IV';
  // True human PK parameters (hidden until Stage 5 reveal)
  humanCl_Lhr: number;
  humanV_L: number;
  humanKa_perHr: number;
  humanF_ffp: number;
  humanFu: number;
  allometricExponentTrue: number;
  // Mechanistic pharmacology & safety
  ec50Unbound_ngMl: number; // Free target coverage EC50
  toxCeilingAuc_ugHrMl: number; // Exposure where Grade >=3 AE crosses 35%
  fmCyp3aOrUgt: number; // Fraction metabolized by major polymorphic/DDI pathway (0.15 - 0.85)
  hergMarginRatio: number; // hERG IC50 / free Cmax (>30 safe, <15 risky)
  humanVsCynoAffinityRatio: number; // ~1 for SM/ADC, 15-35x for CD3 TCE
  // Reference doses (mg)
  doseUnit: string;
  noaelMrsd_mg: number;
  hnstdOrStd10_mg: number;
  mabel_mg: number;
  trueOptimalDose_mg: number;
  candidateDoses_mg: [number, number, number]; // [LOW, MID, HIGH]
  // Hidden Stage 2 Cohort B mismatch root cause
  cohortBMismatchCause: CohortMismatchCause;
  cohortBMismatchMagnitude: number; // True fold shift in apparent exposure (e.g. 1.38x or 1.55x)
}

export interface CohortPkObservation {
  id: number;
  subjectId: string;
  cohort: 'Cohort A (Base Ph1)' | 'Cohort B (New Ph1b)';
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
  flagged: boolean;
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
  cohortObservations: CohortPkObservation[];
  cohortClues: CohortDiagnosticClue[];
  baseDiagnostics: {
    cohortAMeanCwres: number;
    cohortBMeanCwres: number;
    baseOfv: number;
    baseRmsePct: number;
  };
}

export const ARCHETYPE_CATALOG: Array<{
  id: CampaignArchetypeId;
  titleZh: string;
  competitor: string;
  modality: string;
  summaryZh: string;
}> = [
  {
    id: 'ORAL_KINASE',
    titleZh: '下一代口服激酶抑制剂（BCS II 弱碱）',
    competitor: '对标 Lumakras / Tagrisso 竞品',
    modality: 'Small Molecule',
    summaryZh: '高 CYP3A4 fm、FFP 胶囊换商业片 F_rel 漂移、显著正食物效应与 Project Optimus 吸收饱和博弈。',
  },
  {
    id: 'TOPO1_ADC',
    titleZh: '下一代 Topo-I 载荷 ADC（DAR 8）',
    competitor: '对标 Enhertu / Trodelvy 竞品',
    modality: 'ADC',
    summaryZh: '三分析物耦合 PK、游离载荷 UGT1A1/CYP3A 清除差异、ILD/中性粒细胞安全窗与跨区域生物分析偏差。',
  },
  {
    id: 'CD3_TCE',
    titleZh: '下一代 CD3 双抗 TCE（T 细胞衔接器）',
    competitor: '对标 Imdelltra / Tecvayli 竞品',
    modality: 'BsAb / TCE',
    summaryZh: '人/猴 CD3 亲和力相差 20×+ 引发 NOAEL vs MABEL 鸿沟、Cycle 1 CRS 阶梯给药与 rHuPH20 皮下桥接。',
  },
];

// ============================================================================
// 1. Mutually Cross-Consistent Virtual Competitor Asset Generator
// ============================================================================

export function generateCampaignAsset(
  archetype: CampaignArchetypeId,
  seed: number
): CampaignAsset {
  const rng = createSeededRng(seed);
  const suffix = String(100 + Math.floor(rng.next() * 899));

  let physics: TrueDrugPhysics;

  if (archetype === 'ORAL_KINASE') {
    const humanCl = Number(rng.range(18, 36).toFixed(1)); // L/hr
    const humanV = Number(rng.range(180, 340).toFixed(0)); // L
    const humanF = Number(rng.range(0.38, 0.56).toFixed(2));
    const humanFu = Number(rng.range(0.025, 0.065).toFixed(3));
    const optimalDose = Math.round(rng.range(180, 280) / 20) * 20; // e.g., 200-280 mg
    const lowDose = Math.round((optimalDose * 0.5) / 20) * 20;
    const highDose = Math.round((optimalDose * 1.6) / 20) * 20;
    const optAuc = (optimalDose * humanF) / humanCl; // ug*hr/mL
    const cause = rng.pick<CohortMismatchCause>([
      'FORMULATION_SHIFT',
      'FOOD_EFFECT_FED',
      'METABOLIC_CL_SHIFT',
      'BIOANALYTICAL_ASSAY_DRIFT',
    ]);
    const mag =
      cause === 'FORMULATION_SHIFT'
        ? Number(rng.range(1.32, 1.48).toFixed(2))
        : cause === 'FOOD_EFFECT_FED'
        ? Number(rng.range(1.65, 2.15).toFixed(2))
        : cause === 'METABOLIC_CL_SHIFT'
        ? Number(rng.range(1.42, 1.68).toFixed(2))
        : Number(rng.range(1.28, 1.42).toFixed(2));

    physics = {
      seed,
      archetype,
      codeName: `PMX-K${suffix}`,
      competitorBenchmark: 'Lumakras / Tagrisso Next-Gen Oral Kinase Competitor',
      modalityLabel: 'Small Molecule (PO)',
      route: 'PO',
      humanCl_Lhr: humanCl,
      humanV_L: humanV,
      humanKa_perHr: Number(rng.range(0.7, 1.3).toFixed(2)),
      humanF_ffp: humanF,
      humanFu,
      allometricExponentTrue: Number(rng.range(0.73, 0.81).toFixed(2)),
      ec50Unbound_ngMl: Number((optAuc * humanFu * 1000 / 24 * 0.45).toFixed(1)),
      toxCeilingAuc_ugHrMl: Number((optAuc * 1.55).toFixed(2)),
      fmCyp3aOrUgt: Number(rng.range(0.62, 0.86).toFixed(2)),
      hergMarginRatio: Number(rng.range(18, 42).toFixed(1)),
      humanVsCynoAffinityRatio: 1.0,
      doseUnit: 'mg',
      noaelMrsd_mg: Math.max(10, Math.round((optimalDose * 0.14) / 5) * 5),
      hnstdOrStd10_mg: Math.max(20, Math.round((optimalDose * 0.22) / 5) * 5),
      mabel_mg: Math.max(10, Math.round((optimalDose * 0.12) / 5) * 5),
      trueOptimalDose_mg: optimalDose,
      candidateDoses_mg: [lowDose, optimalDose, highDose],
      cohortBMismatchCause: cause,
      cohortBMismatchMagnitude: mag,
    };
  } else if (archetype === 'TOPO1_ADC') {
    const humanCl = Number(rng.range(0.016, 0.028).toFixed(4)); // L/hr (~0.4-0.67 L/day)
    const humanV = Number(rng.range(3.6, 5.2).toFixed(2)); // L
    const humanFu = Number(rng.range(0.08, 0.16).toFixed(3)); // free payload fu
    const optimalDose = Number((Math.round(rng.range(4.8, 6.4) * 2) / 2).toFixed(1)); // mg/kg (e.g., 5.5)
    const lowDose = Number((optimalDose * 0.6).toFixed(1));
    const highDose = Number((optimalDose * 1.45).toFixed(1));
    const optAuc = (optimalDose * 70) / (humanCl * 24 * 21) * 24; // daily avg ug*hr/mL proxy
    const cause = rng.pick<CohortMismatchCause>([
      'METABOLIC_CL_SHIFT',
      'BIOANALYTICAL_ASSAY_DRIFT',
      'FORMULATION_SHIFT',
    ]);
    const mag = Number(rng.range(1.38, 1.65).toFixed(2));

    physics = {
      seed,
      archetype,
      codeName: `PMX-ADC${suffix}`,
      competitorBenchmark: 'Enhertu / Trodelvy Next-Gen Topo-I ADC Competitor',
      modalityLabel: 'ADC (IV Q3W)',
      route: 'IV',
      humanCl_Lhr: humanCl,
      humanV_L: humanV,
      humanKa_perHr: 0,
      humanF_ffp: 1.0,
      humanFu,
      allometricExponentTrue: Number(rng.range(0.76, 0.85).toFixed(2)),
      ec50Unbound_ngMl: Number((optAuc * 0.35).toFixed(1)),
      toxCeilingAuc_ugHrMl: Number((optAuc * 1.38).toFixed(1)),
      fmCyp3aOrUgt: Number(rng.range(0.58, 0.82).toFixed(2)), // Payload UGT1A1/CYP3A fm
      hergMarginRatio: Number(rng.range(35, 65).toFixed(1)),
      humanVsCynoAffinityRatio: 1.0,
      doseUnit: 'mg/kg',
      noaelMrsd_mg: Number((optimalDose * 0.18).toFixed(2)),
      hnstdOrStd10_mg: Number((optimalDose * 0.32).toFixed(2)),
      mabel_mg: Number((optimalDose * 0.14).toFixed(2)),
      trueOptimalDose_mg: optimalDose,
      candidateDoses_mg: [lowDose, optimalDose, highDose],
      cohortBMismatchCause: cause,
      cohortBMismatchMagnitude: mag,
    };
  } else {
    // CD3_TCE
    const humanCl = Number(rng.range(0.022, 0.042).toFixed(4)); // L/hr (~0.5-1.0 L/day)
    const humanV = Number(rng.range(4.0, 5.8).toFixed(2));
    const affinityGap = Number(rng.range(18, 34).toFixed(1)); // Human CD3 affinity 18-34x stronger than Cyno!
    const optimalDose = Math.round(rng.range(10, 24) / 2) * 2; // mg Q2W
    const lowDose = Math.max(2, Math.round((optimalDose * 0.4) / 2) * 2);
    const highDose = Math.round((optimalDose * 2.0) / 2) * 2;
    const optAuc = (optimalDose / (humanCl * 24 * 14)) * 24;
    const cause = rng.pick<CohortMismatchCause>([
      'FORMULATION_SHIFT', // IV vs SC rHuPH20 switch
      'BIOANALYTICAL_ASSAY_DRIFT', // ADA drug-tolerance interference / assay bias
      'METABOLIC_CL_SHIFT', // High baseline tumor burden TMDD / ADA clearance shift
    ]);
    const mag = Number(rng.range(0.58, 0.72).toFixed(2)); // Lower exposure due to SC F or ADA CL!

    physics = {
      seed,
      archetype,
      codeName: `PMX-TCE${suffix}`,
      competitorBenchmark: 'Imdelltra / Tecvayli Next-Gen CD3 Bispecific TCE Competitor',
      modalityLabel: 'BsAb / TCE (IV→SC)',
      route: 'IV',
      humanCl_Lhr: humanCl,
      humanV_L: humanV,
      humanKa_perHr: 0,
      humanF_ffp: 1.0,
      humanFu: 1.0,
      allometricExponentTrue: Number(rng.range(0.75, 0.84).toFixed(2)),
      ec50Unbound_ngMl: Number((optAuc * 0.3).toFixed(2)),
      toxCeilingAuc_ugHrMl: Number((optAuc * 1.45).toFixed(2)),
      fmCyp3aOrUgt: 0.0, // Biologic — cytokine-mediated CYP suppression rather than direct CYP substrate
      hergMarginRatio: 100,
      humanVsCynoAffinityRatio: affinityGap,
      doseUnit: 'mg',
      noaelMrsd_mg: Number((optimalDose * 0.25).toFixed(2)), // DANGER: Cyno NOAEL gives ~25x too high starting dose!
      hnstdOrStd10_mg: Number((optimalDose * 0.38).toFixed(2)),
      mabel_mg: Number((optimalDose * 0.012).toFixed(3)), // True human MABEL (~0.1-0.3 mg)
      trueOptimalDose_mg: optimalDose,
      candidateDoses_mg: [lowDose, optimalDose, highDose],
      cohortBMismatchCause: cause,
      cohortBMismatchMagnitude: mag,
    };
  }

  // --- Generate Mutually Consistent Multi-Species Preclinical PK ---
  const speciesSpecs: Array<{ species: PreclinicalSpeciesPk['species']; bw: number }> =
    archetype === 'ORAL_KINASE'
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
    const clNoise = Math.exp(rng.randn() * 0.08);
    const vNoise = Math.exp(rng.randn() * 0.07);
    const cl_Lhr = physics.humanCl_Lhr * Math.pow(sp.bw / 70, physics.allometricExponentTrue) * clNoise;
    const vss_L = physics.humanV_L * Math.pow(sp.bw / 70, 0.98) * vNoise;
    const cl_mLMinKg = (cl_Lhr * 1000) / (60 * sp.bw);
    const vss_Lkg = vss_L / sp.bw;
    const tHalf_hr = (Math.LN2 * vss_L) / cl_Lhr;
    const fSp =
      physics.route === 'PO'
        ? Math.min(0.88, Math.max(0.22, physics.humanF_ffp * rng.range(0.85, 1.2)))
        : 1.0;
    const fuSp =
      physics.route === 'PO' || archetype === 'TOPO1_ADC'
        ? Number((physics.humanFu * rng.range(0.85, 1.25)).toFixed(3))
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

  // Fit OLS Allometric Scaling log10(CL) = a + b * log10(BW) from the generated animal table!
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

  // --- Generate Mutually Cross-Consistent GLP 4-Week Tox TK Table ---
  // Exact TK AUC = (Dose * BW * F) / CL_species (with realistic saturation at high dose)
  const nonRodent = preclinicalPk[2];
  const rodent = preclinicalPk[1];
  const makeTkRow = (
    sp: PreclinicalSpeciesPk,
    doseMgKg: number,
    satFactor: number,
    findingZh: string,
    classification: GlpToxRow['classification']
  ): GlpToxRow => {
    const f = (sp.bioavailabilityPct / 100) * satFactor;
    const totalDose_mg = doseMgKg * sp.bw_kg;
    const auc = (totalDose_mg * f) / sp.cl_Lhr; // mg*hr/L = ug*hr/mL
    const cmax = (totalDose_mg * f) / sp.vss_L * (physics.route === 'PO' ? 0.72 : 1.0);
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
    archetype === 'ORAL_KINASE'
      ? [
          makeTkRow(rodent, 15, 1.0, '无不良反应（肝脏轻度适应性肥大）', 'NOAEL'),
          makeTkRow(rodent, 45, 0.92, '可逆性 ALT 轻度升高 2.1× + 软便', 'STD10'),
          makeTkRow(nonRodent, 5, 1.0, '无不良反应，ECG/QTc 正常', 'NOAEL'),
          makeTkRow(nonRodent, 15, 0.88, '中度呕吐/腹泻与可逆性骨髓抑制（非严重致死）', 'HNSTD'),
          makeTkRow(nonRodent, 35, 0.75, '严重 GI 糜烂 + 肝酶 8× 升高（超耐受上限）', 'TOXIC'),
        ]
      : archetype === 'TOPO1_ADC'
      ? [
          makeTkRow(rodent, 20, 1.0, '无毒性发现（鼠靶点交叉弱，仅反映载荷毒性）', 'NOAEL'),
          makeTkRow(nonRodent, 3.0, 1.0, '轻度可逆性中性粒细胞下降，无肺损伤', 'NOAEL'),
          makeTkRow(nonRodent, 6.0, 1.0, '3 级可逆性中性粒细胞减少，无致死毒性', 'HNSTD'),
          makeTkRow(nonRodent, 12.0, 1.0, '严重间质性肺浸润（ILD 前兆）+ 严重骨髓衰竭', 'TOXIC'),
        ]
      : [
          makeTkRow(nonRodent, 0.3, 1.0, '食蟹猴未见明显 CRS（⚠️ 猴 CD3 亲和力低 ' + physics.humanVsCynoAffinityRatio + '×！）', 'NOAEL'),
          makeTkRow(nonRodent, 1.5, 1.0, '轻度一过性 IL-6 升高，体温轻升（可完全耐受）', 'HNSTD'),
          makeTkRow(nonRodent, 5.0, 1.0, '中重度淋巴细胞减少与细胞因子升高', 'TOXIC'),
        ];

  // --- CMC & Biopharmaceutics Profile ---
  const cmcProfile: CmcBiopharmProfile =
    archetype === 'ORAL_KINASE'
      ? {
          bcsOrModalityClass: 'BCS Class II Weak Base (pH-dependent solubility)',
          pH12Solubility_ugMl: Math.round(rng.range(650, 1400)),
          pH68Solubility_ugMl: Math.round(rng.range(4, 18)),
          ffpStockWeeksLeft: Math.round(rng.range(8, 12)),
          trueTabletFrelVsFfp: Number(rng.range(1.28, 1.46).toFixed(2)),
          trueLowFatFoodMult: Number(rng.range(1.8, 2.4).toFixed(2)),
          trueHighFatFoodMult: Number(rng.range(2.8, 3.7).toFixed(2)),
          cmcAlertSummaryZh:
            'CDMO 报告 Phase 1 粉装胶囊（FFP）因吸湿降解停产，仅剩 ~10 周库存；新商业微粉化片空腹暴露高 ~35% 且伴强正食物效应！',
        }
      : archetype === 'TOPO1_ADC'
      ? {
          bcsOrModalityClass: 'Lyophilized IV ADC (DAR 8, Cleavable Linker)',
          pH12Solubility_ugMl: 20000,
          pH68Solubility_ugMl: 20000,
          ffpStockWeeksLeft: Math.round(rng.range(9, 14)),
          trueTabletFrelVsFfp: Number(rng.range(1.18, 1.32).toFixed(2)), // Process B commercial cell-line ADC DAR/aggregation shift
          trueLowFatFoodMult: 1.0,
          trueHighFatFoodMult: 1.0,
          cmcAlertSummaryZh:
            'Phase 1 冻干临床批（Process A）库存告急，需紧急切至商业规模 Process B（偶联工艺微调导致游离载荷释放率/暴露偏移 ~25%）！',
        }
      : {
          bcsOrModalityClass: 'High-Concentration Biologic (IV Vial → SC rHuPH20 Co-Formulation)',
          pH12Solubility_ugMl: 150000,
          pH68Solubility_ugMl: 150000,
          ffpStockWeeksLeft: Math.round(rng.range(10, 14)),
          trueTabletFrelVsFfp: Number(rng.range(0.65, 0.76).toFixed(2)), // SC F_rel vs IV
          trueLowFatFoodMult: 1.0,
          trueHighFatFoodMult: 1.0,
          cmcAlertSummaryZh:
            '商业团队与 CMC 要求中止早期低浓度 IV 冻干粉供应，在 Phase 2 途中全面切至高浓度皮下（SC rHuPH20）剂型（F_sc ≈ 70%）！',
        };

  // --- Virtual Clinical Trial Cohort A (Base) & Cohort B (Mismatched) PK Generator ---
  const sampleTimes = physics.route === 'PO' ? [1, 4, 12, 24] : [1, 24, 168, 336];
  const refDose = physics.trueOptimalDose_mg * (physics.doseUnit === 'mg/kg' ? 70 : 1);
  const kelBase = physics.humanCl_Lhr / physics.humanV_L;

  const evalConc = (t: number, cl: number, v: number, fMult: number, ka: number): number => {
    const k = cl / v;
    if (physics.route === 'PO') {
      const denom = Math.max(Math.abs(ka - k), 0.01);
      const val =
        ((refDose * physics.humanF_ffp * fMult * ka) / (v * denom)) *
        (Math.exp(-k * t) - Math.exp(-ka * t));
      return Math.max(0.5, val * 1000); // ng/mL
    }
    return Math.max(0.5, ((refDose * fMult) / v) * Math.exp(-k * t) * 1000); // ng/mL
  };

  const cohortObservations: CohortPkObservation[] = [];
  let obsId = 1;
  const cwresA: number[] = [];
  const cwresB: number[] = [];
  let baseOfv = 0;
  let sqErrSum = 0;

  // Generate 20 patients in Cohort A (fits Base PopPK well) + 20 patients in Cohort B (shifted by true hidden cause!)
  for (const cohortType of ['A', 'B'] as const) {
    const cohortLabel: CohortPkObservation['cohort'] =
      cohortType === 'A' ? 'Cohort A (Base Ph1)' : 'Cohort B (New Ph1b)';
    for (let subj = 1; subj <= 20; subj++) {
      const etaCl = rng.randn() * 0.24;
      const etaV = rng.randn() * 0.18;
      let trueCl = physics.humanCl_Lhr * Math.exp(etaCl);
      const trueV = physics.humanV_L * Math.exp(etaV);
      let fMult = 1.0;
      let assayMult = 1.0;

      if (cohortType === 'B') {
        if (physics.cohortBMismatchCause === 'FORMULATION_SHIFT') {
          fMult = physics.cohortBMismatchMagnitude;
        } else if (physics.cohortBMismatchCause === 'FOOD_EFFECT_FED') {
          fMult = physics.cohortBMismatchMagnitude;
        } else if (physics.cohortBMismatchCause === 'METABOLIC_CL_SHIFT') {
          trueCl = trueCl / physics.cohortBMismatchMagnitude;
        } else if (physics.cohortBMismatchCause === 'BIOANALYTICAL_ASSAY_DRIFT') {
          assayMult = physics.cohortBMismatchMagnitude;
        }
      }

      for (const t of sampleTimes) {
        const predBase = evalConc(t, physics.humanCl_Lhr, physics.humanV_L, 1.0, physics.humanKa_perHr || 1.0);
        const trueIp = evalConc(t, trueCl, trueV, fMult, physics.humanKa_perHr || 1.0) * assayMult;
        const eps = rng.randn() * 0.12;
        const dv = Math.max(1.0, trueIp * (1 + eps));
        const sdPred = predBase * 0.28; // Approximate marginal SD for CWRES
        const cwres = (dv - predBase) / Math.max(sdPred, 1.0);

        if (cohortType === 'A') cwresA.push(cwres);
        else cwresB.push(cwres);

        // Approximate -2LL contribution
        baseOfv += Math.log(sdPred * sdPred) + cwres * cwres;
        sqErrSum += ((dv - predBase) / Math.max(predBase, 1)) ** 2;

        cohortObservations.push({
          id: obsId++,
          subjectId: `${cohortType}-${String(subj).padStart(2, '0')}`,
          cohort: cohortLabel,
          time_hr: t,
          dv_ngMl: Number(dv.toFixed(1)),
          predBase_ngMl: Number(predBase.toFixed(1)),
          cwresBase: Number(cwres.toFixed(2)),
          blq: dv < 2.0,
        });
      }
    }
  }

  const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / Math.max(arr.length, 1);

  // Diagnostic clues table (gives sharp clinical pharmacologists realistic forensic evidence!)
  const c = physics.cohortBMismatchCause;
  const cohortClues: CohortDiagnosticClue[] = [
    {
      metric: '给药剂型 / 批次 (Formulation Batch)',
      cohortA: archetype === 'ORAL_KINASE' ? 'Phase 1 FFP Capsule (Lot #01)' : 'Process A Clinical Vial',
      cohortB:
        c === 'FORMULATION_SHIFT'
          ? archetype === 'ORAL_KINASE'
            ? '⚠️ Commercial Micronized Tablet (Lot #C04)'
            : '⚠️ Process B / SC Bridging Vial (Lot #B09)'
          : archetype === 'ORAL_KINASE'
          ? 'Phase 1 FFP Capsule (Lot #02)'
          : 'Process A Clinical Vial',
      flagged: c === 'FORMULATION_SHIFT',
    },
    {
      metric: '进餐状态记录 (Meal Status in eCRF)',
      cohortA: '100% Fasted (overnight ≥8 hr)',
      cohortB:
        c === 'FOOD_EFFECT_FED'
          ? '⚠️ 85% Dosed 30 min AFTER Hospital Breakfast!'
          : '95% Fasted per Protocol',
      flagged: c === 'FOOD_EFFECT_FED',
    },
    {
      metric: '合并用药 / PGx / 清除协变量',
      cohortA: 'CYP3A4 inh: 0% | UGT1A1 PM: 5% | ADA+: 4%',
      cohortB:
        c === 'METABOLIC_CL_SHIFT'
          ? '⚠️ 60% Concomitant Moderate CYP3A4 Inh / UGT1A1 PM or High-Titer ADA+!'
          : 'CYP3A4 inh: 5% | UGT1A1 PM: 5% | ADA+: 5%',
      flagged: c === 'METABOLIC_CL_SHIFT',
    },
    {
      metric: '生物分析实验室与质控 (Bioanalytical Lab / QC)',
      cohortA: 'Central Lab US-North (ISR Pass 96%, Bias +1.2%)',
      cohortB:
        c === 'BIOANALYTICAL_ASSAY_DRIFT'
          ? '⚠️ Newly Onboarded Regional CRO Lab (No Cross-Validation; ISR Pending!)'
          : 'Central Lab US-North (ISR Pass 94%, Bias -1.8%)',
      flagged: c === 'BIOANALYTICAL_ASSAY_DRIFT',
    },
  ];

  // Unused helper reference check
  void kelBase;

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
    cohortObservations,
    cohortClues,
    baseDiagnostics: {
      cohortAMeanCwres: Number(mean(cwresA).toFixed(2)),
      cohortBMeanCwres: Number(mean(cwresB).toFixed(2)),
      baseOfv: Number(baseOfv.toFixed(1)),
      baseRmsePct: Number((Math.sqrt(sqErrSum / cohortObservations.length) * 100).toFixed(1)),
    },
  };
}

// ============================================================================
// 2. Stage 1 Evaluator — FIH Starting Dose, Escalation & Sampling Tolerance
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

export function evaluateStage1Fih(asset: CampaignAsset, dec: Stage1Decisions): Stage1Outcome {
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
  let months = 14;
  let budget = 6.5;
  let regDelta = 0;
  let opsDelta = 0;
  let modelDelta = 0;
  const notes: string[] = [];

  // Starting dose physics check
  if (isTce && dec.startingDoseStrategy !== 'MABEL_CONSERVATIVE') {
    clinicalHold = true;
    dltPct = 48;
    months += 8;
    budget += 4.5;
    regDelta -= 28;
    notes.push(
      `严重警报：CD3 双抗人/猴亲和力相差 ${physics.humanVsCynoAffinityRatio}×，直接用食蟹猴 NOAEL/HNSTD 推算起始剂量（${startDose} mg vs MABEL ${physics.mabel_mg} mg）触发 Cohort 1 重度 CRS 与 FDA Clinical Hold！`
    );
  } else if (!isTce && dec.startingDoseStrategy === 'AGGRESSIVE_HNSTD') {
    dltPct = 26;
    regDelta -= 8;
    notes.push('起始剂量逼近 HNSTD 上限，早期队列即出现 DLT，被 FDA 要求追加安全观察期。');
  } else if (!isTce && dec.startingDoseStrategy === 'MABEL_CONSERVATIVE') {
    cohorts += 2;
    months += 3;
    budget += 1.4;
    regDelta += 5;
    notes.push('起始剂量极其安全，但低亚治疗剂量爬坡队列较多，略微拉长 Phase 1 耗时。');
  } else {
    regDelta += 10;
    notes.push(
      isTce
        ? `精准采用人源体外 MABEL（${startDose} mg）起始，规避食蟹猴亲和力盲区，FDA IND 30 天一次性放行！`
        : `基于多物种异速缩放 + GLP NOAEL/游离暴露安全窗锁定起始剂量（${startDose} ${physics.doseUnit}），首轮 IND 零发补获批！`
    );
  }

  // Escalation design
  if (dec.escalationDesign === 'STEP_UP_PRIMING') {
    if (isTce) {
      dltPct = Math.max(6, dltPct - 18);
      regDelta += 12;
      notes.push('Cycle 1 阶梯脱敏给药（Step-Up Dosing）将 IL-6 峰值削平 >60%，显著压低重度 CRS！');
    } else {
      months += 1.5;
      notes.push('非 TCE 分子采用复杂阶梯爬坡略显冗余，但安全性极佳。');
    }
  } else if (dec.escalationDesign === 'ATD_TO_BOIN') {
    cohorts = Math.max(3, cohorts - 1);
    months -= 2.5;
    budget -= 0.8;
    regDelta += 6;
    opsDelta += 6;
    notes.push('加速滴定（ATD）无缝切换 BOIN 设计，在严控 DLT 前提下减少无效亚治疗患者暴露并提速 2.5 个月。');
  } else {
    // 3+3
    months += 2;
    budget += 0.9;
    regDelta -= 2;
    notes.push('传统 3+3 爬坡效率偏低且对目标 DLT 定位精度弱于 BOIN。');
  }

  // Sampling strategy
  let clRse = 12;
  if (dec.samplingStrategy === 'STRICT_INTENSIVE') {
    clRse = 7.5;
    opsDelta -= 8;
    budget += 1.1;
    modelDelta += 10;
    notes.push('全密集 12 点采血给出极高 PK 参数精度（CL RSE 7.5%），但 ClinOps 与站点抱怨采血负担过重。');
  } else if (dec.samplingStrategy === 'D_OPTIMAL_BALANCED') {
    clRse = 10.5;
    opsDelta += 8;
    modelDelta += 8;
    notes.push('D-Optimal 混合密集+稀疏采样兼顾模型识别力（CL RSE 10.5%）与临床可操作性，赢得 ClinOps 高度认可。');
  } else {
    clRse = 29.5;
    opsDelta += 10;
    modelDelta -= 14;
    regDelta -= 6;
    notes.push('过度精简采血点导致吸收相与清除率高度共线性（CL RSE 29.5%），为 Phase 1b PopPK 建模埋下隐患！');
  }

  const verdictTone: Stage1Outcome['verdictTone'] = clinicalHold
    ? 'rose'
    : regDelta >= 10
    ? 'emerald'
    : 'amber';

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
    verdictTone,
    summaryZh: notes.join(' '),
  };
}

// ============================================================================
// 3. Stage 2 Evaluator — 3 Simultaneous Dynamic Data & Cross-Functional Crises
// ============================================================================

export type PopPkFixChoice =
  | 'NO_FIX_KEEP_BASE'
  | 'FIX_FORMULATION'
  | 'FIX_FOOD'
  | 'FIX_METABOLIC_CL'
  | 'FIX_ASSAY_REVALIDATE';

export type CmcCrisisChoice =
  | 'RBA_BRIDGE_POPPK_POOL'
  | 'BLIND_SAME_DOSE_SWAP'
  | 'PAUSE_REMAKE_FFP';

export type ClinOpsToleranceChoice =
  | 'D_OPTIMAL_ACTUAL_TIME'
  | 'ALLOW_NOMINAL_TIME'
  | 'REFUSE_KEEP_STRICT';

export interface Stage2Decisions {
  popPkFix: PopPkFixChoice;
  cmcChoice: CmcCrisisChoice;
  clinOpsChoice: ClinOpsToleranceChoice;
}

export interface Stage2UpdatedPoint {
  subjectId: string;
  cohort: CohortPkObservation['cohort'];
  time_hr: number;
  dv_ngMl: number;
  predUpdated_ngMl: number;
  cwresUpdated: number;
}

export interface Stage2Outcome {
  // Crisis A: Cohort B PopPK Mismatch
  diagnosisCorrect: boolean;
  deltaOfv: number; // Negative = huge improvement (e.g., -78.4)
  updatedCohortBMeanCwres: number;
  updatedRmsePct: number;
  updatedScatter: Stage2UpdatedPoint[];
  crisisASummaryZh: string;

  // Crisis B: CMC FFP Discontinuation
  residualExposureBiasPct: number;
  crisisBSummaryZh: string;

  // Crisis C: ClinOps Sampling Tolerance Simulation (Actual vs Nominal Time)
  cmaxBiasPct: number;
  etaShrinkagePct: number;
  crisisCSummaryZh: string;

  // Aggregate resource & trust impacts
  monthsElapsed: number;
  budgetSpentM: number;
  regTrustDelta: number;
  clinOpsTrustDelta: number;
  modelCredibilityDelta: number;
}

const FIX_TO_CAUSE: Record<Exclude<PopPkFixChoice, 'NO_FIX_KEEP_BASE'>, CohortMismatchCause> = {
  FIX_FORMULATION: 'FORMULATION_SHIFT',
  FIX_FOOD: 'FOOD_EFFECT_FED',
  FIX_METABOLIC_CL: 'METABOLIC_CL_SHIFT',
  FIX_ASSAY_REVALIDATE: 'BIOANALYTICAL_ASSAY_DRIFT',
};

export function evaluateStage2Crises(asset: CampaignAsset, dec: Stage2Decisions): Stage2Outcome {
  const { physics, cohortObservations, baseDiagnostics } = asset;

  // --- Crisis A: Recompute live DV vs PRED, CWRES, and OFV under Player's Model Fix ---
  const diagnosisCorrect =
    dec.popPkFix !== 'NO_FIX_KEEP_BASE' && FIX_TO_CAUSE[dec.popPkFix] === physics.cohortBMismatchCause;

  // If player picks the right covariate/root cause, model accurately explains Cohort B shift!
  // If wrong covariate, partial/mis-specified correction leaves residual bias or worsens fit.
  const correctionMultiplier =
    dec.popPkFix === 'NO_FIX_KEEP_BASE'
      ? 1.0
      : diagnosisCorrect
      ? physics.cohortBMismatchMagnitude
      : 1.0 + (physics.cohortBMismatchMagnitude - 1.0) * 0.25;

  let newOfv = 0;
  let sqErrSum = 0;
  const cwresBUpdated: number[] = [];

  const updatedScatter: Stage2UpdatedPoint[] = cohortObservations.map((obs) => {
    const isB = obs.cohort === 'Cohort B (New Ph1b)';
    const predNew = isB ? obs.predBase_ngMl * correctionMultiplier : obs.predBase_ngMl;
    const sdPred = predNew * 0.28;
    const cwresNew = (obs.dv_ngMl - predNew) / Math.max(sdPred, 1.0);
    if (isB) cwresBUpdated.push(cwresNew);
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

  const deltaOfv = Number((newOfv - baseDiagnostics.baseOfv).toFixed(1));
  const updatedCohortBMeanCwres = Number(
    (cwresBUpdated.reduce((a, b) => a + b, 0) / Math.max(cwresBUpdated.length, 1)).toFixed(2)
  );
  const updatedRmsePct = Number((Math.sqrt(sqErrSum / cohortObservations.length) * 100).toFixed(1));

  let regDelta = 0;
  let opsDelta = 0;
  let modelDelta = 0;
  let months = 6;
  let budget = 3.5;

  let crisisASummaryZh = '';
  if (diagnosisCorrect) {
    modelDelta += 18;
    regDelta += 10;
    crisisASummaryZh = `精准溯源！引入正确协变量/校正后，目标函数 ΔOFV = ${deltaOfv}（显著改善），Cohort B 平均 CWRES 从 ${baseDiagnostics.cohortBMeanCwres} 收敛至 ${updatedCohortBMeanCwres}，拟合残差彻底归零！`;
  } else if (dec.popPkFix === 'NO_FIX_KEEP_BASE') {
    modelDelta -= 22;
    regDelta -= 14;
    crisisASummaryZh = `保留原基础模型未处理 Cohort B 偏移（Cohort B CWRES 持续偏离 ${updatedCohortBMeanCwres}），将在后续 Dose Optimization 与 FDA PopPK 审评中触发重大 GOF 质询！`;
  } else {
    modelDelta -= 10;
    regDelta -= 6;
    crisisASummaryZh = `协变量误判（未命中真正根因）：ΔOFV 仅变化 ${deltaOfv}，Cohort B CWRES 仍残余系统性偏倚（${updatedCohortBMeanCwres}），请对照左侧 Cohort 异常线索核实！`;
  }

  // --- Crisis B: CMC FFP Discontinuation ---
  let residualExposureBiasPct = 0;
  let crisisBSummaryZh = '';
  if (dec.cmcChoice === 'RBA_BRIDGE_POPPK_POOL') {
    residualExposureBiasPct = 3.5;
    months += 1.5;
    budget += 1.4;
    regDelta += 12;
    opsDelta += 8;
    modelDelta += 8;
    crisisBSummaryZh =
      '最优跨部门桥接！按 rBA 暴露等效回调商业剂型剂量并强制记录 FORM/餐态，同步启动精简交叉 rBA 研究与 PopPK 剂型协变量（F_rel/Ka）无损池化，试验零中断且暴露误差仅 3.5%！';
  } else if (dec.cmcChoice === 'BLIND_SAME_DOSE_SWAP') {
    residualExposureBiasPct = Math.round(Math.abs(asset.cmcProfile.trueTabletFrelVsFfp - 1) * 100);
    opsDelta += 4;
    regDelta -= 18;
    modelDelta -= 16;
    crisisBSummaryZh = `高危盲换！未做剂量折算与 rBA 桥接直接替换商业剂型，引入高达 ${residualExposureBiasPct}% 的系统暴露偏倚，不仅引发超治疗窗毒性/欠暴露，更会在 NDA 生物药剂学审评直接踩雷！`;
  } else {
    residualExposureBiasPct = 2.0;
    months += 8.5;
    budget += 4.2;
    opsDelta -= 14;
    regDelta += 2;
    crisisBSummaryZh =
      '临床试验被迫停摆 8.5 个月重做过时的 Phase 1 剂型：虽保住短期一致性，但进 III 期前仍必须换商业剂型，损失宝贵上市窗口与 $4.2M 经费！';
  }

  // --- Crisis C: ClinOps PK Sampling Tolerance Pushback (Actual vs Nominal Time) ---
  // Deterministic seeded Monte Carlo jitter check on Cmax & CL estimation!
  const jitterRng = createSeededRng(physics.seed + 777);
  let cmaxBiasPct = 2.1;
  let etaShrinkagePct = 11.5;
  let crisisCSummaryZh = '';

  if (dec.clinOpsChoice === 'D_OPTIMAL_ACTUAL_TIME') {
    // Wider ±30 min window is FINE when exact ACTUAL sampling time is recorded in eCRF!
    let sumRelErr = 0;
    for (let i = 0; i < 40; i++) {
      sumRelErr += Math.abs(jitterRng.randn() * 0.032);
    }
    cmaxBiasPct = Number(((sumRelErr / 40) * 100).toFixed(1));
    etaShrinkagePct = 14.2;
    opsDelta += 14;
    modelDelta += 6;
    regDelta += 6;
    crisisCSummaryZh = `双赢典范！同意将采血窗放宽至 ±30 min 并精简至 D-Optimal 5 点，但强硬守住“必须记录精确实际采血时间（Actual Time）”底线——非线性混合效应模型直接按真实时间拟合，Cmax 偏差仅 ${cmaxBiasPct}%、η-Shrinkage 仅 ${etaShrinkagePct}%，同时赢得 ClinOps 全力支持！`;
  } else if (dec.clinOpsChoice === 'ALLOW_NOMINAL_TIME') {
    // Using NOMINAL times when actual times jitter ±30-45 min severely biases Ka/Cmax & inflates shrinkage!
    let sumRelErr = 0;
    for (let i = 0; i < 40; i++) {
      const dtMin = jitterRng.range(-40, 40);
      const relDistort = Math.abs(Math.exp(-0.45 * (dtMin / 60)) - 1);
      sumRelErr += relDistort;
    }
    cmaxBiasPct = Number(((sumRelErr / 40) * 100 + 8.5).toFixed(1));
    etaShrinkagePct = 36.8;
    opsDelta += 10;
    modelDelta -= 20;
    regDelta -= 12;
    crisisCSummaryZh = `致命失误！允许 ClinOps 放宽采血窗却只填计划时间（Nominal Time），导致真实吸收峰/谷时间严重错位：Cmax 估计偏倚高达 ${cmaxBiasPct}%，CL η-Shrinkage 暴增至 ${etaShrinkagePct}%（>30% 监管警戒线），E-R 暴露量直接失真！`;
  } else {
    cmaxBiasPct = 1.8;
    etaShrinkagePct = 9.4;
    months += 2.5;
    opsDelta -= 15;
    modelDelta += 4;
    crisisCSummaryZh =
      '强硬拒绝任何采血窗妥协（死守 ±5 min + 10 点）：模型精度极佳（η-Shrinkage 9.4%），但站点方案偏离（Protocol Deviation）暴增、ClinOps 信任大跌且入组放慢 2.5 个月。';
  }

  return {
    diagnosisCorrect,
    deltaOfv,
    updatedCohortBMeanCwres,
    updatedRmsePct,
    updatedScatter,
    crisisASummaryZh,
    residualExposureBiasPct,
    crisisBSummaryZh,
    cmaxBiasPct,
    etaShrinkagePct,
    crisisCSummaryZh,
    monthsElapsed: Number(months.toFixed(1)),
    budgetSpentM: Number(budget.toFixed(1)),
    regTrustDelta: regDelta,
    clinOpsTrustDelta: opsDelta,
    modelCredibilityDelta: modelDelta,
  };
}

// ============================================================================
// 4. Stage 3 Evaluator — Project Optimus Virtual Phase 2 Dose Optimization
// ============================================================================

export interface DoseArmSummary {
  tier: 'LOW' | 'MID' | 'HIGH';
  doseLabel: string;
  doseValue: number;
  medianAuc_ugHrMl: number;
  orrPct: number;
  grade3ToxPct: number;
  doseReductionPct: number;
  netUtility: number;
}

export interface Stage3Decisions {
  selectedTier: 'LOW' | 'MID' | 'HIGH';
  optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS' | 'SINGLE_ARM_MTD' | 'STANDALONE_3_DOSE';
}

export interface Stage3Outcome {
  arms: DoseArmSummary[];
  selectedArm: DoseArmSummary;
  monthsElapsed: number;
  budgetSpentM: number;
  regTrustDelta: number;
  clinOpsTrustDelta: number;
  summaryZh: string;
}

export function simulateStage3DoseArms(
  asset: CampaignAsset,
  residualExposureBiasPct: number
): DoseArmSummary[] {
  const { physics } = asset;
  const biasMult = 1 + residualExposureBiasPct / 100;
  const tiers: Array<{ tier: 'LOW' | 'MID' | 'HIGH'; dose: number }> = [
    { tier: 'LOW', dose: physics.candidateDoses_mg[0] },
    { tier: 'MID', dose: physics.candidateDoses_mg[1] },
    { tier: 'HIGH', dose: physics.candidateDoses_mg[2] },
  ];

  const optDose = physics.trueOptimalDose_mg;

  return tiers.map(({ tier, dose }) => {
    const ratio = (dose / optDose) * (tier === 'HIGH' && physics.route === 'PO' ? 0.9 : 1.0) * biasMult;
    const baseAuc = (physics.toxCeilingAuc_ugHrMl / 1.5) * ratio;
    // Saturating Hill efficacy (plateaus around optimal dose!)
    const orr = (64 * Math.pow(ratio, 1.5)) / (Math.pow(0.55, 1.5) + Math.pow(ratio, 1.5));
    // Steep cumulative toxicity rising sharply above optimal dose
    const logitTox = -2.2 + 2.15 * (ratio - 0.6);
    const grade3Tox = (1 / (1 + Math.exp(-logitTox))) * 100;
    const doseRed = Math.min(72, grade3Tox * 1.15);
    const netUtility = orr - 0.85 * grade3Tox - 0.25 * doseRed;

    return {
      tier,
      doseLabel: `${dose} ${physics.doseUnit}`,
      doseValue: dose,
      medianAuc_ugHrMl: Number(baseAuc.toFixed(1)),
      orrPct: Number(orr.toFixed(1)),
      grade3ToxPct: Number(grade3Tox.toFixed(1)),
      doseReductionPct: Number(doseRed.toFixed(1)),
      netUtility: Number(netUtility.toFixed(1)),
    };
  });
}

export function evaluateStage3Optimus(
  asset: CampaignAsset,
  dec: Stage3Decisions,
  residualExposureBiasPct: number
): Stage3Outcome {
  const arms = simulateStage3DoseArms(asset, residualExposureBiasPct);
  const selectedArm = arms.find((a) => a.tier === dec.selectedTier) ?? arms[1];

  let months = 12;
  let budget = 14;
  let regDelta = 0;
  let opsDelta = 0;
  const notes: string[] = [];

  if (dec.selectedTier === 'MID') {
    regDelta += 14;
    notes.push(
      `锁定黄金平衡剂量 ${selectedArm.doseLabel}（ORR ${selectedArm.orrPct}% vs 3 级毒性 ${selectedArm.grade3ToxPct}%，临床净效用最高 ${selectedArm.netUtility}）！`
    );
  } else if (dec.selectedTier === 'HIGH') {
    regDelta -= 18;
    notes.push(
      `选择高 MTD 剂量 ${selectedArm.doseLabel}：ORR 仅微增至 ${selectedArm.orrPct}%，但 3 级毒性飙升至 ${selectedArm.grade3ToxPct}% 且减量率高达 ${selectedArm.doseReductionPct}%，极易重演 PI3K ODAC 否决悲剧！`
    );
  } else {
    regDelta -= 10;
    notes.push(
      `剂量 ${selectedArm.doseLabel} 偏低（ORR 仅 ${selectedArm.orrPct}%），虽然毒性低，但 III 期头对头确证存在优效失败风险。`
    );
  }

  if (dec.optimusDesign === 'RANDOMIZED_2_DOSE_SEAMLESS') {
    months = 11;
    budget = 14.5;
    regDelta += 14;
    opsDelta += 6;
    notes.push('采用无缝随机双剂量 II/III 期设计（Seamless Phase 2/3），完美满足 FDA 2024 Project Optimus 终稿且仅增耗 4 个月！');
  } else if (dec.optimusDesign === 'SINGLE_ARM_MTD') {
    months = 8;
    budget = 10.0;
    regDelta -= 22;
    notes.push('强推单臂 MTD 抢跑：FDA OCE 在 EOP2 发出严肃质疑并可能召开 ODAC 否决加速批准申请！');
  } else {
    months = 18;
    budget = 21.0;
    regDelta += 8;
    opsDelta -= 6;
    notes.push('独立三剂量随机 II 期数据极扎实，但耗时 18 个月、耗资 $21M，错失部分竞品先机。');
  }

  return {
    arms,
    selectedArm,
    monthsElapsed: months,
    budgetSpentM: budget,
    regTrustDelta: regDelta,
    clinOpsTrustDelta: opsDelta,
    summaryZh: notes.join(' '),
  };
}

// ============================================================================
// 5. Stage 4 Evaluator — Phase 3 DDI, QTc & Organ Impairment Strategy
// ============================================================================

export interface Stage4Decisions {
  ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK' | 'PBPK_WAIVER_ONLY' | 'DEFER_TO_PMR';
  qtcStrategy: 'CQTC_WAIVER' | 'STANDALONE_TQT' | 'MINIMAL_ECG';
  organStrategy: 'UNBOUND_EXPOSURE_LABEL' | 'TOTAL_EXPOSURE_ONLY' | 'EXCLUDE_ALL_IMPAIRED';
}

export interface Stage4Outcome {
  monthsElapsed: number;
  budgetSpentM: number;
  regTrustDelta: number;
  clinOpsTrustDelta: number;
  summaryZh: string;
  pmrCountAdded: number;
}

export function evaluateStage4ClinPharm(asset: CampaignAsset, dec: Stage4Decisions): Stage4Outcome {
  const { physics } = asset;
  const highFm = physics.fmCyp3aOrUgt >= 0.5;
  const isBiologic = physics.archetype === 'CD3_TCE';
  const lowHergMargin = physics.hergMarginRatio < 25;

  let months = 16;
  let budget = 24;
  let regDelta = 0;
  let opsDelta = 0;
  let pmrCount = 0;
  const notes: string[] = [];

  // DDI strategy
  if (isBiologic) {
    if (dec.ddiStrategy === 'PBPK_WAIVER_ONLY') {
      regDelta += 10;
      budget -= 1.5;
      notes.push('CD3 双抗无需传统小分子强抑制剂临床 DDI，仅需围绕 Cycle 1 IL-6 细胞因子风暴评估短暂 CYP3A 抑制风险与标签提示，精准省费！');
    } else if (dec.ddiStrategy === 'CLINICAL_DDI_PLUS_PBPK') {
      budget += 2.5;
      regDelta += 4;
      notes.push('对双抗额外安排全套小分子 DDI 临床试验略显过度，浪费 $2.5M 经费。');
    } else {
      regDelta -= 6;
      pmrCount += 1;
      notes.push('未系统评估细胞因子介导的 CYP 抑制（ICH M12），触发标签警示或 PMR。');
    }
  } else {
    if (dec.ddiStrategy === 'CLINICAL_DDI_PLUS_PBPK') {
      regDelta += 12;
      budget += 1.8;
      notes.push(`针对高 fm=${physics.fmCyp3aOrUgt} 通路，采用“1 项强抑制剂临床 DDI 锚定 + 已验证 PBPK 外推中/弱抑制剂”黄金策略（ICH M12），零发补通关！`);
    } else if (dec.ddiStrategy === 'PBPK_WAIVER_ONLY' && highFm) {
      regDelta -= 12;
      pmrCount += 1;
      notes.push(`高 fm=${physics.fmCyp3aOrUgt} 分子缺乏人体临床强抑制剂锚定直接申请纯 PBPK 豁免，FDA 拒绝豁免并追加上市后临床 DDI PMR！`);
    } else {
      regDelta -= 18;
      pmrCount += 2;
      notes.push('把核心代谢通路 DDI 拖到上市后补做，NDA 面临严苛禁忌（Avoid Concomitant Use）黑框限制与多项 PMR！');
    }
  }

  // QTc strategy
  if (dec.qtcStrategy === 'CQTC_WAIVER') {
    if (!lowHergMargin) {
      regDelta += 10;
      budget -= 1.2;
      notes.push(`hERG 安全窗充足（${physics.hergMarginRatio}×），借助高质量 Phase 1/2 密集配对 ECG + 浓度-QTc（ICH E14/S7B）成功豁免 $2.5M 独立 TQT 研究！`);
    } else {
      regDelta -= 10;
      pmrCount += 1;
      notes.push(`hERG 边界偏窄（${physics.hergMarginRatio}×），C-QTc 90% CI 上限逼近 10 ms，FDA 要求补充高暴露安全边界或 TQT 确证！`);
    }
  } else if (dec.qtcStrategy === 'STANDALONE_TQT') {
    budget += 2.8;
    months += 2;
    regDelta += 8;
    notes.push('开展独立 TQT 研究：数据绝对无懈可击，但额外增加 $2.8M 成本与 2 个月耗时。');
  } else {
    regDelta -= 16;
    pmrCount += 1;
    notes.push('未按 ICH E14/S7B 采集足够高暴露配对 ECG，NDA 审评期遭到心脏安全重大发补！');
  }

  // Organ impairment
  if (dec.organStrategy === 'UNBOUND_EXPOSURE_LABEL') {
    regDelta += 12;
    opsDelta += 4;
    notes.push('按游离药物暴露（AUC_u）评估肝/肾损伤并联动商业规格给出清晰 Section 2/8.6/8.7 调量建议，深得 FDA OCP 赞誉！');
  } else if (dec.organStrategy === 'TOTAL_EXPOSURE_ONLY') {
    regDelta -= 10;
    pmrCount += 1;
    notes.push('仅看总暴露忽视低白蛋白血症导致的 fu 漂移（FDA 2024 肾损 / 2026 肝损指南核心考题），引发 NDA 标签审评发补！');
  } else {
    regDelta -= 14;
    pmrCount += 1;
    notes.push('粗暴排除所有肝肾损患者，导致商业标签被迫写明“禁止用于中重度肝肾损”，丧失约 20% 真实世界患者群！');
  }

  return {
    monthsElapsed: months,
    budgetSpentM: Number(budget.toFixed(1)),
    regTrustDelta: regDelta,
    clinOpsTrustDelta: opsDelta,
    summaryZh: notes.join(' '),
    pmrCountAdded: pmrCount,
  };
}

// ============================================================================
// 6. Stage 5 Final FDA Multi-Discipline Filing Scorecard & Ground-Truth Reveal
// ============================================================================

export type FdaVerdict =
  | 'FIRST_CYCLE_CLEAN_APPROVAL'
  | 'APPROVAL_WITH_PMR'
  | 'COMPLETE_RESPONSE_LETTER'
  | 'CLINICAL_HOLD_FAILURE';

export interface CampaignFinalScorecard {
  verdict: FdaVerdict;
  verdictTitleZh: string;
  verdictSubtitleZh: string;
  letterGrade: 'S' | 'A' | 'B' | 'C' | 'D';
  overallScore: number;
  axes: {
    scientificAccuracy: number;
    regulatoryCompliance: number;
    crossFunctionalLeadership: number;
    efficiencyScore: number;
  };
  totalMonths: number;
  totalBudgetM: number;
  pmrCount: number;
  disciplineReviews: Array<{
    discipline: string;
    status: 'PASS' | 'CONDITIONAL' | 'DEFICIENCY';
    commentZh: string;
  }>;
}

export function computeCampaignScorecard(params: {
  asset: CampaignAsset;
  stage1: Stage1Outcome | null;
  stage2: Stage2Outcome | null;
  stage3: Stage3Outcome;
  stage4: Stage4Outcome;
  regulatoryTrust: number;
  clinOpsTrust: number;
  modelCredibility: number;
  totalMonths: number;
  totalBudgetM: number;
}): CampaignFinalScorecard {
  const {
    stage1,
    stage2,
    stage3,
    stage4,
    regulatoryTrust,
    clinOpsTrust,
    modelCredibility,
    totalMonths,
    totalBudgetM,
  } = params;

  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

  const scientificAccuracy = clamp(
    modelCredibility * 0.65 +
      (stage2?.diagnosisCorrect === false ? -12 : 12) +
      (stage3.selectedArm.tier === 'MID' ? 22 : stage3.selectedArm.tier === 'LOW' ? 5 : -10)
  );

  const regulatoryCompliance = clamp(regulatoryTrust);
  const crossFunctionalLeadership = clamp(clinOpsTrust);
  // Efficiency benchmarks: ideal ~44-52 months, ~$45-55M across full campaign
  const expectedMonths = (stage1 ? 14 : 0) + (stage2 ? 8 : 0) + 27;
  const expectedBudget = (stage1 ? 7 : 0) + (stage2 ? 5 : 0) + 39;
  const efficiencyScore = clamp(
    90 - Math.max(0, totalMonths - expectedMonths) * 2.2 - Math.max(0, totalBudgetM - expectedBudget) * 1.6
  );

  const overallScore = clamp(
    scientificAccuracy * 0.35 +
      regulatoryCompliance * 0.35 +
      crossFunctionalLeadership * 0.15 +
      efficiencyScore * 0.15
  );

  const pmrCount =
    stage4.pmrCountAdded +
    (stage2 && stage2.residualExposureBiasPct > 15 ? 1 : 0) +
    (stage3.selectedArm.tier === 'HIGH' ? 1 : 0);

  let verdict: FdaVerdict = 'FIRST_CYCLE_CLEAN_APPROVAL';
  let verdictTitleZh = '首轮洁净获批（First-Cycle Clean Approval）';
  let verdictSubtitleZh = '无重大发补、无限制性黑框、无冗长上市后剂量重做 PMR——教科书级美国药企临床药理与 PMx 战绩！';

  if (stage1?.clinicalHoldTriggered && regulatoryCompliance < 45) {
    verdict = 'CLINICAL_HOLD_FAILURE';
    verdictTitleZh = '临床叫停 / 重大审评受挫（Clinical Hold & Major Deficiencies）';
    verdictSubtitleZh = '早期转化安全红线或核心剂量/模型重大偏差导致项目遭遇监管强干预，需深度复盘重塑策略。';
  } else if (overallScore < 58 || regulatoryCompliance < 52) {
    verdict = 'COMPLETE_RESPONSE_LETTER';
    verdictTitleZh = '完全回复函拒批（Complete Response Letter, CRL）';
    verdictSubtitleZh = 'FDA OCP/OCE 指出剂量优化、PopPK 拟合偏移或关键临床药理桥接存在未解决缺陷，无法在首轮批准上市。';
  } else if (pmrCount > 0 || overallScore < 78) {
    verdict = 'APPROVAL_WITH_PMR';
    verdictTitleZh = `附条件/带上市后要求获批（Approval with ${Math.max(1, pmrCount)} PMR）`;
    verdictSubtitleZh = '产品成功获批上市，但 FDA 签发了上市后临床药理/剂量验证要求（PMR）及部分保守标签限制。';
  }

  const letterGrade: CampaignFinalScorecard['letterGrade'] =
    overallScore >= 88 ? 'S' : overallScore >= 76 ? 'A' : overallScore >= 64 ? 'B' : overallScore >= 52 ? 'C' : 'D';

  const disciplineReviews: CampaignFinalScorecard['disciplineReviews'] = [
    {
      discipline: 'FDA OCP / Division of Pharmacometrics',
      status:
        modelCredibility >= 75 && (!stage2 || stage2.diagnosisCorrect)
          ? 'PASS'
          : modelCredibility >= 55
          ? 'CONDITIONAL'
          : 'DEFICIENCY',
      commentZh:
        modelCredibility >= 75 && (!stage2 || stage2.diagnosisCorrect)
          ? 'PopPK 协变量结构严谨、CWRES 诊断无系统偏倚且采样实际时间精度达标，完全支撑标签外推。'
          : 'PopPK 模型存在未解释队列偏倚或高 η-Shrinkage，要求提交补充敏感性分析。',
    },
    {
      discipline: 'FDA OCE / Clinical Efficacy & Dose Opt',
      status:
        stage3.selectedArm.tier === 'MID' && regulatoryCompliance >= 65
          ? 'PASS'
          : stage3.selectedArm.tier === 'HIGH'
          ? 'DEFICIENCY'
          : 'CONDITIONAL',
      commentZh:
        stage3.selectedArm.tier === 'MID'
          ? `注册剂量（${stage3.selectedArm.doseLabel}）经随机化数据验证处于最佳获益-风险甜点区，符合 Project Optimus 标杆。`
          : `选定剂量（${stage3.selectedArm.doseLabel}）存在明显过度毒性或暴露不足争议，引发审评团队重点质询。`,
    },
    {
      discipline: 'FDA ONDP / CMC Biopharmaceutics',
      status:
        !stage2 || stage2.residualExposureBiasPct <= 8
          ? 'PASS'
          : stage2.residualExposureBiasPct <= 20
          ? 'CONDITIONAL'
          : 'DEFICIENCY',
      commentZh:
        !stage2 || stage2.residualExposureBiasPct <= 8
          ? '早研剂型至商业剂型 rBA 桥接与食物效应管理天衣无缝，CTD 2.7.1 审评零发补。'
          : `商业剂型切换残余 ${stage2.residualExposureBiasPct}% 暴露偏倚未充分桥接，触发生物药剂学缺陷项。`,
    },
    {
      discipline: 'Clinical Pharmacology Labeling (DDI / QTc / Organ)',
      status: stage4.pmrCountAdded === 0 ? 'PASS' : stage4.pmrCountAdded === 1 ? 'CONDITIONAL' : 'DEFICIENCY',
      commentZh:
        stage4.pmrCountAdded === 0
          ? 'DDI（ICH M12）、QTc（ICH E14/S7B）与游离暴露肝肾损调量全线闭环，赢得洁净商业 USPI 标签！'
          : `临床药理模块累计触发 ${stage4.pmrCountAdded} 项 PMR 或保守标签限制，需上市后持续投入补课。`,
    },
  ];

  return {
    verdict,
    verdictTitleZh,
    verdictSubtitleZh,
    letterGrade,
    overallScore,
    axes: {
      scientificAccuracy,
      regulatoryCompliance,
      crossFunctionalLeadership,
      efficiencyScore,
    },
    totalMonths: Number(totalMonths.toFixed(1)),
    totalBudgetM: Number(totalBudgetM.toFixed(1)),
    pmrCount,
    disciplineReviews,
  };
}
