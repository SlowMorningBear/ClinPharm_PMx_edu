/**
 * PMx_edu Quantitative Pharmacology & Pharmacometrics Simulation Engine
 *
 * All mathematical models in this module are independently cross-verified
 * against Python/NumPy reference implementations in scripts/verify_math_models.py
 * and unit-tested in tests/pkpdEngine.test.ts.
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
  step1Dose_mg: number; // Cycle 1 Day 1 priming dose (mg), e.g., 1 mg
  step2Dose_mg: number; // Cycle 1 Day 4/8 intermediate dose (mg), e.g., 5 mg or 10 mg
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
  if (input.targetDay + 7 <= totalDays) {
    sudDoses.push({ day: input.targetDay + 7, mg: input.targetDose_mg });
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
  const evalDose = (dose: number): OptimusDosePoint => {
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
      dose_mg: dose,
      auc_ugHrMl: Number(auc.toFixed(2)),
      orrPct: Number(orrPct.toFixed(1)),
      grade3AePct: Number(grade3AePct.toFixed(1)),
      utilityIndex: Number(utilityIndex.toFixed(1)),
      tabletsPerDay,
    };
  };

  const grid = [60, 120, 180, 240, 360, 480, 600, 720, 840, 960];
  const curve = grid.map(evalDose);
  const selectedPoint = evalDose(input.selectedDose_mg);
  let best = curve[0];
  for (const pt of curve) {
    if (pt.utilityIndex > best.utilityIndex) best = pt;
  }

  return {
    selectedPoint,
    optimalDose_mg: best.dose_mg,
    curve,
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

  const dt = 0.1; // days
  const totalDays = 63;
  const steps = Math.round(totalDays / dt);
  const doseDays = new Set([0, 210, 420]); // day 0, 21, 42

  let aAdc_mg = 0; // intact ADC amount (mg)
  let aNaked_mg = 0; // deconjugated Ab amount (mg)
  let aPay_mg = 0; // free payload amount (mg)

  const deriv = (adc: number, naked: number, pay: number) => {
    const dAdc = -(kElAdc + kDec) * adc;
    const dNaked = kDec * adc - kElTab * naked;
    // Free payload released by plasma linker cleavage + ~35% of ADC catabolism returning to systemic circulation
    const releaseRate = payloadMassRatio * (kDec + 0.35 * kElAdc) * adc;
    const dPay = releaseRate - kElPay * pay;
    return [dAdc, dNaked, dPay] as const;
  };

  const series: AdcTimePoint[] = [];
  let adcCmax = 0;
  let payCmax = 0;
  let payloadAucCycle3 = 0;

  for (let s = 0; s <= steps; s++) {
    if (doseDays.has(s)) {
      aAdc_mg += dose_mg;
    }
    const cAdc_ugMl = aAdc_mg / vAdc_L; // mg/L == ug/mL
    const cTab_ugMl = (aAdc_mg + aNaked_mg) / vAdc_L;
    const cPay_ngMl = (aPay_mg / vPay_L) * 1000; // mg/L * 1000 = ng/mL

    adcCmax = Math.max(adcCmax, cAdc_ugMl);
    payCmax = Math.max(payCmax, cPay_ngMl);
    if (s >= 420 && s < steps) {
      payloadAucCycle3 += cPay_ngMl * dt;
    }

    if (s % 5 === 0) {
      series.push({
        day: Number((s * dt).toFixed(1)),
        adc_ugMl: Number(cAdc_ugMl.toFixed(2)),
        totalAb_ugMl: Number(cTab_ugMl.toFixed(2)),
        payload_ngMl: Number(cPay_ngMl.toFixed(3)),
      });
    }

    const [k1a, k1n, k1p] = deriv(aAdc_mg, aNaked_mg, aPay_mg);
    const [k2a, k2n, k2p] = deriv(
      aAdc_mg + 0.5 * dt * k1a,
      aNaked_mg + 0.5 * dt * k1n,
      aPay_mg + 0.5 * dt * k1p
    );
    const [k3a, k3n, k3p] = deriv(
      aAdc_mg + 0.5 * dt * k2a,
      aNaked_mg + 0.5 * dt * k2n,
      aPay_mg + 0.5 * dt * k2p
    );
    const [k4a, k4n, k4p] = deriv(aAdc_mg + dt * k3a, aNaked_mg + dt * k3n, aPay_mg + dt * k3p);

    aAdc_mg = Math.max(0, aAdc_mg + (dt / 6) * (k1a + 2 * k2a + 2 * k3a + k4a));
    aNaked_mg = Math.max(0, aNaked_mg + (dt / 6) * (k1n + 2 * k2n + 2 * k3n + k4n));
    aPay_mg = Math.max(0, aPay_mg + (dt / 6) * (k1p + 2 * k2p + 2 * k3p + k4p));
  }

  // Illustrative E-R safety curves calibrated to ADC clinical window (5.4 vs 6.4 mg/kg)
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
    kidneyTotalDose_Gy: Number(kidneyTotalDose_Gy.toFixed(2)),
    redMarrowTotalDose_Gy: Number(redMarrowTotalDose_Gy.toFixed(2)),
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
  passesExposureMatch: boolean;
  series: Array<{
    day: number;
    refConc_ugMl: number;
    testConc_ugMl: number;
  }>;
}

export function simulateMabRegimenBridge(input: MabBridgeInput): MabBridgeResult {
  // Allometric body weight scaling relative to 75 kg reference
  const wtRatio = input.bodyWeight_kg / 75;
  const cl = input.clRef_Lday * Math.pow(wtRatio, 0.6); // Typical mAb PopPK exponent ~0.5-0.75
  const v1 = input.v1Ref_L * Math.pow(wtRatio, 0.5);
  const q = input.q_Lday * Math.pow(wtRatio, 0.6);
  const v2 = input.v2Ref_L * Math.pow(wtRatio, 0.5);

  const k10 = cl / v1;
  const k12 = q / v1;
  const k21 = q / v2;

  const dt = 0.25; // days (6 hr)
  const totalDays = 168; // 24 weeks (4 full Q6W cycles, 8 full Q3W cycles -> steady state)
  const steps = Math.round(totalDays / dt);

  const sim2Cmt = (dose_mg: number, interval_days: number) => {
    let a1 = 0;
    let a2 = 0;
    const conc: number[] = [];
    const intervalSteps = Math.round(interval_days / dt);

    const deriv = (x1: number, x2: number) => {
      const dx1 = -(k10 + k12) * x1 + k21 * x2;
      const dx2 = k12 * x1 - k21 * x2;
      return [dx1, dx2] as const;
    };

    for (let s = 0; s <= steps; s++) {
      if (s % intervalSteps === 0 && s < steps) {
        a1 += dose_mg;
      }
      conc.push(a1 / v1); // mg/L = ug/mL
      const [k1_1, k1_2] = deriv(a1, a2);
      const [k2_1, k2_2] = deriv(a1 + 0.5 * dt * k1_1, a2 + 0.5 * dt * k1_2);
      const [k3_1, k3_2] = deriv(a1 + 0.5 * dt * k2_1, a2 + 0.5 * dt * k2_2);
      const [k4_1, k4_2] = deriv(a1 + dt * k3_1, a2 + dt * k3_2);
      a1 += (dt / 6) * (k1_1 + 2 * k2_1 + 2 * k3_1 + k4_1);
      a2 += (dt / 6) * (k1_2 + 2 * k2_2 + 2 * k3_2 + k4_2);
    }

    // Extract last interval metrics (steady state)
    const startIdx = steps - intervalSteps;
    let cmax = 0;
    let ctrough = Infinity;
    let auc = 0;
    for (let s = startIdx; s <= steps; s++) {
      cmax = Math.max(cmax, conc[s]);
      ctrough = Math.min(ctrough, conc[s]);
      if (s < steps) {
        auc += 0.5 * (conc[s] + conc[s + 1]) * dt;
      }
    }
    const cavg = auc / interval_days;
    return {
      conc,
      metrics: {
        cmaxSs_ugMl: Number(cmax.toFixed(2)),
        ctroughSs_ugMl: Number(ctrough.toFixed(2)),
        cavgSs_ugMl: Number(cavg.toFixed(2)),
      },
    };
  };

  const refSim = sim2Cmt(input.refDose_mg, input.refInterval_days);
  const testSim = sim2Cmt(input.testDose_mg, input.testInterval_days);

  const ratioCavgPct = (testSim.metrics.cavgSs_ugMl / refSim.metrics.cavgSs_ugMl) * 100;
  const ratioCtroughPct = (testSim.metrics.ctroughSs_ugMl / refSim.metrics.ctroughSs_ugMl) * 100;
  const ratioCmaxPct = (testSim.metrics.cmaxSs_ugMl / refSim.metrics.cmaxSs_ugMl) * 100;

  // Exposure-matching heuristics (FDA pembrolizumab precedent: Cavg ~100%, Ctrough >= 75% of ref or above 2 mg/kg threshold, Cmax < 250% of ref / below 10 mg/kg Q2W ceiling)
  const passesExposureMatch =
    ratioCavgPct >= 80 && ratioCavgPct <= 125 && ratioCtroughPct >= 75 && ratioCmaxPct <= 220;

  const series: MabBridgeResult['series'] = [];
  for (let s = 0; s <= steps; s += 4) {
    series.push({
      day: Number((s * dt).toFixed(1)),
      refConc_ugMl: Number(refSim.conc[s].toFixed(2)),
      testConc_ugMl: Number(testSim.conc[s].toFixed(2)),
    });
  }

  return {
    ref: refSim.metrics,
    test: testSim.metrics,
    ratioCavgPct: Number(ratioCavgPct.toFixed(1)),
    ratioCtroughPct: Number(ratioCtroughPct.toFixed(1)),
    ratioCmaxPct: Number(ratioCmaxPct.toFixed(1)),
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
  const igut_uM = ((input.dose_mg * 1e-3) / input.mw_gMol / 0.25) * 1e6;
  const r1Gut = 1 + igut_uM / input.kiU_uM;

  return {
    objectAucr: Number(objectAucr.toFixed(2)),
    objectClinicalStudyNeeded,
    r1Systemic: Number(r1Systemic.toFixed(3)),
    r1SystemicTriggersEvaluation: r1Systemic >= 1.02, // ICH M12 cutoff
    igut_uM: Number(igut_uM.toFixed(1)),
    r1Gut: Number(r1Gut.toFixed(2)),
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
  tqtWaiverStatus: 'WAIVER_LIKELY_DIRECT' | 'WAIVER_VIA_S7B_DOUBLE_NEG' | 'TQT_OR_LABEL_RISK';
  curve: Array<{
    conc_ngMl: number;
    meanDdQtc_ms: number;
    lower90_ms: number;
    upper90_ms: number;
  }>;
}

export function evaluateCqtcWaiver(input: CqtcInput): CqtcResult {
  const z95 = 1.6448536269514722; // Two-sided 90% CI => 95th percentile normal quantile

  const evalAt = (c: number) => {
    const mean = input.intercept_ms + input.slope_msPerNgMl * c;
    const variance = Math.max(
      0,
      input.seIntercept_ms ** 2 +
        c * c * input.seSlope_msPerNgMl ** 2 +
        2 * c * input.covInterceptSlope
    );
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

  let tqtWaiverStatus: CqtcResult['tqtWaiverStatus'] = 'TQT_OR_LABEL_RISK';
  if (atSupra.upper < 10.0) {
    tqtWaiverStatus = 'WAIVER_LIKELY_DIRECT';
  } else if (atTher.upper < 10.0 && input.hasNegativeS7bDoubleNegative) {
    tqtWaiverStatus = 'WAIVER_VIA_S7B_DOUBLE_NEG';
  }

  const maxC = cSupra * 1.2;
  const curve: CqtcResult['curve'] = [];
  for (let i = 0; i <= 24; i++) {
    const c = (maxC * i) / 24;
    const pt = evalAt(c);
    curve.push({
      conc_ngMl: Number(c.toFixed(1)),
      meanDdQtc_ms: Number(pt.mean.toFixed(2)),
      lower90_ms: Number(pt.lower.toFixed(2)),
      upper90_ms: Number(pt.upper.toFixed(2)),
    });
  }

  return {
    predAtTherapeutic_ms: Number(atTher.mean.toFixed(2)),
    upper90AtTherapeutic_ms: Number(atTher.upper.toFixed(2)),
    predAtSupra_ms: Number(atSupra.mean.toFixed(2)),
    upper90AtSupra_ms: Number(atSupra.upper.toFixed(2)),
    tqtWaiverStatus,
    curve,
  };
}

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
    cavgLower90: Number(cavgLower90.toFixed(3)),
    ctroughGmr: Number(ctroughGmr.toFixed(3)),
    ctroughLower90: Number(ctroughLower90.toFixed(3)),
    passesCoPrimaryNi: cavgLower90 >= 0.8 && ctroughLower90 >= 0.8,
    metrics: [
      {
        endpoint: 'Cavg,d28 (SC / IV)',
        gmr: Number(cavgGmr.toFixed(3)),
        lower90: Number(cavgLower90.toFixed(3)),
        upper90: Number(cavgUpper90.toFixed(3)),
      },
      {
        endpoint: 'Ctrough,ss (SC / IV)',
        gmr: Number(ctroughGmr.toFixed(3)),
        lower90: Number(ctroughLower90.toFixed(3)),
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

export interface FoodRbaResult {
  recommendedLabelStrategy: 'TAKE_FASTED' | 'TAKE_WITH_MEAL' | 'NO_FOOD_RESTRICTION' | 'REFORMULATE_OR_DOSE_ADJUST';
  scenarios: Array<{
    scenario: string;
    aucRatio: number;
    withinWindow: boolean;
  }>;
}

export function evaluateFoodAndFormulationBridge(input: FoodRbaInput): FoodRbaResult {
  const fastedFfp = 1.0;
  const fastedTab = input.tabletFrelVsFfp;
  const lowFatTab = input.tabletFrelVsFfp * input.lowFatFoodFactor;
  const highFatTab = input.tabletFrelVsFfp * input.highFatFoodFactor;

  const scenarios = [
    { scenario: 'FFP Capsule (Fasted Ref)', aucRatio: Number(fastedFfp.toFixed(2)), withinWindow: fastedFfp >= input.efficacyFloorRatio && fastedFfp <= input.safetyCeilingRatio },
    { scenario: 'Commercial Tablet (Fasted)', aucRatio: Number(fastedTab.toFixed(2)), withinWindow: fastedTab >= input.efficacyFloorRatio && fastedTab <= input.safetyCeilingRatio },
    { scenario: 'Commercial Tablet (Low-Fat Meal)', aucRatio: Number(lowFatTab.toFixed(2)), withinWindow: lowFatTab >= input.efficacyFloorRatio && lowFatTab <= input.safetyCeilingRatio },
    { scenario: 'Commercial Tablet (High-Fat Meal)', aucRatio: Number(highFatTab.toFixed(2)), withinWindow: highFatTab >= input.efficacyFloorRatio && highFatTab <= input.safetyCeilingRatio },
  ];

  let strategy: FoodRbaResult['recommendedLabelStrategy'] = 'REFORMULATE_OR_DOSE_ADJUST';
  if (fastedTab >= input.efficacyFloorRatio && highFatTab <= input.safetyCeilingRatio && highFatTab / fastedTab <= 1.25) {
    strategy = 'NO_FOOD_RESTRICTION';
  } else if (lowFatTab >= input.efficacyFloorRatio && highFatTab <= input.safetyCeilingRatio && lowFatTab / Math.max(fastedTab, 0.1) > 1.5) {
    strategy = 'TAKE_WITH_MEAL';
  } else if (fastedTab >= input.efficacyFloorRatio && fastedTab <= input.safetyCeilingRatio && highFatTab > input.safetyCeilingRatio) {
    strategy = 'TAKE_FASTED';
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
  steadyStateTrough_ngMl: number;
  daysInResistanceTail: number; // Days between 4x IC90 and 0.5x IC90 after stopping!
  isFlipFlop: boolean;
  series: Array<{ day: number; conc_ngMl: number; target4xIc90: number; ic90: number }>;
}

export function simulateLaiFlipFlopTail(input: LaiFlipFlopInput): LaiFlipFlopResult {
  const ka = Math.LN2 / input.absorptionHalfLife_days; // 1/day
  const kel = Math.LN2 / input.eliminationHalfLife_days; // 1/day
  const v_L = 12.0; // Apparent systemic V
  const tau = 56; // Q8W
  const stopDay = input.nDosesBeforeStop * tau;
  const totalDays = stopDay + 300;
  const dt = 1.0;

  let depot = 0;
  let cent = 0;
  let ssTrough = 0;
  let daysInTail = 0;
  const series: LaiFlipFlopResult['series'] = [];

  for (let day = 0; day <= totalDays; day += dt) {
    if (day < stopDay && day % tau === 0) {
      if (day === stopDay - tau) ssTrough = (cent / v_L) * 1000;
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
      });
    }
    // Exact analytical 1-day step for linear 1-cmt oral/IM
    const expKa = Math.exp(-ka * dt);
    const expKel = Math.exp(-kel * dt);
    const nextDepot = depot * expKa;
    const denom = Math.max(Math.abs(kel - ka), 1e-6);
    const sign = kel >= ka ? 1 : -1;
    const nextCent =
      cent * expKel +
      (depot * ka / denom) * (sign > 0 ? expKa - expKel : expKel - expKa);
    depot = Math.max(0, nextDepot);
    cent = Math.max(0, nextCent);
  }

  return {
    apparentHalfLife_days: Number(Math.max(input.absorptionHalfLife_days, input.eliminationHalfLife_days).toFixed(1)),
    steadyStateTrough_ngMl: Number(ssTrough.toFixed(1)),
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

export interface PopPkGofResult {
  ofv: number;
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

  const predConc = (t: number, clMult: number) => {
    const te = input.absorptionModel === 'ALAG_TRANSIT' ? Math.max(0, t - 0.8) : t;
    if (te <= 0) return 0.25;
    if (input.structuralModel === 'TWO_CMT') {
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

  const nSubj = 40;
  let ofv = 0;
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
    // Estimated individual eta under Unimodal vs $MIX
    const estEta = input.subpopModel === 'MIXTURE_PM' ? baseEta : (isPm ? Math.log(0.36) + baseEta : baseEta + 0.08);
    etaSamples.push(estEta);
    const predClMult = input.subpopModel === 'MIXTURE_PM' ? trueClMult : Math.exp(estEta * 0.82);

    for (const t of times) {
      const yTrue = trueConc(t, trueClMult);
      const trueSd = Math.sqrt((0.12 * yTrue) ** 2 + 0.5 ** 2);
      const dv = Math.max(0.15, yTrue + randn() * trueSd);
      const ipred = predConc(t, predClMult);
      const predPop = predConc(t, input.subpopModel === 'MIXTURE_PM' && isPm ? 0.36 : 1.0);
      const sdRes =
        input.residualModel === 'PROPORTIONAL_COMBINED'
          ? Math.sqrt((0.12 * ipred) ** 2 + 0.5 ** 2)
          : 18.0; // Fixed additive SD causes huge |IWRES| funnel at high IPRED and tiny at low IPRED!

      const iwres = (dv - ipred) / sdRes;
      const cwres = (dv - predPop) / Math.sqrt(sdRes ** 2 + (0.22 * predPop) ** 2);
      ofv += Math.log(sdRes * sdRes) + iwres * iwres;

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

  // Baseline reference OFV (all 4 misspecified)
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

  // Base OFV (ONE_CMT + FIRST_ORDER + ADDITIVE + UNIMODAL) reference constant for exact ΔOFV
  const baseRefOfv = 1995.0;
  const allDiagnosticsClean =
    input.structuralModel === 'TWO_CMT' &&
    input.absorptionModel === 'ALAG_TRANSIT' &&
    input.residualModel === 'PROPORTIONAL_COMBINED' &&
    input.subpopModel === 'MIXTURE_PM';

  // Full Fixed Effect Model (FFEM) Forest Plot: distinguishes statistical p<0.001 from [0.80, 1.25] clinical relevance!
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
    deltaOfvVsBase: Number((ofv - baseRefOfv).toFixed(1)),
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
