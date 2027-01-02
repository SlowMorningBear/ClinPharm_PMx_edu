import { sourceText } from './displayText';
import { roundAtCutoff, roundPreservingSide, snapToCutoff } from './displayPrecision';

// ============================================================================
// 33. Phase 2 MCP-Mod Dose-Finding (Bretz et al. 2005; FDA Fit-for-Purpose 2016)
// ============================================================================

export type McpTrueShape = 'EMAX' | 'SIGMOID_EMAX' | 'QUADRATIC_UMBRELLA' | 'LINEAR';

export interface McpModInput {
  trueShape: McpTrueShape;
  emaxEffect: number; // True maximum efficacy effect (6 - 30)
  ed50_mg: number; // True ED50 in mg (10 - 150)
  nPerArm: number; // Sample size per dose arm across [0, 10, 30, 100, 300] mg (25 - 120)
  residualSd: number; // Endpoint standard deviation (12 - 35)
  targetDelta: number; // Clinically relevant delta for MED (6 - 20)
}

export interface McpModResult {
  maxMcpTStat: number;
  contrastReference: number;
  maxPairwiseTStat: number;
  pairwiseReference: number;
  reachesReference: boolean;
  winningCandidate: string;
  estimatedMed_mg: number | null;
  candidateStats: Array<{ name: string; tStat: number; weightPct: number; reachesReference: boolean }>;
  doseCurve: Array<{ dose_mg: number; trueResponse: number; modelAvgPred: number; targetLine: number }>;
  verdictZh: string;
}

export function evaluateMcpModDoseFinding(input: McpModInput, t = sourceText): McpModResult {
  const doses = [0, 10, 30, 100, 300];
  const evalTrue = (d: number): number => {
    if (d <= 0) return 0;
    if (input.trueShape === 'EMAX') {
      return (input.emaxEffect * d) / (input.ed50_mg + d);
    }
    if (input.trueShape === 'SIGMOID_EMAX') {
      const h = 2.5;
      return (input.emaxEffect * Math.pow(d, h)) / (Math.pow(input.ed50_mg, h) + Math.pow(d, h));
    }
    if (input.trueShape === 'QUADRATIC_UMBRELLA') {
      const x = d / 150;
      return input.emaxEffect * Math.max(0, (x - 0.55 * x * x) * 2.2);
    }
    return input.emaxEffect * (d / 300);
  };

  const mu = doses.map(evalTrue);

  // Prespecified 4 MCP-Mod candidate shapes (Bretz et al. 2005 standardized contrasts: sum(c)=0, sum(c^2)=1)
  const candidates: Array<{ name: string; shapeFn: (d: number) => number }> = [
    { name: 'Emax (ED50=30)', shapeFn: (d) => d / (30 + d) },
    { name: 'SigEmax (ED50=60, h=3)', shapeFn: (d) => Math.pow(d, 3) / (Math.pow(60, 3) + Math.pow(d, 3)) },
    { name: 'Quadratic (Umbrella)', shapeFn: (d) => Math.max(0, d / 150 - 0.52 * Math.pow(d / 150, 2)) },
    { name: 'Linear', shapeFn: (d) => d / 300 },
  ];

  // Illustrative thresholds only. No observed data, calibration, or inferential test.
  const contrastReference = 2.18;
  const pairwiseReference = 2.50;

  const rawStats = candidates.map((cand) => {
    const f = doses.map(cand.shapeFn);
    const fMean = f.reduce((a, b) => a + b, 0) / f.length;
    const centered = f.map((v) => v - fMean);
    const norm = Math.sqrt(centered.reduce((a, b) => a + b * b, 0));
    const c = centered.map((v) => v / Math.max(norm, 1e-9));
    // Design signal from population means: t_m = (sqrt(n) / sigma) * sum(c_mi * mu_i)
    const dot = c.reduce((acc, ci, idx) => acc + ci * mu[idx], 0);
    const tStat = (Math.sqrt(input.nPerArm) / input.residualSd) * dot;
    return { name: cand.name, shapeFn: cand.shapeFn, tStat };
  });

  const maxMcpTStat = Math.max(...rawStats.map((r) => r.tStat));
  const bestCand = rawStats.reduce((a, b) => (b.tStat > a.tStat ? b : a), rawStats[0]);
  const reachesReference = maxMcpTStat >= contrastReference;

  // Pairwise vs placebo t-stat for each active arm: (mu_i - mu_0) / (sigma * sqrt(2/n))
  const maxActiveDiff = Math.max(...mu.slice(1));
  const maxPairwiseTStat = maxActiveDiff / (input.residualSd * Math.sqrt(2 / input.nPerArm));

  // Heuristic exp(0.85 * delta T) weights on the selected candidate set.
  const selected = rawStats.filter((r) => r.tStat >= contrastReference);
  const weightPool = selected.length > 0 ? selected : [bestCand];
  const maxPoolT = Math.max(...weightPool.map((r) => r.tStat));
  const rawW = weightPool.map((r) => Math.exp(0.85 * (r.tStat - maxPoolT)));
  const sumW = rawW.reduce((a, b) => a + b, 0);
  const weightMap = new Map<string, number>();
  weightPool.forEach((r, idx) => weightMap.set(r.name, rawW[idx] / sumW));

  // Fit optimal least-squares amplitude (beta1) per candidate to mu (0 intercept) for model-averaged curve
  const candAmps = candidates.map((cand) => {
    const f = doses.map(cand.shapeFn);
    const num = f.reduce((acc, fi, idx) => acc + fi * mu[idx], 0);
    const den = f.reduce((acc, fi) => acc + fi * fi, 0);
    return den > 1e-9 ? num / den : 0;
  });

  const evalModAvg = (d: number): number => {
    let val = 0;
    candidates.forEach((cand, idx) => {
      const w = weightMap.get(cand.name) ?? 0;
      if (w > 0) val += w * candAmps[idx] * cand.shapeFn(d);
    });
    return val;
  };

  // Search unrounded responses on the same grid used for the plot.
  let estimatedMed_mg: number | null = null;
  const doseCurve = Array.from({ length: 151 }, (_, i) => {
    const dose = i * 2;
    const prediction = snapToCutoff(evalModAvg(dose), input.targetDelta);
    if (reachesReference && dose > 0 && estimatedMed_mg === null && prediction >= input.targetDelta) {
      estimatedMed_mg = dose;
    }
    return {
      dose_mg: dose,
      trueResponse: Number(evalTrue(dose).toFixed(2)),
      modelAvgPred: roundAtCutoff(prediction, 2, input.targetDelta),
      targetLine: input.targetDelta,
    };
  });

  const candidateStats = rawStats.map((r) => ({
    name: r.name,
    tStat: roundAtCutoff(r.tStat, 2, contrastReference),
    weightPct: Number(((weightMap.get(r.name) ?? 0) * 100).toFixed(1)),
    reachesReference: r.tStat >= contrastReference,
  }));

  const verdictZh = !reachesReference
    ? t('最大理论对比未达演示参考线。仅展示信号最高的候选曲线，未启动剂量网格搜索。', 'No contrast reaches the reference line. Only the strongest candidate curve is shown. The dose grid was not searched.')
    : estimatedMed_mg === null
      ? t('最大理论对比达到演示参考线，但模型平均曲线在 2–300 mg 网格内未达到目标差异。', 'A contrast reaches the reference line, but the model average misses the target difference at every dose on the 2–300 mg grid.')
      : t(`最大理论对比达到演示参考线。模型平均曲线首次达到目标差异的网格点为 ${estimatedMed_mg} mg。`, `A contrast reaches the reference line. The model average first reaches the target difference at ${estimatedMed_mg} mg on the dose grid.`);

  return {
    maxMcpTStat: roundAtCutoff(maxMcpTStat, 2, contrastReference),
    contrastReference,
    maxPairwiseTStat: roundAtCutoff(maxPairwiseTStat, 2, pairwiseReference),
    pairwiseReference,
    reachesReference,
    winningCandidate: bestCand.name,
    estimatedMed_mg,
    candidateStats,
    doseCurve,
    verdictZh,
  };
}

