import { expect, it } from 'vitest';
import {
  simulateTceMabel, simulateTceStepUpDosing, simulateOptimusTradeoff,
  simulateAdcMultiAnalyte, simulateRltDosimetry, simulateMabRegimenBridge,
  evaluateIchM12Ddi, evaluateCqtcWaiver,
} from '../web/src/engine/pkpd/coreOncologyDdi';
import {
  simulateCnsAriaScBridge, simulateSirnaPkPd, simulateCartCellularKinetics,
  simulatePediatricWeightTiers, simulateAdaImpact, evaluateOrganImpairmentLabeling,
  simulateProtacDegrader, simulateAlphaTatRecoil,
} from '../web/src/engine/pkpd/biologicsSpecialPop';

it('C01 converts molarity to administered mass once and has reciprocal trimer symmetry', () => {
  const r = simulateTceMabel({
    mabelConc_nM: 0.02, mw_kDa: 150, v1_L: 3, bioavailability: 0.4,
    noaelCyno_mgKg: 3.1, safetyFactor: 10, bodyWeight_kg: 60, kdTumor_nM: 0.1, kdCd3_nM: 10,
  });
  expect(r.mabelDose_ug).toBeCloseTo(20e-12 * 150000 * 3 * 1e6 / 0.4, 3);
  expect(r.noaelMrsd_ug).toBe(6000);
  const curve = r.bindingCurve.map(pt => pt.trimerIndexPct);
  expect(curve[20]).toBe(100);
  expect(curve).toEqual([...curve].reverse());
});

it.each([4, 6, 7, 8, 14])('C01 sums every weekly dose from day %i up to but excluding day 21', targetDay => {
  const r = simulateTceStepUpDosing({ targetDose_mg: 10, step1Dose_mg: 1, step2Dose_mg: 3,
    step2Day: 2, targetDay, halfLife_days: 5 });
  const remaining = (day: number) => 2 ** ((day - 21) / 5) * 1e6 / (150000 * 4.5);
  const doses = [targetDay, targetDay + 7, targetDay + 14].filter(d => d < 21);
  const residual = doses.reduce((sum, d) => sum + 10 * remaining(d), remaining(0) + 3 * remaining(2));
  expect(r.day21ConcSud_nM).toBeCloseTo(residual, 3);
  expect(r.day21ConcDirect_nM).toBeCloseTo(10 * (remaining(0) + remaining(7) + remaining(14)), 3);
});

it('C02 chooses the higher unrounded utility even if the displayed values tie', () => {
  const r = simulateOptimusTradeoff({ selectedDose_mg: 120, d50Abs_mg: 120, aucMax_ugHrMl: 95,
    ec50Eff_ugHrMl: 50, emaxOrrPct: 45, giToxSlopePer100mg: 0.09, tabletStrength_mg: 120 });
  expect(r.selectedPoint.auc_ugHrMl).toBe(47.5);
  expect(r.curve.slice(0, 2).map(p => p.utilityIndex)).toEqual([-1.2, -1.2]);
  // At 60 and 120 mg respectively, the raw scores are -1.23394 and -1.22079.
  expect(r.optimalDose_mg).toBe(120);
});

it.each([1, 2.5])('C03 compares payload peak and integral to a fine midpoint ODE at DDI %s', ddiAucFactor => {
  const r = simulateAdcMultiAnalyte({ dose_mgKg: 6.4, dar: 8, ddiAucFactor,
    renalFactor: 1.1, linkerDeconjRate_perDay: 0.045 });
  let adc = 0, pay = 0, peak = 0, area = 0;
  const h = 1 / 4096;
  const loss = 0.42 / 3.2 + 0.045;
  const release = 8 * 493 / 150000 * (0.045 + 0.35 * 0.42 / 3.2);
  const clearance = 280 * 1.1 / ddiAucFactor / 45;
  for (let i = 0; i < 63 / h; i++) {
    if (i % (21 / h) === 0) adc += 6.4 * 70;
    const am = adc - h / 2 * loss * adc;
    const pm = pay + h / 2 * (release * adc - clearance * pay);
    if (i >= 42 / h) area += h * pm;
    adc -= h * loss * am;
    pay += h * (release * am - clearance * pm);
    peak = Math.max(peak, pay);
  }
  expect(r.payloadCmax_ngMl).toBeCloseTo(peak * 1000 / 45, 3);
  expect(r.payloadAucCycle3_ngDayMl).toBeCloseTo(area * 1000 / 45, 2);
  expect(r.series.every(x => x.totalAb_ugMl >= x.adc_ugMl && x.payload_ngMl >= 0)).toBe(true);
});

