import { roundAtCutoff, roundPreservingSide, snapToCutoff } from './displayPrecision';

// ============================================================================
// 15. C15: Oncology rHuPH20 SC Bridging — Ctrough & Cavg Non-Inferiority (≥0.80)
// ============================================================================

export interface ScRhuph20Input {
  scDose_mg: number; // e.g., 1200 mg SC Q4W (Opdivo Qvantig style)
  scBioavailability: number; // e.g., 0.72
  ivRefDose_mg: number; // Equivalent 4-week IV reference (e.g., 480 mg Q4W)
  sampleSizePerArm: number; // Randomized PK NI trial N/arm (e.g., 200)
  pkCvPct: number; // Inter-subject CV% on Ctrough (~35-45%)
}

export interface ScRhuph20Result {
  cavgGmr: number;
  cavgLower90: number;
  ctroughGmr: number;
  ctroughLower90: number;
  passesCoPrimaryNi: boolean;
  metrics: Array<{
    endpoint: string;
    gmr: number;
    lower90: number;
    upper90: number;
  }>;
}

export function evaluateScRhuph20Bridge(input: ScRhuph20Input): ScRhuph20Result {
  // Steady-state Cavg ratio = (F_sc * D_sc) / D_iv_4wk; trough GMR and its SE use separate illustrative factors.
  const cavgGmr = (input.scBioavailability * input.scDose_mg) / input.ivRefDose_mg;
  const ctroughGmr = cavgGmr * 1.12;

  // Log-scale standard error for two-group parallel PK NI study: SE = sqrt(2/N) * sqrt(ln(1 + CV^2))
  const sigmaLog = Math.sqrt(Math.log(1 + (input.pkCvPct / 100) ** 2));
  const seLog = Math.sqrt(2 / input.sampleSizePerArm) * sigmaLog;
  const z95 = 1.6448536269514722;

  const cavgLower90 = cavgGmr * Math.exp(-z95 * seLog);
  const cavgUpper90 = cavgGmr * Math.exp(z95 * seLog);
  const ctroughLower90 = ctroughGmr * Math.exp(-z95 * seLog * 1.08);
  const ctroughUpper90 = ctroughGmr * Math.exp(z95 * seLog * 1.08);

  return {
    cavgGmr: Number(cavgGmr.toFixed(3)),
    cavgLower90: roundAtCutoff(cavgLower90, 3, 0.8),
    ctroughGmr: Number(ctroughGmr.toFixed(3)),
    ctroughLower90: roundAtCutoff(ctroughLower90, 3, 0.8),
    passesCoPrimaryNi: cavgLower90 >= 0.8 && ctroughLower90 >= 0.8,
    metrics: [
      {
        endpoint: 'Cavg,ss (SC / IV)',
        gmr: Number(cavgGmr.toFixed(3)),
        lower90: roundAtCutoff(cavgLower90, 3, 0.8),
        upper90: Number(cavgUpper90.toFixed(3)),
      },
      {
        endpoint: 'Ctrough,ss (SC / IV)',
        gmr: Number(ctroughGmr.toFixed(3)),
        lower90: roundAtCutoff(ctroughLower90, 3, 0.8),
        upper90: Number(ctroughUpper90.toFixed(3)),
      },
    ],
  };
}

// ============================================================================
// 16. C17: Food Effect & FFP-to-Commercial Tablet Relative BA Bridging
// ============================================================================

export interface FoodRbaInput {
  tabletFrelVsFfp: number; // Commercial tablet F_rel vs Phase 1 FFP capsule (e.g., 1.35)
  lowFatFoodFactor: number; // Low-fat meal AUC multiplier (e.g., 2.4)
  highFatFoodFactor: number; // High-fat meal AUC multiplier (e.g., 3.8)
  safetyCeilingRatio: number; // Max safe AUC ratio relative to fasted FFP reference (e.g., 4.5)
  efficacyFloorRatio: number; // Min effective AUC ratio (e.g., 1.8)
}

export type FoodWindowStatus = 'BELOW' | 'WITHIN' | 'ABOVE' | 'INVALID';

export interface FoodRbaResult {
  // Legacy IDs describe the simulated tablet scenarios only, not clinical label recommendations.
  recommendedLabelStrategy:
    | 'TAKE_FASTED'
    | 'TAKE_WITH_MEAL'
    | 'NO_FOOD_RESTRICTION'
    | 'REFORMULATE_OR_DOSE_ADJUST'
    | 'MEAL_DEPENDENT'
    | 'INVALID_WINDOW';
  scenarios: Array<{
    scenario: string;
    aucRatio: number;
    status: FoodWindowStatus;
    withinWindow: boolean;
  }>;
}

