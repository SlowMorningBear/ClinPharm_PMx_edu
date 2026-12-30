// ============================================================================
// 25. Model-Based Meta-Analysis (MBMA) Competitor Benchmarking & Phase 3 PoS
// ============================================================================

export interface MbmaBenchmarkInput {
  candidateDose_mg: number; // e.g., 20 to 200 mg
  candidateEmaxPct: number; // Candidate Emax above placebo (e.g., 64%)
  candidateEd50_mg: number; // Candidate ED50 (e.g., 35 mg)
  socResponsePct: number; // Market leader SOC response at Week 16 (e.g., 68%)
  tppMarginPct: number; // Target Product Profile superiority margin over SOC (e.g., +8%)
  betweenTrialTauPct: number; // Between-trial heterogeneity SD tau (e.g., 4.5%)
  phase3SampleSizePerArm: number; // Phase 3 N per arm (e.g., 150)
}

export interface MbmaBenchmarkResult {
  placeboResponsePct: number;
  predictedCandidatePct: number;
  deltaVsSocPct: number;
  predictiveSdPct: number;
  probBeatSocPct: number;
  probBeatTppPct: number;
  goNoGoDecision: 'STRONG_GO' | 'CONDITIONAL_GO' | 'NO_GO';
  doseCurve: Array<{
    dose_mg: number;
    candidatePct: number;
    socRefPct: number;
    tppTargetPct: number;
  }>;
}

function normalCdf(z: number): number {
  // Abramowitz & Stegun 7.1.26 erf approximation (<1.5e-7 error)
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

export function simulateMbmaBenchmarkPos(input: MbmaBenchmarkInput): MbmaBenchmarkResult {
  const placeboPct = 14.0;
  const hill = 1.25;
  const evalCand = (d: number) =>
    Math.min(
      96,
      placeboPct +
        (input.candidateEmaxPct * Math.pow(d, hill)) /
          (Math.pow(input.candidateEd50_mg, hill) + Math.pow(d, hill))
    );

  const predCand = evalCand(input.candidateDose_mg);
  const deltaVsSoc = predCand - input.socResponsePct;
  const pC = predCand / 100;
  const pS = input.socResponsePct / 100;
  const samplingVarPct2 =
    ((pC * (1 - pC) + pS * (1 - pS)) / Math.max(input.phase3SampleSizePerArm, 20)) * 10000;
  // Predictive SD combines binomial Phase 3 sampling variance + MBMA between-trial heterogeneity tau^2 + model parameter uncertainty (3.0%^2)
  const predSd = Math.sqrt(samplingVarPct2 + input.betweenTrialTauPct ** 2 + 9.0);

  const probBeatSoc = normalCdf(deltaVsSoc / predSd) * 100;
  const probBeatTpp = normalCdf((deltaVsSoc - input.tppMarginPct) / predSd) * 100;

  const goNoGoDecision: MbmaBenchmarkResult['goNoGoDecision'] =
    probBeatTpp >= 60 ? 'STRONG_GO' : probBeatSoc >= 70 ? 'CONDITIONAL_GO' : 'NO_GO';

  const grid = [10, 25, 50, 75, 100, 150, 200, 250];
  const doseCurve = grid.map((d) => ({
    dose_mg: d,
    candidatePct: Number(evalCand(d).toFixed(1)),
    socRefPct: Number(input.socResponsePct.toFixed(1)),
    tppTargetPct: Number((input.socResponsePct + input.tppMarginPct).toFixed(1)),
  }));

  return {
    placeboResponsePct: placeboPct,
    predictedCandidatePct: Number(predCand.toFixed(1)),
    deltaVsSocPct: Number(deltaVsSoc.toFixed(1)),
    predictiveSdPct: Number(predSd.toFixed(2)),
    probBeatSocPct: Number(probBeatSoc.toFixed(1)),
    probBeatTppPct: Number(probBeatTpp.toFixed(1)),
    goNoGoDecision,
    doseCurve,
  };
}

// ============================================================================
// 26. Friberg Semi-Mechanistic 5-Compartment Myelosuppression PK/PD (JCO 2002)
// ============================================================================

export interface FribergMyeloInput {
  dose_mg: number; // e.g., 150 mg
  schedule: 'Q14D' | 'Q21D' | 'Q28D'; // Dosing interval (days)
  baselineAnc: number; // Circ0 (x10^9/L), e.g., 4.2
  mtt_hr: number; // Mean transit time (hours), typical 95-125 hr
  feedbackGamma: number; // Endogenous G-CSF feedback gamma, typical 0.15-0.22
  drugSlope_perUgMl: number; // Linear drug potency slope on Prol
}

export interface FribergMyeloResult {
  nadirAnc: number;
  timeToNadir_days: number;
  daysBelowGrade4: number; // Days with ANC < 0.5 x10^9/L across 2 cycles
  grade4RiskPct: number;
  scheduleSafe: boolean;
  series: Array<{ day: number; anc: number; grade4Line: number; grade3Line: number }>;
}

export function simulateFribergMyelosuppression(input: FribergMyeloInput): FribergMyeloResult {
  // Exact Friberg et al. (JCO 2002) 5-compartment transit chain (hours scale)
  // k_tr = 4 / MTT; dProl/dt = k_tr*Prol*(1 - E_drug)*(Circ0/Circ)^gamma - k_tr*Prol
  const ktr = 4.0 / input.mtt_hr; // 1/hr
  const kelPk = Math.LN2 / 28.0; // 28-hr drug elimination t1/2
  const vPk = 40.0; // L
  const tauHr = input.schedule === 'Q14D' ? 336 : input.schedule === 'Q21D' ? 504 : 672;
  const totalHr = tauHr * 2; // 2 full cycles
  const dt = 1.0; // 1-hour RK4 step (ktr*dt ~ 0.036 << 1, ultra-stable!)

  let conc = 0;
  let prol = input.baselineAnc;
  let t1 = input.baselineAnc;
  let t2 = input.baselineAnc;
  let t3 = input.baselineAnc;
  let circ = input.baselineAnc;

  let nadirAnc = input.baselineAnc;
  let timeToNadirHr = 0;
  let hrsBelowG4 = 0;
  const series: FribergMyeloResult['series'] = [];

  for (let hr = 0; hr <= totalHr; hr += dt) {
    if (hr % tauHr === 0 && hr < totalHr) {
      conc += input.dose_mg / vPk; // ug/mL bolus equivalent
    }
    if (circ < nadirAnc) {
      nadirAnc = circ;
      timeToNadirHr = hr;
    }
    if (circ < 0.5) hrsBelowG4 += dt;
    if (hr % 12 === 0) {
      series.push({
        day: Number((hr / 24).toFixed(1)),
        anc: Number(circ.toFixed(2)),
        grade4Line: 0.5,
        grade3Line: 1.0,
      });
    }

    const deriv = (c: number, p: number, tr1: number, tr2: number, tr3: number, ci: number) => {
      const eDrug = Math.min(0.95, input.drugSlope_perUgMl * c);
      const fb = Math.pow(input.baselineAnc / Math.max(ci, 0.05), input.feedbackGamma);
      return [
        -kelPk * c,
        ktr * p * (1 - eDrug) * fb - ktr * p,
        ktr * (p - tr1),
        ktr * (tr1 - tr2),
        ktr * (tr2 - tr3),
        ktr * (tr3 - ci),
      ] as const;
    };

    const k1 = deriv(conc, prol, t1, t2, t3, circ);
    const k2 = deriv(
      conc + 0.5 * dt * k1[0],
      prol + 0.5 * dt * k1[1],
      t1 + 0.5 * dt * k1[2],
      t2 + 0.5 * dt * k1[3],
      t3 + 0.5 * dt * k1[4],
      circ + 0.5 * dt * k1[5]
    );
    const k3 = deriv(
      conc + 0.5 * dt * k2[0],
      prol + 0.5 * dt * k2[1],
      t1 + 0.5 * dt * k2[2],
      t2 + 0.5 * dt * k2[3],
      t3 + 0.5 * dt * k2[4],
      circ + 0.5 * dt * k2[5]
    );
    const k4 = deriv(
      conc + dt * k3[0],
      prol + dt * k3[1],
      t1 + dt * k3[2],
      t2 + dt * k3[3],
      t3 + dt * k3[4],
      circ + dt * k3[5]
    );

    conc = Math.max(0, conc + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]));
    prol = Math.max(0.02, prol + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]));
    t1 = Math.max(0.02, t1 + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]));
    t2 = Math.max(0.02, t2 + (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]));
    t3 = Math.max(0.02, t3 + (dt / 6) * (k1[4] + 2 * k2[4] + 2 * k3[4] + k4[4]));
    circ = Math.max(0.02, circ + (dt / 6) * (k1[5] + 2 * k2[5] + 2 * k3[5] + k4[5]));
  }

  // Population Grade 4 neutropenia incidence assuming log-normal nadir CV ~45% (sigma_ln = 0.43)
  const zG4 = Math.log(0.5 / Math.max(nadirAnc, 0.05)) / 0.43;
  const grade4RiskPct = normalCdf(zG4) * 100;

  return {
    nadirAnc: Number(nadirAnc.toFixed(2)),
    timeToNadir_days: Number((timeToNadirHr / 24).toFixed(1)),
    daysBelowGrade4: Number((hrsBelowG4 / 24).toFixed(1)),
    grade4RiskPct: Number(grade4RiskPct.toFixed(1)),
    scheduleSafe: grade4RiskPct <= 15 && nadirAnc >= 0.75,
    series,
  };
}