it('C04 combines half-lives in parallel and shows a marginal exceedance above 23 Gy', () => {
  const r = simulateRltDosimetry({ activityPerCycle_GBq: 5.7, cycles: 5, tHalfPhys_hr: 159.5,
    tHalfBiolNormal_hr: 18, clcr_mLMin: 35, renalFraction: 0.8 });
  const half = 1 / (1 / 159.5 + 0.48 / 18);
  expect(r.tHalfEff_hr).toBeCloseTo(half, 1);
  expect(r.kidneyTotalDose_Gy).toBeCloseTo(5.7 * 5 * 0.43 * half * (1 / 159.5 + 1 / 18), 3);
  expect(r.kidneyTotalDose_Gy).toBeGreaterThan(23);
  expect(r.exceedsEbrtKidneyLimit).toBe(true);
});

it('C05 preserves central bolus jumps and cycle mass balance despite redistribution', () => {
  const r = simulateMabRegimenBridge({ refDose_mg: 200, testDose_mg: 400,
    refInterval_days: 21, testInterval_days: 42, bodyWeight_kg: 75,
    clRef_Lday: 0.12, v1Ref_L: 4, v2Ref_L: 3.5, q_Lday: 0.8 });
  expect(r.test.cmaxSs_ugMl - r.test.ctroughSs_ugMl).toBeCloseTo(100, 2);
  expect(r.test.cavgSs_ugMl).toBeCloseTo(400 / (0.12 * 42), 2);
  expect(r.ratioCavgPct).toBe(100);
  expect(r.series[168].testConc_ugMl).toBeLessThan(r.test.ctroughSs_ugMl);
});

it('C06 uses inclusive systemic, gut, and fraction cutoffs for a 40 µmol dose in 250 mL', () => {
  const r = evaluateIchM12Ddi({ dose_mg: 20, mw_gMol: 500, fmCyp3a4: 0.25,
    inhibitorEfficiency: 0.8, kiU_uM: 16, imaxU_uM: 0.32 });
  expect(r).toMatchObject({ igut_uM: 160, objectAucr: 1.25, r1Gut: 11, r1Systemic: 1.02,
    r1GutTriggersEvaluation: true, r1SystemicTriggersEvaluation: true, objectClinicalStudyNeeded: true });
});

it('C06 accounts for correlated intercept and slope in a pointwise mean interval', () => {
  // Two independent unit normal errors with loadings (1,0) and (-0.001,0.002).
  const r = evaluateCqtcWaiver({ intercept_ms: 1, slope_msPerNgMl: 0.006, seIntercept_ms: 1,
    seSlope_msPerNgMl: Math.sqrt(5) / 1000, covInterceptSlope: -0.001, therapeuticCmax_ngMl: 500,
    supratherapeuticMultiplier: 2, hasNegativeS7bDoubleNegative: true });
  expect(r.upper90AtSupra_ms).toBeCloseTo(7 + 1.644854 * 2, 2);
  expect(r.upper90AtTherapeutic_ms).toBeCloseTo(4 + 1.644854 * Math.hypot(0.5, 1), 2);
  expect(r.highExposureStatus).toBe('AT_OR_ABOVE_10_MS');
});

it.each(['IV_Q2W', 'SC_QW'] as const)('C07 separates %s periodic exposure from the 112-day plot', route => {
  const r = simulateCnsAriaScBridge({ dose_mg: 1000, cl_Lday: 0.22, scBioavailability: 0.75,
    apoeGenotype: 'HOMOZYGOTE', route });
  // Integrate the amount equations to a periodic cycle, using midpoint steps.
  const sc = route === 'SC_QW';
  const interval = sc ? 7 : 14;
  const h = 1 / 512;
  let depot = 0, central = 0, peak = 0;
  for (let i = 0; i < 700 / h; i++) {
    if (i % (interval / h) === 0) {
      if (sc) depot += 750;
      else central += 1000;
    }
    peak = Math.max(peak, central);
    const dm = depot * (1 - h * 0.28 / 2);
    const cm = central + h * (0.28 * depot - 0.04 * central) / 2;
    central += h * (0.28 * dm - 0.04 * cm);
    depot -= h * 0.28 * dm;
  }
  expect(r.cmaxSs_ugMl).toBeCloseTo(peak / 5.5, 1);
  expect(r.cavgSs_ugMl).toBeCloseTo((sc ? 750 : 1000) / (0.22 * interval), 1);
  expect(r.peakToTroughRatio).toBeCloseTo(peak / central, 2);
  expect(r.series.at(-1)!.conc_ugMl).toBeLessThan(central / 5.5);
  expect(r.series[90].amyloidPlaquePct).toBeCloseTo(100 * (1 - r.amyloidReduction18mPct / 100) ** (1 / 6), 0);
});

