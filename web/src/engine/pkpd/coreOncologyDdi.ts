import { roundAtCutoff, roundPreservingSide, snapToCutoff } from './displayPrecision';

/**
 * ClinPharm_PMx_edu Quantitative Pharmacology & Pharmacometrics Simulation Engine
 *
 * Selected numerical checks are in scripts/verify_math_models.py and tests/.
 * The examples use teaching assumptions, not validated clinical predictions.
 */

// ============================================================================
// 1. C01: Bispecific T-Cell Engager (TCE) — MABEL FIH & Step-Up Dosing (SUD)
// ============================================================================

export interface TceMabelInput {
  mabelConc_nM: number; // In vitro EC10/EC20 cytokine or T-cell activation conc (nM)
  mw_kDa: number; // Molecular weight (kDa), e.g., 150 for IgG-like BsAb, 55 for BiTE
  v1_L: number; // Central plasma volume (L), ~3.0 L for 70 kg adult
  bioavailability: number; // Fraction absorbed (1.0 for IV, 0.5-0.7 for SC)
  noaelCyno_mgKg: number; // Cynomolgus monkey NOAEL (mg/kg)
  safetyFactor: number; // Safety factor on HED (typically 10)
  bodyWeight_kg: number; // Reference human body weight (kg, typically 60 or 70)
  kdTumor_nM: number; // Tumor antigen binding Kd (nM)
  kdCd3_nM: number; // CD3 binding Kd (nM)
}

export interface TceMabelResult {
  mabelDose_ug: number;
  hed_mgKg: number;
  noaelMrsd_ug: number;
  noaelToMabelRatio: number;
  optimalTrimerConc_nM: number;
  bindingCurve: Array<{
    conc_nM: number;
    logConc: number;
    roTumorPct: number;
    roCd3Pct: number;
    trimerIndexPct: number;
  }>;
}

export function simulateTceMabel(input: TceMabelInput): TceMabelResult {
  // Dimensional check:
  // 1 nM = 1e-9 mol/L; MW (kDa) = MW * 1e3 g/mol = MW ug/nmol
  // => C (nM) * MW (kDa) = ug/L. Multiplying by V1 (L) yields ug.
  const mabelDose_ug = (input.mabelConc_nM * input.mw_kDa * input.v1_L) / input.bioavailability;

  // FDA 2005 FIH Guidance: Cynomolgus monkey Km conversion divisor = 3.1
  const hed_mgKg = input.noaelCyno_mgKg / 3.1;
  const noaelMrsd_ug = (hed_mgKg / input.safetyFactor) * input.bodyWeight_kg * 1000;
  const noaelToMabelRatio = noaelMrsd_ug / Math.max(mabelDose_ug, 1e-9);

  // Bell-shaped ternary complex peaks at geometric mean of Kd_tumor and Kd_CD3
  const optimalTrimerConc_nM = Math.sqrt(input.kdTumor_nM * input.kdCd3_nM);
  const maxRawTrimer =
    (optimalTrimerConc_nM / input.kdTumor_nM) /
    ((1 + optimalTrimerConc_nM / input.kdTumor_nM) *
      (1 + optimalTrimerConc_nM / input.kdCd3_nM));

  const bindingCurve: TceMabelResult['bindingCurve'] = [];
  for (let i = 0; i <= 40; i++) {
    const logConc = -3 + (i * 6) / 40; // 0.001 nM to 1000 nM
    const conc = Math.pow(10, logConc);
    const roTumor = conc / (conc + input.kdTumor_nM);
    const roCd3 = conc / (conc + input.kdCd3_nM);
    const rawTrimer =
      (conc / input.kdTumor_nM) /
      ((1 + conc / input.kdTumor_nM) * (1 + conc / input.kdCd3_nM));
    bindingCurve.push({
      conc_nM: Number(conc.toPrecision(4)),
      logConc: Number(logConc.toFixed(2)),
      roTumorPct: Number((roTumor * 100).toFixed(2)),
      roCd3Pct: Number((roCd3 * 100).toFixed(2)),
      trimerIndexPct: Number(((rawTrimer / maxRawTrimer) * 100).toFixed(2)),
    });
  }

  return {
    mabelDose_ug: Number(mabelDose_ug.toFixed(3)),
    hed_mgKg: Number(hed_mgKg.toFixed(4)),
    noaelMrsd_ug: Number(noaelMrsd_ug.toFixed(1)),
    noaelToMabelRatio: Number(noaelToMabelRatio.toFixed(1)),
    optimalTrimerConc_nM: Number(optimalTrimerConc_nM.toFixed(3)),
    bindingCurve,
  };
}

