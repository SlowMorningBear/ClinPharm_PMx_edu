import { roundAtCutoff, snapToCutoff } from './displayPrecision';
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
    preDose?: { conc_ugMl: number };
  }>;
}

export function simulateCnsAriaScBridge(input: CnsAriaInput): CnsAriaResult {
  const isSc = input.route === 'SC_QW';
  const tau = isSc ? 7 : 14;
  const f = isSc ? input.scBioavailability : 1.0;
  const ka = 0.28; // 1/day SC absorption rate (~2.5 day absorption half-life)
  const v = 5.5; // L apparent central+distribution volume
  const kel = input.cl_Lday / v;

  // Periodic steady state sums all past inputs. The 16-week plot below
  // starts drug-free and should not set the reported steady-state metrics.
  const jump = f * input.dose_mg / v;
  const cavg = f * input.dose_mg / (input.cl_Lday * tau);
  const accum = (k: number) => 1 / -Math.expm1(-k * tau);
  const el = accum(kel);
  let cmax = jump * el;
  let ctrough = cmax * Math.exp(-kel * tau);
  if (isSc) {
    // Superpose first-order absorption and elimination, then solve dC/dt = 0.
    if (Math.abs(ka - kel) < 1e-8) {
      // Equal-rate limit of the Bateman function, summed over earlier doses.
      const lag = tau / Math.expm1(kel * tau);
      const at = (t: number) => jump * kel * el * Math.exp(-kel * t) * (t + lag);
      ctrough = at(0);
      cmax = at(1 / kel - lag);
    } else {
      const abs = accum(ka);
      const peakTime = Math.log(ka * abs / (kel * el)) / (ka - kel);
      ctrough = jump * ka * (el - abs) / (ka - kel);
      cmax = jump * el * Math.exp(-kel * peakTime);
    }
  }
  const peakToTroughRatio = cmax / ctrough;

  // Illustrative ARIA-E logistic risk driven by steady-state Cmax + APOE e4 genotype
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
  // Interpolate the 18-month endpoint (30 days/month) on a log scale.
  const kClear = -Math.log1p(-amyloidReduction18mPct / 100) / (18 * 30);
  const totalDays = 112;
  const series: CnsAriaResult['series'] = [];
  for (let day = 0; day <= totalDays; day++) {
    let conc = 0;
    for (let doseDay = 0; doseDay <= day && doseDay < totalDays; doseDay += tau) {
      const age = day - doseDay;
      const bolus = jump * Math.exp(-kel * age);
      const absorption = ka === kel ? ka * age : ka * -Math.expm1((kel - ka) * age) / (ka - kel);
      conc += isSc ? bolus * absorption : bolus;
    }
    const plaque = 100 * Math.exp(-kClear * day);
    series.push({
      day,
      conc_ugMl: Number(conc.toFixed(1)),
      amyloidPlaquePct: Number(plaque.toFixed(1)),
      ...(!isSc && day > 0 && day < totalDays && day % tau === 0 && {
        preDose: { conc_ugMl: Number((conc - jump).toFixed(1)) },
      }),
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
    preDose?: { plasmaConc_ngMl: number; hepaticRiscPct: number };
    hepaticRiscPct: number; // 100 = loading from 284 mg at unit uptake, not occupancy
    ldlChangePct: number;
  }>;
}

export function simulateSirnaPkPd(input: SirnaInput): SirnaResult {
  // Plasma rapid absorption/elimination (t1/2 ~9 hr => 0.375 days)
  // vs Hepatic RISC catalytic complex slow turnover (t1/2 ~ 95 days)
  // -> Indirect response model on PCSK9/LDL-C
  const kRiscElim = Math.LN2 / 95; // 1/day hepatic RISC decay (~95d persistence calibrated to ~50% ORION LDL-C reduction)
  const kOutLdl = Math.LN2 / 7; // 1/day LDL-C turnover (~7 days)
  const ed50Risc = 14; // hepatic RISC units for 50% of Emax
  const emaxLdl = 58; // max % LDL-C reduction (~50-55% clinical)

  if (!Number.isFinite(input.maintenanceInterval_days) || input.maintenanceInterval_days < 0.5) {
    throw new RangeError('Maintenance interval must be at least one 0.5-day simulation step');
  }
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
      // Trapezoids over the full day 30 to day 360 window.
      sumRed += redPct * dt * (day === 30 || day === totalDays ? 0.5 : 1);
    }

    if (s % 6 === 0 || doseStepSet.has(s)) {
      series.push({
        day: Number(day.toFixed(1)),
        plasmaConc_ngMl: Number(plasma.toFixed(1)),
        ...(day > 0 && doseStepSet.has(s) && {
          preDose: {
            plasmaConc_ngMl: Number(Math.max(0, plasma - plasmaCmax_ngMl).toFixed(1)),
            hepaticRiscPct: Number((risc - riscLoadPerDose).toFixed(1)),
          },
        }),
        hepaticRiscPct: Number(risc.toFixed(1)),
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
    timeAveragedLdlReductionPct: Number((sumRed / (totalDays - 30)).toFixed(1)),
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

  // Exact piecewise exponentials. Both subpopulations contract after
  // tmax, and the split conserves the peak total.
  const cmax = seed * Math.exp(rhoBase * tmax);
  const decayArea = (k: number) => -Math.expm1(-k * (28 - tmax)) / k;
  const auc28 = (cmax - seed) / rhoBase + cmax * (
    (1 - memFraction) * decayArea(alphaContraction) + memFraction * decayArea(betaMemory)
  );
  const series: CartCkResult['series'] = [];
  for (let day = 0; day <= 90; day++) {
    const age = day - tmax;
    const eff = age < 0 ? seed * Math.exp(rhoBase * day)
      : cmax * (1 - memFraction) * Math.exp(-alphaContraction * age);
    const mem = age < 0 ? 0 : cmax * memFraction * Math.exp(-betaMemory * age);
    series.push({
      day,
      effector_copiesUg: Math.round(eff),
      memory_copiesUg: Math.round(mem),
      totalCarT_copiesUg: Math.round(eff + mem),
    });
  }

  const day90Persistence = series[90].totalCarT_copiesUg;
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
    day90Persistence_copiesUg: day90Persistence,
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
  // SC mAb linear effective clearance with allometric scaling
  // Reference 75 kg adult receiving 300 mg Q2W (F = 0.64, CL = 0.14 L/day)
  const f = 0.64;
  const clRef = 0.14; // L/day at 75 kg
  const adultRefCavg = (300 * f) / (clRef * 14); // mg/L = ug/mL (~97.96 ug/mL)
  const adultP5 = adultRefCavg * 0.55;
  const adultP95 = adultRefCavg * 1.75; // Assumed reference limits, not fitted population quantiles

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
    const cavg = snapToCutoff((dose * f) / (cl * tau), adultP5, adultP95);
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

  // Instantaneous absorbed fraction per dose. Integrate the ADA ramp
  // over each interval without applying later clearance to past doses.
  const jump = dose * f / v;
  const kWeek = 7 * clBase / v;
  const age = (wk: number) => Math.max(0, wk - input.adaOnsetWeek);
  const rampIntegral = (wk: number) => age(wk) + 6 * Math.expm1(-age(wk) / 6);
  let troughNeg = 0;
  let troughPos = 0;
  for (let wk = 2; wk <= 52; wk += 2) {
    const ramp = -Math.expm1(-age(wk) / 6);
    const area = rampIntegral(wk) - rampIntegral(wk - 2);
    troughNeg = (troughNeg + jump) * Math.exp(-2 * kWeek);
    troughPos = (troughPos + jump) * Math.exp(-kWeek * (2 + (input.adaClMultiplier - 1) * area));

    // At full titer apparent EC50 rises to 4.5 times baseline.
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
  if (!Number.isFinite(input.standardDose_mg) || input.standardDose_mg <= 0) {
    throw new RangeError("Dose adjustment requires a positive finite reference dose");
  }
  if (![input.fuNormal, input.fuImpaired].every(f => f > 0 && f <= 1)
    || !(input.feRenal >= 0 && input.feRenal <= 1)) {
    throw new RangeError('Unbound fractions must be in (0, 1] and the renal fraction in [0, 1]');
  }
  // r and h act on the renal and hepatic clearance of unbound drug.
  // Low extraction, filtration-limited renal elimination, constant F.
  const scenarios = [
    { group: 'Reference (eGFR ≥90, normal liver function)', renalRetain: 1.0, hepaticRetain: 1.0, fuRatio: 1.0 },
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
    const retainedUnboundCl = input.feRenal * sc.renalRetain + fHep * sc.hepaticRetain;
    const unboundAucRatio = 1 / retainedUnboundCl;
    const totalAucRatio = unboundAucRatio / sc.fuRatio;

    // Both boundaries apply to the original dose as well as reductions.
    // Ignore only floating-point noise at mathematically equal boundaries.
    const floor = input.efficacyFloorMultiplier;
    const ceiling = input.safetyCeilingMultiplier;
    const snap = (x: number) => {
      for (const limit of [floor, ceiling]) {
        if (Math.abs(x - limit) <= 8 * Number.EPSILON * limit) return limit;
      }
      return x;
    };
    const display = (x: number) => snap(x) > ceiling
      ? -roundAtCutoff(-snap(x), 2, -ceiling) : roundAtCutoff(snap(x), 2, floor);
    const recommendedDose = availableStrengths.find(d => {
      const adjusted = snap(unboundAucRatio * (d / input.standardDose_mg));
      return adjusted >= floor && adjusted <= ceiling;
    }) ?? 0;
    const action: OrganGroupRow['uspiAction'] = recommendedDose === 0
      ? 'AVOID_OR_CONTRAINDICATE'
      : recommendedDose === input.standardDose_mg ? 'NO_CHANGE' : 'DOSE_REDUCE';

    const adjustedUnboundRatio =
      recommendedDose > 0 ? unboundAucRatio * (recommendedDose / input.standardDose_mg) : 0;

    return {
      group: sc.group,
      totalAucRatio: Number(totalAucRatio.toFixed(2)),
      unboundAucRatio: display(unboundAucRatio),
      recommendedDose_mg: recommendedDose,
      adjustedUnboundRatio: display(adjustedUnboundRatio),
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

  // Dimensionless non-depletion proxy. A fixed half-drive signal of 1
  // preserves the effect of cooperativity without moving the hook peak.
  const hookPeakConc_nM = Math.sqrt(input.kdTarget_nM * input.kdE3_nM);
  const evalTernary = (c: number) => {
    const signal = input.cooperativityAlpha * (c / (input.kdTarget_nM + c))
      * (input.kdE3_nM / (input.kdE3_nM + c));
    return signal / (1 + signal);
  };

  // Finite sum of first-order oral inputs at 0, 24, ..., 144 h.
  const tau = 24;
  const scale = input.dose_mg * input.foodMultiplier * mgLtoNm * ka / (vF_L * (ka - kel));
  const sum = (k: number, n: number) => Math.expm1(-k * n * tau) / Math.expm1(-k * tau);
  const concentration = (hr: number) => {
    const n = Math.min(7, Math.floor(hr / tau) + 1);
    const t = hr - (n - 1) * tau;
    return scale * (sum(kel, n) * Math.exp(-kel * t) - sum(ka, n) * Math.exp(-ka * t));
  };
  const peakTime = Math.log(ka * sum(ka, 7) / (kel * sum(kel, 7))) / (ka - kel);
  const cmax = concentration(6 * tau + peakTime);
  const dt = 0.05;
  const steps = Math.round(7 * tau / dt);
  let target = 100;
  let minTargetLastDay = 100;
  let maxTargetLastDay = 0;
  const series: ProtacResult['series'] = [];
  const rate = (hr: number) => kdeg + kcatMax * evalTernary(concentration(hr));
  for (let s = 0; s <= steps; s++) {
    const hr = s * dt;
    if (hr >= 6 * tau) {
      minTargetLastDay = Math.min(minTargetLastDay, target);
      maxTargetLastDay = Math.max(maxTargetLastDay, target);
    }
    if (s % 20 === 0) {
      const conc = concentration(hr);
      series.push({
        hour: hr,
        conc_nM: Number(conc.toFixed(1)),
        targetRemainingPct: Number(target.toFixed(1)),
        ternaryDrivePct: Number((evalTernary(conc) * 100).toFixed(1)),
      });
    }
    if (s === steps) break;
    // RK4 only for protein turnover. The physical lower bound is zero.
    const mid = rate(hr + dt / 2);
    const k1 = kdeg * 100 - rate(hr) * target;
    const k2 = kdeg * 100 - mid * (target + dt * k1 / 2);
    const k3 = kdeg * 100 - mid * (target + dt * k2 / 2);
    const k4 = kdeg * 100 - rate(hr + dt) * (target + dt * k3);
    target += dt * (k1 + 2 * k2 + 2 * k3 + k4) / 6;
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

// Legacy _SvEq keys hold RBE-weighted absorbed doses in Gy(RBE).
// They must not be interpreted as radiation protection quantities in Sv.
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
  // Illustrative Ac-225-PSMA-617 simulation coefficients.
  // Parent + retained chain kidney 0.11 Gy/MBq physical.
  // Recoil daughter Bi-213 adds additional renal burden scaled by recoilKidneyRedistPct
  const totalMBq = input.activityPerCycle_MBq * input.cycles;
  const parentKidneyPhys = totalMBq * 0.11;
  const recoilKidneyPhys = totalMBq * 0.14 * (input.recoilKidneyRedistPct / 100);
  const kidneyPhysicalDose_Gy = parentKidneyPhys + recoilKidneyPhys;
  const kidneyRbeDose_SvEq = kidneyPhysicalDose_Gy * input.rbeFactor;

  const salivaryParentRbe = totalMBq * 0.44 * input.rbeFactor; // 2.2 Gy(RBE)/MBq for RBE 5
  const salivaryRecoilRbe = totalMBq * 0.04 * input.rbeFactor;
  const salivaryRbeDose_SvEq = salivaryParentRbe + salivaryRecoilRbe;

  const tumorParentRbe = totalMBq * 1.15 * input.rbeFactor;
  const tumorRecoilLoss = tumorParentRbe * (1 - 0.25 * (input.recoilKidneyRedistPct / 100));

  const severeXerostomiaRiskPct = Math.min(98, (1 / (1 + Math.exp(-(0.12 * (salivaryRbeDose_SvEq - 32))))) * 100);

  return {
    kidneyPhysicalDose_Gy: Number(kidneyPhysicalDose_Gy.toFixed(2)),
    kidneyRbeDose_SvEq: -roundAtCutoff(-kidneyRbeDose_SvEq, 1, -23),
    salivaryRbeDose_SvEq: Number(salivaryRbeDose_SvEq.toFixed(1)),
    tumorRbeDose_SvEq: Number(tumorRecoilLoss.toFixed(1)),
    severeXerostomiaRiskPct: Number(severeXerostomiaRiskPct.toFixed(1)),
    lateNephropathyAlert: kidneyRbeDose_SvEq > 23.0,
    organComparison: [
      {
        organ: 'Kidneys',
        parentDose_SvEq: Number((parentKidneyPhys * input.rbeFactor).toFixed(1)),
        recoilDaughterDose_SvEq: Number((recoilKidneyPhys * input.rbeFactor).toFixed(1)),
        total_SvEq: -roundAtCutoff(-kidneyRbeDose_SvEq, 1, -23),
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

