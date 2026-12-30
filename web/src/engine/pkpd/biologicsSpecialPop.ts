// ============================================================================
// 7. C07: CNS Amyloid mAb — IV vs SC Cmax/AUC, APOE ε4 ARIA-E & PET SUVR
// ============================================================================

export interface CnsAriaInput {
  route: 'IV_Q2W' | 'SC_QW'; // IV 10 mg/kg Q2W vs SC 720/360 mg QW
  dose_mg: number; // Per-dose mg (IV ~750 mg for 75 kg; SC ~360-720 mg)
  scBioavailability: number; // Typical SC mAb F ~ 0.50-0.70
  apoeGenotype: 'NON_CARRIER' | 'HETEROZYGOTE' | 'HOMOZYGOTE';
  cl_Lday: number; // Typical CL ~ 0.37 L/day
}

export interface CnsAriaResult {
  cmaxSs_ugMl: number;
  cavgSs_ugMl: number;
  peakToTroughRatio: number;
  ariaEProbabilityPct: number;
  amyloidReduction18mPct: number;
  series: Array<{
    day: number;
    conc_ugMl: number;
    amyloidPlaquePct: number;
  }>;
}

export function simulateCnsAriaScBridge(input: CnsAriaInput): CnsAriaResult {
  const isSc = input.route === 'SC_QW';
  const tau = isSc ? 7 : 14;
  const f = isSc ? input.scBioavailability : 1.0;
  const ka = 0.28; // 1/day SC absorption rate (~2.5 day absorption half-life)
  const v = 5.5; // L apparent central+distribution volume
  const kel = input.cl_Lday / v;

  const dt = 0.25;
  const totalDays = 112; // 16 weeks -> steady state
  const steps = Math.round(totalDays / dt);
  const tauSteps = Math.round(tau / dt);

  let depot = 0;
  let central = 0;
  const concArr: number[] = [];

  for (let s = 0; s <= steps; s++) {
    if (s % tauSteps === 0 && s < steps) {
      if (isSc) depot += input.dose_mg * f;
      else central += input.dose_mg;
    }
    concArr.push(central / v); // ug/mL
    // RK4 step
    const deriv = (d: number, c: number) => [
      -ka * d,
      ka * d - kel * c,
    ] as const;
    const [k1d, k1c] = deriv(depot, central);
    const [k2d, k2c] = deriv(depot + 0.5 * dt * k1d, central + 0.5 * dt * k1c);
    const [k3d, k3c] = deriv(depot + 0.5 * dt * k2d, central + 0.5 * dt * k2c);
    const [k4d, k4c] = deriv(depot + dt * k3d, central + dt * k3c);
    depot = Math.max(0, depot + (dt / 6) * (k1d + 2 * k2d + 2 * k3d + k4d));
    central = Math.max(0, central + (dt / 6) * (k1c + 2 * k2c + 2 * k3c + k4c));
  }

  // Last steady-state interval metrics
  const startIdx = steps - tauSteps;
  let cmax = 0;
  let ctrough = Infinity;
  let auc = 0;
  for (let s = startIdx; s <= steps; s++) {
    cmax = Math.max(cmax, concArr[s]);
    ctrough = Math.min(ctrough, concArr[s]);
    if (s < steps) auc += 0.5 * (concArr[s] + concArr[s + 1]) * dt;
  }
  const cavg = auc / tau;
  const peakToTroughRatio = cmax / Math.max(ctrough, 0.1);

  // Calibrated ARIA-E logistic risk driven by steady-state Cmax + APOE e4 genotype
  const apoeShift =
    input.apoeGenotype === 'HOMOZYGOTE'
      ? 1.75
      : input.apoeGenotype === 'HETEROZYGOTE'
      ? 0.55
      : -0.45;
  const logitAria = -3.35 + 0.0068 * cmax + apoeShift;
  const ariaEProbabilityPct = (1 / (1 + Math.exp(-logitAria))) * 100;

  // Amyloid PET plaque clearance driven by Cavg (Hill Emax at 18 months)
  const amyloidReduction18mPct = (85 * Math.pow(cavg, 1.3)) / (Math.pow(65, 1.3) + Math.pow(cavg, 1.3));

  // Visual 16-week PK & progressive plaque clearance curve
  const kClear = (amyloidReduction18mPct / 100) / 180; // illustrative progression rate
  const series: CnsAriaResult['series'] = [];
  for (let s = 0; s <= steps; s += 4) {
    const day = s * dt;
    const plaque = 100 * Math.exp(-kClear * day);
    series.push({
      day: Number(day.toFixed(1)),
      conc_ugMl: Number(concArr[s].toFixed(1)),
      amyloidPlaquePct: Number(plaque.toFixed(1)),
    });
  }

  return {
    cmaxSs_ugMl: Number(cmax.toFixed(1)),
    cavgSs_ugMl: Number(cavg.toFixed(1)),
    peakToTroughRatio: Number(peakToTroughRatio.toFixed(2)),
    ariaEProbabilityPct: Number(ariaEProbabilityPct.toFixed(1)),
    amyloidReduction18mPct: Number(amyloidReduction18mPct.toFixed(1)),
    series,
  };
}