export interface TceSudInput {
  targetDose_mg: number; // Target therapeutic dose (mg), e.g., 10 mg
  step1Dose_mg: number; // Day 0 priming dose (mg), e.g., 1 mg
  step2Dose_mg: number; // Day 4 intermediate dose (mg), e.g., 5 mg or 10 mg
  step2Day: number; // Day of second dose (e.g., 4 or 8)
  targetDay: number; // Day of first full target dose (e.g., 8 or 15)
  halfLife_days: number; // Effective PK half-life (days)
}

export interface TceSudPoint {
  day: number;
  concDirect_nM: number;
  concSud_nM: number;
  il6Direct_pgMl: number;
  il6Sud_pgMl: number;
}

export interface TceSudResult {
  peakIl6Direct_pgMl: number;
  peakIl6Sud_pgMl: number;
  peakReductionPct: number;
  day21ConcDirect_nM: number;
  day21ConcSud_nM: number;
  series: TceSudPoint[];
}

export function simulateTceStepUpDosing(input: TceSudInput): TceSudResult {
  // Mechanistic PK + T-cell cytokine priming-pool desensitization ODE (RK4)
  // Units: time in days, conc in nM (assuming 150 kDa, Vd = 4.5 L => 1 mg = 1.4815 nM)
  const mgToNm = 1000 / (150 * 4.5); // 1.481481 nM per mg
  const kel = Math.LN2 / input.halfLife_days; // 1/day
  const ec50 = 1.8; // nM for cytokine drive
  const kDep = 2.4; // 1/day desensitization rate at maximal drive
  const kRec = 0.08; // 1/day slow recovery of cytokine responsiveness
  const kProd = 4200; // pg/mL/day max IL-6 production rate
  const kElIl6 = (Math.LN2 / 4) * 24; // 4-hour IL-6 half-life => 4.1589 1/day
  const baselineIl6 = 5.0; // pg/mL

  const dt = 0.05; // days (1.2 hours)
  const totalDays = 21;
  const steps = Math.round(totalDays / dt);

  const runRegimen = (doses: Array<{ day: number; mg: number }>) => {
    let c = 0;
    let pool = 1.0; // Fraction of naive/unprimed cytokine burst capacity
    let il6 = baselineIl6;
    const doseStepMap = new Map<number, number>();
    for (const d of doses) {
      const idx = Math.round(d.day / dt);
      doseStepMap.set(idx, (doseStepMap.get(idx) ?? 0) + d.mg * mgToNm);
    }

    const deriv = (cc: number, pp: number, ii: number) => {
      const drive = Math.pow(cc, 1.4) / (Math.pow(ec50, 1.4) + Math.pow(cc, 1.4));
      const dC = -kel * cc;
      const dP = -kDep * drive * pp + kRec * (1 - pp);
      const dI = kProd * drive * pp - kElIl6 * (ii - baselineIl6);
      return [dC, dP, dI] as const;
    };

    const outC: number[] = [];
    const outI: number[] = [];

    for (let s = 0; s <= steps; s++) {
      if (doseStepMap.has(s)) {
        c += doseStepMap.get(s)!;
      }
      outC.push(c);
      outI.push(il6);

      const [k1c, k1p, k1i] = deriv(c, pool, il6);
      const [k2c, k2p, k2i] = deriv(c + 0.5 * dt * k1c, pool + 0.5 * dt * k1p, il6 + 0.5 * dt * k1i);
      const [k3c, k3p, k3i] = deriv(c + 0.5 * dt * k2c, pool + 0.5 * dt * k2p, il6 + 0.5 * dt * k2i);
      const [k4c, k4p, k4i] = deriv(c + dt * k3c, pool + dt * k3p, il6 + dt * k3i);

      c = Math.max(0, c + (dt / 6) * (k1c + 2 * k2c + 2 * k3c + k4c));
      pool = Math.min(1, Math.max(0, pool + (dt / 6) * (k1p + 2 * k2p + 2 * k3p + k4p)));
      il6 = Math.max(baselineIl6, il6 + (dt / 6) * (k1i + 2 * k2i + 2 * k3i + k4i));
    }
    return { outC, outI };
  };

  // Direct full target dose on Day 0, Day 7, Day 14
  const direct = runRegimen([
    { day: 0, mg: input.targetDose_mg },
    { day: 7, mg: input.targetDose_mg },
    { day: 14, mg: input.targetDose_mg },
  ]);

  // Step-up schedule: Day 0 step1 -> step2Day step2 -> targetDay targetDose (+ maintenance every 7d)
  const sudDoses: Array<{ day: number; mg: number }> = [
    { day: 0, mg: input.step1Dose_mg },
    { day: input.step2Day, mg: input.step2Dose_mg },
    { day: input.targetDay, mg: input.targetDose_mg },
  ];
  // Both groups report day 21 before any dose due at the endpoint.
  for (let day = input.targetDay + 7; day < totalDays; day += 7) {
    sudDoses.push({ day, mg: input.targetDose_mg });
  }
  const sud = runRegimen(sudDoses);

  const series: TceSudPoint[] = [];
  let peakDirect = 0;
  let peakSud = 0;
  for (let s = 0; s <= steps; s++) {
    peakDirect = Math.max(peakDirect, direct.outI[s]);
    peakSud = Math.max(peakSud, sud.outI[s]);
    if (s % 4 === 0) {
      // Every 0.2 days
      series.push({
        day: Number((s * dt).toFixed(2)),
        concDirect_nM: Number(direct.outC[s].toFixed(3)),
        concSud_nM: Number(sud.outC[s].toFixed(3)),
        il6Direct_pgMl: Number(direct.outI[s].toFixed(1)),
        il6Sud_pgMl: Number(sud.outI[s].toFixed(1)),
      });
    }
  }

  return {
    peakIl6Direct_pgMl: Number(peakDirect.toFixed(1)),
    peakIl6Sud_pgMl: Number(peakSud.toFixed(1)),
    peakReductionPct: Number((((peakDirect - peakSud) / peakDirect) * 100).toFixed(1)),
    day21ConcDirect_nM: Number(direct.outC[steps].toFixed(3)),
    day21ConcSud_nM: Number(sud.outC[steps].toFixed(3)),
    series,
  };
}