export function evaluateFoodAndFormulationBridge(input: FoodRbaInput): FoodRbaResult {
  const { efficacyFloorRatio: floor, safetyCeilingRatio: ceiling, tabletFrelVsFfp: fasted } = input;
  const validWindow = Number.isFinite(floor) && Number.isFinite(ceiling) && floor >= 0 && ceiling >= floor;

  function classify(aucRatio: number): FoodWindowStatus {
    if (!validWindow || !Number.isFinite(aucRatio) || aucRatio < 0) return 'INVALID';
    // Accept equality to within floating-point multiplication error, not display precision.
    if (floor - aucRatio > Number.EPSILON * floor) return 'BELOW';
    if (aucRatio - ceiling > Number.EPSILON * aucRatio) return 'ABOVE';
    return 'WITHIN';
  }

  const assess = (scenario: string, aucRatio: number) => {
    const status = classify(aucRatio);
    return { scenario, aucRatio, status, withinWindow: status === 'WITHIN' };
  };

  const scenarios = [
    assess('FFP Capsule (Fasted Ref)', 1),
    assess('Commercial Tablet (Fasted)', fasted),
    assess('Commercial Tablet (Low-Fat Meal)', fasted * input.lowFatFoodFactor),
    assess('Commercial Tablet (High-Fat Meal)', fasted * input.highFatFoodFactor),
  ];

  // The capsule only sets the reference scale. Neither meal is assumed to yield the highest AUC.
  const [, tablet, lowFat, highFat] = scenarios;
  let strategy: FoodRbaResult['recommendedLabelStrategy'];
  if (scenarios.some((s) => s.status === 'INVALID')) {
    strategy = 'INVALID_WINDOW';
  } else if (lowFat.withinWindow !== highFat.withinWindow) {
    strategy = 'MEAL_DEPENDENT';
  } else if (lowFat.withinWindow && highFat.withinWindow) {
    strategy = tablet.withinWindow ? 'NO_FOOD_RESTRICTION' : 'TAKE_WITH_MEAL';
  } else {
    strategy = tablet.withinWindow ? 'TAKE_FASTED' : 'REFORMULATE_OR_DOSE_ADJUST';
  }

  return {
    recommendedLabelStrategy: strategy,
    scenarios,
  };
}


// ============================================================================
// 17. Antimicrobial PK/PD — Monte Carlo %fT>MIC & PTA (ICU ARC vs Renal Imp)
// ============================================================================

export interface AntimicrobialPtaInput {
  dose_g: number; // e.g., 2.0 g beta-lactam Q8H
  interval_hr: number; // e.g., 8 hr
  infusionDuration_hr: number; // 0.5 hr bolus vs 3.0 hr extended infusion!
  clcr_mLMin: number; // 30 (RI) to 170 (ICU Augmented Renal Clearance!)
  fu: number; // Unbound fraction (e.g., 0.85)
  targetFtGtMicPct: number; // e.g., 50% or 70% fT>MIC
  targetMic_mgL: number; // e.g., 8 mg/L
}

export interface AntimicrobialPtaResult {
  typicalFtGtMicPct: number;
  ptaAtTargetMicPct: number;
  maxBreakpointMic_mgL: number;
  ptaCurve: Array<{ mic_mgL: number; ptaPct: number }>;
  concSeries: Array<{ hour: number; freeConc_mgL: number; micLine: number }>;
}

// Standard normal percentiles 1…49 (statistics.NormalDist.inv_cdf).
// Reflect about the median for a fixed 99-point CL sample across MICs.
const lowerNormal = [
  -2.326347874041, -2.053748910632, -1.880793608151, -1.750686071252, -1.644853626951,
  -1.554773594597, -1.475791028179, -1.405071560310, -1.340755033690, -1.281551565545,
  -1.226528120037, -1.174986792066, -1.126391129039, -1.080319340815, -1.036433389494,
  -0.994457883210, -0.954165253146, -0.915365087843, -0.877896295051, -0.841621233573,
  -0.806421247018, -0.772193214189, -0.738846849185, -0.706302562840, -0.674489750196,
  -0.643345405393, -0.612812991017, -0.582841507271, -0.553384719556, -0.524400512708,
  -0.495850347347, -0.467698799115, -0.439913165673, -0.412463129441, -0.385320466408,
  -0.358458793251, -0.331853346437, -0.305480788099, -0.279319034447, -0.253347103136,
  -0.227544976641, -0.201893479142, -0.176374164781, -0.150969215497, -0.125661346855,
  -0.100433720511, -0.075269862100, -0.050153583465, -0.025068908259,
];
const clMultipliers = [...lowerNormal, 0, ...lowerNormal.map(z => -z)].map(z => Math.exp(0.30 * z));