// ============================================================================
// 34. Neonatal & Infant Developmental Ontogeny PopPK/PBPK (Rhodin 2009 / Salem 2014)
// ============================================================================

export interface NeonatalOntogenyInput {
  postmenstrualAge_wk: number; // PMA in weeks (26 - 92; 40 = term birth; 92 = 1 yr infant)
  bodyWeight_kg: number; // Weight in kg (0.8 - 12.0)
  fractionRenal: number; // Fraction cleared renally (0.0 - 1.0)
  proposedDose_mgKg: number; // Candidate dose in mg/kg (5 - 40)
  dosingInterval_hr: number; // Interval in hr (6, 8, 12, 24)
}

export interface NeonatalOntogenyResult {
  fMatRenalPct: number;
  fMatHepaticPct: number;
  combinedMaturationPct: number;
  naiveAllometryCl_Lhr: number;
  trueOntogenyCl_Lhr: number;
  naiveOverpredictionFold: number;
  predictedAuc24_mgHrL: number;
  adultTargetAuc24_mgHrL: number;
  exposureRatioVsAdult: number;
  withinTeachingWindow: boolean;
  recommendedDose_mgKg: number;
  maturationCurve: Array<{ pma_wk: number; renalMatPct: number; hepaticMatPct: number; combinedPct: number }>;
  safetyVerdictZh: string;
}

export function simulateNeonatalOntogeny(input: NeonatalOntogenyInput, t = sourceText): NeonatalOntogenyResult {
  const adultCl70 = 6.0; // L/hr for mature 70 kg adult
  // Adult reference regimen: 15 mg/kg Q8H (45 mg/kg/day = 3150 mg/day -> AUC24 = 525 mg*hr/L)
  const adultTargetAuc24 = (15 * 70 * (24 / 8)) / adultCl70;

  // Rhodin et al. (2009) Pediatr Nephrol exact GFR maturation: TM50 = 47.7 wk PMA, Hill = 3.40
  const evalRenalMat = (pma: number): number =>
    Math.pow(pma, 3.4) / (Math.pow(47.7, 3.4) + Math.pow(pma, 3.4));

  // Salem et al. (2014) inspired CYP3A4 hepatic ontogeny vs PMA (fetal baseline 8%, sharp postnatal rise)
  const evalHepaticMat = (pma: number): number => {
    const eff = Math.max(pma - 24, 0.5);
    return 0.08 + 0.92 * (Math.pow(eff, 2.6) / (Math.pow(20.5, 2.6) + Math.pow(eff, 2.6)));
  };

  const fSize = Math.pow(input.bodyWeight_kg / 70, 0.75);
  const fRen = evalRenalMat(input.postmenstrualAge_wk);
  const fHep = evalHepaticMat(input.postmenstrualAge_wk);
  const fComb = input.fractionRenal * fRen + (1 - input.fractionRenal) * fHep;

  const naiveCl = adultCl70 * fSize;
  const trueCl = adultCl70 * fSize * fComb;
  const naiveOverpredictionFold = naiveCl / Math.max(trueCl, 1e-6);

  const dailyDose_mg = input.proposedDose_mgKg * input.bodyWeight_kg * (24 / input.dosingInterval_hr);
  const predictedAuc24 = dailyDose_mg / Math.max(trueCl, 1e-6);
  const exposureRatioVsAdult = predictedAuc24 / adultTargetAuc24;

  // Exact mg/kg dose per interval to match adultTargetAuc24
  const reqDailyDose_mg = adultTargetAuc24 * trueCl;
  const recommendedDose_mgKg = reqDailyDose_mg / ((24 / input.dosingInterval_hr) * input.bodyWeight_kg);

  const pmaGrid = [26, 28, 32, 36, 40, 44, 48, 56, 68, 80, 92];
  const maturationCurve = pmaGrid.map((pma) => {
    const r = evalRenalMat(pma);
    const h = evalHepaticMat(pma);
    const c = input.fractionRenal * r + (1 - input.fractionRenal) * h;
    return {
      pma_wk: pma,
      renalMatPct: Number((r * 100).toFixed(1)),
      hepaticMatPct: Number((h * 100).toFixed(1)),
      combinedPct: Number((c * 100).toFixed(1)),
    };
  });

  const withinTeachingWindow = exposureRatioVsAdult >= 0.8 && exposureRatioVsAdult <= 1.25;
  const safetyVerdictZh = t(
    '按未舍入的 AUC24 比值判断，' +
      (withinTeachingWindow ? '位于' : exposureRatioVsAdult < 0.8 ? '低于' : '高于') +
      '课堂比较区间 [0.80, 1.25]。等暴露反算假设线性清除，未评估安全性，不能用作新生儿用药建议。',
    `The unrounded AUC24 ratio is ${withinTeachingWindow ? 'within' : exposureRatioVsAdult < 0.8 ? 'below' : 'above'} the teaching interval [0.80, 1.25]. ` +
    'Exposure matching assumes linear clearance. It does not assess safety or establish a neonatal dose.',
  );

  return {
    fMatRenalPct: Number((fRen * 100).toFixed(1)),
    fMatHepaticPct: Number((fHep * 100).toFixed(1)),
    combinedMaturationPct: Number((fComb * 100).toFixed(1)),
    naiveAllometryCl_Lhr: Number(naiveCl.toFixed(4)),
    trueOntogenyCl_Lhr: Number(trueCl.toFixed(4)),
    naiveOverpredictionFold: Number(naiveOverpredictionFold.toFixed(2)),
    predictedAuc24_mgHrL: Number(predictedAuc24.toFixed(1)),
    adultTargetAuc24_mgHrL: Number(adultTargetAuc24.toFixed(1)),
    exposureRatioVsAdult: exposureRatioVsAdult > 1.25
      ? -roundAtCutoff(-exposureRatioVsAdult, 2, -1.25) : roundAtCutoff(exposureRatioVsAdult, 2, 0.8),
    withinTeachingWindow,
    recommendedDose_mgKg: Number(recommendedDose_mgKg.toFixed(1)),
    maturationCurve,
    safetyVerdictZh,
  };
}