// ============================================================================
// 27. D-Optimal Experimental Design (Exact 3x3 Fisher Information Matrix / PopED)
// ============================================================================

export interface DOptimalFimInput {
  designPreset: 'NAIVE_SPARSE_3PT' | 'D_OPTIMAL_4PT' | 'DENSE_REF_10PT';
  nSubjects: number; // e.g., 24 pediatric/Phase 2 patients
  propResidualCvPct: number; // Proportional residual error CV% (e.g., 18%)
}

export interface DOptimalFimResult {
  samplingTimes_hr: number[];
  clRsePct: number;
  vRsePct: number;
  kaRsePct: number;
  dEfficiencyPct: number;
  identifiablePass: boolean; // All RSE < 20%
  comparisonRows: Array<{
    design: string;
    nSamplesPerSubj: number;
    clRsePct: number;
    vRsePct: number;
    kaRsePct: number;
    dEfficiencyPct: number;
  }>;
}

function invert3x3(m: number[][]): number[][] | null {
  const [a, b, c] = m[0];
  const [d, e, f] = m[1];
  const [g, h, i] = m[2];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-18) return null;
  return [
    [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det],
    [(f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det],
    [(d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det],
  ];
}

function det3x3(m: number[][]): number {
  const [a, b, c] = m[0];
  const [d, e, f] = m[1];
  const [g, h, i] = m[2];
  return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
}

export function evaluateDOptimalFimDesign(input: DOptimalFimInput): DOptimalFimResult {
  // 1-cmt oral PK reference: Dose=100 mg, CL=5 L/h, V=50 L (ke=0.1/h, t1/2=6.93h), Ka=1.0/h
  const dose = 100;
  const cl = 5.0;
  const v = 50.0;
  const ka = 1.0;
  const sigmaRel = input.propResidualCvPct / 100;

  const concFn = (t: number, clVal: number, vVal: number, kaVal: number) => {
    const ke = clVal / vVal;
    return ((dose * kaVal) / (vVal * (kaVal - ke))) * (Math.exp(-ke * t) - Math.exp(-kaVal * t));
  };

  const evalSchedule = (times: number[]) => {
    // FIM = N * sum_k (1 / var_k) * J_k * J_k^T using central finite differences on [CL, V, Ka]
    const fim = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    const eps = 1e-4;
    for (const t of times) {
      const c0 = Math.max(concFn(t, cl, v, ka), 1e-4);
      const varK = (sigmaRel * c0) ** 2 + 0.002 ** 2; // prop + tiny additive floor
      const dCl = (concFn(t, cl * (1 + eps), v, ka) - concFn(t, cl * (1 - eps), v, ka)) / (2 * cl * eps);
      const dV = (concFn(t, cl, v * (1 + eps), ka) - concFn(t, cl, v * (1 - eps), ka)) / (2 * v * eps);
      const dKa = (concFn(t, cl, v, ka * (1 + eps)) - concFn(t, cl, v, ka * (1 - eps))) / (2 * ka * eps);
      const j = [dCl, dV, dKa];
      for (let r = 0; r < 3; r++) {
        for (let col = 0; col < 3; col++) {
          fim[r][col] += (input.nSubjects / varK) * j[r] * j[col];
        }
      }
    }
    const det = Math.max(det3x3(fim), 0);
    const inv = invert3x3(fim);
    const clRse = inv && inv[0][0] > 0 ? (Math.sqrt(inv[0][0]) / cl) * 100 : 99.9;
    const vRse = inv && inv[1][1] > 0 ? (Math.sqrt(inv[1][1]) / v) * 100 : 99.9;
    const kaRse = inv && inv[2][2] > 0 ? (Math.sqrt(inv[2][2]) / ka) * 100 : 99.9;
    return {
      det,
      clRsePct: Number(Math.min(99.9, clRse).toFixed(1)),
      vRsePct: Number(Math.min(99.9, vRse).toFixed(1)),
      kaRsePct: Number(Math.min(99.9, kaRse).toFixed(1)),
    };
  };

  // Naive schedule misses early absorption (Ka unidentifiable!) and late elimination
  const schedules = {
    NAIVE_SPARSE_3PT: [2.0, 4.0, 6.0],
    D_OPTIMAL_4PT: [0.5, 2.5, 8.0, 24.0],
    DENSE_REF_10PT: [0.25, 0.5, 1.0, 2.0, 3.0, 4.0, 6.0, 8.0, 12.0, 24.0],
  };

  const denseRes = evalSchedule(schedules.DENSE_REF_10PT);
  const naiveRes = evalSchedule(schedules.NAIVE_SPARSE_3PT);
  const dOptRes = evalSchedule(schedules.D_OPTIMAL_4PT);

  const calcEff = (detVal: number) =>
    denseRes.det > 0 ? Number((Math.pow(detVal / denseRes.det, 1 / 3) * 100).toFixed(1)) : 0;

  const chosen =
    input.designPreset === 'NAIVE_SPARSE_3PT'
      ? { times: schedules.NAIVE_SPARSE_3PT, res: naiveRes }
      : input.designPreset === 'D_OPTIMAL_4PT'
      ? { times: schedules.D_OPTIMAL_4PT, res: dOptRes }
      : { times: schedules.DENSE_REF_10PT, res: denseRes };

  return {
    samplingTimes_hr: chosen.times,
    clRsePct: chosen.res.clRsePct,
    vRsePct: chosen.res.vRsePct,
    kaRsePct: chosen.res.kaRsePct,
    dEfficiencyPct: calcEff(chosen.res.det),
    identifiablePass: chosen.res.clRsePct < 20 && chosen.res.vRsePct < 20 && chosen.res.kaRsePct < 20,
    comparisonRows: [
      {
        design: 'Naive 3-Pt (2, 4, 6 h)',
        nSamplesPerSubj: 3,
        clRsePct: naiveRes.clRsePct,
        vRsePct: naiveRes.vRsePct,
        kaRsePct: naiveRes.kaRsePct,
        dEfficiencyPct: calcEff(naiveRes.det),
      },
      {
        design: 'D-Optimal 4-Pt (0.5, 2.5, 8, 24 h)',
        nSamplesPerSubj: 4,
        clRsePct: dOptRes.clRsePct,
        vRsePct: dOptRes.vRsePct,
        kaRsePct: dOptRes.kaRsePct,
        dEfficiencyPct: calcEff(dOptRes.det),
      },
      {
        design: 'Dense Ref 10-Pt (0.25–24 h)',
        nSamplesPerSubj: 10,
        clRsePct: denseRes.clRsePct,
        vRsePct: denseRes.vRsePct,
        kaRsePct: denseRes.kaRsePct,
        dEfficiencyPct: 100.0,
      },
    ],
  };
}

// ============================================================================
// 28. Disease Progression (Symptomatic vs Disease-Modifying) & RTTE Hazard
// ============================================================================

export interface DiseaseProgRtteInput {
  mechanism: 'SYMPTOMATIC_OFFSET' | 'DISEASE_MODIFYING_SLOPE';
  naturalSlopePerYear: number; // e.g., +1.6 CDR-SB points/year
  drugEffectPct: number; // e.g., 30% slope slowing (or 0.65 pt symptomatic offset)
  delayedStartSwitchMonth: number; // Placebo switches to active at Month 12!
  baselineAnnualEventRate: number; // RTTE baseline rate (e.g., 12 bleeds/migraines per yr)
}

export interface DiseaseProgRtteResult {
  month12Delta: number; // Active vs Placebo separation at Month 12
  month24DelayedStartDelta: number; // Separation remaining at Month 24 AFTER switch!
  trueDiseaseModificationProven: boolean;
  activeAnnualEventRate: number;
  rtteHazardRatio: number;
  series: Array<{ month: number; activeScore: number; delayedStartScore: number; purePlaceboScore: number }>;
}

export function simulateDiseaseProgAndRtte(input: DiseaseProgRtteInput): DiseaseProgRtteResult {
  const s0 = 3.2; // Baseline CDR-SB
  const alphaPerMo = input.naturalSlopePerYear / 12;
  const switchMo = input.delayedStartSwitchMonth;
  const fracSlow = input.drugEffectPct / 100;
  const sympOffset = (input.drugEffectPct / 30) * 0.55; // Matched at M12!
  const kOn = 0.55; // 1/month onset for symptomatic effect

  const series: DiseaseProgRtteResult['series'] = [];
  let m12Delta = 0;
  let m24Delta = 0;

  for (let mo = 0; mo <= 24; mo += 2) {
    const purePbo = s0 + alphaPerMo * mo;
    let act: number;
    let del: number;
    if (input.mechanism === 'DISEASE_MODIFYING_SLOPE') {
      act = s0 + alphaPerMo * (1 - fracSlow) * mo;
      del =
        mo <= switchMo
          ? purePbo
          : s0 + alphaPerMo * switchMo + alphaPerMo * (1 - fracSlow) * (mo - switchMo);
    } else {
      act = purePbo - sympOffset * (1 - Math.exp(-kOn * mo));
      del =
        mo <= switchMo
          ? purePbo
          : purePbo - sympOffset * (1 - Math.exp(-kOn * (mo - switchMo)));
    }
    if (mo === 12) m12Delta = del - act;
    if (mo === 24) m24Delta = del - act;
    series.push({
      month: mo,
      activeScore: Number(act.toFixed(2)),
      delayedStartScore: Number(del.toFixed(2)),
      purePlaceboScore: Number(purePbo.toFixed(2)),
    });
  }

  // RTTE proportional hazard reduction (e.g., emicizumab / CGRP mAb)
  const rtteHr = Math.max(0.08, 1 - fracSlow * 1.45);
  const activeAnnualRate = input.baselineAnnualEventRate * rtteHr;

  return {
    month12Delta: Number(m12Delta.toFixed(2)),
    month24DelayedStartDelta: Number(m24Delta.toFixed(2)),
    trueDiseaseModificationProven: m24Delta >= 0.25,
    activeAnnualEventRate: Number(activeAnnualRate.toFixed(2)),
    rtteHazardRatio: Number(rtteHr.toFixed(2)),
    series,
  };
}

// ============================================================================
// 29. Interactive PopPK Structural Diagnostics, $MIX Subpop & SCM vs FFEM
// ============================================================================

export interface PopPkGofInput {
  structuralModel: 'ONE_CMT' | 'TWO_CMT';
  absorptionModel: 'FIRST_ORDER' | 'ALAG_TRANSIT';
  residualModel: 'ADDITIVE' | 'PROPORTIONAL_COMBINED';
  subpopModel: 'UNIMODAL' | 'MIXTURE_PM';
}

export const BASE_POPPK_GOF: PopPkGofInput = {
  structuralModel: 'ONE_CMT',
  absorptionModel: 'FIRST_ORDER',
  residualModel: 'ADDITIVE',
  subpopModel: 'UNIMODAL',
};

export interface PopPkGofResult {
  ofv: number;
  baseOfv: number;
  deltaOfvVsBase: number;
  aic: number;
  conditionNumber: number;
  cwresSmileBias: number; // Terminal 24h minus Mid 6h mean CWRES (>0.8 = 1-cmt misspecification smile!)
  iwresFunnelRatio: number; // High-IPRED / Low-IPRED |IWRES| SD ratio (>2.0 = additive heteroscedasticity!)
  etaBimodalDetected: boolean;
  allDiagnosticsClean: boolean;
  cwresVsTime: Array<{ time_hr: number; cwres: number; ipred: number; absIwres: number }>;
  etaClHistogram: Array<{ bin: string; count: number }>;
  ffemForestRows: Array<{
    covariate: string;
    gmr: number;
    ciLow: number;
    ciHigh: number;
    pValue: string;
    clinicallyRelevant: boolean;
  }>;
}

export function evaluatePopPkGofDiagnostics(input: PopPkGofInput): PopPkGofResult {
  // Deterministic seeded hidden truth: 2-CMT oral drug + ALAG=0.8h + prop CV=12% + 15% CYP2D6 PM ($MIX)
  const times = [0.5, 1.0, 2.5, 6.0, 12.0, 24.0];
  let seed = 20260901;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const randn = () => {
    const u1 = Math.max(rand(), 1e-12);
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * rand());
  };

  // True 2-CMT bi-exponential oral curve (Dose=100 mg, ALAG=0.8h, Ka=1.4/h, alpha=0.38/h, beta=0.055/h)
  const trueConc = (t: number, clMult: number) => {
    const te = Math.max(0, t - 0.8);
    if (te <= 0) return 0.25;
    const ka = 1.4;
    const a = 0.38 * Math.pow(clMult, 0.45);
    const b = 0.055 * clMult;
    const c1 = 2.4 * (ka / (ka - a)) * (Math.exp(-a * te) - Math.exp(-ka * te));
    const c2 = 0.85 * (ka / (ka - b)) * (Math.exp(-b * te) - Math.exp(-ka * te));
    return Math.max(0.2, (c1 + c2) * 100);
  };

  const predConc = (model: PopPkGofInput, t: number, clMult: number) => {
    const te = model.absorptionModel === 'ALAG_TRANSIT' ? Math.max(0, t - 0.8) : t;
    if (te <= 0) return 0.25;
    if (model.structuralModel === 'TWO_CMT') {
      const ka = 1.4;
      const a = 0.38 * Math.pow(clMult, 0.45);
      const b = 0.055 * clMult;
      const c1 = 2.4 * (ka / (ka - a)) * (Math.exp(-a * te) - Math.exp(-ka * te));
      const c2 = 0.85 * (ka / (ka - b)) * (Math.exp(-b * te) - Math.exp(-ka * te));
      return Math.max(0.2, (c1 + c2) * 100);
    }
    // 1-CMT approximation: under-predicts early peak & 24h tail while over-predicting 6h midpoint ("smile curve")!
    const ka1 = 1.15;
    const k1 = 0.145 * clMult;
    return Math.max(0.2, 2.95 * (ka1 / (ka1 - k1)) * (Math.exp(-k1 * te) - Math.exp(-ka1 * te)) * 100);
  };

  // Conditional Gaussian score, omitting the common log(2π) term. Both
  // specifications see exactly the same generated observation, including its floor.
  const score = (model: PopPkGofInput, t: number, clMult: number, dv: number) => {
    const ipred = predConc(model, t, clMult);
    const sdRes = model.residualModel === 'PROPORTIONAL_COMBINED'
      ? Math.sqrt((0.12 * ipred) ** 2 + 0.5 ** 2)
      : 18.0;
    const iwres = (dv - ipred) / sdRes;
    return { ipred, sdRes, iwres, contribution: Math.log(sdRes * sdRes) + iwres * iwres };
  };

  const nSubj = 40;
  let ofv = 0;
  let baseOfv = 0;
  const cwresMid: number[] = [];
  const cwresTail: number[] = [];
  const iwresLow: number[] = [];
  const iwresHigh: number[] = [];
  const scatter: PopPkGofResult['cwresVsTime'] = [];
  const etaSamples: number[] = [];

  for (let s = 0; s < nSubj; s++) {
    const isPm = s < 6; // 15% CYP2D6 Poor Metabolizer subpopulation!
    const baseEta = randn() * 0.20;
    const trueClMult = (isPm ? 0.36 : 1.0) * Math.exp(baseEta);
    const individual = (model: PopPkGofInput) => {
      if (model.subpopModel === 'MIXTURE_PM') return { eta: baseEta, clMult: trueClMult };
      const eta = isPm ? Math.log(0.36) + baseEta : baseEta + 0.08;
      return { eta, clMult: Math.exp(eta * 0.82) };
    };
    const current = individual(input);
    const baseline = individual(BASE_POPPK_GOF);
    etaSamples.push(current.eta);

    for (const t of times) {
      const yTrue = trueConc(t, trueClMult);
      const trueSd = Math.sqrt((0.12 * yTrue) ** 2 + 0.5 ** 2);
      const dv = Math.max(0.15, yTrue + randn() * trueSd);
      const { ipred, sdRes, iwres, contribution } = score(input, t, current.clMult, dv);
      const predPop = predConc(input, t, input.subpopModel === 'MIXTURE_PM' && isPm ? 0.36 : 1.0);
      const cwres = (dv - predPop) / Math.sqrt(sdRes ** 2 + (0.22 * predPop) ** 2);
      ofv += contribution;
      baseOfv += score(BASE_POPPK_GOF, t, baseline.clMult, dv).contribution;

      if (t === 6.0) cwresMid.push(cwres);
      if (t === 24.0) cwresTail.push(cwres);
      if (ipred < 45) iwresLow.push(Math.abs(iwres));
      if (ipred > 110) iwresHigh.push(Math.abs(iwres));

      if (s < 12) {
        scatter.push({
          time_hr: t,
          cwres: Number(Math.max(-4.5, Math.min(4.5, cwres)).toFixed(2)),
          ipred: Number(ipred.toFixed(1)),
          absIwres: Number(Math.min(4.5, Math.abs(iwres)).toFixed(2)),
        });
      }
    }
  }

  // Parameter counts and condition number are teaching heuristics.
  const nParams =
    3 +
    (input.structuralModel === 'TWO_CMT' ? 2 : 0) +
    (input.absorptionModel === 'ALAG_TRANSIT' ? 1 : 0) +
    (input.residualModel === 'PROPORTIONAL_COMBINED' ? 1 : 0) +
    (input.subpopModel === 'MIXTURE_PM' ? 2 : 0);
  const aic = ofv + 2 * nParams;
  const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / Math.max(arr.length, 1);
  const cwresSmileBias = Number((mean(cwresTail) - mean(cwresMid)).toFixed(2));
  const iwresFunnelRatio = Number((mean(iwresHigh) / Math.max(mean(iwresLow), 0.12)).toFixed(2));
  const etaBimodalDetected = input.subpopModel === 'UNIMODAL';
  const conditionNumber = Math.round(
    24 +
      nParams * 11 +
      (input.structuralModel === 'ONE_CMT' ? 45 : 0) +
      (input.subpopModel === 'UNIMODAL' ? 35 : 0)
  );

  // Build eta_CL histogram across 8 bins [-1.4, +0.6]
  const binEdges = [-1.4, -1.15, -0.9, -0.65, -0.4, -0.15, 0.1, 0.35, 0.65];
  const etaClHistogram = binEdges.slice(0, -1).map((lo, idx) => {
    const hi = binEdges[idx + 1];
    const cnt = etaSamples.filter((v) => v >= lo && v < hi).length;
    return { bin: `${lo.toFixed(1)}`, count: cnt };
  });

  const allDiagnosticsClean =
    input.structuralModel === 'TWO_CMT' &&
    input.absorptionModel === 'ALAG_TRANSIT' &&
    input.residualModel === 'PROPORTIONAL_COMBINED' &&
    input.subpopModel === 'MIXTURE_PM';

  // Fixed illustrative rows, independent of the GOF simulation above.
  const ffemForestRows = [
    { covariate: 'CYP2D6 PM ($MIX Subpop)', gmr: 2.78, ciLow: 2.38, ciHigh: 3.24, pValue: '<0.0001', clinicallyRelevant: true },
    { covariate: 'Body Weight 50 kg (vs 75 kg)', gmr: 1.34, ciLow: 1.24, ciHigh: 1.45, pValue: '<0.0001', clinicallyRelevant: true },
    { covariate: 'Body Weight 105 kg (vs 75 kg)', gmr: 0.77, ciLow: 0.71, ciHigh: 0.84, pValue: '<0.0001', clinicallyRelevant: true },
    { covariate: 'Mild Renal Impairment (eGFR 65)', gmr: 1.09, ciLow: 1.04, ciHigh: 1.15, pValue: '0.0004 (Sig!)', clinicallyRelevant: false },
    { covariate: 'Age 75 yr (vs 55 yr)', gmr: 1.07, ciLow: 1.01, ciHigh: 1.13, pValue: '0.018', clinicallyRelevant: false },
    { covariate: 'Female Sex (vs Male)', gmr: 1.05, ciLow: 0.99, ciHigh: 1.11, pValue: '0.11', clinicallyRelevant: false },
  ];

  return {
    ofv: Number(ofv.toFixed(1)),
    baseOfv: Number(baseOfv.toFixed(1)),
    deltaOfvVsBase: Number((ofv - baseOfv).toFixed(1)),
    aic: Number(aic.toFixed(1)),
    conditionNumber,
    cwresSmileBias,
    iwresFunnelRatio,
    etaBimodalDetected,
    allDiagnosticsClean,
    cwresVsTime: scatter,
    etaClHistogram,
    ffemForestRows,
  };
}