export function simulateAntimicrobialPta(input: AntimicrobialPtaInput): AntimicrobialPtaResult {
  // Steady-state 1-cmt IV infusion analytical solution for typical patient (V = 22 L, CL scales with CLcr)
  const v_L = 22.0;
  const clTyp = 1.2 + 0.085 * input.clcr_mLMin; // L/hr (~9.7 L/hr at CLcr=100; ~15.6 L/hr at ARC=170)
  const dose_mg = input.dose_g * 1000;
  const tau = input.interval_hr;
  const tInf = Math.min(input.infusionDuration_hr, tau);
  const profile = (cl: number) => {
    const k = cl / v_L;
    const plateau = (dose_mg * input.fu) / (tInf * cl);
    const peak = plateau * (-Math.expm1(-k * tInf) / -Math.expm1(-k * tau));
    const trough = peak * Math.exp(-k * (tau - tInf));
    return { k, plateau, peak, trough };
  };

  // Isolated equality has zero duration. Constant infusion exactly at
  // MIC never exceeds it. Otherwise measure time between the crossings.
  const aboveMic = ({ k, plateau, peak, trough }: ReturnType<typeof profile>, mic: number) => {
    if (mic >= peak) return 0;
    if (mic <= trough) return 100;
    const up = Math.log1p((mic - trough) / (plateau - mic)) / k;
    const down = tInf + Math.log(peak / mic) / k;
    return 100 * (down - up) / tau;
  };
  const typical = profile(clTyp);
  const typicalFtGtMicPct = aboveMic(typical, input.targetMic_mgL);
  const cohort = clMultipliers.map(m => profile(clTyp * m));
  const pta = (mic: number) => {
    const hits = cohort.filter(p => aboveMic(p, mic) >= input.targetFtGtMicPct).length;
    return Number((100 * hits / cohort.length).toFixed(1));
  };
  const ptaCurve = [1, 2, 4, 8, 16, 32].map(mic => ({ mic_mgL: mic, ptaPct: pta(mic) }));
  const maxBreakpointMic = Math.max(0, ...ptaCurve.filter(x => x.ptaPct >= 90).map(x => x.mic_mgL));
  const ptaAtTarget = pta(input.targetMic_mgL);

  const { k, peak, trough, plateau } = typical;
  const concSeries: AntimicrobialPtaResult['concSeries'] = [];
  const grid = new Set(Array.from({ length: 41 }, (_, i) => i * tau / 40));
  grid.add(tInf);
  for (const hr of [...grid].sort((a, b) => a - b)) {
    const free = hr <= tInf
      ? trough + (trough - plateau) * Math.expm1(-k * hr)
      : peak * Math.exp(-k * (hr - tInf));
    concSeries.push({
      hour: Number(hr.toFixed(2)),
      freeConc_mgL: Number(free.toFixed(2)),
      micLine: input.targetMic_mgL,
    });
  }

  return {
    typicalFtGtMicPct: roundAtCutoff(typicalFtGtMicPct, 1, input.targetFtGtMicPct),
    ptaAtTargetMicPct: ptaAtTarget,
    maxBreakpointMic_mgL: maxBreakpointMic,
    ptaCurve,
    concSeries,
  };
}

// ============================================================================
// 18. Long-Acting Injectable (LAI) — Flip-Flop Kinetics & Resistance PK Tail
// ============================================================================

export interface LaiFlipFlopInput {
  dose_mg: number; // e.g., 600 mg IM Q8W (Cabotegravir LA)
  absorptionHalfLife_days: number; // Flip-flop slow depot t1/2 (e.g., 42 days)
  eliminationHalfLife_days: number; // True systemic t1/2 (e.g., 2 days)
  paIc90_ngMl: number; // Protein-adjusted IC90 (e.g., 166 ng/mL)
  nDosesBeforeStop: number; // e.g., 4 injections Q56D, then stop
}

export interface LaiFlipFlopResult {
  apparentHalfLife_days: number;
  preLastDose_ngMl: number;
  /** @deprecated Use preLastDose_ngMl. The finite series need not be at steady state. */
  steadyStateTrough_ngMl: number;
  daysInResistanceTail: number; // Days between 4x IC90 and 0.5x IC90 after stopping!
  isFlipFlop: boolean;
  series: Array<{ day: number; conc_ngMl: number; target4xIc90: number; ic90: number; halfIc90: number }>;
}