// ============================================================================
// 8. C08: GalNAc-siRNA — Plasma PK vs Hepatic RISC Indirect-Response PD
// ============================================================================

export interface SirnaInput {
  dose_mg: number; // e.g., 284 mg inclisiran
  includeMonth3Booster: boolean; // Day 90 loading booster
  maintenanceInterval_days: number; // e.g., 180 days (Q6M)
  hepaticUptakeFactor: number; // 1.0 normal ASGPR; 0.65 moderate/severe hepatic impairment
  plasmaHalfLife_hr: number; // ~9 hr
}

export interface SirnaResult {
  plasmaCmax_ngMl: number;
  day180LdlReductionPct: number;
  day360LdlReductionPct: number;
  timeAveragedLdlReductionPct: number;
  series: Array<{
    day: number;
    plasmaConc_ngMl: number;
    hepaticRiscPct: number;
    ldlChangePct: number;
  }>;
}

export function simulateSirnaPkPd(input: SirnaInput): SirnaResult {
  // Plasma rapid absorption/elimination (t1/2 ~9 hr => 0.375 days)
  // vs Hepatic RISC catalytic complex slow turnover (t1/2 ~ 75 days)
  // -> Indirect response model on PCSK9/LDL-C
  const kRiscElim = Math.LN2 / 95; // 1/day hepatic RISC decay (~95d persistence calibrated to ~50% ORION LDL-C reduction)
  const kOutLdl = Math.LN2 / 7; // 1/day LDL-C turnover (~7 days)
  const ed50Risc = 14; // hepatic RISC units for 50% of Emax
  const emaxLdl = 58; // max % LDL-C reduction (~50-55% clinical)

  const doseDays = [0];
  if (input.includeMonth3Booster) {
    doseDays.push(90);
    for (let d = 90 + input.maintenanceInterval_days; d <= 360; d += input.maintenanceInterval_days) {
      doseDays.push(d);
    }
  } else {
    for (let d = input.maintenanceInterval_days; d <= 360; d += input.maintenanceInterval_days) {
      doseDays.push(d);
    }
  }

  // Exact analytical plasma Cmax estimate for 284 mg SC (~500 ng/mL reference)
  const plasmaCmax_ngMl = 500 * (input.dose_mg / 284);
  const kElPlasmaDay = (Math.LN2 / input.plasmaHalfLife_hr) * 24;

  const dt = 0.5; // days
  const totalDays = 360;
  const steps = Math.round(totalDays / dt);
  const doseStepSet = new Set(doseDays.map((d) => Math.round(d / dt)));

  let risc = 0; // hepatic RISC loaded amount (scaled units)
  let ldlPct = 100; // % of baseline LDL-C
  const riscLoadPerDose = 100 * (input.dose_mg / 284) * input.hepaticUptakeFactor;

  const series: SirnaResult['series'] = [];
  let sumRed = 0;
  let countAfter30 = 0;
  let day180Red = 0;
  let day360Red = 0;

  for (let s = 0; s <= steps; s++) {
    const day = s * dt;
    if (doseStepSet.has(s)) {
      risc += riscLoadPerDose;
    }

    // Approximate rapid plasma pulse from most recent dose (for visual contrast)
    let plasma = 0;
    for (const dd of doseDays) {
      if (day >= dd && day - dd <= 5) {
        const dtDose = day - dd;
        // Rapid peak then exponential decay (t1/2 ~9 hr)
        plasma += plasmaCmax_ngMl * Math.exp(-kElPlasmaDay * dtDose);
      }
    }

    const redPct = 100 - ldlPct;
    if (Math.abs(day - 180) < 0.01) day180Red = redPct;
    if (Math.abs(day - 360) < 0.01) day360Red = redPct;
    if (day >= 30) {
      sumRed += redPct;
      countAfter30 += 1;
    }

    if (s % 6 === 0 || doseStepSet.has(s)) {
      series.push({
        day: Number(day.toFixed(1)),
        plasmaConc_ngMl: Number(plasma.toFixed(1)),
        hepaticRiscPct: Number(Math.min(180, risc).toFixed(1)),
        ldlChangePct: Number((-redPct).toFixed(1)),
      });
    }

    // RK4 update for hepatic RISC + indirect response LDL-C
    const deriv = (r: number, l: number) => {
      const inhib = (emaxLdl / 100) * (r / (ed50Risc + r));
      const dR = -kRiscElim * r;
      const dL = kOutLdl * 100 * (1 - inhib) - kOutLdl * l;
      return [dR, dL] as const;
    };
    const [k1r, k1l] = deriv(risc, ldlPct);
    const [k2r, k2l] = deriv(risc + 0.5 * dt * k1r, ldlPct + 0.5 * dt * k1l);
    const [k3r, k3l] = deriv(risc + 0.5 * dt * k2r, ldlPct + 0.5 * dt * k2l);
    const [k4r, k4l] = deriv(risc + dt * k3r, ldlPct + dt * k3l);
    risc = Math.max(0, risc + (dt / 6) * (k1r + 2 * k2r + 2 * k3r + k4r));
    ldlPct = Math.max(25, Math.min(100, ldlPct + (dt / 6) * (k1l + 2 * k2l + 2 * k3l + k4l)));
  }

  return {
    plasmaCmax_ngMl: Number(plasmaCmax_ngMl.toFixed(1)),
    day180LdlReductionPct: Number(day180Red.toFixed(1)),
    day360LdlReductionPct: Number(day360Red.toFixed(1)),
    timeAveragedLdlReductionPct: Number((sumRed / Math.max(countAfter30, 1)).toFixed(1)),
    series,
  };
}