// ============================================================================
// 35. Vaccine Humoral Persistence & Correlate of Protection (Khoury et al. 2021 Nat Med)
// ============================================================================

export interface VaccinePersistenceInput {
  peakTiterRatioVsConv: number; // Peak neutralizing titer relative to convalescent mean (0.5 - 8.0)
  llpcFraction: number; // Long-lived plasma cell fraction (0.05 - 0.45)
  slpcHalfLife_days: number; // Short-lived plasmablast t1/2 (25 - 90 days)
  llpcHalfLife_days: number; // Long-lived plasma cell t1/2 (365 - 1800 days)
  variantFoldDrop: number; // Variant neutralization escape fold-drop (1.0 - 12.0x)
  boosterMonth: number; // 0 (none), 6, 9, 12, or 18 months
}

export interface VaccinePersistenceResult {
  veInfectionMonth6Pct: number;
  veInfectionMonth12Pct: number;
  veSevereMonth12Pct: number;
  monthsAbove50PctInfection: number; // Count of monthly observations (0 through 24), not duration.
  boosterVerdictZh: string;
  series: Array<{ month: number; effTiter: number; veInfectionPct: number; veSeverePct: number }>;
}

export function simulateVaccinePersistence(input: VaccinePersistenceInput, t = sourceText): VaccinePersistenceResult {
  const ln2 = Math.LN2;
  const kSlpc = ln2 / Math.max(input.slpcHalfLife_days, 10);
  const kLlpc = ln2 / Math.max(input.llpcHalfLife_days, 180);

  // Khoury et al. (2021) Nature Medicine logistic CoP on log10 scale:
  // slope k = 3.0, IC50_infection = 0.202, IC50_severe = 0.030 (relative to convalescent mean = 1.0)
  const logisticVe = (effTiter: number, ic50: number): number => {
    const safeTiter = Math.max(effTiter, 1e-6);
    const z = 3.0 * (Math.log10(safeTiter) - Math.log10(ic50));
    return 100 / (1 + Math.exp(-z));
  };

  let veInfectionMonth6Pct = 0;
  let veInfectionMonth12Pct = 0;
  let veSevereMonth12Pct = 0;
  let monthsAbove50PctInfection = 0;
  const series: VaccinePersistenceResult['series'] = [];

  for (let m = 0; m <= 24; m++) {
    const tDays = m * 30;
    let rawTiter =
      input.peakTiterRatioVsConv *
      ((1 - input.llpcFraction) * Math.exp(-kSlpc * tDays) +
        input.llpcFraction * Math.exp(-kLlpc * tDays));

    if (input.boosterMonth > 0 && m >= input.boosterMonth) {
      const dtBoost = (m - input.boosterMonth) * 30;
      const boostLlpc = Math.min(0.55, input.llpcFraction * 1.5);
      const boostPeak = input.peakTiterRatioVsConv * 1.6;
      rawTiter +=
        boostPeak *
        ((1 - boostLlpc) * Math.exp(-kSlpc * dtBoost) + boostLlpc * Math.exp(-kLlpc * dtBoost));
    }

    const effTiter = rawTiter / Math.max(input.variantFoldDrop, 0.5);
    const veInfection = logisticVe(effTiter, 0.202);
    const veSev = logisticVe(effTiter, 0.030);

    if (m === 6) veInfectionMonth6Pct = veInfection;
    if (m === 12) {
      veInfectionMonth12Pct = veInfection;
      veSevereMonth12Pct = veSev;
    }
    if (veInfection >= 50) monthsAbove50PctInfection++;

    series.push({
      month: m,
      effTiter: Number(effTiter.toFixed(3)),
      veInfectionPct: roundAtCutoff(veInfection, 1, 50),
      veSeverePct: Number(veSev.toFixed(1)),
    });
  }

  const boosterVerdictZh = t(
    '第 12 月模型估计防感染 ' + roundAtCutoff(veInfectionMonth12Pct, 1, 50) +
      '%、防重症 ' + veSevereMonth12Pct.toFixed(1) +
      '%。防感染指预防可检出感染。无法据此确定接种时间，模型也不能替代临床试验。',
    `At month 12, the model estimates ${roundAtCutoff(veInfectionMonth12Pct, 1, 50)}% protection against detectable infection ` +
    `and ${veSevereMonth12Pct.toFixed(1)}% against severe disease. These estimates cannot determine vaccination timing or replace clinical trials.`,
  );

  return {
    veInfectionMonth6Pct: roundAtCutoff(veInfectionMonth6Pct, 1, 50),
    veInfectionMonth12Pct: roundAtCutoff(veInfectionMonth12Pct, 1, 50),
    veSevereMonth12Pct: Number(veSevereMonth12Pct.toFixed(1)),
    monthsAbove50PctInfection,
    boosterVerdictZh,
    series,
  };
}