export function simulateLaiFlipFlopTail(input: LaiFlipFlopInput): LaiFlipFlopResult {
  const ka = Math.LN2 / input.absorptionHalfLife_days; // 1/day
  const kel = Math.LN2 / input.eliminationHalfLife_days; // 1/day
  const v_L = 12.0; // Apparent systemic V
  const tau = 56; // Q8W
  const stopDay = input.nDosesBeforeStop * tau;
  const totalDays = stopDay + 300;
  const dt = 1.0;
  const expKa = Math.exp(-ka * dt);
  const expKel = Math.exp(-kel * dt);
  // Factor out the slower exponential. At ka = kel the transfer fraction
  // is k·dt·exp(-k·dt); expm1 keeps nearby rates continuous on both sides.
  const gap = Math.abs(kel - ka);
  const transfer = ka * Math.exp(-Math.min(ka, kel) * dt) *
    (gap === 0 ? dt : -Math.expm1(-gap * dt) / gap);

  let depot = 0;
  let cent = 0;
  let preLastDose = 0;
  let daysInTail = 0;
  const series: LaiFlipFlopResult['series'] = [];

  for (let day = 0; day <= totalDays; day += dt) {
    if (day < stopDay && day % tau === 0) {
      if (day === stopDay - tau) preLastDose = (cent / v_L) * 1000;
      depot += input.dose_mg;
    }
    const conc = (cent / v_L) * 1000; // mg/L * 1000 = ng/mL
    if (day > stopDay && conc < 4 * input.paIc90_ngMl && conc >= 0.5 * input.paIc90_ngMl) {
      daysInTail += dt;
    }
    if (day % 7 === 0) {
      series.push({
        day,
        conc_ngMl: Number(conc.toFixed(1)),
        target4xIc90: Number((4 * input.paIc90_ngMl).toFixed(1)),
        ic90: input.paIc90_ngMl,
        halfIc90: 0.5 * input.paIc90_ngMl,
      });
    }
    cent = cent * expKel + depot * transfer;
    depot *= expKa;
  }

  return {
    apparentHalfLife_days: Number(Math.max(input.absorptionHalfLife_days, input.eliminationHalfLife_days).toFixed(1)),
    preLastDose_ngMl: Number(preLastDose.toFixed(1)),
    steadyStateTrough_ngMl: Number(preLastDose.toFixed(1)),
    daysInResistanceTail: Math.round(daysInTail),
    isFlipFlop: input.absorptionHalfLife_days > input.eliminationHalfLife_days,
    series,
  };
}

// ============================================================================
// 19. Oncology TGI-OS Joint Model (Claret / Bruno Tumor Growth Inhibition)
// ============================================================================

export interface TgiOsInput {
  baselineTumor_mm: number; // S0 e.g., 60 mm
  growthRateKg_perWeek: number; // kg e.g., 0.035 /week
  killRateKd_perWeek: number; // kd * Exposure e.g., 0.14 /week
  resistanceLambda_perWeek: number; // lambda e.g., 0.08 /week
  controlKg_perWeek: number; // Control arm kg e.g., 0.045 /week
}

export interface TgiOsResult {
  week8TsrPct: number; // Tumor Size Ratio at Week 8 (% change from baseline)
  nadirChangePct: number;
  predictedOsHr: number; // Predicted OS Hazard Ratio vs Control via log(kg) link
  series: Array<{ week: number; treatment_mm: number; control_mm: number }>;
}