// ============================================================================
// 9. C09: CAR-T Cellular Kinetics (Expansion, Contraction & Persistence)
// ============================================================================

export interface CartCkInput {
  infusedDose_millions: number; // e.g., 100 million CAR+ T cells
  baselineTumorBurden: number; // Relative scale 0.3 (low) to 2.5 (high)
  lymphodepletionAdequate: boolean; // Adequate Flu/Cy lymphodepletion boosts expansion rate
  tocilizumabGiven: boolean; // Downstream IL-6R blockade mitigates CRS without halting CAR-T expansion
}

export interface CartCkResult {
  cmax_copiesUg: number;
  tmax_days: number;
  auc0to28d_copiesDayUg: number;
  day90Persistence_copiesUg: number;
  severeCrsRiskPct: number;
  crProbabilityPct: number;
  series: Array<{
    day: number;
    effector_copiesUg: number;
    memory_copiesUg: number;
    totalCarT_copiesUg: number;
  }>;
}

export function simulateCartCellularKinetics(input: CartCkInput): CartCkResult {
  // Stein et al. / Kymriah-inspired piecewise mechanistic expansion -> contraction + memory persistence
  // Note: CAR-T Cmax is driven weakly by infused dose (log-damped) and strongly by tumor antigen burden & lymphodepletion!
  const rhoBase = input.lymphodepletionAdequate ? 0.72 : 0.42; // 1/day net expansion rate
  const tmax = input.lymphodepletionAdequate ? 10 : 12; // median ~10 days in Kymriah ELIANA
  const alphaContraction = 0.16; // 1/day effector contraction
  const betaMemory = 0.008; // 1/day slow memory persistence (~86-day t1/2)
  const memFraction = 0.08; // fraction transitioning to long-lived memory CAR-T

  // Initial seed proportional to weak power of infused dose (dose-exposure independence!) * tumor burden amplification
  const seed =
    18 *
    Math.pow(input.infusedDose_millions / 100, 0.2) *
    (0.55 + 0.75 * input.baselineTumorBurden);

  const dt = 0.25;
  const totalDays = 90;
  const steps = Math.round(totalDays / dt);

  let eff = seed;
  let mem = 0;
  let cmax = 0;
  let auc28 = 0;
  const series: CartCkResult['series'] = [];

  for (let s = 0; s <= steps; s++) {
    const day = s * dt;
    const total = eff + mem;
    if (total > cmax) cmax = total;
    if (day < 28) auc28 += total * dt;

    if (s % 4 === 0) {
      series.push({
        day: Number(day.toFixed(1)),
        effector_copiesUg: Number(eff.toFixed(0)),
        memory_copiesUg: Number(mem.toFixed(0)),
        totalCarT_copiesUg: Number(total.toFixed(0)),
      });
    }

    // The final sample is the endpoint. Keep the summary on that same day.
    if (s === steps) break;

    if (day < tmax) {
      // Exponential antigen-driven expansion
      eff = eff * Math.exp(rhoBase * dt);
      if (day + dt >= tmax) {
        mem = eff * memFraction;
        eff = eff * (1 - memFraction);
      }
    } else {
      // Bi-exponential contraction + memory persistence
      eff = eff * Math.exp(-alphaContraction * dt);
      mem = mem * Math.exp(-betaMemory * dt);
    }
  }

  const day90Persistence = eff + mem;
  // CR probability rises with log10(AUC0-28d); Severe CRS rises with Cmax * tumor burden, reduced by tocilizumab
  const logAuc = Math.log10(Math.max(auc28, 10));
  const crProbabilityPct = (1 / (1 + Math.exp(-(2.1 * (logAuc - 4.4))))) * 100;
  const logCmax = Math.log10(Math.max(cmax, 10));
  const tociShift = input.tocilizumabGiven ? -0.9 : 0;
  const severeCrsRiskPct =
    (1 / (1 + Math.exp(-(2.4 * (logCmax - 4.55) + 0.7 * (input.baselineTumorBurden - 1.0) + tociShift)))) * 100;

  return {
    cmax_copiesUg: Math.round(cmax),
    tmax_days: tmax,
    auc0to28d_copiesDayUg: Math.round(auc28),
    day90Persistence_copiesUg: Math.round(day90Persistence),
    severeCrsRiskPct: Number(severeCrsRiskPct.toFixed(1)),
    crProbabilityPct: Number(crProbabilityPct.toFixed(1)),
    series,
  };
}