// ============================================================================
// 36. Pulmonary / OIP Regional Lung Deposition, Dissolution & MCC PBBM (Hochhaus 2021/2023)
// ============================================================================

export interface PulmonaryOipInput {
  mmad_um: number; // Mass Median Aerodynamic Diameter (1.5 - 6.0 um)
  pifr_Lmin: number; // Peak Inspiratory Flow Rate (30 - 90 L/min)
  dissolutionRate_perHr: number; // Lung fluid dissolution rate k_diss (0.08 - 2.5 /hr)
  mccRate_perHr: number; // Central tracheobronchial MCC clearance rate (0.15 - 0.80 /hr)
  oralBioavailabilityPct: number; // Swallowed GI oral F% (1 - 40%)
  charcoalBlock: boolean; // Activated charcoal block eliminating swallowed GI absorption
}

export interface PulmonaryOipResult {
  swallowedPct: number;
  centralDepositPct: number;
  peripheralDepositPct: number;
  cpRatio: number;
  lungBioavailablePct: number;
  cmax_pgML: number;
  auc24_pgHrML: number;
  giContributionPct: number;
  beInsightZh: string;
  pkSeries: Array<{ hour: number; blockedConc_pgML: number; unblockedConc_pgML: number }>;
}

export function simulatePulmonaryOipPbbm(input: PulmonaryOipInput, t = sourceText): PulmonaryOipResult {
  const dose_ug = 500; // Standard 500 ug inhaled DPI dose (e.g., Fluticasone Propionate)
  const impaction = input.mmad_um * input.mmad_um * input.pifr_Lmin;
  const fSwallow = Math.max(0.20, Math.min(0.85, 0.25 + 0.55 * (impaction / (impaction + 950))));
  const fLung = Math.max(0.05, 0.92 - fSwallow); // ~8% exhaled
  const centralShare = Math.max(0.22, Math.min(0.82, 0.22 + 0.14 * (input.mmad_um - 1.5)));
  const fCentral = fLung * centralShare;
  const fPeriph = fLung * (1 - centralShare);
  const cpRatio = fCentral / Math.max(fPeriph, 1e-4);

  // Fraction of central solid that dissolves before MCC sweeps it to GI: k_diss / (k_diss + k_mcc)
  // Deep peripheral alveoli lack MCC -> 100% of deposited peripheral mass eventually dissolves & absorbs!
  const centralDissFrac = input.dissolutionRate_perHr / (input.dissolutionRate_perHr + input.mccRate_perHr);
  const lungBioavailablePct = (fCentral * centralDissFrac + fPeriph) * 100;

  // Integrate exposure alongside the six mass states using the same RK4 stages.
  const kDiss = input.dissolutionRate_perHr;
  const kMcc = input.mccRate_perHr;
  const kAbsC = 1.8;
  const kAbsP = 3.2;
  const kGut = 1.0;
  const vd_L = 120;
  const ke = 55 / vd_L; // CL = 55 L/hr, Vd = 120 L

  const runOde = (fOralEff: number) => {
    let sc = dose_ug * fCentral;
    let dc = 0;
    let sp = dose_ug * fPeriph;
    let dp = 0;
    let gut = dose_ug * fSwallow;
    let sys = 0;

    const stepsPerHour = 100;
    const dt = 1 / stepsPerHour;
    const steps = 24 * stepsPerHour;
    const concs: number[] = [];
    let cmax = 0;
    let auc = 0;

    const deriv = (y: number[]) => {
      const [ySc, yDc, ySp, yDp, yGut, ySys] = y;
      return [
        -(kDiss + kMcc) * ySc,
        kDiss * ySc - kAbsC * yDc,
        -kDiss * ySp,
        kDiss * ySp - kAbsP * yDp,
        kMcc * ySc - kGut * yGut,
        kAbsC * yDc + kAbsP * yDp + fOralEff * kGut * yGut - ke * ySys,
      ];
    };

    for (let s = 0; s <= steps; s++) {
      const conc = (sys * 1000) / vd_L; // ug -> pg/mL via *1000 / L
      if (conc > cmax) cmax = conc;
      if (s % stepsPerHour === 0) concs.push(conc);
      if (s === steps) break;

      const y = [sc, dc, sp, dp, gut, sys];
      const k1 = deriv(y);
      const y2 = y.map((v, i) => v + 0.5 * dt * k1[i]);
      const k2 = deriv(y2);
      const y3 = y.map((v, i) => v + 0.5 * dt * k2[i]);
      const k3 = deriv(y3);
      const y4 = y.map((v, i) => v + dt * k3[i]);
      const k4 = deriv(y4);
      auc += (dt / 6) * (sys + 2 * y2[5] + 2 * y3[5] + y4[5]) * 1000 / vd_L;
      sc += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      dc += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      sp += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
      dp += (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);
      gut += (dt / 6) * (k1[4] + 2 * k2[4] + 2 * k3[4] + k4[4]);
      sys += (dt / 6) * (k1[5] + 2 * k2[5] + 2 * k3[5] + k4[5]);
    }
    return { concs, cmax, auc };
  };

  const blocked = runOde(0);
  const unblocked = runOde(input.oralBioavailabilityPct / 100);
  const activeRun = input.charcoalBlock ? blocked : unblocked;
  const giContributionPct =
    unblocked.auc > 1e-6 ? ((unblocked.auc - blocked.auc) / unblocked.auc) * 100 : 0;

  const pkSeries = blocked.concs.map((cBlk, hr) => ({
    hour: hr,
    blockedConc_pgML: Number(cBlk.toFixed(1)),
    unblockedConc_pgML: Number(unblocked.concs[hr].toFixed(1)),
  }));

  const beInsightZh = t(
    `在未阻断情景中，胃肠吸收占 AUC₀–₂₄ 的 ${giContributionPct.toFixed(1)}%。` +
      '本例假设活性炭完全阻断吞咽药物的吸收，中央气道清除的药物也进入胃肠道。' +
      '两条曲线用于分辨吸收途径，不能据此判断局部等效性或研究要求。',
    `Without charcoal blockade, gastrointestinal absorption accounts for ${giContributionPct.toFixed(1)}% of AUC₀–₂₄. ` +
    'The model assumes charcoal completely blocks absorption of swallowed drug, including drug cleared from central airways. ' +
    'The curves help distinguish absorption pathways. They cannot establish local equivalence or determine study requirements.',
  );

  return {
    swallowedPct: Number((fSwallow * 100).toFixed(1)),
    centralDepositPct: Number((fCentral * 100).toFixed(1)),
    peripheralDepositPct: Number((fPeriph * 100).toFixed(1)),
    cpRatio: Number(cpRatio.toFixed(2)),
    lungBioavailablePct: Number(lungBioavailablePct.toFixed(1)),
    cmax_pgML: Number(activeRun.cmax.toFixed(1)),
    auc24_pgHrML: Number(activeRun.auc.toFixed(1)),
    giContributionPct: Number(giContributionPct.toFixed(1)),
    beInsightZh,
    pkSeries,
  };
}