export function simulateTgiOsJoint(input: TgiOsInput): TgiOsResult {
  if (!Number.isFinite(input.baselineTumor_mm) || input.baselineTumor_mm <= 0) {
    throw new RangeError("Tumor change requires a positive finite baseline");
  }
  const evalSize = (t: number, kg: number, kd: number, lam: number) =>
    input.baselineTumor_mm * Math.exp(kg * t - kd * (lam === 0 ? t : -Math.expm1(-lam * t) / lam));

  // d log(S)/dt = kg - kd exp(-lambda t). Include the endpoints.
  const { growthRateKg_perWeek: kg, killRateKd_perWeek: kd, resistanceLambda_perWeek: lam } = input;
  const nadirWeek = kd <= kg ? 0 : lam === 0 ? 36 : Math.min(36, Math.log(kd / kg) / lam);
  const minSize = evalSize(nadirWeek, kg, kd, lam);
  const series: TgiOsResult['series'] = [];
  for (let wk = 0; wk <= 36; wk += 2) {
    const trt = evalSize(wk, input.growthRateKg_perWeek, input.killRateKd_perWeek, input.resistanceLambda_perWeek);
    const ctrl = evalSize(wk, input.controlKg_perWeek, input.killRateKd_perWeek * 0.45, input.resistanceLambda_perWeek * 1.2);
    series.push({
      week: wk,
      treatment_mm: Number(trt.toFixed(1)),
      control_mm: Number(ctrl.toFixed(1)),
    });
  }

  const wk8Trt = evalSize(8, input.growthRateKg_perWeek, input.killRateKd_perWeek, input.resistanceLambda_perWeek);
  const week8TsrPct = ((wk8Trt - input.baselineTumor_mm) / input.baselineTumor_mm) * 100;
  const nadirChangePct = ((minSize - input.baselineTumor_mm) / input.baselineTumor_mm) * 100;

  // Illustrative association only. Neither coefficient is a fitted clinical effect.
  const wk8Ctrl = evalSize(8, input.controlKg_perWeek, input.killRateKd_perWeek * 0.45, input.resistanceLambda_perWeek * 1.2);
  const ratioDiff = wk8Trt / input.baselineTumor_mm - wk8Ctrl / input.baselineTumor_mm;
  const logHr = 0.55 * (Math.log(kg / input.controlKg_perWeek) + ratioDiff);
  const predictedOsHr = Math.exp(logHr);

  return {
    week8TsrPct: -roundAtCutoff(-week8TsrPct, 1, 20),
    nadirChangePct: Number(nadirChangePct.toFixed(1)),
    predictedOsHr: -roundAtCutoff(-predictedOsHr, 2, -0.78),
    series,
  };
}

// ============================================================================
// 20. TMDD Quasi-Steady-State (QSS) — Nonlinear Clearance & Antigen Sink
// ============================================================================

export interface TmddQssInput {
  dose_mg: number; // IV bolus Q2W
  clLinear_Lday: number; // Linear FcRn clearance (e.g., 0.25 L/day)
  vmax_mgDay: number; // Max target-mediated elimination rate (scales with tumor antigen burden!)
  kss_ugMl: number; // Quasi-steady-state constant Kss (ug/mL, e.g., 3.0)
}

export interface TmddQssResult {
  day14Trough_ugMl: number;
  targetOccupancyAtTroughPct: number;
  effectiveClAtTrough_Lday: number;
  sinkDepleted: boolean;
  series: Array<{ day: number; conc_ugMl: number; linearRef_ugMl: number; targetOccPct: number }>;
}

export function simulateTmddQssSink(input: TmddQssInput): TmddQssResult {
  const v = 4.5; // L central volume
  const dt = 0.1; // days
  const totalDays = 28; // 2 Q2W cycles
  const steps = Math.round(totalDays / dt);
  const tauSteps = Math.round(14 / dt);

  let cTmdd = 0;
  let cLin = 0;
  let day14Trough = 0;
  const series: TmddQssResult['series'] = [];

  // Bound h times the fastest rate at C=0. A single 0.1 d step
  // can skip most of the nonlinear terminal phase at low Kss.
  const linear = input.clLinear_Lday / v;
  const vmax = input.vmax_mgDay / v;
  const substeps = Math.max(1, Math.ceil(dt * (linear + vmax / input.kss_ugMl) / 0.08));
  const h = dt / substeps;
  const slope = (c: number) => -c * (linear + vmax / (input.kss_ugMl + c));
  for (let s = 0; s <= steps; s++) {
    const day = s * dt;
    if (s % tauSteps === 0 && s < steps) {
      if (s === tauSteps) day14Trough = cTmdd;
      cTmdd += input.dose_mg / v;
      cLin += input.dose_mg / v;
    }
    const occ = (100 * cTmdd) / (input.kss_ugMl + cTmdd);
    if (s % 5 === 0) {
      series.push({
        day: Number(day.toFixed(1)),
        conc_ugMl: Number(cTmdd.toFixed(2)),
        linearRef_ugMl: Number(cLin.toFixed(2)),
        targetOccPct: Number(occ.toFixed(1)),
      });
    }
    if (s === steps) break;
    for (let j = 0; j < substeps; j++) {
      const k1 = slope(cTmdd);
      const k2 = slope(cTmdd + 0.5 * h * k1);
      const k3 = slope(cTmdd + 0.5 * h * k2);
      const k4 = slope(cTmdd + h * k3);
      cTmdd += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    }
    cLin = cLin * Math.exp(-(input.clLinear_Lday / v) * dt);
  }

  const effCl = input.clLinear_Lday + input.vmax_mgDay / (input.kss_ugMl + day14Trough);
  const troughOcc = (100 * day14Trough) / (input.kss_ugMl + day14Trough);

  return {
    day14Trough_ugMl: Number(day14Trough.toFixed(2)),
    targetOccupancyAtTroughPct: roundAtCutoff(troughOcc, 1, 85),
    effectiveClAtTrough_Lday: Number(effCl.toFixed(2)),
    sinkDepleted: troughOcc < 85,
    series,
  };
}