// ============================================================================
// 2. C02: Project Optimus — Saturable Absorption & E-R Benefit-Risk Trade-off
// ============================================================================

export interface OptimusInput {
  selectedDose_mg: number; // Candidate daily dose (mg)
  d50Abs_mg: number; // Dose at 50% of saturable max AUC (mg), e.g., 160 mg
  aucMax_ugHrMl: number; // Asymptotic max steady-state AUC (ug*h/mL)
  ec50Eff_ugHrMl: number; // Exposure for 50% of Emax ORR (ug*h/mL)
  emaxOrrPct: number; // Max achievable ORR (%)
  giToxSlopePer100mg: number; // Local GI dose-driven log-odds slope per 100 mg
  tabletStrength_mg: number; // Strength per tablet (mg), e.g., 120 mg
}

export interface OptimusDosePoint {
  dose_mg: number;
  auc_ugHrMl: number;
  orrPct: number;
  grade3AePct: number;
  utilityIndex: number;
  tabletsPerDay: number;
}

export interface OptimusResult {
  selectedPoint: OptimusDosePoint;
  optimalDose_mg: number;
  curve: OptimusDosePoint[];
}

export function simulateOptimusTradeoff(input: OptimusInput): OptimusResult {
  const evalDose = (dose: number) => {
    // Saturable absorption Michaelis-Menten exposure model
    const auc = (input.aucMax_ugHrMl * dose) / (input.d50Abs_mg + dose);
    // Hill Emax efficacy curve (Hill coefficient h = 1.5)
    const orrPct =
      (input.emaxOrrPct * Math.pow(auc, 1.5)) /
      (Math.pow(input.ec50Eff_ugHrMl, 1.5) + Math.pow(auc, 1.5));
    // Logistic toxicity combining systemic exposure + local GI unabsorbed drug load
    const logitAe =
      -2.6 + 0.022 * auc + input.giToxSlopePer100mg * (dose / 100);
    const grade3AePct = (1 / (1 + Math.exp(-logitAe))) * 100;
    // Clinical Utility Index: reward ORR, penalize Grade >=3 AE (1.2x weight)
    const utilityIndex = orrPct - 1.2 * grade3AePct;
    const tabletsPerDay = Math.ceil(dose / input.tabletStrength_mg);
    return {
      rawUtility: utilityIndex,
      point: {
        dose_mg: dose,
        auc_ugHrMl: Number(auc.toFixed(2)),
        orrPct: Number(orrPct.toFixed(1)),
        grade3AePct: Number(grade3AePct.toFixed(1)),
        utilityIndex: Number(utilityIndex.toFixed(1)),
        tabletsPerDay,
      },
    };
  };

  const grid = [60, 120, 180, 240, 360, 480, 600, 720, 840, 960];
  // Ranking uses the unrounded utility. Prefer the lower grid dose only on an exact tie.
  const candidates = grid.map(evalDose);
  const best = candidates.reduce((a, b) => b.rawUtility > a.rawUtility ? b : a);

  return {
    selectedPoint: evalDose(input.selectedDose_mg).point,
    optimalDose_mg: best.point.dose_mg,
    curve: candidates.map(c => c.point),
  };
}

// ============================================================================
// 3. C03: ADC Multi-Analyte PK, Payload DDI & ILD / Neutropenia Safety
// ============================================================================