// ============================================================================
// 37. Pre-IND FIH Starting Dose Triangulation (FDA 2005 / ICH S9 / EMA MABEL)
// ============================================================================

export type FihModalityMode = 'NON_ONC_SMALL_MOL' | 'ONCOLOGY_ICH_S9' | 'HIGH_RISK_BIOLOGIC';
export type FihToxSpecies = 'RAT' | 'DOG' | 'CYNO';

export interface FihStartingDoseInput {
  modalityMode: FihModalityMode;
  toxSpecies: FihToxSpecies;
  noaelOrStd10_mgKg: number; // Preclinical NOAEL or STD10/HNSTD (0.5 - 100 mg/kg)
  safetyFactor: number; // FDA 2005 SF (10 - 100)
  humanEc20_nM: number; // In vitro human EC20 / MABEL conc (0.05 - 50 nM)
  humanVsToxAffinityRatio: number; // >1 means human is MORE sensitive than animal (0.5 - 25x)
  v1_L?: number; // Initial central volume for an IV bolus (default 3 L)
  predHumanCl_Lhr: number; // Predicted human clearance (0.01 - 60 L/hr)
  mw_Da: number; // Molecular weight (300 - 150000 Da)
}

export interface FihStartingDoseResult {
  hed_mg: number;
  noaelMrsd_mg: number;
  ichS9Dose_mg: number;
  mabelDose_mg: number;
  padDose_mg: number;
  recommendedStartDose_mg: number;
  noaelToMabelFold: number;
  governingRule: 'FDA_2005_NOAEL_MRSD' | 'ICH_S9_STD10_HNSTD' | 'EMA_MABEL_PHARMACOLOGY';
  verdictZh: string;
  bars: Array<{ method: string; dose_mg: number }>;
}

export function evaluateFihStartingDose(input: FihStartingDoseInput, t = sourceText): FihStartingDoseResult {
  // FDA 2005 Guidance exact Km factors: Human=37, Rat=6, Dog=20, Cyno=12
  const kmMap: Record<FihToxSpecies, number> = { RAT: 6, DOG: 20, CYNO: 12 };
  const kmRatio = kmMap[input.toxSpecies] / 37;
  const hed_mg = input.noaelOrStd10_mgKg * kmRatio * 60; // Standard 60 kg adult
  const noaelMrsd_mg = hed_mg / Math.max(input.safetyFactor, 1);

  // ICH S9: 1/10 of rodent STD10 (mg/m^2 -> 60 kg HED) or 1/6 of non-rodent HNSTD
  const ichS9Divisor = input.toxSpecies === 'RAT' ? 10 : 6;
  const ichS9Dose_mg = hed_mg / ichS9Divisor;

  // EC20 is already human. Species sensitivity informs the interpretation
  // of the animal evidence, never the human concentration conversion.
  const conc_mgL = input.humanEc20_nM * input.mw_Da / 1e6;
  const biologic = input.modalityMode === 'HIGH_RISK_BIOLOGIC';
  const volume_L = biologic ? (input.v1_L ?? 3) : input.predHumanCl_Lhr * 24;
  if (!Number.isFinite(volume_L) || volume_L <= 0 || !Number.isFinite(conc_mgL) || conc_mgL <= 0) {
    throw new RangeError('The concentration and the central or cleared volume must be positive and finite');
  }
  const mabelDose_mg = conc_mgL * volume_L;
  const padDose_mg = mabelDose_mg * 3.0;

  let recommendedStartDose_mg = noaelMrsd_mg;
  let governingRule: FihStartingDoseResult['governingRule'] = 'FDA_2005_NOAEL_MRSD';

  if (input.modalityMode === 'HIGH_RISK_BIOLOGIC') {
    recommendedStartDose_mg = Math.min(noaelMrsd_mg, mabelDose_mg);
    governingRule = mabelDose_mg <= noaelMrsd_mg ? 'EMA_MABEL_PHARMACOLOGY' : 'FDA_2005_NOAEL_MRSD';
  } else if (input.modalityMode === 'ONCOLOGY_ICH_S9') {
    if (input.humanVsToxAffinityRatio >= 3 && mabelDose_mg * 2.0 < ichS9Dose_mg) {
      recommendedStartDose_mg = mabelDose_mg * 2.0;
      governingRule = 'EMA_MABEL_PHARMACOLOGY';
    } else {
      recommendedStartDose_mg = ichS9Dose_mg;
      governingRule = 'ICH_S9_STD10_HNSTD';
    }
  } else {
    if (mabelDose_mg < noaelMrsd_mg * 0.25) {
      recommendedStartDose_mg = padDose_mg;
      governingRule = 'EMA_MABEL_PHARMACOLOGY';
    } else {
      recommendedStartDose_mg = noaelMrsd_mg;
      governingRule = 'FDA_2005_NOAEL_MRSD';
    }
  }

  const noaelToMabelFold = noaelMrsd_mg / mabelDose_mg;
  const rule = governingRule === 'EMA_MABEL_PHARMACOLOGY' ? t('药理情景', 'pharmacology')
    : governingRule === 'ICH_S9_STD10_HNSTD' ? t('肿瘤毒理情景', 'oncology toxicology') : t('NOAEL 换算情景', 'NOAEL conversion');
  const relevance = input.humanVsToxAffinityRatio >= 3
    ? t('人源敏感性较高，需复核动物毒理证据的适用性。', 'Higher human sensitivity calls for a review of the relevance of animal toxicology data.')
    : t('敏感性比值本身不能证明动物种属具有相关性。', 'The sensitivity ratio alone cannot establish species relevance.');
  const verdictZh = t(`示例采用${rule}。`, `This example uses the ${rule} scenario. `) + relevance + t(
    '人源 EC20 不再按种属比折算。比较规则仅供教学，不能据此确定人体首剂。',
    ' Human EC20 needs no further species adjustment. These teaching rules cannot establish a human starting dose.',
  );
  const display = (value: number) => Number(value.toPrecision(6));

  return {
    hed_mg: Number(hed_mg.toFixed(2)),
    noaelMrsd_mg: Number(noaelMrsd_mg.toFixed(3)),
    ichS9Dose_mg: Number(ichS9Dose_mg.toFixed(3)),
    mabelDose_mg: display(mabelDose_mg),
    padDose_mg: display(padDose_mg),
    recommendedStartDose_mg: display(recommendedStartDose_mg),
    noaelToMabelFold: display(noaelToMabelFold),
    governingRule,
    verdictZh,
    bars: [
      { method: 'NOAEL MRSD', dose_mg: Number(noaelMrsd_mg.toFixed(3)) },
      { method: 'ICH S9 (1/10 or 1/6)', dose_mg: Number(ichS9Dose_mg.toFixed(3)) },
      { method: t('3 × MABEL 情景', '3 × MABEL scenario'), dose_mg: display(padDose_mg) },
      { method: 'MABEL (EC20)', dose_mg: display(mabelDose_mg) },
    ],
  };
}