// ============================================================================
// 21. Irreversible Covalent Inhibitor — Target Occupancy & Resynthesis Decoupling
// ============================================================================

export interface CovalentToInput {
  dose_mg: number; // e.g., 160 mg QD or BID
  dosingInterval_hr: number; // 24 (QD) or 12 (BID)
  plasmaHalfLife_hr: number; // Short plasma t1/2 (e.g., 3 hr!)
  targetResynthHalfLife_hr: number; // e.g., BTK 24–48 hr
  kinactOverKi_perHrNm: number; // Covalent potency efficiency (e.g., 0.012 /hr/nM)
}

export interface CovalentToResult {
  plasmaTrough_nM: number;
  troughTime_hr: number;
  steadyStateTroughOccupancyPct: number; // Legacy key: last complete interval by hour 96.
  peakOccupancyPct: number;
  series: Array<{ hour: number; freeConc_nM: number; targetOccupancyPct: number }>;
}

export function simulateCovalentTargetOccupancy(input: CovalentToInput): CovalentToResult {
  const ka = 1.1; // 1/hr
  const kel = Math.LN2 / input.plasmaHalfLife_hr;
  const kdeg = Math.LN2 / input.targetResynthHalfLife_hr; // Target turnover rate
  const dt = 0.025;
  const totalHr = 120;
  const steps = Math.round(totalHr / dt);
  const tauSteps = Math.round(input.dosingInterval_hr / dt);
  if (!Number.isFinite(tauSteps) || tauSteps < 1 || input.dosingInterval_hr > 96 ||
      Math.abs(tauSteps * dt - input.dosingInterval_hr) > 1e-9) {
    throw new RangeError('The dosing interval must be a positive multiple of 0.025 h up to 96 h');
  }
  const troughStep = Math.floor(Math.round(96 / dt) / tauSteps) * tauSteps;

  let gut = 0;
  let cent = 0;
  let occ = 0; // % covalently bound target (0-100)
  let troughOcc = 100;
  let peakOcc = 0;
  let troughPlasma = 0;
  const series: CovalentToResult['series'] = [];

  for (let s = 0; s <= steps; s++) {
    const hr = s * dt;
    if (s % tauSteps === 0 && s < steps) {
      if (s === troughStep) {
        troughPlasma = cent;
        troughOcc = occ;
      }
      gut += input.dose_mg * 0.45; // scaled unbound nM-equivalent input
    }
    if (hr >= 96) {
      peakOcc = Math.max(peakOcc, occ);
    }
    if (s % 40 === 0) {
      series.push({
        hour: Number(hr.toFixed(1)),
        freeConc_nM: Number(cent.toFixed(2)),
        targetOccupancyPct: roundAtCutoff(occ, 1, 80),
      });
    }
    if (s === steps) break;
    // RK4: dOcc/dt = kinact/KI * C_u * (100 - Occ) - kdeg * Occ
    const deriv = (g: number, c: number, o: number) => [
      -ka * g,
      ka * g - kel * c,
      input.kinactOverKi_perHrNm * c * (100 - o) - kdeg * o,
    ] as const;
    const [k1g, k1c, k1o] = deriv(gut, cent, occ);
    const [k2g, k2c, k2o] = deriv(gut + 0.5 * dt * k1g, cent + 0.5 * dt * k1c, occ + 0.5 * dt * k1o);
    const [k3g, k3c, k3o] = deriv(gut + 0.5 * dt * k2g, cent + 0.5 * dt * k2c, occ + 0.5 * dt * k2o);
    const [k4g, k4c, k4o] = deriv(gut + dt * k3g, cent + dt * k3c, occ + dt * k3o);
    gut = Math.max(0, gut + (dt / 6) * (k1g + 2 * k2g + 2 * k3g + k4g));
    cent = Math.max(0, cent + (dt / 6) * (k1c + 2 * k2c + 2 * k3c + k4c));
    occ = Math.max(0, Math.min(100, occ + (dt / 6) * (k1o + 2 * k2o + 2 * k3o + k4o)));
  }

  return {
    troughTime_hr: troughStep * dt,
    plasmaTrough_nM: Number(troughPlasma.toFixed(2)),
    steadyStateTroughOccupancyPct: roundAtCutoff(troughOcc, 1, 80),
    peakOccupancyPct: Number(peakOcc.toFixed(1)),
    series,
  };
}

