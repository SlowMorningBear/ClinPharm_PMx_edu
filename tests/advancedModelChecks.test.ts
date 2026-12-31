import { describe, expect, it } from 'vitest';
import {
  BASE_POPPK_GOF, evaluateDOptimalFimDesign, evaluatePopPkGofDiagnostics, simulateDiseaseProgAndRtte,
  simulateFribergMyelosuppression, simulateJointBiomarkerSurvival, simulateLocalPbbmIvptVbe,
  simulateMbmaBenchmarkPos, simulatePbpkTdiAutoInduction,
} from '../web/src/engine/pkpd/pmxMastery';
import {
  evaluateFihSafetyAndMist, evaluateFihStartingDose, evaluateMcpModDoseFinding,
  simulateFihSadMadEscalation, simulateHumanPkPrediction, simulateNeonatalOntogeny,
  simulatePulmonaryOipPbbm, simulateVaccinePersistence,
} from '../web/src/engine/pkpd/frontierAndFih';

describe('PMx models 25–32 · reference calculations and boundary decisions', () => {
  it('25 · at ED50 the placebo-adjusted response is half Emax, and a centered target has probability 1/2', () => {
    const out = simulateMbmaBenchmarkPos({ candidateDose_mg: 40, candidateEd50_mg: 40, candidateEmaxPct: 80,
      socResponsePct: 46, tppMarginPct: 8, phase3SampleSizePerArm: 100, betweenTrialTauPct: 2 });
    expect(out.predictedCandidatePct).toBe(54);
    expect(out.doseCurve.find(r => r.dose_mg === 40)?.candidatePct).toBe(54);
    expect(out.probBeatTppPct).toBe(50);
    // Both arms have Bernoulli variance .2484, and per-arm N = 100.
    expect(out.predictiveSdPct).toBeCloseTo(Math.sqrt(49.68 + 4 + 9), 2);
  });

  it('26 · severe Q14D suppression agrees with adaptive integration including grade-4 crossings', () => {
    const out = simulateFribergMyelosuppression({ schedule: 'Q14D', dose_mg: 280, mtt_hr: 80,
      feedbackGamma: 0.1, drugSlope_perUgMl: 0.45, baselineAnc: 4.2 });
    // scipy.solve_ivp RK45, rtol=1e-10, atol=1e-12, restart after bolus at hour 336.
    expect(out.nadirAnc).toBeCloseTo(0.08980482, 2);
    expect(out.timeToNadir_days).toBeCloseTo(22.95708, 1);
    expect(out.daysBelowGrade4).toBeCloseTo(15.79917, 1);
    expect(out.series.at(-1)?.day).toBe(28);
  });

  it('27 · preserves RSE >100% and distinguishes opposite sides of 20% before rounding', () => {
    // Analytic log-sensitivities for the oral one-compartment Bateman equation.
    // dlogC/dlogCL = ke/(ka-ke) - ke*t/(1-exp(-(ka-ke)*t)), dlogC/dlogV = -1 - dlogC/dlogCL.
    const run = (nSubjects: number, propResidualCvPct: number) =>
      evaluateDOptimalFimDesign({ designPreset: 'NAIVE_SPARSE_3PT', nSubjects, propResidualCvPct });
    expect(run(8, 35).kaRsePct).toBeCloseTo(138.64774, 1);
    expect(run(38, 11)).toMatchObject({ kaRsePct: 19.995, identifiablePass: true });
    expect(run(20, 8)).toMatchObject({ kaRsePct: 20.046, identifiablePass: false });
    expect(run(32, 35).kaRsePct).toBeCloseTo(138.64774 / 2, 1);
  });

  it('28 · delaying slope reduction by a year leaves one year of lost benefit, including the exact cutoff', () => {
    const out = simulateDiseaseProgAndRtte({ mechanism: 'DISEASE_MODIFYING_SLOPE', naturalSlopePerYear: 1,
      drugEffectPct: 25, delayedStartSwitchMonth: 12, baselineAnnualEventRate: 16 });
    expect(out.month12Delta).toBe(0.25);
    expect(out.month24DelayedStartDelta).toBe(0.25);
    expect(out.meetsExerciseCutoff).toBe(true);
    expect(out.activeAnnualEventRate).toBe(10.2);
  });

  it('29 · all 40 × 6 observations appear in each specification and reproduce the residual summary', () => {
    for (const subpopModel of ['UNIMODAL', 'MIXTURE_PM'] as const) {
      const out = evaluatePopPkGofDiagnostics({ ...BASE_POPPK_GOF, subpopModel });
      expect(out.etaClHistogram.reduce((n, r) => n + r.count, 0)).toBe(40);
      expect(out.cwresVsTime).toHaveLength(240);
      const meanAt = (t: number) => out.cwresVsTime.filter(r => r.time_hr === t).reduce((s, r) => s + r.cwres, 0) / 40;
      expect(Math.abs(meanAt(24) - meanAt(6) - out.cwresSmileBias)).toBeLessThan(0.015);
      if (subpopModel === 'UNIMODAL') expect(out.deltaOfvVsBase).toBe(0);
    }
  });

  it('30 · extreme TDI can leave <1% active enzyme and induction can take more than 10 days to wash out', () => {
    const input = { inhibitorConc_uM: 4, kinact_perHr: 2.5, ki_uM: 0.2, emaxInduction: 0, ec50Ind_uM: 0.3,
      cyp3a4HalfLife_hr: 72, victimFmCyp3a4: 0.95, victimFgBaseline: 0.3 };
    const blocked = simulatePbpkTdiAutoInduction(input);
    // At 336 h exp(-2.39 × 336) is negligible. After a 72 h washout the deficit halves.
    expect(blocked.day14ActiveHepaticCypPct).toBe(0.4);
    expect(blocked.series.find(r => r.day === 17)?.hepaticCypPct).toBe(50.2);
    const induced = simulatePbpkTdiAutoInduction({ ...input, kinact_perHr: 0, emaxInduction: 12 });
    expect(induced.daysTo80PctRecovery).toBe(16.3);
    expect(induced.series.at(-1)!.hepaticCypPct).toBeGreaterThan(125);
    const neutral = simulatePbpkTdiAutoInduction({ ...input, kinact_perHr: 0 });
    expect(neutral.daysTo80PctRecovery).toBe(0);
    expect(neutral.series.every(r => r.victimAucr === 1)).toBe(true);
  });

  it('31 · 36-month cumulative hazards agree with adaptive quadrature without clipping the ratio or median', () => {
    const input = { baselineMProtein_gL: 35, drugKillRate_perMo: 0.55, resistanceRate_perMo: 0.08,
      regrowthRate_perMo: 0.14, hazardAlphaLink: 0.032, landmarkMonth: 6 };
    const out = simulateJointBiomarkerSurvival(input);
    // scipy.integrate.quad on [0,36], 120 g/L cap, control kill = 45% of active.
    expect(out.jointUnbiasedHr).toBeCloseTo(0.525050347 / 6.307233273, 4);
    expect(out.naiveImmortalBiasHr).toBeCloseTo(0.05307983, 4);
    expect(out.month24OsPct).toBeCloseTo(69.995477, 1);
    expect(out.medianOsMonths).toBeNull();
    const resistant = simulateJointBiomarkerSurvival({ ...input, resistanceRate_perMo: 0.15 });
    expect(resistant.jointUnbiasedHr).toBeCloseTo(2.51776317 / 10.77255021, 3);
    expect(resistant.medianOsMonths).toBeCloseTo(29.15, 1);
    const shortWindow = simulateJointBiomarkerSurvival({ ...input, landmarkMonth: 2 });
    expect(shortWindow.series).toEqual(out.series);
    expect(shortWindow.naiveImmortalBiasHr).toBeCloseTo(0.07165028, 4);
  });

  it('32 · a passing AUC interval can coexist with a failing flux ratio', () => {
    const input = { testViscosityRatio: 1.9, testSolubilityRatio: 1, stratumCorneumKp_cmHr: 0.002,
      ivptInterDonorCvPct: 20, nDonorsPerArm: 48 };
    const out = simulateLocalPbbmIvptVbe(input);
    expect(out).toMatchObject({ aucCiPass: true, jmaxPass: false, vbePass: false });
    expect(out.vbeVerdictZh).toContain('Jmax 点估计超出');
    const matched = simulateLocalPbbmIvptVbe({ ...input, testViscosityRatio: 1 });
    expect(matched.fluxCurve.every(pt => pt.rldFlux_ngCm2Hr === pt.testFlux_ngCm2Hr)).toBe(true);
    expect(matched.aucCiHigh * matched.aucCiLow).toBeCloseTo(1, 2);
  });
});