export interface AdcInput {
  dose_mgKg: number; // e.g., 5.4 mg/kg Q3W
  dar: number; // Drug-to-Antibody Ratio, e.g., 8
  ddiAucFactor: number; // Payload CL reduction factor from CYP3A/OATP inhibitor (1.0 = none, 1.22 = +22%, 2.0 = 2x)
  renalFactor: number; // Payload CL modifier for renal impairment (1.0 = normal, 0.7 = moderate RI)
  linkerDeconjRate_perDay: number; // k_dec (1/day), e.g., 0.035
}

export interface AdcTimePoint {
  day: number;
  adc_ugMl: number;
  totalAb_ugMl: number;
  payload_ngMl: number;
  preDose?: { adc_ugMl: number; totalAb_ugMl: number };
}

export interface AdcResult {
  adcCmax_ugMl: number;
  payloadCmax_ngMl: number;
  payloadAucCycle3_ngDayMl: number;
  neutropeniaG3Pct: number;
  ildAnyGradePct: number;
  series: AdcTimePoint[];
}

export function simulateAdcMultiAnalyte(input: AdcInput): AdcResult {
  // 3 cycles of Q21D IV dosing (63 days) for a 70 kg patient
  // Mechanistic coupled 1-cmt ADC -> Total Ab + Free Payload (DXd-like MW ~ 493 Da, mAb MW = 150,000 Da)
  const weightKg = 70;
  const dose_mg = input.dose_mgKg * weightKg;
  const vAdc_L = 3.2; // L
  const clAdc_Lday = 0.42; // L/day (~5.3 day half-life before deconjugation)
  const kElAdc = clAdc_Lday / vAdc_L;
  const kDec = input.linkerDeconjRate_perDay;
  const kElTab = 0.25 / vAdc_L; // Naked mAb slower clearance

  // Payload release mass conversion: DAR * (493 / 150000) mg payload per mg ADC
  const payloadMassRatio = input.dar * (493 / 150000);
  const vPay_L = 45; // L (small molecule payload distribution volume)
  const clPayBase_Lday = 280; // L/day rapid systemic payload clearance
  const clPayEff_Lday = (clPayBase_Lday / input.ddiAucFactor) * input.renalFactor;
  const kElPay = clPayEff_Lday / vPay_L;

  // Exact impulse responses. Across the controls, kElPay > kAdc > kElTab.
  const tau = 21;
  const kAdc = kElAdc + kDec;
  const payloadSource = payloadMassRatio * (kDec + 0.35 * kElAdc) * dose_mg * 1000 / vPay_L;
  const payloadScale = payloadSource / (kElPay - kAdc);
  const afterThree = (k: number) => 1 + Math.exp(-tau * k) + Math.exp(-2 * tau * k);
  const adcCmax = dose_mg * afterThree(kAdc) / vAdc_L;
  // Nonnegative carryover makes cycle 3 the largest. Solve dCpay/dt = 0.
  const tPeak = Math.log(kElPay * afterThree(kElPay) / (kAdc * afterThree(kAdc))) / (kElPay - kAdc);
  const payCmax = payloadScale * (
    afterThree(kAdc) * Math.exp(-kAdc * tPeak) - afterThree(kElPay) * Math.exp(-kElPay * tPeak)
  );
  // The three dose ages over cycle 3 cover [0,21], [21,42] and [42,63].
  const integral = (k: number) => -Math.expm1(-3 * tau * k) / k;
  const payloadAucCycle3 = payloadScale * (integral(kAdc) - integral(kElPay));

  const series: AdcTimePoint[] = [];
  for (let day = 0; day <= 3 * tau; day += 0.5) {
    let adc = 0, naked = 0, payload = 0;
    for (let doseDay = 0; doseDay <= day && doseDay < 3 * tau; doseDay += tau) {
      const age = day - doseDay;
      const remaining = Math.exp(-kAdc * age);
      adc += dose_mg * remaining;
      naked += dose_mg * kDec * (Math.exp(-kElTab * age) - remaining) / (kAdc - kElTab);
      payload += payloadScale * (remaining - Math.exp(-kElPay * age));
    }
    // Preserve the left limit at repeat boluses before rounding either side.
    const preDose = day === tau || day === 2 * tau ? {
      adc_ugMl: Number(((adc - dose_mg) / vAdc_L).toFixed(2)),
      totalAb_ugMl: Number(((adc - dose_mg + naked) / vAdc_L).toFixed(2)),
    } : null;
    series.push({
      day,
      ...(preDose && { preDose }),
      adc_ugMl: Number((adc / vAdc_L).toFixed(2)),
      totalAb_ugMl: Number(((adc + naked) / vAdc_L).toFixed(2)),
      payload_ngMl: Number(payload.toFixed(3)),
    });
  }

  // Illustrative E-R safety curves for this simulated exposure range
  const neutropeniaG3Pct = (1 / (1 + Math.exp(-(-2.6 + 0.042 * payloadAucCycle3)))) * 100;
  const ildAnyGradePct =
    (1 / (1 + Math.exp(-(-2.9 + 0.011 * adcCmax + 0.018 * payloadAucCycle3)))) * 100;

  return {
    adcCmax_ugMl: Number(adcCmax.toFixed(2)),
    payloadCmax_ngMl: Number(payCmax.toFixed(3)),
    payloadAucCycle3_ngDayMl: Number(payloadAucCycle3.toFixed(2)),
    neutropeniaG3Pct: Number(neutropeniaG3Pct.toFixed(1)),
    ildAnyGradePct: Number(ildAnyGradePct.toFixed(1)),
    series,
  };
}