// ============================================================================
// 22. FcRn Blockade QSP — Endogenous IgG Catabolism (Cyclic vs Continuous)
// ============================================================================

export interface FcrnIggInput {
  regimen: 'CYCLIC_4QW_Q8W' | 'CONTINUOUS_Q2W';
  dose_mgKg: number; // e.g., 10 mg/kg efgartigimod
  maxCatabolismBoost: number; // e.g., 3.5x increase in IgG k_out at full FcRn saturation
}

export interface FcrnIggResult {
  nadirIggReductionPct: number;
  day56IggReductionPct: number;
  timeAveragedReductionPct: number;
  series: Array<{ day: number; iggRemainingPct: number; fcrnOccupancyPct: number }>;
  /** Two-day grid plus both sides of each dose. The original series stays postdose. */
  plotSeries: FcrnIggResult['series'];
}

export function simulateFcrnIggQsp(input: FcrnIggInput): FcrnIggResult {
  const kOutBase = Math.LN2 / 21; // Endogenous IgG baseline t1/2 = 21 days!
  const kElDrug = Math.LN2 / 4.5; // FcRn blocker t1/2 ~4.5 days
  const ec50 = 4.0;
  const dt = 0.05;
  const totalDays = 112; // 16 weeks
  const steps = Math.round(totalDays / dt);

  const doseDays =
    input.regimen === 'CYCLIC_4QW_Q8W'
      ? [0, 7, 14, 21, 56, 63, 70, 77]
      : [0, 14, 28, 42, 56, 70, 84, 98];
  const doseSet = new Set(doseDays.map((d) => Math.round(d / dt)));

  let drug = 0;
  let igg = 100;
  let minIgg = 100;
  let day56Red = 0;
  let areaRed = 0;
  const series: FcrnIggResult['series'] = [];
  const plotSeries: FcrnIggResult['plotSeries'] = [];
  const reading = (day: number) => ({
    day,
    iggRemainingPct: Number(igg.toFixed(1)),
    fcrnOccupancyPct: Number((100 * drug / (ec50 + drug)).toFixed(1)),
  });

  for (let s = 0; s <= steps; s++) {
    const day = s * dt;
    const isDose = doseSet.has(s);
    if (isDose) {
      plotSeries.push(reading(day));
      drug += input.dose_mgKg * 2.5;
    }
    minIgg = Math.min(minIgg, igg);
    if (s === 56 / dt) day56Red = 100 - igg;

    if (isDose || s % 40 === 0) {
      const point = reading(day);
      plotSeries.push(point);
      if (s % 40 === 0) series.push(point);
    }
    if (s === steps) break;
    // Exact drug decay within each interval, fourth-order IgG propagation.
    const slope = (i: number, drugLevel: number) => {
      const boost = 1 + (input.maxCatabolismBoost - 1) * drugLevel / (ec50 + drugLevel);
      return kOutBase * (100 - boost * i);
    };
    const middle = drug * Math.exp(-kElDrug * dt / 2);
    const end = drug * Math.exp(-kElDrug * dt);
    const k1 = slope(igg, drug);
    const k2 = slope(igg + dt * k1 / 2, middle);
    const k3 = slope(igg + dt * k2 / 2, middle);
    const k4 = slope(igg + dt * k3, end);
    const next = igg + dt * (k1 + 2 * k2 + 2 * k3 + k4) / 6;
    areaRed += dt * (100 - (igg + next) / 2);
    igg = next;
    drug = end;
  }

  return {
    nadirIggReductionPct: Number((100 - minIgg).toFixed(1)),
    day56IggReductionPct: Number(day56Red.toFixed(1)),
    timeAveragedReductionPct: Number((areaRed / totalDays).toFixed(1)),
    series,
    plotSeries,
  };
}

// ============================================================================
// 23. CNS Blood-Brain Barrier (Kp,uu) & PET Receptor Occupancy Simulator
// ============================================================================

export interface CnsBbbPetInput {
  unboundPlasmaConc_nM: number; // Cu,plasma (nM)
  kpUuBrain: number; // Unbound brain-to-plasma partition (0.05 high efflux -> 1.0 passive)
  csfToPlasmaRatio: number; // CSF surrogate often over-predicts brain ISF when P-gp active!
  receptorKi_nM: number; // Target Ki (nM)
}

export interface CnsBbbPetResult {
  trueBrainUnbound_nM: number;
  csfSurrogate_nM: number;
  truePetRoPct: number;
  naiveCsfRoPct: number;
  inTherapeuticRoWindow: boolean;
  roCurve: Array<{ plasmaCu_nM: number; trueBrainRoPct: number; csfPredRoPct: number }>;
}

