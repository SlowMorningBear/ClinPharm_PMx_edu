import type { SimulatorType } from './schemas';
import { bridgeRanges, foodRanges, type SliderRange } from './sliderRanges';

// The same bounds drive the controls, exact-entry fields and published presets.
const definitions = {
  food_formulation_rba: foodRanges,
  mab_regimen_bridge: bridgeRanges,
  poppk_gof_diagnostics: {}, // categorical choices only
  ada_clearance_impact: {
    adaClMultiplier: { min: 1.0, max: 5.0, step: 0.1, unit: '× CL' },
    adaOnsetWeek: { min: 4, max: 24, step: 2, unit: '周' },
    assayDrugTolerance_ugMl: { min: 2, max: 50, step: 1, unit: 'µg/mL' },
  },
  adc_multianalyte: {
    dose_mgKg: { min: 1.8, max: 7.4, step: 0.2, unit: 'mg/kg' },
    ddiAucFactor: { min: 1.0, max: 2.5, step: 0.05, unit: '×' },
    renalFactor: { min: 0.5, max: 1.1, step: 0.05, unit: '(1=正常)' },
    linkerDeconjRate_perDay: { min: 0.01, max: 0.08, step: 0.005, unit: '/day' },
  },
  alpha_tat_recoil: {
    activityPerCycle_MBq: { min: 3, max: 12, step: 0.5, unit: 'MBq' },
    cycles: { min: 2, max: 6, step: 1, unit: '周期' },
    recoilKidneyRedistPct: { min: 0, max: 60, step: 5, unit: '%' },
    rbeFactor: { min: 1, max: 5, step: 1, unit: '×' },
  },
  antimicrobial_pta: {
    dose_g: { min: 0.5, max: 4.0, step: 0.5, unit: 'g' },
    infusionDuration_hr: { min: 0.5, max: 4.0, step: 0.5, unit: 'hr' },
    clcr_mLMin: { min: 30, max: 180, step: 10, unit: 'mL/min' },
    targetMic_mgL: { min: 1, max: 32, step: 1, unit: 'mg/L' },
    targetFtGtMicPct: { min: 40, max: 100, step: 10, unit: '%' },
  },
  blq_m3_tvc_bias: {
    blqFractionPct: { min: 5, max: 45, step: 5, unit: '%' },
    trueHalfLife_hr: { min: 6, max: 120, step: 2, unit: 'hr' },
    cachexiaClConfoundingStrength: { min: 0, max: 1, step: 0.05, unit: '' },
  },
  cart_cellular_kinetics: {
    infusedDose_millions: { min: 50, max: 250, step: 5, unit: 'M cells' },
    baselineTumorBurden: { min: 0.3, max: 2.4, step: 0.1, unit: '×' },
  },
  cns_aria_sc_bridge: {
    dose_mg: { min: 300, max: 1000, step: 10, unit: 'mg' },
    scBioavailability: { min: 0.35, max: 0.75, step: 0.01, unit: '' },
    cl_Lday: { min: 0.22, max: 0.65, step: 0.01, unit: 'L/day' },
  },
  cns_bbb_pet_ro: {
    unboundPlasmaConc_nM: { min: 5, max: 120, step: 5, unit: 'nM' },
    kpUuBrain: { min: 0.05, max: 1.0, step: 0.05, unit: '' },
    csfToPlasmaRatio: { min: 0.2, max: 1.2, step: 0.05, unit: '' },
    receptorKi_nM: { min: 1, max: 25, step: 1, unit: 'nM' },
  },
  covalent_to_turnover: {
    dose_mg: { min: 15, max: 320, step: 5, unit: 'mg' },
    dosingInterval_hr: { min: 12, max: 24, step: 12, unit: 'hr' },
    plasmaHalfLife_hr: { min: 1.5, max: 36, step: 0.5, unit: 'hr' },
    targetResynthHalfLife_hr: { min: 8, max: 72, step: 2, unit: 'hr' },
  },
  ddi_cqtc_lab: {
    fmCyp3a4: { min: 0.05, max: 0.95, step: 0.01, unit: '' },
    inhibitorEfficiency: { min: 0.2, max: 0.95, step: 0.01, unit: '' },
    imaxU_uM: { min: 0.01, max: 1.0, step: 0.01, unit: 'µM' },
    kiU_uM: { min: 0.05, max: 20, step: 0.05, unit: 'µM' },
    dose_mg: { min: 20, max: 600, step: 10, unit: 'mg' },
    supratherapeuticMultiplier: { min: 1.0, max: 3.0, step: 0.1, unit: '×' },
    slope_msPerNgMl: { min: 0.0, max: 0.012, step: 0.0005, unit: 'ms/(ng/mL)' },
    seSlope_msPerNgMl: { min: 0.0005, max: 0.004, step: 0.0001, unit: 'ms/(ng/mL)' },
  },
  disease_prog_rtte: {
    slope: { min: 0.8, max: 2.8, step: 0.1, unit: '分/年' },
    effect: { min: 10, max: 60, step: 5, unit: '%' },
    baseRate: { min: 4, max: 24, step: 1, unit: '次/年' },
  },
  doptimal_fim_design: {
    nSubj: { min: 8, max: 60, step: 2, unit: '人' },
    cv: { min: 8, max: 35, step: 1, unit: '%' },
  },
  fcrn_igg_qsp: {
    dose_mgKg: { min: 2, max: 20, step: 2, unit: 'mg/kg' },
    maxCatabolismBoost: { min: 1.5, max: 4.5, step: 0.1, unit: '×' },
  },
  fih_sad_mad_escalation: {
    startDose: { min: 1, max: 50, step: 1, unit: 'mg' },
    beta: { min: 0.55, max: 1.55, step: 0.01, unit: '' },
    halfLife: { min: 4, max: 144, step: 1, unit: 'hr' },
    cap: { min: 50, max: 1000, step: 5, unit: 'µg·h/mL' },
  },
  fih_safety_margin_mist: {
    herg: { min: 0.5, max: 100, step: 0.5, unit: 'µM' },
    cmax: { min: 0.1, max: 20, step: 0.1, unit: 'µM' },
    fuH: { min: 0.01, max: 0.5, step: 0.01, unit: '' },
    fuA: { min: 0.01, max: 0.5, step: 0.01, unit: '' },
    metPct: { min: 2, max: 45, step: 1, unit: '%' },
    metCov: { min: 0.05, max: 2.0, step: 0.05, unit: '×' },
  },
  fih_starting_dose_translator: {
    noael: { min: 0.5, max: 100, step: 0.5, unit: 'mg/kg' },
    sf: { min: 10, max: 100, step: 5, unit: '×' },
    ec20: { min: 0.05, max: 50, step: 0.05, unit: 'nM' },
    v1L: { min: 1, max: 10, step: 0.1, unit: 'L' },
    affinityRatio: { min: 0.5, max: 25, step: 0.5, unit: '×' },
    clLhr: { min: 0.01, max: 60, step: 0.001, unit: 'L/hr' },
    mwDa: { min: 300, max: 150000, step: 10, unit: 'Da' },
  },
  friberg_myelosuppression: {
    dose: { min: 60, max: 280, step: 10, unit: 'mg' },
    mtt: { min: 80, max: 145, step: 5, unit: 'h' },
    gamma: { min: 0.1, max: 0.28, step: 0.01, unit: '' },
    slope: { min: 0.1, max: 0.45, step: 0.01, unit: '' },
  },
  human_pk_ivive_allometry: {
    ratCl: { min: 2, max: 100, step: 1, unit: 'mL/min/kg' },
    cynoCl: { min: 1, max: 40, step: 0.5, unit: 'mL/min/kg' },
    dogCl: { min: 1, max: 40, step: 0.5, unit: 'mL/min/kg' },
    fuRatio: { min: 0.2, max: 5.0, step: 0.1, unit: '×' },
    hepClint: { min: 1, max: 150, step: 1, unit: 'µL/min/10^6' },
    aoFrac: { min: 0, max: 0.8, step: 0.05, unit: '' },
  },
  joint_biomarker_survival: {
    m0: { min: 15, max: 70, step: 5, unit: 'g/L' },
    kill: { min: 0.15, max: 1.0, step: 0.05, unit: '/mo' },
    resRate: { min: 0.02, max: 0.2, step: 0.01, unit: '/mo' },
    regrow: { min: 0.05, max: 0.28, step: 0.01, unit: '/mo' },
    alpha: { min: 0.01, max: 0.06, step: 0.001, unit: '' },
    lmMo: { min: 2, max: 9, step: 1, unit: '月' },
  },
  lai_flipflop_tail: {
    dose_mg: { min: 120, max: 900, step: 10, unit: 'mg' },
    absorptionHalfLife_days: { min: 3, max: 90, step: 1, unit: '天' },
    eliminationHalfLife_days: { min: 1, max: 15, step: 1, unit: '天' },
    paIc90_ngMl: { min: 50, max: 400, step: 1, unit: 'ng/mL' },
  },
  local_pbbm_ivpt: {
    visc: { min: 0.5, max: 2.0, step: 0.05, unit: '×' },
    sol: { min: 0.7, max: 1.4, step: 0.02, unit: '×' },
    kp: { min: 0.0005, max: 0.005, step: 0.0005, unit: 'cm/h' },
    cv: { min: 20, max: 55, step: 1, unit: '%' },
    donors: { min: 12, max: 48, step: 2, unit: '人' },
  },
  mbma_benchmark_pos: {
    dose: { min: 10, max: 250, step: 10, unit: 'mg' },
    emax: { min: 40, max: 82, step: 2, unit: '个百分点' },
    ed50: { min: 10, max: 100, step: 1, unit: 'mg' },
    soc: { min: 45, max: 80, step: 1, unit: '%' },
    tpp: { min: 2, max: 15, step: 1, unit: '个百分点' },
    tau: { min: 1, max: 10, step: 0.5, unit: '个百分点' },
    nArm: { min: 60, max: 350, step: 10, unit: '人' },
  },
  mcp_mod_dose_finding: {
    emaxEffect: { min: 6, max: 30, step: 1, unit: 'pts' },
    ed50: { min: 10, max: 150, step: 5, unit: 'mg' },
    nPerArm: { min: 25, max: 120, step: 5, unit: '例' },
    residualSd: { min: 12, max: 35, step: 1, unit: 'pts' },
    targetDelta: { min: 6, max: 20, step: 1, unit: 'pts' },
  },
  neonatal_ontogeny_pbpk: {
    pmaWk: { min: 26, max: 92, step: 1, unit: 'wk' },
    weightKg: { min: 0.8, max: 12, step: 0.1, unit: 'kg' },
    fRenal: { min: 0, max: 1, step: 0.05, unit: '' },
    doseMgKg: { min: 5, max: 40, step: 1, unit: 'mg/kg' },
  },
  optimus_er_tradeoff: {
    selectedDose_mg: { min: 60, max: 960, step: 20, unit: 'mg' },
    d50Abs_mg: { min: 60, max: 400, step: 20, unit: 'mg' },
    ec50Eff_ugHrMl: { min: 15, max: 75, step: 1, unit: 'µg·h/mL' },
    giToxSlopePer100mg: { min: 0.05, max: 0.4, step: 0.01, unit: '/100mg' },
  },
  organ_impairment_label: {
    feRenal: { min: 0.05, max: 0.9, step: 0.01, unit: '' },
    fuNormal: { min: 0.02, max: 0.2, step: 0.01, unit: '' },
    fuImpaired: { min: 0.02, max: 0.25, step: 0.01, unit: '' },
    safetyCeilingMultiplier: { min: 1.4, max: 3.0, step: 0.1, unit: '×' },
  },
  pbpk_tdi_autoinduction: {
    inhibitorConc: { min: 0.05, max: 4.0, step: 0.05, unit: 'µM' },
    kinact: { min: 0, max: 2.5, step: 0.05, unit: '/h' },
    ki: { min: 0.2, max: 8, step: 0.1, unit: 'µM' },
    emaxInd: { min: 0, max: 12, step: 0.5, unit: '×' },
    ec50Ind: { min: 0.3, max: 6.0, step: 0.1, unit: 'µM' },
    cypT12: { min: 18, max: 72, step: 2, unit: 'h' },
    fm: { min: 0.3, max: 0.95, step: 0.05, unit: '' },
    fg0: { min: 0.3, max: 0.95, step: 0.05, unit: '' },
  },
  pediatric_allometry: {
    tier1Dose_mg: { min: 100, max: 600, step: 50, unit: 'mg' },
    tier2Dose_mg: { min: 100, max: 400, step: 50, unit: 'mg' },
    tier3Dose_mg: { min: 200, max: 400, step: 50, unit: 'mg' },
    allometricExponent: { min: 0.5, max: 1.0, step: 0.05, unit: '' },
  },
  protac_degrader_pkpd: {
    dose_mg: { min: 50, max: 1200, step: 50, unit: 'mg' },
    foodMultiplier: { min: 1.0, max: 2.2, step: 0.1, unit: '×' },
    targetResynthHalfLife_hr: { min: 6, max: 72, step: 6, unit: 'hr' },
    kdTarget_nM: { min: 2, max: 40, step: 2, unit: 'nM' },
    kdE3_nM: { min: 50, max: 600, step: 25, unit: 'nM' },
    cooperativityAlpha: { min: 1, max: 20, step: 1, unit: '' },
  },
  pulmonary_oip_pbbm: {
    mmad: { min: 1.5, max: 6.0, step: 0.1, unit: 'µm' },
    pifr: { min: 30, max: 90, step: 5, unit: 'L/min' },
    kDiss: { min: 0.08, max: 2.5, step: 0.01, unit: '/hr' },
    kMcc: { min: 0.15, max: 0.8, step: 0.05, unit: '/hr' },
    oralF: { min: 1, max: 40, step: 1, unit: '%' },
  },
  rlt_dosimetry: {
    clcr_mLMin: { min: 20, max: 120, step: 5, unit: 'mL/min' },
    activityPerCycle_GBq: { min: 3.7, max: 9.2, step: 0.1, unit: 'GBq' },
    cycles: { min: 2, max: 8, step: 1, unit: '周期' },
    tHalfBiolNormal_hr: { min: 18, max: 84, step: 2, unit: 'hr' },
  },
  sc_rhuph20_ni_bridge: {
    scDose_mg: { min: 480, max: 1800, step: 60, unit: 'mg' },
    scBioavailability: { min: 0.45, max: 1, step: 0.01, unit: '' },
    ivRefDose_mg: { min: 360, max: 1200, step: 20, unit: 'mg' },
    sampleSizePerArm: { min: 40, max: 300, step: 10, unit: '例' },
    pkCvPct: { min: 25, max: 65, step: 1, unit: '%' },
  },
  sirna_pkpd_decouple: {
    dose_mg: { min: 100, max: 400, step: 2, unit: 'mg' },
    maintenanceInterval_days: { min: 90, max: 360, step: 30, unit: '天' },
    hepaticUptakeFactor: { min: 0.4, max: 1.6, step: 0.05, unit: '' },
  },
  tce_mabel_sud: {
    mabelConc_nM: { min: 0.005, max: 0.2, step: 0.005, unit: 'nM' },
    mw_kDa: { min: 50, max: 200, step: 5, unit: 'kDa' },
    noaelCyno_mgKg: { min: 0.1, max: 5.0, step: 0.1, unit: 'mg/kg' },
    kdTumor_nM: { min: 0.1, max: 10, step: 0.1, unit: 'nM' },
    kdCd3_nM: { min: 1, max: 100, step: 1, unit: 'nM' },
    bioavailability: { min: 0.4, max: 1.0, step: 0.05, unit: '' },
    targetDose_mg: { min: 5, max: 30, step: 1, unit: 'mg' },
    step1Dose_mg: { min: 0.2, max: 5, step: 0.2, unit: 'mg' },
    step2Dose_mg: { min: 1, max: 15, step: 0.5, unit: 'mg' },
    step2Day: { min: 2, max: 7, step: 1, unit: 'd' },
    targetDay: { min: 4, max: 14, step: 1, unit: 'd' },
  },
  tgi_os_joint: {
    killRateKd_perWeek: { min: 0.04, max: 0.28, step: 0.01, unit: '/wk' },
    growthRateKg_perWeek: { min: 0.01, max: 0.08, step: 0.001, unit: '/wk' },
    resistanceLambda_perWeek: { min: 0.02, max: 0.20, step: 0.01, unit: '/wk' },
    controlKg_perWeek: { min: 0.02, max: 0.08, step: 0.001, unit: '/wk' },
  },
  tmdd_qss_sink: {
    dose_mg: { min: 30, max: 1000, step: 10, unit: 'mg' },
    vmax_mgDay: { min: 2, max: 40, step: 2, unit: 'mg/d' },
    kss_ugMl: { min: 0.5, max: 10, step: 0.1, unit: 'μg/mL' },
  },
  vaccine_immune_persistence: {
    peakTiter: { min: 0.5, max: 8, step: 0.1, unit: '×' },
    llpcFrac: { min: 0.05, max: 0.45, step: 0.01, unit: '' },
    slpcT12: { min: 25, max: 90, step: 5, unit: 'd' },
    llpcT12: { min: 365, max: 1800, step: 5, unit: 'd' },
    variantDrop: { min: 1, max: 12, step: 0.5, unit: '×' },
  },
} as const satisfies Record<SimulatorType, Record<string, SliderRange & { unit: string }>>;

// Preserve the source field name in the DOM. Equal-valued controls must still
// be checked against the right parameter, regardless of JSX or JSON order.
type Definitions = typeof definitions;
type Domains = {
  [T in SimulatorType]: { [K in keyof Definitions[T]]: Definitions[T][K] & { parameter: K } };
};
export const sliderDomains = Object.fromEntries(
  Object.entries(definitions).map(([type, fields]) => [
    type, Object.fromEntries(Object.entries(fields).map(([parameter, field]) => [parameter, { ...field, parameter }])),
  ]),
) as Domains;