// ============================================================================
// 30. Whole-Body Hepatic-Gut PBPK + CYP3A4 TDI & Auto-Induction ODE Engine
// ============================================================================

export interface PbpkTdiIndInput {
  inhibitorConc_uM: number; // Unbound portal/hepatic perpetrator I_u (uM)
  kinact_perHr: number; // Max mechanism-based inactivation rate (1/hr)
  ki_uM: number; // TDI inactivation Ki (uM)
  emaxInduction: number; // Max fold CYP3A4 mRNA induction (0 to 12)
  ec50Ind_uM: number; // Induction EC50 (uM)
  cyp3a4HalfLife_hr: number; // Hepatic CYP3A4 turnover t1/2,deg (default 36 hr)
  victimFmCyp3a4: number; // Victim hepatic fm,CYP3A4 (0.30 - 0.95)
  victimFgBaseline: number; // Victim baseline gut availability Fg,0 (0.30 - 0.95)
}

export interface PbpkTdiIndResult {
  day14Aucr: number;
  day14ActiveHepaticCypPct: number;
  day14ActiveGutCypPct: number;
  washoutDay3Aucr: number; // Day 17 (72h post-stop): exposes lingering TDI!
  daysTo80PctRecovery: number;
  netRegime: 'STRONG_INHIBITION' | 'MODERATE_INHIBITION' | 'NET_NEUTRAL' | 'NET_INDUCTION';
  series: Array<{
    day: number;
    hepaticCypPct: number;
    gutCypPct: number;
    victimAucr: number;
  }>;
}