describe('Frontier and FIH models 33–40 · reference calculations and boundary decisions', () => {
  it('33 · the matching linear candidate realizes the Cauchy–Schwarz upper bound', () => {
    const out = evaluateMcpModDoseFinding({ trueShape: 'LINEAR', emaxEffect: 30, ed50_mg: 60,
      nPerArm: 100, residualSd: 20, targetDelta: 10 });
    // [0,1,3,10,30] has centered sum of squares 1010 - 44²/5.
    expect(out.maxMcpTStat).toBeCloseTo(Math.sqrt(1010 - 44 ** 2 / 5) / 2, 2);
    expect(out.maxPairwiseTStat).toBeCloseTo(15 / Math.SQRT2, 2);
    expect(out.winningCandidate).toBe('Linear');
  });

  it('34 · identical daily mg/kg gives identical AUC24, doubling interval doubles the equivalent dose', () => {
    const input = { postmenstrualAge_wk: 32, bodyWeight_kg: 1.6, fractionRenal: 1,
      proposedDose_mgKg: 10, dosingInterval_hr: 6 };
    const a = simulateNeonatalOntogeny(input);
    const b = simulateNeonatalOntogeny({ ...input, proposedDose_mgKg: 20, dosingInterval_hr: 12 });
    expect(a.adultTargetAuc24_mgHrL).toBe(525);
    expect(a.combinedMaturationPct).toBe(a.fMatRenalPct);
    expect(b.predictedAuc24_mgHrL).toEqual(a.predictedAuc24_mgHrL);
    expect(Math.abs(b.recommendedDose_mgKg - 2 * a.recommendedDose_mgKg)).toBeLessThan(0.11);
  });

  it('35 · two short and 1/4 long half-lives elapse in six model months, and 24 months have 25 readings', () => {
    const input = { peakTiterRatioVsConv: 8, llpcFraction: 0.25, slpcHalfLife_days: 90,
      llpcHalfLife_days: 720, variantFoldDrop: 1, boosterMonth: 0 };
    const out = simulateVaccinePersistence(input);
    expect(out.series[6].effTiter).toBeCloseTo(6 / 4 + 2 * 2 ** -0.25, 3);
    expect(out.monthsAbove50PctInfection).toBe(25);
    expect(out.series.at(-1)?.month).toBe(24);
    expect(out.series.every(row => row.veSeverePct >= row.veInfectionPct)).toBe(true);
  });

  it('36 · plasma AUC matches a matrix exponential with systemic concentration as the seventh-state derivative', () => {
    const input = { mmad_um: 6, pifr_Lmin: 90, dissolutionRate_perHr: 2.5,
      mccRate_perHr: 0.8, oralBioavailabilityPct: 40, charcoalBlock: true };
    const blocked = simulatePulmonaryOipPbbm(input);
    const total = simulatePulmonaryOipPbbm({ ...input, charcoalBlock: false });
    // scipy.linalg.expm(24*A) @ y0, with 500 µg nominal dose and dAUC/dt = 1000 × systemic µg / 120 L.
    expect(blocked.auc24_pgHrML).toBeCloseTo(1782.299433, 1);
    expect(total.auc24_pgHrML).toBeCloseTo(4414.733948, 1);
    expect(total.pkSeries[1].unblockedConc_pgML).toBeCloseTo(1042.164535, 1);
    expect(Math.abs(total.centralDepositPct + total.peripheralDepositPct + total.swallowedPct - 92)).toBeLessThan(0.15);
  });

  it('37 · equal 360 mg HED gives 36 mg in the rodent and 60 mg in the nonrodent classroom branches', () => {
    const input = { modalityMode: 'ONCOLOGY_ICH_S9' as const, toxSpecies: 'RAT' as const,
      noaelOrStd10_mgKg: 37, safetyFactor: 10, humanEc20_nM: 10, humanVsToxAffinityRatio: 1,
      predHumanCl_Lhr: 1, mw_Da: 1000 };
    // Rat 37 mg/kg and cyno 18.5 mg/kg both map to 6 mg/kg human × 60 kg.
    const rat = evaluateFihStartingDose(input);
    const cyno = evaluateFihStartingDose({ ...input, toxSpecies: 'CYNO', noaelOrStd10_mgKg: 18.5 });
    expect(rat.hed_mg).toBe(360);
    expect(cyno.hed_mg).toBe(360);
    expect(rat.recommendedStartDose_mg).toBe(36);
    expect(cyno.recommendedStartDose_mg).toBe(60);
  });

  it('38 · constant weight-normalized clearance gives b=1, and zero AO gives identical liver predictions', () => {
    const out = simulateHumanPkPrediction({ ratCl_mLminKg: 10, dogCl_mLminKg: 10, cynoCl_mLminKg: 10,
      fuHumanToCynoRatio: 1, hepClint_uLmin1e6: 10, nonCypAoFraction: 0 });
    expect(out.allometricExponentB).toBe(1);
    expect(out.verticalAllometryAlert).toBe(false);
    expect(out.simpleAllometryCl_Lhr).toBe(42); // 700 mL/min
    expect(out.naiveIviveCl_Lhr).toBe(out.aoAdjustedTrueCl_Lhr);
    expect(out.naiveIviveCl_Lhr).toBeCloseTo(1 / (1 / 90 + 1 / 19.44), 2);
  });

  it('39 · a one-half-life interval doubles first-interval AUC and equality is allowed at the cap', () => {
    const out = simulateFihSadMadEscalation({ startDose_mg: 25, escalationScheme: 'TWO_FOLD_STANDARD',
      powerBeta: 1, halfLife_hr: 24, dosingInterval_hr: 24, noaelAucCap_ugHrMl: 180 });
    expect(out.accumulationRatioRac).toBe(2);
    expect(out.maxSafeCohortDose_mg).toBe(50);
    expect(out.stoppingCohortIndex).toBe(3);
  });

  it('40 · decimal hERG equality is inclusive and the MIST coverage threshold is strict', () => {
    const input = { hergIc50_uM: 4.5, humanCmaxTotal_uM: 1.5, fuHuman: 0.1, fuToxSpecies: 0.05,
      metabolitePctHumanAuc: 10, animalToHumanMetabRatio: 0.5 };
    const equal = evaluateFihSafetyAndMist(input);
    expect(equal).toMatchObject({ passesRedfern30x: true, hergSafetyMargin: 30, mistTriggered: false });
    expect(evaluateFihSafetyAndMist({ ...input, animalToHumanMetabRatio: 0.45 }).mistTriggered).toBe(true);
    const high = evaluateFihSafetyAndMist({ ...input, hergIc50_uM: 100 });
    expect(high.metrics[0].value).toBeCloseTo(100 / 0.15, 1);
  });
});