// ============================================================================
// 10. C10: Pediatric Extrapolation — Weight-Tiered mAb Exposure Matching
// ============================================================================

export interface PediatricBridgeInput {
  tier1Dose_mg: number; // 15 to <30 kg Q4W dose (e.g., 300 mg Q4W)
  tier2Dose_mg: number; // 30 to <60 kg Q2W dose (e.g., 200 mg Q2W)
  tier3Dose_mg: number; // >=60 kg Q2W dose (e.g., 300 mg Q2W)
  allometricExponent: number; // Typical mAb CL weight exponent ~ 0.75
}

export interface PediatricWeightPoint {
  weight_kg: number;
  regimenLabel: string;
  cavgSs_ugMl: number;
  adultMedian_ugMl: number;
  adultP5_ugMl: number;
  adultP95_ugMl: number;
  withinAdultBand: boolean;
}

export interface PediatricBridgeResult {
  adultRefCavg_ugMl: number;
  pediatricMatchRatePct: number;
  points: PediatricWeightPoint[];
}

export function simulatePediatricWeightTiers(input: PediatricBridgeInput): PediatricBridgeResult {
  // Dupilumab-inspired SC mAb linear+TMDD effective clearance allometric scaling
  // Reference 75 kg adult receiving 300 mg Q2W (F = 0.64, CL = 0.14 L/day)
  const f = 0.64;
  const clRef = 0.14; // L/day at 75 kg
  const adultRefCavg = (300 * f) / (clRef * 14); // mg/L = ug/mL (~97.96 ug/mL)
  const adultP5 = adultRefCavg * 0.55;
  const adultP95 = adultRefCavg * 1.75; // ~34% CV log-normal 95th percentile exp(1.645*0.34)

  const weights = [15, 20, 25, 29, 30, 38, 45, 55, 59, 60, 75, 90];
  let matched = 0;

  const points: PediatricWeightPoint[] = weights.map((wt) => {
    const cl = clRef * Math.pow(wt / 75, input.allometricExponent);
    let dose: number;
    let tau: number;
    let label: string;
    if (wt < 30) {
      dose = input.tier1Dose_mg;
      tau = 28;
      label = `${dose} mg Q4W`;
    } else if (wt < 60) {
      dose = input.tier2Dose_mg;
      tau = 14;
      label = `${dose} mg Q2W`;
    } else {
      dose = input.tier3Dose_mg;
      tau = 14;
      label = `${dose} mg Q2W`;
    }
    const cavg = (dose * f) / (cl * tau);
    const ok = cavg >= adultP5 && cavg <= adultP95;
    if (ok) matched += 1;

    return {
      weight_kg: wt,
      regimenLabel: label,
      cavgSs_ugMl: Number(cavg.toFixed(1)),
      adultMedian_ugMl: Number(adultRefCavg.toFixed(1)),
      adultP5_ugMl: Number(adultP5.toFixed(1)),
      adultP95_ugMl: Number(adultP95.toFixed(1)),
      withinAdultBand: ok,
    };
  });

  return {
    adultRefCavg_ugMl: Number(adultRefCavg.toFixed(1)),
    pediatricMatchRatePct: Number(((matched / weights.length) * 100).toFixed(0)),
    points,
  };
}

// ============================================================================
// 11. C11: Immunogenicity (ADA / NAb) Clearance Acceleration & Drug Tolerance
// ============================================================================