export function simulateCnsBbbPetRo(input: CnsBbbPetInput): CnsBbbPetResult {
  const trueBrainUnbound = input.unboundPlasmaConc_nM * input.kpUuBrain;
  const csfSurrogate = input.unboundPlasmaConc_nM * input.csfToPlasmaRatio;
  const calcRo = (c: number) => snapToCutoff((100 * c) / (input.receptorKi_nM + c), 60, 85);
  const displayRo = (ro: number) => roundPreservingSide(ro, 1, 60, 85);
  const truePetRo = calcRo(trueBrainUnbound);
  const naiveCsfRo = calcRo(csfSurrogate);

  const roCurve: CnsBbbPetResult['roCurve'] = [];
  for (let mult = 0; mult <= 20; mult++) {
    const pCu = mult * (input.unboundPlasmaConc_nM / 10);
    roCurve.push({
      plasmaCu_nM: Number(pCu.toFixed(1)),
      trueBrainRoPct: displayRo(calcRo(pCu * input.kpUuBrain)),
      csfPredRoPct: displayRo(calcRo(pCu * input.csfToPlasmaRatio)),
    });
  }

  return {
    trueBrainUnbound_nM: Number(trueBrainUnbound.toFixed(2)),
    csfSurrogate_nM: Number(csfSurrogate.toFixed(2)),
    truePetRoPct: displayRo(truePetRo),
    naiveCsfRoPct: displayRo(naiveCsfRo),
    inTherapeuticRoWindow: truePetRo >= 60 && truePetRo <= 85,
    roCurve,
  };
}

// ============================================================================
// 24. Pharmacometrics Craft — BLQ M1 vs M3 Bias & Time-Varying CL E-R Confounding
// ============================================================================

export interface BlqTvcInput {
  blqFractionPct: number; // % of terminal samples below LLOQ (5% - 45%)
  trueHalfLife_hr: number; // True terminal t1/2 (e.g., 18 hr)
  cachexiaClConfoundingStrength: number; // 0 (none) to 1.0 (strong baseline CL-OS confounding!)
}

export interface BlqTvcResult {
  m1DropHalfLife_hr: number;
  m1BiasPct: number;
  m3LikelihoodHalfLife_hr: number;
  naiveQ4VsQ1OsHr: number;
  adjustedQ4VsQ1OsHr: number;
  quartileChart: Array<{ quartile: string; naiveOsMonths: number; adjustedOsMonths: number }>;
}

export function simulateBlqAndTvcBias(input: BlqTvcInput): BlqTvcResult {
  // Dropping BLQ (M1) systematically censors low tail concentrations -> inflates apparent terminal t1/2!
  const frac = input.blqFractionPct / 100;
  const m1HalfLife = input.trueHalfLife_hr * (1 + 0.95 * frac + 0.85 * frac * frac);
  const m1BiasPct = ((m1HalfLife - input.trueHalfLife_hr) / input.trueHalfLife_hr) * 100;
  const m3HalfLife = input.trueHalfLife_hr * (1 + 0.03 * frac); // Illustrative residual bias; no likelihood fit.

  // Naive Q1->Q4 OS confounding driven by baseline cachexia/high-CL patients landing in Q1!
  const c = input.cachexiaClConfoundingStrength;
  const quartileChart = [
    { quartile: 'Q1 (Lowest Cmin)', naiveOsMonths: Number((18 - 8.5 * c).toFixed(1)), adjustedOsMonths: 17.2 },
    { quartile: 'Q2', naiveOsMonths: Number((18 - 3.0 * c).toFixed(1)), adjustedOsMonths: 17.8 },
    { quartile: 'Q3', naiveOsMonths: Number((18 + 2.5 * c).toFixed(1)), adjustedOsMonths: 18.1 },
    { quartile: 'Q4 (Highest Cmin)', naiveOsMonths: Number((18 + 7.5 * c).toFixed(1)), adjustedOsMonths: 18.4 },
  ];

  const naiveHr = Math.exp(-0.72 * c);
  const adjustedHr = 0.94; // Assigned counterfactual, not an adjusted estimate.

  return {
    m1DropHalfLife_hr: Number(m1HalfLife.toFixed(1)),
    m1BiasPct: Number(m1BiasPct.toFixed(1)),
    m3LikelihoodHalfLife_hr: Number(m3HalfLife.toFixed(1)),
    naiveQ4VsQ1OsHr: Number(naiveHr.toFixed(2)),
    adjustedQ4VsQ1OsHr: adjustedHr,
    quartileChart,
  };
}