export function simulatePbpkTdiAutoInduction(input: PbpkTdiIndInput): PbpkTdiIndResult {
  const kdegH = Math.LN2 / input.cyp3a4HalfLife_hr;
  const kdegG = Math.LN2 / 24.0; // Gut enterocyte CYP3A4 turns over faster (~24 hr)
  const dt = 1.0; // 1-hr RK4 step
  const dosingEndHr = 14 * 24; // Days 0-14 perpetrator dosing
  const totalHr = 24 * 24; // Days 14-24 washout

  let eH = 1.0; // Normalized active hepatic CYP3A4 (1.0 = 100% baseline)
  let eG = 1.0; // Normalized active gut CYP3A4
  let day14Aucr = 1.0;
  let day14HepPct = 100.0;
  let day14GutPct = 100.0;
  let washoutDay3Aucr = 1.0;
  let recoveryHr: number | null = null;
  const series: PbpkTdiIndResult['series'] = [];

  const calcAucr = (hepE: number, gutE: number) => {
    const clRatio = Math.max(0.04, 1 - input.victimFmCyp3a4 + input.victimFmCyp3a4 * hepE);
    const fgNow = 1 / (1 + ((1 - input.victimFgBaseline) / input.victimFgBaseline) * gutE);
    return (fgNow / input.victimFgBaseline) / clRatio;
  };

  for (let hr = 0; hr <= totalHr; hr += dt) {
    const active = hr < dosingEndHr;
    const iH = active ? input.inhibitorConc_uM : 0;
    const iG = active ? input.inhibitorConc_uM * 4.0 : 0;
    const aucr = calcAucr(eH, eG);

    if (hr === dosingEndHr) {
      day14Aucr = aucr;
      day14HepPct = eH * 100;
      day14GutPct = eG * 100;
    }
    if (hr === dosingEndHr + 72) {
      washoutDay3Aucr = aucr;
    }
    if (hr > dosingEndHr && recoveryHr === null && eH >= 0.8 && eH <= 1.25) {
      recoveryHr = hr - dosingEndHr;
    }
    if (hr % 12 === 0) {
      series.push({
        day: Number((hr / 24).toFixed(1)),
        hepaticCypPct: Number((eH * 100).toFixed(1)),
        gutCypPct: Number((eG * 100).toFixed(1)),
        victimAucr: Number(aucr.toFixed(2)),
      });
    }

    const derivE = (e: number, kdeg: number, conc: number) => {
      const indTerm =
        conc > 0 && input.emaxInduction > 0
          ? (input.emaxInduction * conc) / (input.ec50Ind_uM + conc)
          : 0;
      const tdiTerm =
        conc > 0 && input.kinact_perHr > 0 ? (input.kinact_perHr * conc) / (input.ki_uM + conc) : 0;
      return kdeg * (1 + indTerm) - (kdeg + tdiTerm) * e;
    };

    const rk4Step = (e: number, kdeg: number, conc: number) => {
      const k1 = derivE(e, kdeg, conc);
      const k2 = derivE(e + 0.5 * dt * k1, kdeg, conc);
      const k3 = derivE(e + 0.5 * dt * k2, kdeg, conc);
      const k4 = derivE(e + dt * k3, kdeg, conc);
      return Math.max(0.01, e + (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4));
    };

    eH = rk4Step(eH, kdegH, iH);
    eG = rk4Step(eG, kdegG, iG);
  }

  const netRegime: PbpkTdiIndResult['netRegime'] =
    day14Aucr >= 5.0
      ? 'STRONG_INHIBITION'
      : day14Aucr >= 2.0
      ? 'MODERATE_INHIBITION'
      : day14Aucr <= 0.5
      ? 'NET_INDUCTION'
      : 'NET_NEUTRAL';

  return {
    day14Aucr: Number(day14Aucr.toFixed(2)),
    day14ActiveHepaticCypPct: Number(day14HepPct.toFixed(1)),
    day14ActiveGutCypPct: Number(day14GutPct.toFixed(1)),
    washoutDay3Aucr: Number(washoutDay3Aucr.toFixed(2)),
    daysTo80PctRecovery: Number(((recoveryHr ?? 240) / 24).toFixed(1)),
    netRegime,
    series,
  };
}