export interface AdaImpactInput {
  adaClMultiplier: number; // 1.0 = ADA-, 1.5 = low titer, 3.5 = high-titer persistent ADA
  adaOnsetWeek: number; // Week when ADA emerges (e.g., Week 8)
  isNeutralizing: boolean; // NAb directly blocks target binding in addition to CL acceleration
  assayDrugTolerance_ugMl: number; // Assay drug tolerance limit (ug/mL); troughs above this yield false negatives!
}

export interface AdaImpactResult {
  week12TroughAdaNeg_ugMl: number;
  week52TroughAdaPos_ugMl: number;
  week12BiomarkerRedPct: number;
  week52BiomarkerRedPct: number;
  falseNegativeRiskAtWeek12: boolean;
  series: Array<{
    week: number;
    troughNeg_ugMl: number;
    troughPos_ugMl: number;
    effectNegPct: number;
    effectPosPct: number;
  }>;
}

export function simulateAdaImpact(input: AdaImpactInput): AdaImpactResult {
  // 150 mg SC Q2W mAb (bococizumab/autoimmune biologic inspired) over 52 weeks
  const dose = 150;
  const f = 0.65;
  const v = 5.0;
  const clBase = 0.25; // L/day
  const ec50 = 6.0; // ug/mL for target suppression
  const emax = 62; // % max biomarker/LDL/inflammation reduction

  const series: AdaImpactResult['series'] = [];
  let wk12Neg = 0;
  let wk52Pos = 0;
  let wk12Eff = 0;
  let wk52Eff = 0;

  for (let wk = 2; wk <= 52; wk += 2) {
    // Approximate steady-state trough with smooth onset of ADA clearance acceleration
    const clNeg = clBase;
    const ramp = wk < input.adaOnsetWeek ? 0 : 1 - Math.exp(-(wk - input.adaOnsetWeek) / 6);
    const clPos = clBase * (1 + (input.adaClMultiplier - 1) * ramp);

    const kNeg = clNeg / v;
    const kPos = clPos / v;
    const accumNeg = 1 - Math.exp(-kNeg * wk * 7);
    const accumPos = 1 - Math.exp(-kPos * wk * 7);

    const troughNeg = ((dose * f) / v) * (Math.exp(-kNeg * 14) / (1 - Math.exp(-kNeg * 14))) * accumNeg;
    const troughPos = ((dose * f) / v) * (Math.exp(-kPos * 14) / (1 - Math.exp(-kPos * 14))) * accumPos;

    // Neutralizing antibodies reduce effective free potency (raise apparent EC50 by 4x at full titer)
    const ec50Eff = input.isNeutralizing ? ec50 * (1 + 3.5 * ramp) : ec50;
    const effNeg = (emax * troughNeg) / (ec50 + troughNeg);
    const effPos = (emax * troughPos) / (ec50Eff + troughPos);

    if (wk === 12) {
      wk12Neg = troughNeg;
      wk12Eff = effPos;
    }
    if (wk === 52) {
      wk52Pos = troughPos;
      wk52Eff = effPos;
    }

    series.push({
      week: wk,
      troughNeg_ugMl: Number(troughNeg.toFixed(2)),
      troughPos_ugMl: Number(troughPos.toFixed(2)),
      effectNegPct: Number(effNeg.toFixed(1)),
      effectPosPct: Number(effPos.toFixed(1)),
    });
  }

  return {
    week12TroughAdaNeg_ugMl: Number(wk12Neg.toFixed(2)),
    week52TroughAdaPos_ugMl: Number(wk52Pos.toFixed(2)),
    week12BiomarkerRedPct: Number(wk12Eff.toFixed(1)),
    week52BiomarkerRedPct: Number(wk52Eff.toFixed(1)),
    falseNegativeRiskAtWeek12: wk12Neg > input.assayDrugTolerance_ugMl,
    series,
  };
}

// ============================================================================
// 12. C12: NDA Filing War Room — Organ Impairment & USPI Dose Adjustment
// ============================================================================

export interface OrganImpairmentInput {
  standardDose_mg: number; // e.g., 200 mg QD
  feRenal: number; // Fraction excreted unchanged in urine (0 to 0.95)
  fuNormal: number; // Normal unbound fraction (e.g., 0.05)
  fuImpaired: number; // Unbound fraction in severe impairment (e.g., 0.08 due to hypoalbuminemia)
  safetyCeilingMultiplier: number; // Max tolerated unbound AUC multiple vs normal (e.g., 2.0x)
  efficacyFloorMultiplier: number; // Min effective unbound AUC multiple vs normal (e.g., 0.65x)
}