it('C08 keeps uncapped RISC loading in relative units and a bounded delayed LDL response', () => {
  const p = { dose_mg: 400, includeMonth3Booster: true, maintenanceInterval_days: 90,
    hepaticUptakeFactor: 1.6, plasmaHalfLife_hr: 9 };
  const r = simulateSirnaPkPd(p);
  const loaded = 160 * 400 / 284;
  const expected = loaded * [0, 90, 180, 270, 360].reduce((sum, age) => sum + 2 ** (-age / 95), 0);
  expect(r.series.at(-1)!.hepaticRiscPct).toBeCloseTo(expected, 1);
  expect(r.series.every(x => x.ldlChangePct >= -58 && x.ldlChangePct <= 0)).toBe(true);
  expect(() => simulateSirnaPkPd({ ...p, maintenanceInterval_days: 0 })).toThrow(RangeError);
});

it.each([true, false])('C09 integrates continuous expansion and contraction with lymphodepletion %s', adequate => {
  const r = simulateCartCellularKinetics({ infusedDose_millions: 100, baselineTumorBurden: 2,
    lymphodepletionAdequate: adequate, tocilizumabGiven: false });
  let area = 0;
  const h = 1 / 2048;
  const t = adequate ? 10 : 12;
  for (let i = 0; i < 28 / h; i++) {
    const day = (i + 0.5) * h;
    const expanded = 36.9 * Math.exp((adequate ? 0.72 : 0.42) * Math.min(t, day));
    const age = Math.max(day - t, 0);
    area += h * expanded * (0.92 * Math.exp(-0.16 * age) + 0.08 * Math.exp(-0.008 * age));
  }
  expect(r.auc0to28d_copiesDayUg).toBe(Math.round(area));
});

it('C10 switches dose rates at 30 and 60 kg and counts discrete weights equally', () => {
  const r = simulatePediatricWeightTiers({ tier1Dose_mg: 300, tier2Dose_mg: 200,
    tier3Dose_mg: 300, allometricExponent: 1 });
  const at = (kg: number) => r.points.find(x => x.weight_kg === kg)!;
  expect(at(29).regimenLabel).toBe('300 mg Q4W');
  expect(at(30).cavgSs_ugMl).toBeCloseTo(200 * 0.64 / (0.14 * 0.4 * 14), 1);
  expect(at(60).cavgSs_ugMl).toBeCloseTo(300 * 0.64 / (0.14 * 0.8 * 14), 1);
  expect(r.points.filter(x => !x.withinAdultBand).map(x => x.weight_kg)).toEqual([15, 20]);
  expect(r.pediatricMatchRatePct).toBe(83);
});

it('C10 includes the exact upper limit and rejects a genuine excess', () => {
  // At 25 kg, (350 / 300) × (14 / 28) × (75 / 25) = 1.75 exactly.
  const run = (tier1Dose_mg: number) => simulatePediatricWeightTiers({
    tier1Dose_mg, tier2Dose_mg: 200, tier3Dose_mg: 300, allometricExponent: 1,
  });
  expect(run(350).points.find(p => p.weight_kg === 25)?.withinAdultBand).toBe(true);
  expect(run(350).pediatricMatchRatePct).toBe(83);
  expect(run(350.000001).points.find(p => p.weight_kg === 25)?.withinAdultBand).toBe(false);
});