// ============================================================================
// 31. Joint Longitudinal Biomarker–Survival Model & Immortal Time Bias
// ============================================================================

export interface JointBiomarkerOsInput {
  baselineMProtein_gL: number; // e.g., 35 g/L serum M-protein
  drugKillRate_perMo: number; // e.g., 0.55 /mo
  resistanceRate_perMo: number; // e.g., 0.08 /mo
  regrowthRate_perMo: number; // e.g., 0.14 /mo
  hazardAlphaLink: number; // Log-hazard slope per g/L M-protein (e.g., 0.032)
  landmarkMonth: number; // Naive responder classification window (3 or 6 mo)
}

export interface JointBiomarkerOsResult {
  nadirMProtein_gL: number;
  month24OsPct: number;
  medianOsMonths: number;
  jointUnbiasedHr: number;
  naiveImmortalBiasHr: number;
  immortalBiasInflationPct: number;
  series: Array<{ month: number; mProtein_gL: number; jointOsPct: number; controlOsPct: number }>;
}

export function simulateJointBiomarkerSurvival(input: JointBiomarkerOsInput): JointBiomarkerOsResult {
  const h0 = 0.012; // Baseline monthly hazard
  const dt = 0.25; // Quarter-month numerical integration over 36 months
  const totalMo = 36;
  const steps = Math.round(totalMo / dt);

  const evalM = (t: number, kill: number) =>
    Math.min(
      120,
      input.baselineMProtein_gL *
        Math.exp(
          input.regrowthRate_perMo * t -
            (kill / Math.max(input.resistanceRate_perMo, 0.005)) *
              (1 - Math.exp(-input.resistanceRate_perMo * t))
        )
    );

  let cumHazTrt = 0;
  let cumHazCtrl = 0;
  let nadirM = input.baselineMProtein_gL;
  let medianOs = 36.0;
  let medianFound = false;
  let month24Os = 100.0;
  const series: JointBiomarkerOsResult['series'] = [];

  for (let s = 0; s <= steps; s++) {
    const mo = s * dt;
    const mTrt = evalM(mo, input.drugKillRate_perMo);
    const mCtrl = evalM(mo, input.drugKillRate_perMo * 0.45);
    nadirM = Math.min(nadirM, mTrt);

    const sTrt = Math.exp(-cumHazTrt) * 100;
    const sCtrl = Math.exp(-cumHazCtrl) * 100;
    if (!medianFound && sTrt <= 50) {
      medianOs = mo;
      medianFound = true;
    }
    if (Math.abs(mo - 24) < 0.01) month24Os = sTrt;
    if (s % 8 === 0) {
      series.push({
        month: Number(mo.toFixed(0)),
        mProtein_gL: Number(mTrt.toFixed(1)),
        jointOsPct: Number(sTrt.toFixed(1)),
        controlOsPct: Number(sCtrl.toFixed(1)),
      });
    }
    const hTrt = h0 * Math.exp(input.hazardAlphaLink * mTrt);
    const hCtrl = h0 * Math.exp(input.hazardAlphaLink * mCtrl);
    cumHazTrt += hTrt * dt;
    cumHazCtrl += hCtrl * dt;
  }

  const jointUnbiasedHr = Math.max(0.25, Math.min(1.2, cumHazTrt / Math.max(cumHazCtrl, 1e-4)));
  // Naive responder vs non-responder analysis without landmark/joint modeling grants "immortal time" to responders!
  const immortalDiscount = Math.exp(-0.075 * input.landmarkMonth);
  const naiveImmortalBiasHr = Math.max(0.15, jointUnbiasedHr * immortalDiscount);
  const immortalBiasInflationPct = ((jointUnbiasedHr - naiveImmortalBiasHr) / jointUnbiasedHr) * 100;

  return {
    nadirMProtein_gL: Number(nadirM.toFixed(1)),
    month24OsPct: Number(month24Os.toFixed(1)),
    medianOsMonths: Number(medianOs.toFixed(1)),
    jointUnbiasedHr: Number(jointUnbiasedHr.toFixed(2)),
    naiveImmortalBiasHr: Number(naiveImmortalBiasHr.toFixed(2)),
    immortalBiasInflationPct: Number(immortalBiasInflationPct.toFixed(1)),
    series,
  };
}