export interface OrganGroupRow {
  group: string;
  totalAucRatio: number;
  unboundAucRatio: number;
  recommendedDose_mg: number;
  adjustedUnboundRatio: number;
  uspiAction: 'NO_CHANGE' | 'DOSE_REDUCE' | 'AVOID_OR_CONTRAINDICATE';
}

export interface OrganImpairmentResult {
  rows: OrganGroupRow[];
}

export function evaluateOrganImpairmentLabeling(
  input: OrganImpairmentInput
): OrganImpairmentResult {
  // Hepatic + Renal impairment scenarios illustrating why FDA evaluates UNBOUND exposure!
  const scenarios = [
    { group: 'Normal (eGFR ≥90 / CP-A-)', renalRetain: 1.0, hepaticRetain: 1.0, fuRatio: 1.0 },
    { group: 'Mild RI (eGFR 60–89)', renalRetain: 0.72, hepaticRetain: 1.0, fuRatio: 1.05 },
    { group: 'Moderate RI (eGFR 30–59)', renalRetain: 0.45, hepaticRetain: 0.95, fuRatio: 1.15 },
    { group: 'Severe RI (eGFR 15–29)', renalRetain: 0.22, hepaticRetain: 0.88, fuRatio: input.fuImpaired / input.fuNormal },
    { group: 'Moderate HI (Child-Pugh B)', renalRetain: 1.0, hepaticRetain: 0.50, fuRatio: 1.3 },
    { group: 'Severe HI (Child-Pugh C)', renalRetain: 0.95, hepaticRetain: 0.25, fuRatio: input.fuImpaired / input.fuNormal },
  ];

  const availableStrengths = [
    input.standardDose_mg,
    Math.round(input.standardDose_mg * 0.75),
    Math.round(input.standardDose_mg * 0.5),
    Math.round(input.standardDose_mg * 0.25),
  ];

  const rows: OrganGroupRow[] = scenarios.map((sc) => {
    const fHep = 1 - input.feRenal;
    const clTotalRatio = input.feRenal * sc.renalRetain + fHep * sc.hepaticRetain;
    const totalAucRatio = 1 / Math.max(clTotalRatio, 0.1);
    // For low-extraction drugs, CLu = CL / fu => AUCu_ratio = Total_AUC_ratio * (fu_imp / fu_norm)
    const unboundAucRatio = totalAucRatio * sc.fuRatio;

    let recommendedDose = input.standardDose_mg;
    let action: OrganGroupRow['uspiAction'] = 'NO_CHANGE';

    if (unboundAucRatio <= input.safetyCeilingMultiplier) {
      recommendedDose = input.standardDose_mg;
      action = 'NO_CHANGE';
    } else {
      // Find largest commercial tablet strength bringing unbound AUC ratio below safety ceiling & above efficacy floor
      const candidate = availableStrengths.find((d) => {
        const adj = unboundAucRatio * (d / input.standardDose_mg);
        return adj <= input.safetyCeilingMultiplier && adj >= input.efficacyFloorMultiplier;
      });
      if (candidate) {
        recommendedDose = candidate;
        action = 'DOSE_REDUCE';
      } else {
        recommendedDose = 0;
        action = 'AVOID_OR_CONTRAINDICATE';
      }
    }

    const adjustedUnboundRatio =
      recommendedDose > 0 ? unboundAucRatio * (recommendedDose / input.standardDose_mg) : 0;

    return {
      group: sc.group,
      totalAucRatio: Number(totalAucRatio.toFixed(2)),
      unboundAucRatio: Number(unboundAucRatio.toFixed(2)),
      recommendedDose_mg: recommendedDose,
      adjustedUnboundRatio: Number(adjustedUnboundRatio.toFixed(2)),
      uspiAction: action,
    };
  });

  return { rows };
}

// ============================================================================
// 13. C13: PROTAC Catalytic Degrader — Ternary Hook Effect & Target Resynthesis
// ============================================================================

export interface ProtacInput {
  dose_mg: number; // Oral QD dose (e.g., 200 mg)
  foodMultiplier: number; // 1.0 fasted vs 1.8 fed (bRo5 solubility boost)
  targetResynthHalfLife_hr: number; // Protein turnover t1/2 (hr), e.g., 24-72 hr
  kdTarget_nM: number; // POI binding Kd (nM), e.g., 10 nM
  kdE3_nM: number; // E3 ligase (CRBN/VHL) binding Kd (nM), e.g., 250 nM
  cooperativityAlpha: number; // Ternary cooperativity alpha (1-20)
}