// ============================================================================
// 4. C04: Radiopharmaceutical Effective Half-Life & Organ Dosimetry (Lu-177)
// ============================================================================

export interface RltDosimetryInput {
  activityPerCycle_GBq: number; // e.g., 7.4 GBq
  cycles: number; // e.g., 6 cycles
  tHalfPhys_hr: number; // Lu-177 = 159.5 hr (6.647 days)
  tHalfBiolNormal_hr: number; // Normal kidney biological clearance half-life (hr), e.g., 42 hr
  clcr_mLMin: number; // Patient creatinine clearance (mL/min), normal = 100
  renalFraction: number; // Fraction of organ clearance dependent on renal function (e.g., 0.8)
}

export interface RltDosimetryResult {
  tHalfBiolPatient_hr: number;
  tHalfEff_hr: number;
  kidneyDosePerCycle_Gy: number;
  kidneyTotalDose_Gy: number;
  redMarrowTotalDose_Gy: number;
  salivaryTotalDose_Gy: number;
  exceedsEbrtKidneyLimit: boolean;
  exceedsMarrowLimit: boolean;
  timeActivityCurve: Array<{
    hour: number;
    physicalOnlyPct: number;
    effectivePatientPct: number;
    effectiveNormalPct: number;
  }>;
}

export function simulateRltDosimetry(input: RltDosimetryInput): RltDosimetryResult {
  const lambdaPhys = Math.LN2 / input.tHalfPhys_hr;
  const lambdaBiolNorm = Math.LN2 / input.tHalfBiolNormal_hr;

  // Renal impairment reduces biological clearance proportional to CLcr/100 for renal-cleared fraction
  const clRatio = Math.max(0.15, Math.min(1.5, input.clcr_mLMin / 100));
  const lambdaBiolPatient =
    lambdaBiolNorm * ((1 - input.renalFraction) + input.renalFraction * clRatio);

  const tHalfBiolPatient_hr = Math.LN2 / lambdaBiolPatient;
  const lambdaEffNorm = lambdaPhys + lambdaBiolNorm;
  const lambdaEffPatient = lambdaPhys + lambdaBiolPatient;
  const tHalfEff_hr = Math.LN2 / lambdaEffPatient;

  // Reference Pluvicto (177Lu-PSMA-617) VISION sub-study mean absorbed doses at normal CLcr:
  // Kidneys ~ 0.43 Gy/GBq (~3.2 Gy/cycle, ~19 Gy over 6 cycles of 7.4 GBq)
  // Red marrow ~ 0.035 Gy/GBq (~1.5 Gy over 6 cycles)
  // Salivary glands ~ 0.63 Gy/GBq (~28 Gy over 6 cycles)
  // Absorbed dose scales linearly with cumulated activity (1 / lambda_eff)
  const residenceScale = lambdaEffNorm / lambdaEffPatient;
  const kidneyDosePerCycle_Gy = 0.43 * input.activityPerCycle_GBq * residenceScale;
  const kidneyTotalDose_Gy = kidneyDosePerCycle_Gy * input.cycles;
  const redMarrowTotalDose_Gy =
    0.035 * input.activityPerCycle_GBq * input.cycles * (0.65 + 0.35 * residenceScale);
  const salivaryTotalDose_Gy =
    0.63 * input.activityPerCycle_GBq * input.cycles * (0.85 + 0.15 * residenceScale);

  const timeActivityCurve: RltDosimetryResult['timeActivityCurve'] = [];
  for (let hr = 0; hr <= 240; hr += 8) {
    timeActivityCurve.push({
      hour: hr,
      physicalOnlyPct: Number((100 * Math.exp(-lambdaPhys * hr)).toFixed(2)),
      effectivePatientPct: Number((100 * Math.exp(-lambdaEffPatient * hr)).toFixed(2)),
      effectiveNormalPct: Number((100 * Math.exp(-lambdaEffNorm * hr)).toFixed(2)),
    });
  }

  return {
    tHalfBiolPatient_hr: Number(tHalfBiolPatient_hr.toFixed(1)),
    tHalfEff_hr: Number(tHalfEff_hr.toFixed(1)),
    kidneyDosePerCycle_Gy: Number(kidneyDosePerCycle_Gy.toFixed(2)),
    kidneyTotalDose_Gy: -roundAtCutoff(-kidneyTotalDose_Gy, 2, -23),
    redMarrowTotalDose_Gy: -roundAtCutoff(-redMarrowTotalDose_Gy, 2, -2),
    salivaryTotalDose_Gy: Number(salivaryTotalDose_Gy.toFixed(2)),
    exceedsEbrtKidneyLimit: kidneyTotalDose_Gy > 23.0,
    exceedsMarrowLimit: redMarrowTotalDose_Gy > 2.0,
    timeActivityCurve,
  };
}