// ============================================================================
// 38. Preclinical-to-Human PK Prediction (Mahmood RoE / Cyno fu / Hepatocyte IVIVE)
// ============================================================================

export interface HumanPkPredInput {
  ratCl_mLminKg: number; // Rat CL (2 - 100 mL/min/kg)
  dogCl_mLminKg: number; // Dog CL (1 - 40 mL/min/kg)
  cynoCl_mLminKg: number; // Cyno CL (1 - 40 mL/min/kg)
  fuHumanToCynoRatio: number; // fu_human / fu_cyno (0.2 - 5.0)
  hepClint_uLmin1e6: number; // Human hepatocyte CL_int,u (1 - 150 uL/min/10^6 cells)
  nonCypAoFraction: number; // Aldehyde Oxidase / non-CYP metabolic fraction (0 - 0.8)
}

export interface HumanPkPredResult {
  allometricExponentB: number;
  simpleAllometryCl_Lhr: number;
  roeCorrectedCl_Lhr: number;
  roeMethodUsed: 'SIMPLE_ALLOMETRY' | 'MLP_CORRECTION' | 'BRAIN_WEIGHT_CORRECTION';
  cynoFuScaledCl_Lhr: number;
  naiveIviveCl_Lhr: number;
  aoAdjustedTrueCl_Lhr: number;
  verticalAllometryAlert: boolean;
  verdictZh: string;
  comparison: Array<{ method: string; cl_Lhr: number }>;
}

export function simulateHumanPkPrediction(input: HumanPkPredInput, t = sourceText): HumanPkPredResult {
  const wts = [0.25, 5.0, 10.0]; // Rat, Cyno, Dog (kg)
  const cls_mLmin = [
    input.ratCl_mLminKg * 0.25,
    input.cynoCl_mLminKg * 5.0,
    input.dogCl_mLminKg * 10.0,
  ];
  const mlps = [4.7, 22.0, 20.0]; // Maximum Lifespan Potential (years)
  const brws = [0.0018, 0.065, 0.075]; // Brain weight (kg)

  const olsLogLog = (xs: number[], ys: number[]) => {
    const lx = xs.map((v) => Math.log(v));
    const ly = ys.map((v) => Math.log(Math.max(v, 1e-6)));
    const mx = lx.reduce((a, b) => a + b, 0) / lx.length;
    const my = ly.reduce((a, b) => a + b, 0) / ly.length;
    let num = 0;
    let den = 0;
    for (let i = 0; i < lx.length; i++) {
      num += (lx[i] - mx) * (ly[i] - my);
      den += (lx[i] - mx) ** 2;
    }
    const b = num / Math.max(den, 1e-9);
    const a = Math.exp(my - b * mx);
    return { a, b };
  };

  const simple = olsLogLog(wts, cls_mLmin);
  const simpleAllometryCl_Lhr = (simple.a * Math.pow(70, simple.b) * 60) / 1000;

  // Mahmood & Balian (1996) Rule of Exponents (RoE)
  let roeMethodUsed: HumanPkPredResult['roeMethodUsed'] = 'SIMPLE_ALLOMETRY';
  let roeCorrectedCl_Lhr = simpleAllometryCl_Lhr;
  const exponent = snapToCutoff(simple.b, 0.71, 1);
  if (exponent > 1.0) {
    roeMethodUsed = 'BRAIN_WEIGHT_CORRECTION';
    const brwFit = olsLogLog(wts, cls_mLmin.map((c, i) => c * brws[i]));
    roeCorrectedCl_Lhr = ((brwFit.a * Math.pow(70, brwFit.b)) / 1.4) * (60 / 1000);
  } else if (exponent > 0.71) {
    roeMethodUsed = 'MLP_CORRECTION';
    const mlpFit = olsLogLog(wts, cls_mLmin.map((c, i) => c * mlps[i]));
    roeCorrectedCl_Lhr = ((mlpFit.a * Math.pow(70, mlpFit.b)) / 93.4) * (60 / 1000);
  }

  // Fu-corrected single-species Cynomolgus scaling (WT^0.75 * fu_h/fu_c)
  const cynoFuScaledCl_Lhr =
    (input.cynoCl_mLminKg * 5.0 * Math.pow(70 / 5.0, 0.75) * input.fuHumanToCynoRatio * 60) / 1000;

  // Well-Stirred Liver Model Hepatocyte IVIVE (Liver 1800g, 120M cells/g -> 216,000 M cells; Qh = 90 L/hr, fub = 0.15)
  const clInt_Lhr = input.hepClint_uLmin1e6 * 1e-6 * 216000 * 60;
  const naiveIviveCl_Lhr = (90 * 0.15 * clInt_Lhr) / (90 + 0.15 * clInt_Lhr);
  // Aldehyde Oxidase (AO) cytosolic clearance missed in standard microsomes/cryopreserved assays boosts real CL
  const clIntAoTrue = clInt_Lhr * (1 + 2.2 * input.nonCypAoFraction);
  const aoAdjustedTrueCl_Lhr = (90 * 0.15 * clIntAoTrue) / (90 + 0.15 * clIntAoTrue);

  const verticalAllometryAlert = exponent > 1.0;
  const verdictZh = t(
    '模型比较基于给定的物种与清除率。' +
      (verticalAllometryAlert ? '异速指数超过 1，请比较校正前后的预测。' : '') +
      '常规 IVIVE 估计为 ' + naiveIviveCl_Lhr.toFixed(1) + ' L/h，AO 情景为 ' + aoAdjustedTrueCl_Lhr.toFixed(1) +
      ' L/h。这里用假设系数模拟额外清除，缺少人体实测值时无法确定哪项预测更准确。',
    'Predictions depend on the supplied species and clearance values. ' +
    (verticalAllometryAlert ? 'The allometric exponent exceeds 1. Compare adjusted and unadjusted predictions. ' : '') +
    `Standard IVIVE gives ${naiveIviveCl_Lhr.toFixed(1)} L/h versus ${aoAdjustedTrueCl_Lhr.toFixed(1)} L/h with AO. ` +
    'Additional clearance is hypothetical. Human measurements are needed to compare accuracy.',
  );

  return {
    allometricExponentB: roundPreservingSide(exponent, 2, 0.71, 1),
    simpleAllometryCl_Lhr: Number(simpleAllometryCl_Lhr.toFixed(2)),
    roeCorrectedCl_Lhr: Number(roeCorrectedCl_Lhr.toFixed(2)),
    roeMethodUsed,
    cynoFuScaledCl_Lhr: Number(cynoFuScaledCl_Lhr.toFixed(2)),
    naiveIviveCl_Lhr: Number(naiveIviveCl_Lhr.toFixed(2)),
    aoAdjustedTrueCl_Lhr: Number(aoAdjustedTrueCl_Lhr.toFixed(2)),
    verticalAllometryAlert,
    verdictZh,
    comparison: [
      { method: t('朴素异速缩放', 'Simple allometry'), cl_Lhr: Number(simpleAllometryCl_Lhr.toFixed(2)) },
      { method: 'Mahmood RoE', cl_Lhr: Number(roeCorrectedCl_Lhr.toFixed(2)) },
      { method: t('食蟹猴 fu 缩放', 'Monkey fu scaling'), cl_Lhr: Number(cynoFuScaledCl_Lhr.toFixed(2)) },
      { method: t('肝细胞 IVIVE', 'Hepatocyte IVIVE'), cl_Lhr: Number(naiveIviveCl_Lhr.toFixed(2)) },
      { method: t('AO 校正情景', 'AO adjustment'), cl_Lhr: Number(aoAdjustedTrueCl_Lhr.toFixed(2)) },
    ],
  };
}