export interface ProtacResult {
  cmax_nM: number;
  hookPeakConc_nM: number;
  troughTargetDegradationPct: number;
  maxTargetDegradationPct: number;
  inHookZone: boolean;
  series: Array<{
    hour: number;
    conc_nM: number;
    targetRemainingPct: number;
    ternaryDrivePct: number;
  }>;
}

export function simulateProtacDegrader(input: ProtacInput): ProtacResult {
  // 1-cmt oral PK (MW ~750 Da, V/F = 300 L, t1/2 = 12 hr, ka = 0.6/hr) over 7 days (168 hr)
  const kel = Math.LN2 / 12; // 1/hr
  const ka = 0.6; // 1/hr
  const vF_L = 300;
  // Convert mg/L to nM for MW = 750 g/mol: 1 mg/L = 1333.33 nM
  const mgLtoNm = 1000 / 0.75;
  const kdeg = Math.LN2 / input.targetResynthHalfLife_hr; // 1/hr baseline protein turnover
  const kcatMax = 0.45; // 1/hr max catalytic ubiquitination/degradation rate

  // Ternary complex hook function normalized to its peak at C_hook = sqrt(Kd_T * Kd_E3)
  const hookPeakConc_nM = Math.sqrt(input.kdTarget_nM * input.kdE3_nM);
  const evalTernary = (c: number) => {
    const a = c / input.kdTarget_nM;
    const b = c / input.kdE3_nM;
    // Classic bell-shaped ternary equilibrium normalized to its peak at sqrt(Kd_POI * Kd_E3):
    const bell = (a / ((1 + a) * (1 + b))) * Math.sqrt(input.cooperativityAlpha);
    const bellPeak =
      ((hookPeakConc_nM / input.kdTarget_nM) /
        ((1 + hookPeakConc_nM / input.kdTarget_nM) * (1 + hookPeakConc_nM / input.kdE3_nM))) *
      Math.sqrt(input.cooperativityAlpha);
    return Math.min(1.0, bell / Math.max(bellPeak, 1e-9));
  };

  const dt = 0.25; // hr
  const totalHr = 168; // 7 QD doses
  const steps = Math.round(totalHr / dt);
  const doseIntervalSteps = Math.round(24 / dt);

  let gut = 0;
  let cent = 0;
  let target = 100; // % baseline target protein
  let cmax = 0;
  let minTargetLastDay = 100;
  let maxTargetLastDay = 0;
  const series: ProtacResult['series'] = [];

  for (let s = 0; s <= steps; s++) {
    const hr = s * dt;
    if (s % doseIntervalSteps === 0 && s < steps) {
      gut += input.dose_mg * input.foodMultiplier;
    }
    const conc_nM = (cent / vF_L) * mgLtoNm;
    const ternary = evalTernary(conc_nM);
    if (hr >= 144) {
      cmax = Math.max(cmax, conc_nM);
      minTargetLastDay = Math.min(minTargetLastDay, target);
      maxTargetLastDay = Math.max(maxTargetLastDay, target);
    }
    if (s % 4 === 0) {
      series.push({
        hour: Number(hr.toFixed(1)),
        conc_nM: Number(conc_nM.toFixed(1)),
        targetRemainingPct: Number(target.toFixed(1)),
        ternaryDrivePct: Number((ternary * 100).toFixed(1)),
      });
    }

    // RK4 step
    const deriv = (g: number, cAmt: number, tProt: number) => {
      const cNm = (cAmt / vF_L) * mgLtoNm;
      const tern = evalTernary(cNm);
      const dG = -ka * g;
      const dC = ka * g - kel * cAmt;
      const dT = kdeg * 100 - (kdeg + kcatMax * tern) * tProt;
      return [dG, dC, dT] as const;
    };
    const [k1g, k1c, k1t] = deriv(gut, cent, target);
    const [k2g, k2c, k2t] = deriv(gut + 0.5 * dt * k1g, cent + 0.5 * dt * k1c, target + 0.5 * dt * k1t);
    const [k3g, k3c, k3t] = deriv(gut + 0.5 * dt * k2g, cent + 0.5 * dt * k2c, target + 0.5 * dt * k2t);
    const [k4g, k4c, k4t] = deriv(gut + dt * k3g, cent + dt * k3c, target + dt * k3t);
    gut = Math.max(0, gut + (dt / 6) * (k1g + 2 * k2g + 2 * k3g + k4g));
    cent = Math.max(0, cent + (dt / 6) * (k1c + 2 * k2c + 2 * k3c + k4c));
    target = Math.max(2, Math.min(100, target + (dt / 6) * (k1t + 2 * k2t + 2 * k3t + k4t)));
  }

  return {
    cmax_nM: Number(cmax.toFixed(1)),
    hookPeakConc_nM: Number(hookPeakConc_nM.toFixed(1)),
    troughTargetDegradationPct: Number((100 - maxTargetLastDay).toFixed(1)),
    maxTargetDegradationPct: Number((100 - minTargetLastDay).toFixed(1)),
    inHookZone: cmax > hookPeakConc_nM * 3.0,
    series,
  };
}

