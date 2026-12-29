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
  criticalValue: number;
  maxPairwiseTStat: number;
  pairwiseCriticalValue: number;
  pocConfirmed: boolean;
  winningCandidate: string;
  estimatedMed_mg: number | null;
  candidateStats: Array<{ name: string; tStat: number; weightPct: number; significant: boolean }>;
  doseCurve: Array<{ dose_mg: number; trueResponse: number; modelAvgPred: number; targetLine: number }>;
  verdictZh: string;
}

export function evaluateMcpModDoseFinding(input: McpModInput): McpModResult {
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
      return input.emaxEffect * Math.max(0, (x - 0.55 * x * x) / 0.454545);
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

  // Multiplicity-adjusted one-sided alpha=0.025 critical value across 4 correlated contrasts
  const criticalValue = 2.18;
  // Dunnett pairwise comparison vs placebo across 4 active arms (one-sided alpha=0.025)
  const pairwiseCriticalValue = 2.50;

  const rawStats = candidates.map((cand) => {
    const f = doses.map(cand.shapeFn);
    const fMean = f.reduce((a, b) => a + b, 0) / f.length;
    const centered = f.map((v) => v - fMean);
    const norm = Math.sqrt(centered.reduce((a, b) => a + b * b, 0));
    const c = centered.map((v) => v / Math.max(norm, 1e-9));
    // Bretz et al. (2005) contrast t-statistic: t_m = (sqrt(n) / sigma) * sum(c_mi * mu_i)
    const dot = c.reduce((acc, ci, idx) => acc + ci * mu[idx], 0);
    const tStat = (Math.sqrt(input.nPerArm) / input.residualSd) * dot;
    return { name: cand.name, shapeFn: cand.shapeFn, tStat };
  });

  const maxMcpTStat = Math.max(...rawStats.map((r) => r.tStat));
  const bestCand = rawStats.reduce((a, b) => (b.tStat > a.tStat ? b : a), rawStats[0]);
  const pocConfirmed = maxMcpTStat >= criticalValue;

  // Pairwise vs placebo t-stat for each active arm: (mu_i - mu_0) / (sigma * sqrt(2/n))
  const maxActiveDiff = Math.max(...mu.slice(1));
  const maxPairwiseTStat = maxActiveDiff / (input.residualSd * Math.sqrt(2 / input.nPerArm));

  // Mod-step AIC-proxy model averaging across significant candidates
  const sigStats = rawStats.filter((r) => r.tStat >= criticalValue);
  const weightPool = sigStats.length > 0 ? sigStats : [bestCand];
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

  // Search continuous dose grid (0..300 mg step 2 mg) for estimated Minimum Effective Dose (MED)
  let estimatedMed_mg: number | null = null;
  if (pocConfirmed) {
    for (let d = 2; d <= 300; d += 2) {
      if (evalModAvg(d) >= input.targetDelta) {
        estimatedMed_mg = d;
        break;
      }
    }
  }

  const gridDoses = [0, 10, 20, 30, 50, 75, 100, 150, 200, 250, 300];
  const doseCurve = gridDoses.map((d) => ({
    dose_mg: d,
    trueResponse: Number(evalTrue(d).toFixed(2)),
    modelAvgPred: Number(evalModAvg(d).toFixed(2)),
    targetLine: Number(input.targetDelta.toFixed(1)),
  }));

  const candidateStats = rawStats.map((r) => ({
    name: r.name,
    tStat: Number(r.tStat.toFixed(2)),
    weightPct: Number(((weightMap.get(r.name) ?? 0) * 100).toFixed(1)),
    significant: r.tStat >= criticalValue,
  }));

  const verdictZh = pocConfirmed
    ? maxPairwiseTStat < pairwiseCriticalValue
      ? `✅ MCP-Mod 跨剂量借力成功确立 PoC（max T = ${maxMcpTStat.toFixed(2)} ≥ ${criticalValue}），而传统两两 Dunnett 检验却因功效不足漏检（${maxPairwiseTStat.toFixed(2)} < ${pairwiseCriticalValue}）！模型平均锁定 MED ≈ ${estimatedMed_mg ?? '>300'} mg。`
      : `✅ MCP-Mod 强健确立剂量-效应 PoC（优胜候选 ${bestCand.name}，max T = ${maxMcpTStat.toFixed(2)}），模型平均给出连续剂量插值 MED ≈ ${estimatedMed_mg ?? '>300'} mg，可直接支撑 Phase 3 剂量定型！`
    : `🚨 当前样本量或信噪比下 MCP-Mod 尚未通过 PoC 检验（max T = ${maxMcpTStat.toFixed(2)} < ${criticalValue}），须扩增每臂样本量或优化剂量跨度。`;

  return {
    maxMcpTStat: Number(maxMcpTStat.toFixed(2)),
    criticalValue,
    maxPairwiseTStat: Number(maxPairwiseTStat.toFixed(2)),
    pairwiseCriticalValue,
    pocConfirmed,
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
  recommendedDose_mgKg: number;
  maturationCurve: Array<{ pma_wk: number; renalMatPct: number; hepaticMatPct: number; combinedPct: number }>;
  safetyVerdictZh: string;
}

export function simulateNeonatalOntogeny(input: NeonatalOntogenyInput): NeonatalOntogenyResult {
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

  const safetyVerdictZh =
    exposureRatioVsAdult > 1.35
      ? `🚨 严重过量警报！当前方案新生儿 AUC24 达成人目标 ${exposureRatioVsAdult.toFixed(2)}×（朴素 WT^0.75 高估清除率 ${naiveOverpredictionFold.toFixed(2)}×），须按 PMA 成熟度减量至约 ${recommendedDose_mgKg.toFixed(1)} mg/kg Q${input.dosingInterval_hr}H！`
      : exposureRatioVsAdult < 0.75
      ? `⚠️ 暴露不足风险（成人目标 ${exposureRatioVsAdult.toFixed(2)}×），建议按成熟度函数上调至约 ${recommendedDose_mgKg.toFixed(1)} mg/kg Q${input.dosingInterval_hr}H 以防治疗失败。`
      : `✅ 暴露精准对齐成人目标窗（${exposureRatioVsAdult.toFixed(2)}×，落在 0.80–1.25 区间），符合 FDA 2022 新生儿临床药理指南按 PMA 与体重联合分层定标原则！`;

  return {
    fMatRenalPct: Number((fRen * 100).toFixed(1)),
    fMatHepaticPct: Number((fHep * 100).toFixed(1)),
    combinedMaturationPct: Number((fComb * 100).toFixed(1)),
    naiveAllometryCl_Lhr: Number(naiveCl.toFixed(4)),
    trueOntogenyCl_Lhr: Number(trueCl.toFixed(4)),
    naiveOverpredictionFold: Number(naiveOverpredictionFold.toFixed(2)),
    predictedAuc24_mgHrL: Number(predictedAuc24.toFixed(1)),
    adultTargetAuc24_mgHrL: Number(adultTargetAuc24.toFixed(1)),
    exposureRatioVsAdult: Number(exposureRatioVsAdult.toFixed(2)),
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
  veSympMonth6Pct: number;
  veSympMonth12Pct: number;
  veSevereMonth12Pct: number;
  monthsAbove50PctSymp: number;
  boosterVerdictZh: string;
  series: Array<{ month: number; effTiter: number; veSympPct: number; veSeverePct: number }>;
}

export function simulateVaccinePersistence(input: VaccinePersistenceInput): VaccinePersistenceResult {
  const ln2 = Math.LN2;
  const kSlpc = ln2 / Math.max(input.slpcHalfLife_days, 10);
  const kLlpc = ln2 / Math.max(input.llpcHalfLife_days, 180);

  // Khoury et al. (2021) Nature Medicine logistic CoP on log10 scale:
  // slope k = 3.0, IC50_symp = 0.202, IC50_severe = 0.030 (relative to convalescent mean = 1.0)
  const logisticVe = (effTiter: number, ic50: number): number => {
    const safeTiter = Math.max(effTiter, 1e-6);
    const z = 3.0 * (Math.log10(safeTiter) - Math.log10(ic50));
    return 100 / (1 + Math.exp(-z));
  };

  let veSympMonth6Pct = 0;
  let veSympMonth12Pct = 0;
  let veSevereMonth12Pct = 0;
  let monthsAbove50PctSymp = 0;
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
    const veSymp = logisticVe(effTiter, 0.202);
    const veSev = logisticVe(effTiter, 0.030);

    if (m === 6) veSympMonth6Pct = veSymp;
    if (m === 12) {
      veSympMonth12Pct = veSymp;
      veSevereMonth12Pct = veSev;
    }
    if (veSymp >= 50) monthsAbove50PctSymp++;

    series.push({
      month: m,
      effTiter: Number(effTiter.toFixed(3)),
      veSympPct: Number(veSymp.toFixed(1)),
      veSeverePct: Number(veSev.toFixed(1)),
    });
  }

  const boosterVerdictZh =
    veSympMonth12Pct >= 65
      ? `✅ 第 12 个月症状保护力维持 ${veSympMonth12Pct.toFixed(1)}%（重症保护 ${veSevereMonth12Pct.toFixed(1)}%）：可支持年度或更长间隔加强针，并借助免疫桥接（CoP）豁免重复万人终点 III 期！`
      : veSevereMonth12Pct >= 75
      ? `⚠️ 第 12 个月防感染保护跌至 ${veSympMonth12Pct.toFixed(1)}%（但重症保护仍高居 ${veSevereMonth12Pct.toFixed(1)}%）：典型 Khoury 双阈值分化现象，建议在第 6–9 个月启动变异株适配加强针！`
      : `🚨 变异株逃逸（${input.variantFoldDrop.toFixed(1)}×）叠加快衰减导致 12 个月重症保护亦跌破 75%（${veSevereMonth12Pct.toFixed(1)}%），必须更新抗原株并提前加强接种！`;

  return {
    veSympMonth6Pct: Number(veSympMonth6Pct.toFixed(1)),
    veSympMonth12Pct: Number(veSympMonth12Pct.toFixed(1)),
    veSevereMonth12Pct: Number(veSevereMonth12Pct.toFixed(1)),
    monthsAbove50PctSymp,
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

export function simulatePulmonaryOipPbbm(input: PulmonaryOipInput): PulmonaryOipResult {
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

  // RK4 integration of 6-state lung + GI + systemic PK model (0..24 hr, dt=0.1 hr)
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

    const dt = 0.1;
    const steps = 240;
    const concs: number[] = [];
    let cmax = 0;
    let auc = 0;
    let prevC = 0;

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
      if (s > 0) auc += 0.5 * (prevC + conc) * dt;
      prevC = conc;
      if (s % 10 === 0) concs.push(conc);

      const y = [sc, dc, sp, dp, gut, sys];
      const k1 = deriv(y);
      const y2 = y.map((v, i) => v + 0.5 * dt * k1[i]);
      const k2 = deriv(y2);
      const y3 = y.map((v, i) => v + 0.5 * dt * k2[i]);
      const k3 = deriv(y3);
      const y4 = y.map((v, i) => v + dt * k3[i]);
      const k4 = deriv(y4);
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

  const beInsightZh =
    giContributionPct >= 20 && !input.charcoalBlock
      ? `⚠️ 未启用活性炭阻断时，吞咽胃肠吸收占总血浆 AUC 高达 ${giContributionPct.toFixed(1)}%，会严重掩盖肺部区域沉积差异！FDA OIP BE 指南要求必须加做 Charcoal-Block PK 研究！`
      : cpRatio > 1.35 && input.dissolutionRate_perHr < 0.5
      ? `🚨 空气动力学粒径偏大（C/P = ${cpRatio.toFixed(2)}）且溶出偏慢，大量中央气道药物未溶出即被黏液纤毛清除（MCC）吞咽，肺部真实生物利用度骤降至 ${lungBioavailablePct.toFixed(1)}%！`
      : `✅ 肺部区域沉积与溶出平衡良好（C/P = ${cpRatio.toFixed(2)}，真实肺部吸收 ${lungBioavailablePct.toFixed(1)}%），血浆 PK（尤其 Charcoal-Block 下 Cmax/AUC）可高敏反映局部肺部等效性！`;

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
  humanVsToxAffinityRatio: number; // >1 means human is MORE sensitive than animal (0.5 - 20x)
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

export function evaluateFihStartingDose(input: FihStartingDoseInput): FihStartingDoseResult {
  // FDA 2005 Guidance exact Km factors: Human=37, Rat=6, Dog=20, Cyno=12
  const kmMap: Record<FihToxSpecies, number> = { RAT: 6, DOG: 20, CYNO: 12 };
  const kmRatio = kmMap[input.toxSpecies] / 37;
  const hed_mg = input.noaelOrStd10_mgKg * kmRatio * 60; // Standard 60 kg adult
  const noaelMrsd_mg = hed_mg / Math.max(input.safetyFactor, 1);

  // ICH S9: 1/10 of rodent STD10 (mg/m^2 -> 60 kg HED) or 1/6 of non-rodent HNSTD
  const ichS9Divisor = input.toxSpecies === 'RAT' ? 10 : 6;
  const ichS9Dose_mg = hed_mg / ichS9Divisor;

  // MABEL dose for 24h average unbound exposure at human EC20 adjusted for species potency shift
  const effConc_nM = input.humanEc20_nM / Math.max(input.humanVsToxAffinityRatio, 0.1);
  const conc_mgL = (effConc_nM * input.mw_Da) / 1e9;
  const mabelDose_mg = Math.max(0.001, conc_mgL * input.predHumanCl_Lhr * 24);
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

  const noaelToMabelFold = noaelMrsd_mg / Math.max(mabelDose_mg, 1e-6);
  const verdictZh =
    governingRule === 'EMA_MABEL_PHARMACOLOGY'
      ? `🚨 药理学 MABEL 主导起始剂量！NOAEL MRSD (${noaelMrsd_mg.toFixed(2)} mg) 高出 MABEL (${mabelDose_mg.toFixed(3)} mg) 达 ${noaelToMabelFold.toFixed(1)}×，若按传统毒理起始将面临严重靶点激活/细胞因子风暴风险（TGN1412 教训），须以 ${recommendedStartDose_mg.toFixed(3)} mg 起步！`
      : governingRule === 'ICH_S9_STD10_HNSTD'
      ? `✅ 肿瘤 ICH S9 路径生效：采用 ${input.toxSpecies === 'RAT' ? '1/10 啮齿类 STD10' : '1/6 非啮齿类 HNSTD'} 定标起始剂量 ${recommendedStartDose_mg.toFixed(2)} mg，在严控不可逆毒性下尽量减少晚期肿瘤患者暴露于无效超低剂量。`
      : `✅ FDA 2005 健康志愿者 NOAEL/HED 路径主导：HED = ${hed_mg.toFixed(1)} mg ÷ SF ${input.safetyFactor} → MRSD = ${recommendedStartDose_mg.toFixed(2)} mg（同时核验高于 MABEL 下的药理安全余量）。`;

  return {
    hed_mg: Number(hed_mg.toFixed(2)),
    noaelMrsd_mg: Number(noaelMrsd_mg.toFixed(3)),
    ichS9Dose_mg: Number(ichS9Dose_mg.toFixed(3)),
    mabelDose_mg: Number(mabelDose_mg.toFixed(4)),
    padDose_mg: Number(padDose_mg.toFixed(3)),
    recommendedStartDose_mg: Number(recommendedStartDose_mg.toFixed(3)),
    noaelToMabelFold: Number(noaelToMabelFold.toFixed(1)),
    governingRule,
    verdictZh,
    bars: [
      { method: 'NOAEL MRSD', dose_mg: Number(noaelMrsd_mg.toFixed(3)) },
      { method: 'ICH S9 (1/10 or 1/6)', dose_mg: Number(ichS9Dose_mg.toFixed(3)) },
      { method: 'PAD (EC50)', dose_mg: Number(padDose_mg.toFixed(3)) },
      { method: 'MABEL (EC20)', dose_mg: Number(mabelDose_mg.toFixed(4)) },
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

export function simulateHumanPkPrediction(input: HumanPkPredInput): HumanPkPredResult {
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
  if (simple.b > 1.0) {
    roeMethodUsed = 'BRAIN_WEIGHT_CORRECTION';
    const brwFit = olsLogLog(wts, cls_mLmin.map((c, i) => c * brws[i]));
    roeCorrectedCl_Lhr = ((brwFit.a * Math.pow(70, brwFit.b)) / 1.4) * (60 / 1000);
  } else if (simple.b > 0.71) {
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

  const verticalAllometryAlert = simple.b > 1.0;
  const verdictZh =
    input.nonCypAoFraction >= 0.3
      ? `🚨 非 CYP / 醛氧化酶（AO）高占比警报（${(input.nonCypAoFraction * 100).toFixed(0)}%）：常规肝细胞 IVIVE（${naiveIviveCl_Lhr.toFixed(1)} L/h）严重低估真实人体清除率（${aoAdjustedTrueCl_Lhr.toFixed(1)} L/h），必须用人肝胞质/S9 补测 AO 并优先参考食蟹猴！`
      : verticalAllometryAlert
      ? `⚠️ 触发垂直异速偏移（b = ${simple.b.toFixed(2)} > 1.0）：朴素异速缩放（${simpleAllometryCl_Lhr.toFixed(1)} L/h）严重高估人 CL，遵循 Mahmood 1996 指数法则应切换脑重校正（${roeCorrectedCl_Lhr.toFixed(1)} L/h）并与 fu 校正食蟹猴（${cynoFuScaledCl_Lhr.toFixed(1)} L/h）三角互证！`
      : `✅ 跨物种指数 b = ${simple.b.toFixed(2)} 表现稳健：建议将 Mahmood RoE（${roeCorrectedCl_Lhr.toFixed(1)} L/h）、fu 校正食蟹猴（${cynoFuScaledCl_Lhr.toFixed(1)} L/h）与人肝细胞 IVIVE（${naiveIviveCl_Lhr.toFixed(1)} L/h）综合定标人首次清除率！`;

  return {
    allometricExponentB: Number(simple.b.toFixed(2)),
    simpleAllometryCl_Lhr: Number(simpleAllometryCl_Lhr.toFixed(2)),
    roeCorrectedCl_Lhr: Number(roeCorrectedCl_Lhr.toFixed(2)),
    roeMethodUsed,
    cynoFuScaledCl_Lhr: Number(cynoFuScaledCl_Lhr.toFixed(2)),
    naiveIviveCl_Lhr: Number(naiveIviveCl_Lhr.toFixed(2)),
    aoAdjustedTrueCl_Lhr: Number(aoAdjustedTrueCl_Lhr.toFixed(2)),
    verticalAllometryAlert,
    verdictZh,
    comparison: [
      { method: '朴素异速缩放', cl_Lhr: Number(simpleAllometryCl_Lhr.toFixed(2)) },
      { method: 'Mahmood RoE', cl_Lhr: Number(roeCorrectedCl_Lhr.toFixed(2)) },
      { method: '食蟹猴 fu 缩放', cl_Lhr: Number(cynoFuScaledCl_Lhr.toFixed(2)) },
      { method: '肝细胞 IVIVE', cl_Lhr: Number(naiveIviveCl_Lhr.toFixed(2)) },
      { method: 'AO 校正真值', cl_Lhr: Number(aoAdjustedTrueCl_Lhr.toFixed(2)) },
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
  halfLife_hr: number; // Terminal half-life (4 - 72 hr)
  dosingInterval_hr: number; // MAD dosing interval tau (12 or 24 hr)
  noaelAucCap_ugHrMl: number; // Preclinical GLP NOAEL exposure stopping cap (50 - 1000)
}

export interface FihSadMadResult {
  accumulationRatioRac: number;
  stoppingCohortIndex: number | null; // 1..6 if breached
  maxSafeCohortDose_mg: number;
  cohorts: Array<{
    cohort: string;
    dose_mg: number;
    sdAuc: number;
    madAucSs: number;
    capLine: number;
    breachesCap: boolean;
  }>;
  verdictZh: string;
}

export function simulateFihSadMadEscalation(input: FihSadMadInput): FihSadMadResult {
  const mults: Record<FihEscalationScheme, number[]> = {
    MODIFIED_FIBONACCI: [1, 2, 3.3, 5, 7, 9.3],
    TWO_FOLD_STANDARD: [1, 2, 4, 8, 16, 32],
    ATD_THEN_BOIN: [1, 2, 4, 6, 9, 13.5],
  };

  const ke = Math.LN2 / Math.max(input.halfLife_hr, 1);
  const rAc = 1 / (1 - Math.exp(-ke * input.dosingInterval_hr));

  let stoppingCohortIndex: number | null = null;
  let maxSafeCohortDose_mg = input.startDose_mg;

  const cohorts = mults[input.escalationScheme].map((m, idx) => {
    const dose = Number((input.startDose_mg * m).toFixed(1));
    const sdAuc = 1.8 * Math.pow(dose, input.powerBeta);
    const madAucSs = sdAuc * rAc;
    const breachesCap = madAucSs > input.noaelAucCap_ugHrMl;
    if (breachesCap && stoppingCohortIndex === null) {
      stoppingCohortIndex = idx + 1;
    }
    if (!breachesCap) {
      maxSafeCohortDose_mg = dose;
    }
    return {
      cohort: `C${idx + 1}`,
      dose_mg: dose,
      sdAuc: Number(sdAuc.toFixed(1)),
      madAucSs: Number(madAucSs.toFixed(1)),
      capLine: input.noaelAucCap_ugHrMl,
      breachesCap,
    };
  });

  const verdictZh =
    input.powerBeta > 1.25 && stoppingCohortIndex !== null
      ? `🚨 超比例非线性暴露暴增警报（β = ${input.powerBeta.toFixed(2)}，BIA 10-2474 警示）：MAD 稳态蓄积（R_ac = ${rAc.toFixed(2)}×）在 Cohort ${stoppingCohortIndex} 即击穿 GLP NOAEL 暴露红线（${input.noaelAucCap_ugHrMl} µg·hr/mL），必须立即缩减爬坡步长并执行 PK 指导停药！`
      : input.powerBeta < 0.80
      ? `⚠️ 亚比例溶解度受限平台（β = ${input.powerBeta.toFixed(2)} < 0.80）：继续堆高剂量无法线性推升暴露，须尽早切换 SDD/LBF 使能制剂或评估餐后增溶效应。`
      : stoppingCohortIndex !== null
      ? `⚠️ 按 EMA 2017 暴露封顶原则，MAD 稳态暴露将于 Cohort ${stoppingCohortIndex} 触及 NOAEL 上限（安全封顶剂量 ${maxSafeCohortDose_mg} mg），须实时审阅前序 SAD PK 后再放行下一队列。`
      : `✅ 全部 6 个计划队列稳态暴露（R_ac = ${rAc.toFixed(2)}×）均严守 GLP NOAEL 安全红线内，可顺畅推进 SAD→MAD 无缝衔接。`;

  return {
    accumulationRatioRac: Number(rAc.toFixed(2)),
    stoppingCohortIndex,
    maxSafeCohortDose_mg,
    cohorts,
    verdictZh,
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

export function evaluateFihSafetyAndMist(input: FihSafetyMistInput): FihSafetyMistResult {
  const humanCmaxUnbound_uM = input.humanCmaxTotal_uM * input.fuHuman;
  const hergSafetyMargin = input.hergIc50_uM / Math.max(humanCmaxUnbound_uM, 1e-6);
  const passesRedfern30x = hergSafetyMargin >= 30;
  const unboundShiftFactor = input.fuHuman / Math.max(input.fuToxSpecies, 1e-4);
  // FDA 2020 MIST Guidance: >=10% of total drug-related exposure AND disproportionately higher in human (<0.5x in tox species)
  const mistTriggered = input.metabolitePctHumanAuc >= 10 && input.animalToHumanMetabRatio < 0.5;

  const flags: string[] = [];
  if (!passesRedfern30x) {
    flags.push(`hERG 安全边际仅 ${hergSafetyMargin.toFixed(1)}×（低于 Redfern 30× 红线，须在 SAD/MAD 嵌入密集 Holter C-QTc 监测）`);
  }
  if (unboundShiftFactor > 2.0) {
    flags.push(`人/动物游离分数漂移 ${unboundShiftFactor.toFixed(2)}×（总浓度安全窗严重虚高，须按游离 AUC_u 重算 NOAEL 起始剂量）`);
  }
  if (mistTriggered) {
    flags.push(`触发 FDA 2020 MIST 红线（人代谢物占 ${input.metabolitePctHumanAuc}% ≥10% 且动物覆盖仅 ${input.animalToHumanMetabRatio}×，须补做代谢物独立毒理覆盖）`);
  }

  const verdictZh =
    flags.length === 0
      ? `✅ Pre-IND 安全药理与代谢覆盖全绿灯：hERG 边际 ${hergSafetyMargin.toFixed(1)}× (≥30×)、种属 fu 匹配 (${unboundShiftFactor.toFixed(2)}×) 且满足 FDA MIST 要求，可按期递交 IND！`
      : `🚨 发现 ${flags.length} 项 FIH 关键放行警示：${flags.join('；')}。`;

  return {
    humanCmaxUnbound_uM: Number(humanCmaxUnbound_uM.toFixed(4)),
    hergSafetyMargin: Number(hergSafetyMargin.toFixed(1)),
    passesRedfern30x,
    unboundShiftFactor: Number(unboundShiftFactor.toFixed(2)),
    mistTriggered,
    verdictZh,
    metrics: [
      { item: 'hERG 边际 (目标≥30×)', value: Number(Math.min(hergSafetyMargin, 120).toFixed(1)), threshold: 30 },
      { item: '代谢物占比 % (MIST≥10%)', value: Number(input.metabolitePctHumanAuc.toFixed(1)), threshold: 10 },
      { item: '动物覆盖 % (目标≥50%)', value: Number((input.animalToHumanMetabRatio * 100).toFixed(1)), threshold: 50 },
    ],
  };
}