it('C11 integrates only clearance experienced after each dose, including through ADA onset', () => {
  const r = simulateAdaImpact({ adaClMultiplier: 3.5, adaOnsetWeek: 8, isNeutralizing: true,
    assayDrugTolerance_ugMl: 5 });
  let week12 = 0;
  for (let dose = 0; dose < 12; dose += 2) {
    let integratedRate = 0;
    for (let t = dose + 1 / 2048; t < 12; t += 1 / 1024) {
      const ramp = t <= 8 ? 0 : 1 - Math.exp((8 - t) / 6);
      integratedRate += 0.35 * (1 + 2.5 * ramp) / 1024;
    }
    week12 += 19.5 * Math.exp(-integratedRate);
  }
  expect(r.series[3].troughPos_ugMl).toBe(r.series[3].troughNeg_ugMl);
  expect(r.series[5].troughPos_ugMl).toBeCloseTo(week12, 2);
  expect(r.week12BiomarkerRedPct).toBeCloseTo(62 * week12 / (week12 + 6 * (4.5 - 3.5 * Math.exp(-4 / 6))), 1);
});

it('C12 applies both boundaries even to the unadjusted dose and reports no match below the floor', () => {
  const p = { standardDose_mg: 200, feRenal: 0.2, fuNormal: 0.2, fuImpaired: 0.02,
    efficacyFloorMultiplier: 0.65, safetyCeilingMultiplier: 2 };
  const severe = evaluateOrganImpairmentLabeling(p).rows.at(-1)!;
  expect(severe.totalAucRatio).toBeCloseTo(10 / 0.39, 2);
  expect(severe.unboundAucRatio).toBeCloseTo(1 / 0.39, 2);
  expect(severe.recommendedDose_mg).toBe(150);
  expect(evaluateOrganImpairmentLabeling({ ...p, efficacyFloorMultiplier: 1.1 }).rows[0].recommendedDose_mg).toBe(0);
  // Hepatic scenario: retained unbound clearance 0.5, exactly 2×.
  const equality = evaluateOrganImpairmentLabeling({ ...p, fuNormal: 0.05, fuImpaired: 0.06,
    feRenal: 0.25 / 0.7, safetyCeilingMultiplier: 2 }).rows.at(-1)!;
  expect(equality).toMatchObject({ recommendedDose_mg: 200, unboundAucRatio: 2 });
  const above = evaluateOrganImpairmentLabeling({ ...p, fuNormal: 0.05, fuImpaired: 0.06,
    feRenal: 0.25 / 0.7, safetyCeilingMultiplier: 1.9 }).rows.at(-1)!;
  expect(above).toMatchObject({ recommendedDose_mg: 150, adjustedUnboundRatio: 1.5 });
});

it('C13 locates the finite-dose oral peak between chart samples and separates it from degradation', () => {
  const p = { dose_mg: 200, foodMultiplier: 1.8, targetResynthHalfLife_hr: 48,
    kdTarget_nM: 10, kdE3_nM: 250, cooperativityAlpha: 8 };
  const r = simulateProtacDegrader(p);
  let peak = 0;
  for (let i = 0; i <= 24000; i++) {
    let conc = 0;
    for (let j = 0; j < 7; j++) {
      const age = j * 24 + i / 1000;
      conc += 1600 * (2 ** (-age / 12) - Math.exp(-0.6 * age)) / (1 - Math.LN2 / 7.2);
    }
    peak = Math.max(peak, conc);
  }
  expect(r.cmax_nM).toBeCloseTo(peak, 1);
  expect(r.hookPeakConc_nM).toBe(50);
  expect(r.series.every(pt => pt.targetRemainingPct >= 0 && pt.targetRemainingPct <= 100)).toBe(true);
  const weak = simulateProtacDegrader({ ...p, cooperativityAlpha: 1 });
  expect(weak.hookPeakConc_nM).toBe(r.hookPeakConc_nM);
  expect(weak.cmax_nM).toBe(r.cmax_nM);
  expect(weak.maxTargetDegradationPct).toBeLessThan(r.maxTargetDegradationPct);
});

it('C14 applies RBE only after physical dose and preserves the side of a 23 Gy(RBE) cutoff', () => {
  const p = { activityPerCycle_MBq: 8, cycles: 4, recoilKidneyRedistPct: 50, rbeFactor: 4 };
  const r = simulateAlphaTatRecoil(p);
  expect(r.kidneyPhysicalDose_Gy).toBeCloseTo(32 * 0.18, 2);
  expect(r.kidneyRbeDose_SvEq).toBe(23.04);
  expect(r.lateNephropathyAlert).toBe(true);
  expect(simulateAlphaTatRecoil({ ...p, rbeFactor: 1 }).kidneyPhysicalDose_Gy).toBe(r.kidneyPhysicalDose_Gy);
});