// ============================================================================
// 39. FIH SAD/MAD Dose Escalation, Power-Model Proportionality & Exposure Cap
// ============================================================================

export type FihEscalationScheme = 'MODIFIED_FIBONACCI' | 'TWO_FOLD_STANDARD' | 'ATD_THEN_BOIN';

export interface FihSadMadInput {
  startDose_mg: number; // Cohort 1 starting dose (1 - 50 mg)
  escalationScheme: FihEscalationScheme;
  powerBeta: number; // Dose-proportionality exponent beta (0.55 - 1.55)
  halfLife_hr: number; // Terminal half-life (4 - 144 hr)
  dosingInterval_hr: number; // MAD dosing interval tau (12, 24 or 168 hr)
  noaelAucCap_ugHrMl: number; // Preclinical GLP NOAEL exposure stopping cap (50 - 1000)
}

export interface FihSadMadResult {
  accumulationRatioRac: number;
  stoppingCohortIndex: number | null; // 1..6 if breached
  capStatus: 'NONE_WITHIN' | 'SOME_WITHIN' | 'ALL_WITHIN';
  maxSafeCohortDose_mg: number | null; // Highest tested value within the model cap, if any
  cohorts: Array<{
    cohort: string;
    dose_mg: number;
    sdAuc: number; // First interval, held constant as tau changes.
    madAucSs: number;
    fixedTotalReference: { firstIntervalAuc: number; steadyIntervalAuc: number; averageConc: number } | null;
    capLine: number;
    breachesCap: boolean;
  }>;
  verdictZh: string;
}