// ============================================================================
// 32. FDA GDUFA Locally Acting Dermal PBPK & IVPT Virtual Bioequivalence (VBE)
// ============================================================================

export interface LocalPbbmIvptInput {
  testViscosityRatio: number; // Q3 viscosity ratio Test/RLD (0.5 - 2.0)
  testSolubilityRatio: number; // Thermodynamic activity ratio Test/RLD (0.7 - 1.4)
  stratumCorneumKp_cmHr: number; // Permeability Kp (0.0005 - 0.005 cm/hr)
  ivptInterDonorCvPct: number; // Excised human skin inter-donor CV% (20 - 55%)
  nDonorsPerArm: number; // Virtual IVPT matched donors (12 - 48)
}

export interface LocalPbbmIvptResult {
  jmaxGmr: number;
  aucDermisGmr: number;
  aucCiLow: number;
  aucCiHigh: number;
  vbePass: boolean;
  vbeVerdictZh: string;
  fluxCurve: Array<{ hour: number; rldFlux_ngCm2Hr: number; testFlux_ngCm2Hr: number }>;
}

export function simulateLocalPbbmIvptVbe(input: LocalPbbmIvptInput): LocalPbbmIvptResult {
  // Fickian dermal permeation: higher Q3 viscosity impedes release diffusivity (∝ visc^-0.32),
  // while higher thermodynamic activity raises driving force (∝ sol^0.85)
  const diffFactor = Math.pow(input.testViscosityRatio, -0.32);
  const thermoFactor = Math.pow(input.testSolubilityRatio, 0.85);
  const jmaxGmr = diffFactor * thermoFactor;
  // Dermis cumulative AUC slightly buffers viscosity lag via sustained depot
  const aucDermisGmr = Math.pow(input.testViscosityRatio, -0.26) * thermoFactor;

  const sigmaLog = Math.sqrt(Math.log(1 + (input.ivptInterDonorCvPct / 100) ** 2));
  // Paired matched-donor IVPT design reduces inter-donor variance by ~45% correlation!
  const sePaired = Math.sqrt((1 - 0.45) * (2 / Math.max(input.nDonorsPerArm, 6))) * sigmaLog;
  const z95 = 1.6448536269514722;
  const aucCiLow = aucDermisGmr * Math.exp(-z95 * sePaired);
  const aucCiHigh = aucDermisGmr * Math.exp(z95 * sePaired);
  const vbePass = aucCiLow >= 0.80 && aucCiHigh <= 1.25 && jmaxGmr >= 0.82 && jmaxGmr <= 1.22;

  const fluxCurve: LocalPbbmIvptResult['fluxCurve'] = [];
  const scaleFlux = input.stratumCorneumKp_cmHr * 45000; // ng/cm^2/hr scaling
  for (let hr = 0; hr <= 48; hr += 3) {
    // Classic finite-dose IVPT flux profile: lag rise -> peak ~12-16h -> vehicle depletion tail
    const shapeRld = (hr / 14) * Math.exp(1 - hr / 14);
    const tPeakTest = 14 * Math.pow(input.testViscosityRatio, 0.2);
    const shapeTest = (hr / tPeakTest) * Math.exp(1 - hr / tPeakTest);
    fluxCurve.push({
      hour: hr,
      rldFlux_ngCm2Hr: Number((scaleFlux * shapeRld).toFixed(1)),
      testFlux_ngCm2Hr: Number((scaleFlux * jmaxGmr * shapeTest).toFixed(1)),
    });
  }

  const vbeVerdictZh = vbePass
    ? '✅ 局部真皮层 PBPK + 配对 IVPT 虚拟生物等效（VBE）90% CI 严守 [0.80, 1.25]：符合 FDA GDUFA 免除大型临床终点 BE 试验标准！'
    : aucDermisGmr < 0.85 || aucDermisGmr > 1.18
    ? '🚨 Q3 制剂微观结构（黏度/热力学活度）偏离参比制剂（RLD）导致真皮层暴露点估计失配，必须重新优化配方！'
    : '⚠️ 点估计接近等效但离体人皮供体间变异（CV%）过高导致 90% CI 越界，需扩增配对供体数 N 或采用 RSABE！';

  return {
    jmaxGmr: Number(jmaxGmr.toFixed(3)),
    aucDermisGmr: Number(aucDermisGmr.toFixed(3)),
    aucCiLow: Number(aucCiLow.toFixed(3)),
    aucCiHigh: Number(aucCiHigh.toFixed(3)),
    vbePass,
    vbeVerdictZh,
    fluxCurve,
  };
}