// ============================================================================
// 5. C05: mAb PopPK Regimen Bridging (200 mg Q3W vs 400 mg Q6W)
// ============================================================================

export interface MabBridgeInput {
  refDose_mg: number; // e.g., 200 mg
  refInterval_days: number; // e.g., 21 days (Q3W)
  testDose_mg: number; // e.g., 400 mg
  testInterval_days: number; // e.g., 42 days (Q6W)
  bodyWeight_kg: number; // Patient body weight (kg), e.g., 75 kg
  clRef_Lday: number; // Typical PopPK CL at 75 kg (L/day), e.g., 0.22 L/day (pembrolizumab-like)
  v1Ref_L: number; // Typical V1 (L), e.g., 3.5 L
  q_Lday: number; // Intercompartmental Q (L/day), e.g., 0.8 L/day
  v2Ref_L: number; // Peripheral V2 (L), e.g., 2.8 L
}

export interface MabBridgeMetrics {
  cmaxSs_ugMl: number;
  ctroughSs_ugMl: number;
  cavgSs_ugMl: number;
}

export interface MabBridgeResult {
  ref: MabBridgeMetrics;
  test: MabBridgeMetrics;
  ratioCavgPct: number;
  ratioCtroughPct: number;
  ratioCmaxPct: number;
  matches: { cavg: boolean; ctrough: boolean; cmax: boolean };
  passesExposureMatch: boolean;
  series: Array<{
    day: number;
    refConc_ugMl: number;
    testConc_ugMl: number;
    preDose?: { refConc_ugMl: number; testConc_ugMl: number };
  }>;
}

