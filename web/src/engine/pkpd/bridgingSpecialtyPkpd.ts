import { roundAtCutoff } from './displayPrecision';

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
  // Steady-state Cavg ratio = (F_sc * D_sc) / D_iv_4wk; SC slower absorption boosts Ctrough relative to Cavg by ~1.12x!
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
        endpoint: 'Cavg,d28 (SC / IV)',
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

export function simulateAntimicrobialPta(input: AntimicrobialPtaInput): AntimicrobialPtaResult {
  // Steady-state 1-cmt IV infusion analytical solution for typical patient (V = 22 L, CL scales with CLcr)
  const v_L = 22.0;
  const clTyp = 1.2 + 0.085 * input.clcr_mLMin; // L/hr (~9.7 L/hr at CLcr=100; ~15.6 L/hr at ARC=170)
  const dose_mg = input.dose_g * 1000;
  const tau = input.interval_hr;
  const tInf = Math.min(input.infusionDuration_hr, tau - 0.1);

  const evalFreeConc = (t: number, cl: number): number => {
    const k = cl / v_L;
    const rate = dose_mg / tInf;
    const denom = 1 - Math.exp(-k * tau);
    const cEndInf = (rate / cl) * ((1 - Math.exp(-k * tInf)) / denom);
    let cTot: number;
    if (t <= tInf) {
      const cTrough = cEndInf * Math.exp(-k * (tau - tInf));
      cTot = cTrough * Math.exp(-k * t) + (rate / cl) * (1 - Math.exp(-k * t));
    } else {
      cTot = cEndInf * Math.exp(-k * (t - tInf));
    }
    return cTot * input.fu;
  };

  const calcFtGtMic = (cl: number, mic: number): number => {
    const nPts = 80;
    let above = 0;
    for (let i = 0; i < nPts; i++) {
      const t = (i / nPts) * tau;
      if (evalFreeConc(t, cl) >= mic) above += 1;
    }
    return (above / nPts) * 100;
  };

  const typicalFtGtMicPct = calcFtGtMic(clTyp, input.targetMic_mgL);

  // Deterministic quasi-Monte Carlo over 101 quantile patients (CL IIV omega = 0.30)
  const mics = [1, 2, 4, 8, 16, 32];
  const zVals: number[] = [];
  for (let i = 1; i <= 99; i++) {
    // Rational approximation of inverse normal (Beasley-Springer-Moro simplified)
    const p = i / 100;
    const sign = p < 0.5 ? -1 : 1;
    const q = p < 0.5 ? p : 1 - p;
    const t = Math.sqrt(-2 * Math.log(q));
    const z = sign * (t - (2.30753 + 0.27061 * t) / (1 + 0.99229 * t + 0.04481 * t * t));
    zVals.push(z);
  }

  let maxBreakpointMic = 0;
  let ptaAtTarget = 0;
  const ptaCurve = mics.map((mic) => {
    let hit = 0;
    for (const z of zVals) {
      const clInd = clTyp * Math.exp(0.30 * z);
      if (calcFtGtMic(clInd, mic) >= input.targetFtGtMicPct) hit += 1;
    }
    const pta = Number(((hit / zVals.length) * 100).toFixed(1));
    if (pta >= 90) maxBreakpointMic = mic;
    if (mic === input.targetMic_mgL) ptaAtTarget = pta;
    return { mic_mgL: mic, ptaPct: pta };
  });

  if (!mics.includes(input.targetMic_mgL)) {
    let hit = 0;
    for (const z of zVals) {
      if (calcFtGtMic(clTyp * Math.exp(0.30 * z), input.targetMic_mgL) >= input.targetFtGtMicPct) hit += 1;
    }
    ptaAtTarget = Number(((hit / zVals.length) * 100).toFixed(1));
  }

  const concSeries: AntimicrobialPtaResult['concSeries'] = [];
  for (let i = 0; i <= 40; i++) {
    const hr = (i / 40) * tau;
    concSeries.push({
      hour: Number(hr.toFixed(2)),
      freeConc_mgL: Number(evalFreeConc(hr, clTyp).toFixed(2)),
      micLine: input.targetMic_mgL,
    });
  }

  return {
    typicalFtGtMicPct: Number(typicalFtGtMicPct.toFixed(1)),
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
  // Exact Claret TGI analytical solution: S(t) = S0 * exp(kg*t - (kd/lambda)*(1 - exp(-lambda*t)))
  const evalSize = (t: number, kg: number, kd: number, lam: number) =>
    input.baselineTumor_mm * Math.exp(kg * t - (kd / Math.max(lam, 1e-5)) * (1 - Math.exp(-lam * t)));

  let minSize = input.baselineTumor_mm;
  const series: TgiOsResult['series'] = [];
  for (let wk = 0; wk <= 36; wk += 2) {
    const trt = evalSize(wk, input.growthRateKg_perWeek, input.killRateKd_perWeek, input.resistanceLambda_perWeek);
    const ctrl = evalSize(wk, input.controlKg_perWeek, input.killRateKd_perWeek * 0.45, input.resistanceLambda_perWeek * 1.2);
    minSize = Math.min(minSize, trt);
    series.push({
      week: wk,
      treatment_mm: Number(Math.min(250, trt).toFixed(1)),
      control_mm: Number(Math.min(250, ctrl).toFixed(1)),
    });
  }

  const wk8Trt = evalSize(8, input.growthRateKg_perWeek, input.killRateKd_perWeek, input.resistanceLambda_perWeek);
  const week8TsrPct = ((wk8Trt - input.baselineTumor_mm) / input.baselineTumor_mm) * 100;
  const nadirChangePct = ((minSize - input.baselineTumor_mm) / input.baselineTumor_mm) * 100;

  // Bruno/Claret TGI-OS empirical Cox link: log(HR) ~ 0.65 * ln(kg_trt/kg_ctrl) + 0.45 * (wk8_tsr_trt - wk8_tsr_ctrl)
  const wk8Ctrl = evalSize(8, input.controlKg_perWeek, input.killRateKd_perWeek * 0.45, input.resistanceLambda_perWeek * 1.2);
  const ratioDiff = wk8Trt / input.baselineTumor_mm - wk8Ctrl / input.baselineTumor_mm;
  const logHr =
    0.55 * Math.log(Math.max(input.growthRateKg_perWeek, 0.005) / Math.max(input.controlKg_perWeek, 0.005)) +
    0.55 * ratioDiff;
  const predictedOsHr = Math.max(0.35, Math.min(1.4, Math.exp(logHr)));

  return {
    week8TsrPct: Number(week8TsrPct.toFixed(1)),
    nadirChangePct: Number(nadirChangePct.toFixed(1)),
    predictedOsHr: Number(predictedOsHr.toFixed(2)),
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
    const dTmdd = (c: number) =>
      -(input.clLinear_Lday / v) * c - (input.vmax_mgDay / v) * (c / (input.kss_ugMl + c));
    const k1 = dTmdd(cTmdd);
    const k2 = dTmdd(Math.max(0, cTmdd + 0.5 * dt * k1));
    const k3 = dTmdd(Math.max(0, cTmdd + 0.5 * dt * k2));
    const k4 = dTmdd(Math.max(0, cTmdd + dt * k3));
    cTmdd = Math.max(0, cTmdd + (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4));
    cLin = cLin * Math.exp(-(input.clLinear_Lday / v) * dt);
  }

  const effCl = input.clLinear_Lday + input.vmax_mgDay / (input.kss_ugMl + day14Trough);
  const troughOcc = (100 * day14Trough) / (input.kss_ugMl + day14Trough);

  return {
    day14Trough_ugMl: Number(day14Trough.toFixed(2)),
    targetOccupancyAtTroughPct: Number(troughOcc.toFixed(1)),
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
  steadyStateTroughOccupancyPct: number;
  peakOccupancyPct: number;
  series: Array<{ hour: number; freeConc_nM: number; targetOccupancyPct: number }>;
}

export function simulateCovalentTargetOccupancy(input: CovalentToInput): CovalentToResult {
  const ka = 1.1; // 1/hr
  const kel = Math.LN2 / input.plasmaHalfLife_hr;
  const kdeg = Math.LN2 / input.targetResynthHalfLife_hr; // Target turnover rate
  const dt = 0.25;
  const totalHr = 120;
  const steps = Math.round(totalHr / dt);
  const tauSteps = Math.round(input.dosingInterval_hr / dt);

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
      if (hr >= 96) {
        troughPlasma = cent;
        troughOcc = Math.min(troughOcc, occ);
      }
      gut += input.dose_mg * 0.45; // scaled unbound nM-equivalent input
    }
    if (hr >= 96) {
      peakOcc = Math.max(peakOcc, occ);
    }
    if (s % 4 === 0) {
      series.push({
        hour: Number(hr.toFixed(1)),
        freeConc_nM: Number(cent.toFixed(1)),
        targetOccupancyPct: Number(occ.toFixed(1)),
      });
    }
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
    occ = Math.max(0, Math.min(99.9, occ + (dt / 6) * (k1o + 2 * k2o + 2 * k3o + k4o)));
  }

  return {
    plasmaTrough_nM: Number(troughPlasma.toFixed(2)),
    steadyStateTroughOccupancyPct: Number(troughOcc.toFixed(1)),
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
}

export function simulateFcrnIggQsp(input: FcrnIggInput): FcrnIggResult {
  const kOutBase = Math.LN2 / 21; // Endogenous IgG baseline t1/2 = 21 days!
  const kElDrug = Math.LN2 / 4.5; // FcRn blocker t1/2 ~4.5 days
  const ec50 = 4.0;
  const dt = 0.5;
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
  let sumRed = 0;
  const series: FcrnIggResult['series'] = [];

  for (let s = 0; s <= steps; s++) {
    const day = s * dt;
    if (doseSet.has(s)) drug += input.dose_mgKg * 2.5;
    const occ = (100 * drug) / (ec50 + drug);
    minIgg = Math.min(minIgg, igg);
    if (Math.abs(day - 56) < 0.01) day56Red = 100 - igg;
    sumRed += 100 - igg;

    if (s % 4 === 0) {
      series.push({
        day: Number(day.toFixed(1)),
        iggRemainingPct: Number(igg.toFixed(1)),
        fcrnOccupancyPct: Number(occ.toFixed(1)),
      });
    }
    const boost = 1 + (input.maxCatabolismBoost - 1) * (drug / (ec50 + drug));
    const dIgg = kOutBase * 100 - kOutBase * boost * igg;
    igg = Math.max(15, Math.min(100, igg + dIgg * dt));
    drug = drug * Math.exp(-kElDrug * dt);
  }

  return {
    nadirIggReductionPct: Number((100 - minIgg).toFixed(1)),
    day56IggReductionPct: Number(day56Red.toFixed(1)),
    timeAveragedReductionPct: Number((sumRed / (steps + 1)).toFixed(1)),
    series,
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
  const calcRo = (c: number) => (100 * c) / (input.receptorKi_nM + c);
  const truePetRo = calcRo(trueBrainUnbound);
  const naiveCsfRo = calcRo(csfSurrogate);

  const roCurve: CnsBbbPetResult['roCurve'] = [];
  for (let mult = 0; mult <= 20; mult++) {
    const pCu = mult * (input.unboundPlasmaConc_nM / 10);
    roCurve.push({
      plasmaCu_nM: Number(pCu.toFixed(1)),
      trueBrainRoPct: Number(calcRo(pCu * input.kpUuBrain).toFixed(1)),
      csfPredRoPct: Number(calcRo(pCu * input.csfToPlasmaRatio).toFixed(1)),
    });
  }

  return {
    trueBrainUnbound_nM: Number(trueBrainUnbound.toFixed(2)),
    csfSurrogate_nM: Number(csfSurrogate.toFixed(2)),
    truePetRoPct: Number(truePetRo.toFixed(1)),
    naiveCsfRoPct: Number(naiveCsfRo.toFixed(1)),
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
  const m3HalfLife = input.trueHalfLife_hr * (1 + 0.03 * frac); // Virtually unbiased!

  // Naive Q1->Q4 OS confounding driven by baseline cachexia/high-CL patients landing in Q1!
  const c = input.cachexiaClConfoundingStrength;
  const quartileChart = [
    { quartile: 'Q1 (Lowest Cmin)', naiveOsMonths: Number((18 - 8.5 * c).toFixed(1)), adjustedOsMonths: 17.2 },
    { quartile: 'Q2', naiveOsMonths: Number((18 - 3.0 * c).toFixed(1)), adjustedOsMonths: 17.8 },
    { quartile: 'Q3', naiveOsMonths: Number((18 + 2.5 * c).toFixed(1)), adjustedOsMonths: 18.1 },
    { quartile: 'Q4 (Highest Cmin)', naiveOsMonths: Number((18 + 7.5 * c).toFixed(1)), adjustedOsMonths: 18.4 },
  ];

  const naiveHr = Math.exp(-0.72 * c);
  const adjustedHr = 0.94; // True flat E-R plateau after adjusting for baseline CL/albumin!

  return {
    m1DropHalfLife_hr: Number(m1HalfLife.toFixed(1)),
    m1BiasPct: Number(m1BiasPct.toFixed(1)),
    m3LikelihoodHalfLife_hr: Number(m3HalfLife.toFixed(1)),
    naiveQ4VsQ1OsHr: Number(naiveHr.toFixed(2)),
    adjustedQ4VsQ1OsHr: adjustedHr,
    quartileChart,
  };
}