// ============================================================================
// 14. C14: Targeted Alpha Therapy (Ac-225) — RBE=5 & Recoil Daughter Kidney Dose
// ============================================================================

export interface AlphaTatInput {
  activityPerCycle_MBq: number; // e.g., 8 MBq (~100 kBq/kg for 80 kg)
  cycles: number; // e.g., 4 cycles Q8W
  recoilKidneyRedistPct: number; // % of recoiled Bi-213/Fr-221 daughters trapped in renal cortex (e.g., 35%)
  rbeFactor: number; // Relative Biological Effectiveness for high-LET alpha (typically 5)
}

export interface AlphaTatResult {
  kidneyPhysicalDose_Gy: number;
  kidneyRbeDose_SvEq: number;
  salivaryRbeDose_SvEq: number;
  tumorRbeDose_SvEq: number;
  severeXerostomiaRiskPct: number;
  lateNephropathyAlert: boolean;
  organComparison: Array<{
    organ: string;
    parentDose_SvEq: number;
    recoilDaughterDose_SvEq: number;
    total_SvEq: number;
  }>;
}

export function simulateAlphaTatRecoil(input: AlphaTatInput): AlphaTatResult {
  // Illustrative Ac-225-PSMA-617 dosimetry benchmarks (Kratochwil et al., JNM 2017):
  // Parent + retained chain kidney ~0.12 Gy/MBq physical -> ~0.60 Sv_RBE5/MBq;
  // Recoil daughter Bi-213 adds additional renal burden scaled by recoilKidneyRedistPct
  const totalMBq = input.activityPerCycle_MBq * input.cycles;
  const parentKidneyPhys = totalMBq * 0.11;
  const recoilKidneyPhys = totalMBq * 0.14 * (input.recoilKidneyRedistPct / 100);
  const kidneyPhysicalDose_Gy = parentKidneyPhys + recoilKidneyPhys;
  const kidneyRbeDose_SvEq = kidneyPhysicalDose_Gy * input.rbeFactor;

  const salivaryParentRbe = totalMBq * 0.44 * input.rbeFactor; // ~2.2 Sv_RBE5/MBq
  const salivaryRecoilRbe = totalMBq * 0.04 * input.rbeFactor;
  const salivaryRbeDose_SvEq = salivaryParentRbe + salivaryRecoilRbe;

  const tumorParentRbe = totalMBq * 1.15 * input.rbeFactor;
  const tumorRecoilLoss = tumorParentRbe * (1 - 0.25 * (input.recoilKidneyRedistPct / 100));

  const severeXerostomiaRiskPct = Math.min(98, (1 / (1 + Math.exp(-(0.12 * (salivaryRbeDose_SvEq - 32))))) * 100);

  return {
    kidneyPhysicalDose_Gy: Number(kidneyPhysicalDose_Gy.toFixed(2)),
    kidneyRbeDose_SvEq: Number(kidneyRbeDose_SvEq.toFixed(1)),
    salivaryRbeDose_SvEq: Number(salivaryRbeDose_SvEq.toFixed(1)),
    tumorRbeDose_SvEq: Number(tumorRecoilLoss.toFixed(1)),
    severeXerostomiaRiskPct: Number(severeXerostomiaRiskPct.toFixed(1)),
    lateNephropathyAlert: kidneyRbeDose_SvEq > 23.0,
    organComparison: [
      {
        organ: 'Kidneys',
        parentDose_SvEq: Number((parentKidneyPhys * input.rbeFactor).toFixed(1)),
        recoilDaughterDose_SvEq: Number((recoilKidneyPhys * input.rbeFactor).toFixed(1)),
        total_SvEq: Number(kidneyRbeDose_SvEq.toFixed(1)),
      },
      {
        organ: 'Salivary Glands',
        parentDose_SvEq: Number(salivaryParentRbe.toFixed(1)),
        recoilDaughterDose_SvEq: Number(salivaryRecoilRbe.toFixed(1)),
        total_SvEq: Number(salivaryRbeDose_SvEq.toFixed(1)),
      },
      {
        organ: 'Tumor Lesions',
        parentDose_SvEq: Number(tumorRecoilLoss.toFixed(1)),
        recoilDaughterDose_SvEq: 0,
        total_SvEq: Number(tumorRecoilLoss.toFixed(1)),
      },
    ],
  };
}