export function simulateMabRegimenBridge(input: MabBridgeInput): MabBridgeResult {
  const positive = [input.refDose_mg, input.testDose_mg, input.refInterval_days, input.testInterval_days,
    input.bodyWeight_kg, input.clRef_Lday, input.v1Ref_L, input.v2Ref_L];
  if (!positive.every((x) => Number.isFinite(x) && x > 0) || !Number.isFinite(input.q_Lday) || input.q_Lday < 0) {
    throw new RangeError('Periodic mAb model requires finite positive doses, intervals, weight, clearance and volumes, and nonnegative Q');
  }
  // Allometric body weight scaling relative to 75 kg reference
  const wtRatio = input.bodyWeight_kg / 75;
  const cl = input.clRef_Lday * Math.pow(wtRatio, 0.6); // Typical mAb PopPK exponent ~0.5-0.75
  const v1 = input.v1Ref_L * Math.pow(wtRatio, 0.5);
  const q = input.q_Lday * Math.pow(wtRatio, 0.6);
  const v2 = input.v2Ref_L * Math.pow(wtRatio, 0.5);

  const k10 = cl / v1;
  const k12 = q / v1;
  const k21 = q / v2;

  // Central response to a unit bolus is a mixture of two exponential modes.
  // Use the product of roots for the slow rate to avoid cancellation at low CL.
  const alpha = (k10 + k12 + k21 + Math.sqrt((k10 + k12 - k21) ** 2 + 4 * k12 * k21)) / 2;
  const beta = k10 * k21 / alpha;
  const modes = q === 0
    ? [{ rate: k10, weight: 1 }]
    : [
        { rate: alpha, weight: (alpha - k21) / (alpha - beta) },
        { rate: beta, weight: (k21 - beta) / (alpha - beta) },
      ];

  const totalDays = 168;
  const sim2Cmt = (dose: number, tau: number) => {
    const jump = dose / v1; // mg/L = µg/mL
    // At periodic steady state, sum all preceding doses at ages τ, 2τ, ...
    // The full-cycle mass balance is CL × AUCτ = dose.
    const trough = jump * modes.reduce((sum, m) => sum + m.weight / Math.expm1(m.rate * tau), 0);
    const peak = trough + jump;
    const average = dose / (cl * tau);

    // Keep the 24-week chart finite. Doses start at day zero and stop before
    // the chart endpoint, even when day 168 is an exact multiple of τ.
    const atDay = (day: number) => {
      const count = Math.min(Math.floor(day / tau) + 1, Math.ceil(totalDays / tau));
      const age = day - (count - 1) * tau;
      return jump * modes.reduce((sum, m) => {
        const factor = Math.expm1(-count * m.rate * tau) / Math.expm1(-m.rate * tau);
        return sum + m.weight * Math.exp(-m.rate * age) * factor;
      }, 0);
    };
    const repeatJump = (day: number) => day > 0 && day < totalDays && day % tau === 0 ? jump : 0;
    return { peak, trough, average, atDay, repeatJump };
  };

  const ref = sim2Cmt(input.refDose_mg, input.refInterval_days);
  const test = sim2Cmt(input.testDose_mg, input.testInterval_days);
  const ratioCavgPct = snapToCutoff(
    100 * (input.testDose_mg * input.refInterval_days) / (input.refDose_mg * input.testInterval_days), 80, 125
  );
  const ratioCtroughPct = snapToCutoff(100 * test.trough / ref.trough, 75);
  const ratioCmaxPct = snapToCutoff(100 * test.peak / ref.peak, 220);

  // Illustrative cutoffs for this exercise. Compare before display rounding.
  const matches = {
    cavg: ratioCavgPct >= 80 && ratioCavgPct <= 125,
    ctrough: ratioCtroughPct >= 75,
    cmax: ratioCmaxPct <= 220,
  };
  const passesExposureMatch = matches.cavg && matches.ctrough && matches.cmax;
  const series = Array.from({ length: totalDays + 1 }, (_, day) => {
    const a = ref.atDay(day), b = test.atDay(day);
    const pair = (x: number, y: number) => ({
      refConc_ugMl: Number(x.toFixed(2)),
      testConc_ugMl: Number(y.toFixed(2)),
    });
    const da = ref.repeatJump(day), db = test.repeatJump(day);
    return { day, ...pair(a, b), ...(da || db ? { preDose: pair(a - da, b - db) } : {}) };
  });
  const metrics = (arm: typeof ref): MabBridgeMetrics => ({
    cmaxSs_ugMl: Number(arm.peak.toFixed(2)),
    ctroughSs_ugMl: Number(arm.trough.toFixed(2)),
    cavgSs_ugMl: Number(arm.average.toFixed(2)),
  });

  return {
    ref: metrics(ref),
    test: metrics(test),
    matches,
    ratioCavgPct: roundPreservingSide(ratioCavgPct, 1, 80, 125),
    ratioCtroughPct: roundAtCutoff(ratioCtroughPct, 1, 75),
    ratioCmaxPct: -roundAtCutoff(-ratioCmaxPct, 1, -220),
    passesExposureMatch,
    series,
  };
}

// ============================================================================
// 6. C06: ICH M12 Static DDI & ICH E14/S7B C-QTc Waiver Lab
// ============================================================================

export interface DdiStaticInput {
  fmCyp3a4: number; // Fraction metabolized by CYP3A4 (0 to 0.99)
  inhibitorEfficiency: number; // f_inh: strong ~0.90-0.95, moderate ~0.70, weak ~0.35
  imaxU_uM: number; // Unbound systemic Cmax of perpetrator (uM)
  kiU_uM: number; // Unbound Ki for reversible CYP inhibition (uM)
  dose_mg: number; // Oral perpetrator dose (mg)
  mw_gMol: number; // Molecular weight (g/mol)
}

export interface DdiStaticResult {
  objectAucr: number;
  objectClinicalStudyNeeded: boolean;
  r1Systemic: number;
  r1SystemicTriggersEvaluation: boolean;
  igut_uM: number;
  r1Gut: number;
  r1GutTriggersEvaluation: boolean;
}

export function evaluateIchM12Ddi(input: DdiStaticInput): DdiStaticResult {
  const objectAucr = 1 / Math.max(0.01, 1 - input.fmCyp3a4 * input.inhibitorEfficiency);
  const objectClinicalStudyNeeded = input.fmCyp3a4 >= 0.25; // ICH M12 >= 25% elimination cutoff

  const r1Systemic = 1 + input.imaxU_uM / input.kiU_uM;
  // I_gut = Dose / 250 mL converted to uM: (dose_mg * 1e-3 g / mw_gMol) / 0.25 L * 1e6 uM/M
  const igut_uM = (4000 * input.dose_mg) / input.mw_gMol;
  const r1Gut = 1 + igut_uM / input.kiU_uM;

  return {
    objectAucr: roundAtCutoff(objectAucr, 2, 2),
    objectClinicalStudyNeeded,
    r1Systemic: roundAtCutoff(r1Systemic, 3, 1.02),
    r1SystemicTriggersEvaluation: r1Systemic >= 1.02, // ICH M12 cutoff
    igut_uM: Number(igut_uM.toFixed(1)),
    r1Gut: roundAtCutoff(r1Gut, 2, 11),
    r1GutTriggersEvaluation: r1Gut >= 11.0, // ICH M12 gut cutoff
  };
}