export function simulateFihSadMadEscalation(input: FihSadMadInput, t = sourceText): FihSadMadResult {
  const mults: Record<FihEscalationScheme, number[]> = {
    MODIFIED_FIBONACCI: [1, 2, 3.3, 5, 7, 9.3],
    TWO_FOLD_STANDARD: [1, 2, 4, 8, 16, 32],
    ATD_THEN_BOIN: [1, 2, 4, 6, 9, 13.5],
  };

  const ke = Math.LN2 / Math.max(input.halfLife_hr, 1);
  const fractionInInterval = 1 - Math.exp(-ke * input.dosingInterval_hr);
  const rAc = 1 / fractionInInterval;
  const fractionIn24h = 1 - Math.exp(-ke * 24);

  const cohorts = mults[input.escalationScheme].map((m, idx) => {
    const dose = Number((input.startDose_mg * m).toFixed(1));
    const sdAuc = 1.8 * Math.pow(dose, input.powerBeta);
    const madAucSs = sdAuc * rAc;
    // Separate linear reference: interpret the dose model as first-24-h AUC.
    // With F and CL fixed, AUCss,tau = single-dose AUC0-inf for every tau.
    const totalAuc = sdAuc / fractionIn24h;
    const fixedTotalReference = input.powerBeta === 1 ? {
      firstIntervalAuc: Number((totalAuc * fractionInInterval).toFixed(2)),
      steadyIntervalAuc: Number(totalAuc.toFixed(2)),
      averageConc: Number((totalAuc / input.dosingInterval_hr).toFixed(2)),
    } : null;
    const breachesCap = madAucSs - input.noaelAucCap_ugHrMl > Number.EPSILON * madAucSs;
    return {
      cohort: `C${idx + 1}`,
      dose_mg: dose,
      sdAuc: Number(sdAuc.toFixed(1)),
      fixedTotalReference,
      madAucSs: breachesCap ? -roundAtCutoff(-madAucSs, 1, -input.noaelAucCap_ugHrMl) : Number(madAucSs.toFixed(1)),
      capLine: input.noaelAucCap_ugHrMl,
      breachesCap,
    };
  });

  const firstBreach = cohorts.findIndex((c) => c.breachesCap);
  const stoppingCohortIndex = firstBreach === -1 ? null : firstBreach + 1;
  const qualifying = cohorts.filter((c) => !c.breachesCap);
  const maxSafeCohortDose_mg = qualifying.at(-1)?.dose_mg ?? null;
  const capStatus = qualifying.length === 0 ? 'NONE_WITHIN' : firstBreach === -1 ? 'ALL_WITHIN' : 'SOME_WITHIN';
  const cap = `${input.noaelAucCap_ugHrMl} µg·h/mL`;
  const summary = {
    NONE_WITHIN: t(`全部 ${cohorts.length} 个模拟队列均超过设定上限 ${cap}，没有符合条件的队列。`, `All ${cohorts.length} simulated cohorts exceed the cap of ${cap}. None qualify.`),
    SOME_WITHIN: t(`第 ${stoppingCohortIndex} 个模拟队列首次超过设定上限 ${cap}，共 ${qualifying.length} 个队列符合条件。`, `Cohort ${stoppingCohortIndex} is the first to exceed the cap of ${cap}. Cohorts within the limit · ${qualifying.length}.`),
    ALL_WITHIN: t(`全部 ${cohorts.length} 个模拟队列的暴露均未超过设定上限 ${cap}。`, `All ${cohorts.length} simulated cohorts stay at or below the exposure cap of ${cap}.`),
  };
  const trend = input.powerBeta > 1.25 ? t('暴露呈超比例增长。', ' Exposure increases more than proportionally with dose.') : input.powerBeta < 0.8 ? t('暴露呈亚比例增长。', ' Exposure increases less than proportionally with dose.') : '';

  return {
    accumulationRatioRac: Number(rAc.toFixed(2)),
    stoppingCohortIndex,
    capStatus,
    maxSafeCohortDose_mg,
    cohorts,
    verdictZh: summary[capStatus] + trend,
  };
}

// ============================================================================
// 40. Pre-IND Safety Margin (Redfern hERG 30x, Species fu Shift & FDA MIST)
// ============================================================================

export interface FihSafetyMistInput {
  hergIc50_uM: number; // Preclinical hERG IC50 (0.5 - 100 uM)
  humanCmaxTotal_uM: number; // Projected human Cmax total (0.1 - 20 uM)
  fuHuman: number; // Human plasma unbound fraction (0.005 - 0.50)
  fuToxSpecies: number; // Tox species plasma unbound fraction (0.005 - 0.50)
  metabolitePctHumanAuc: number; // Major human metabolite % of total drug-related exposure (2 - 45%)
  animalToHumanMetabRatio: number; // Tox species / human metabolite exposure ratio (0.05 - 2.0x)
}

export interface FihSafetyMistResult {
  humanCmaxUnbound_uM: number;
  hergSafetyMargin: number;
  passesRedfern30x: boolean;
  unboundShiftFactor: number; // fu_human / fu_tox (>1 shrinks true unbound safety margin!)
  mistTriggered: boolean;
  verdictZh: string;
  metrics: Array<{ item: string; value: number; threshold: number }>;
}

export function evaluateFihSafetyAndMist(input: FihSafetyMistInput, t = sourceText): FihSafetyMistResult {
  const humanCmaxUnbound_uM = input.humanCmaxTotal_uM * input.fuHuman;
  const hergSafetyMargin = input.hergIc50_uM / Math.max(humanCmaxUnbound_uM, 1e-6);
  // Decimal slider inputs such as 4.5 / (1.5 × 0.1) can land one ulp below 30.
  const passesRedfern30x = hergSafetyMargin >= 30 - 30 * Number.EPSILON;
  const unboundShiftFactor = input.fuHuman / Math.max(input.fuToxSpecies, 1e-4);
  // Classroom screen only. The exposure cutoffs here do not define regulatory sufficiency.
  const mistTriggered = input.metabolitePctHumanAuc >= 10 && input.animalToHumanMetabRatio < 0.5;

  const flags: string[] = [];
  if (!passesRedfern30x) flags.push(t('hERG 边际 < 30×', 'hERG margin <30×'));
  if (unboundShiftFactor > 2.0) flags.push(t('游离分数比 > 2×', 'unbound fraction ratio >2×'));
  if (mistTriggered) flags.push(t('人代谢物占比 ≥ 10% 且动物覆盖 < 0.5×', 'human metabolite fraction ≥10% and animal coverage <0.5×'));
  const verdictZh = t(
    (flags.length ? '触发课堂复核条件 · ' + flags.join('、') : '未触发本例的三项规则') +
      '。阈值用于敏感性练习。仍需核实暴露定义、代谢物身份和研究质量，不能判断申报是否充分。',
    (flags.length ? 'Review triggered by ' + flags.join(', ') : 'None of the three rules triggered a review') +
    '. These thresholds are for sensitivity analysis. Verify exposure definitions, metabolite identity and study quality separately. This exercise cannot establish submission readiness.',
  );

  const displayedMargin = Number(hergSafetyMargin.toFixed(Math.abs(hergSafetyMargin - 30) < 0.05 ? 3 : 1));
  return {
    humanCmaxUnbound_uM: Number(humanCmaxUnbound_uM.toFixed(4)),
    hergSafetyMargin: displayedMargin,
    passesRedfern30x,
    unboundShiftFactor: Number(unboundShiftFactor.toFixed(2)),
    mistTriggered,
    verdictZh,
    metrics: [
      { item: t('hERG 边际 (目标≥30×)', 'hERG margin (≥30×)'), value: displayedMargin, threshold: 30 },
      { item: t('代谢物占比 % (MIST≥10%)', 'Metabolite % (MIST ≥10%)'), value: Number(input.metabolitePctHumanAuc.toFixed(1)), threshold: 10 },
      { item: t('动物覆盖 % (目标≥50%)', 'Animal coverage % (≥50%)'), value: Number((input.animalToHumanMetabRatio * 100).toFixed(1)), threshold: 50 },
    ],
  };
}