export interface CqtcInput {
  intercept_ms: number; // beta0 (ms)
  slope_msPerNgMl: number; // beta1 (ms per ng/mL)
  seIntercept_ms: number; // SE(beta0)
  seSlope_msPerNgMl: number; // SE(beta1)
  covInterceptSlope: number; // Cov(beta0, beta1)
  therapeuticCmax_ngMl: number; // Geometric mean therapeutic Cmax (ng/mL)
  supratherapeuticMultiplier: number; // e.g., 2.0x for worst-case DDI/organ impairment
  hasNegativeS7bDoubleNegative: boolean; // Clean hERG + in vivo telemetry per ICH S7B Q&A
}

export interface CqtcResult {
  predAtTherapeutic_ms: number;
  upper90AtTherapeutic_ms: number;
  predAtSupra_ms: number;
  upper90AtSupra_ms: number;
  highExposureStatus: 'BELOW_10_MS' | 'AT_OR_ABOVE_10_MS';
  curve: Array<{
    conc_ngMl: number;
    meanDdQtc_ms: number;
    lower90_ms: number;
    upper90_ms: number;
  }>;
}

// A two-coefficient covariance matrix must be positive semidefinite.
// Allow for roundoff when the coefficient errors are perfectly correlated.
export function hasValidCqtcCovariance(input: CqtcInput): boolean {
  const { seIntercept_ms: s0, seSlope_msPerNgMl: s1, covInterceptSlope: q } = input;
  return [s0, s1, q, s0 * s1].every(Number.isFinite) && s0 >= 0 && s1 >= 0 &&
    Math.abs(q) <= s0 * s1 * (1 + 4 * Number.EPSILON);
}

export function evaluateCqtcWaiver(input: CqtcInput): CqtcResult {
  if (!hasValidCqtcCovariance(input)) {
    throw new RangeError('C-QTc requires nonnegative standard errors and |covariance| ≤ SE(intercept) × SE(slope)');
  }
  const z95 = 1.6448536269514722; // Two-sided 90% CI => 95th percentile normal quantile

  const evalAt = (c: number) => {
    const mean = input.intercept_ms + input.slope_msPerNgMl * c;
    // Complete the square to avoid cancellation close to perfect anticorrelation.
    const { seIntercept_ms: s0, seSlope_msPerNgMl: s1, covInterceptSlope: q } = input;
    const variance = (s0 - c * s1) ** 2 + 2 * c * Math.max(0, s0 * s1 + q);
    const halfWidth = z95 * Math.sqrt(variance);
    return {
      mean,
      lower: mean - halfWidth,
      upper: mean + halfWidth,
    };
  };

  const cTher = input.therapeuticCmax_ngMl;
  const cSupra = input.therapeuticCmax_ngMl * input.supratherapeuticMultiplier;
  const atTher = evalAt(cTher);
  const atSupra = evalAt(cSupra);

  // Include both card concentrations even when 1× is between grid points.
  const grid = new Set(Array.from({ length: 25 }, (_, i) => cSupra * (i / 20)));
  grid.add(cTher);
  const curve: CqtcResult['curve'] = [];
  for (const c of [...grid].sort((a, b) => a - b)) {
    const pt = evalAt(c);
    curve.push({
      conc_ngMl: Number(c.toFixed(1)),
      meanDdQtc_ms: Number(pt.mean.toFixed(2)),
      lower90_ms: Number(pt.lower.toFixed(2)),
      upper90_ms: roundPreservingSide(pt.upper, 2, 10),
    });
  }

  return {
    predAtTherapeutic_ms: Number(atTher.mean.toFixed(2)),
    upper90AtTherapeutic_ms: roundPreservingSide(atTher.upper, 2, 10),
    predAtSupra_ms: Number(atSupra.mean.toFixed(2)),
    upper90AtSupra_ms: roundPreservingSide(atSupra.upper, 2, 10),
    // Nonclinical information does not alter the high-exposure confidence interval.
    highExposureStatus: atSupra.upper < 10 ? 'BELOW_10_MS' : 'AT_OR_ABOVE_10_MS',
    curve,
  };
}

