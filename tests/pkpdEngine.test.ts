import { describe, expect, it } from 'vitest';
import c65 from '../library/cases/C65-pmx-mcp-mod-phase2-dose-finding.json';
import c116 from '../library/cases/C116-ich-e20-adaptive-seamless-pkpd-ssr.json';
import {
  evaluateCqtcWaiver,
  evaluateIchM12Ddi,
  simulateAdcMultiAnalyte,
  simulateMabRegimenBridge,
  simulateOptimusTradeoff,
  simulateRltDosimetry,
  simulateTceMabel,
  simulateTceStepUpDosing,
} from '../web/src/engine/pkpdEngine';

describe('ClinPharm_PMx_edu Quantitative Simulation Engine', () => {
  it('computes MABEL dose with exact nM * kDa * L = ug dimensional consistency', () => {
    const res = simulateTceMabel({
      mabelConc_nM: 0.01, // 10 pM
      mw_kDa: 150,
      v1_L: 3.0,
      bioavailability: 1.0,
      noaelCyno_mgKg: 1.0,
      safetyFactor: 10,
      bodyWeight_kg: 60,
      kdTumor_nM: 1.0,
      kdCd3_nM: 16.0,
    });
    expect(res.mabelDose_ug).toBeCloseTo(4.5, 3);
    expect(res.optimalTrimerConc_nM).toBeCloseTo(4.0, 3);
    expect(res.noaelToMabelRatio).toBeGreaterThan(400);
  });

  it('demonstrates Step-Up Dosing substantially flattens peak IL-6 while reaching target conc', () => {
    const res = simulateTceStepUpDosing({
      targetDose_mg: 10,
      step1Dose_mg: 1,
      step2Dose_mg: 5,
      step2Day: 4,
      targetDay: 8,
      halfLife_days: 5,
    });
    expect(res.peakIl6Sud_pgMl).toBeLessThan(res.peakIl6Direct_pgMl);
    expect(res.peakReductionPct).toBeGreaterThan(25);
  });

  it('captures Project Optimus absorption saturation and lower optimal dose vs max dose', () => {
    const res = simulateOptimusTradeoff({
      selectedDose_mg: 960,
      d50Abs_mg: 140,
      aucMax_ugHrMl: 95,
      ec50Eff_ugHrMl: 35,
      emaxOrrPct: 45,
      giToxSlopePer100mg: 0.22,
      tabletStrength_mg: 120,
    });
    expect(res.selectedPoint.tabletsPerDay).toBe(8);
    expect(res.optimalDose_mg).toBeLessThan(960);
  });

  it('increases ADC free payload exposure proportionally under CYP3A4 inhibition & renal impairment', () => {
    const base = simulateAdcMultiAnalyte({
      dose_mgKg: 5.4,
      dar: 8,
      ddiAucFactor: 1.0,
      renalFactor: 1.0,
      linkerDeconjRate_perDay: 0.035,
    });
    const ddi = simulateAdcMultiAnalyte({
      dose_mgKg: 5.4,
      dar: 8,
      ddiAucFactor: 1.5,
      renalFactor: 1.0,
      linkerDeconjRate_perDay: 0.035,
    });
    expect(ddi.payloadAucCycle3_ngDayMl / base.payloadAucCycle3_ngDayMl).toBeCloseTo(1.5, 1);
    expect(ddi.neutropeniaG3Pct).toBeGreaterThan(base.neutropeniaG3Pct);
  });

  it('computes RLT effective half-life bounded by min(T_phys, T_biol) and higher kidney Gy in RI', () => {
    const normal = simulateRltDosimetry({
      activityPerCycle_GBq: 7.4,
      cycles: 6,
      tHalfPhys_hr: 159.5,
      tHalfBiolNormal_hr: 42,
      clcr_mLMin: 100,
      renalFraction: 0.8,
    });
    const modRi = simulateRltDosimetry({
      activityPerCycle_GBq: 7.4,
      cycles: 6,
      tHalfPhys_hr: 159.5,
      tHalfBiolNormal_hr: 42,
      clcr_mLMin: 45,
      renalFraction: 0.8,
    });
    expect(normal.tHalfEff_hr).toBeCloseTo((159.5 * 42) / (159.5 + 42), 1);
    expect(modRi.kidneyTotalDose_Gy).toBeGreaterThan(normal.kidneyTotalDose_Gy);
    expect(modRi.exceedsEbrtKidneyLimit).toBe(true);
  });

  it('matches steady-state Cavg between 200 mg Q3W and 400 mg Q6W while lowering Ctrough', () => {
    const res = simulateMabRegimenBridge({
      refDose_mg: 200,
      refInterval_days: 21,
      testDose_mg: 400,
      testInterval_days: 42,
      bodyWeight_kg: 75,
      clRef_Lday: 0.22,
      v1Ref_L: 3.5,
      q_Lday: 0.8,
      v2Ref_L: 2.8,
    });
    expect(res.ratioCavgPct).toBeGreaterThan(95);
    expect(res.ratioCavgPct).toBeLessThan(105);
    expect(res.test.ctroughSs_ugMl).toBeLessThan(res.ref.ctroughSs_ugMl);
    expect(res.test.cmaxSs_ugMl).toBeGreaterThan(res.ref.cmaxSs_ugMl);
  });

  it('evaluates ICH M12 DDI cutoffs (fm >= 0.25, R1 >= 1.02, R1gut >= 11) and C-QTc 10 ms waiver', () => {
    const ddi = evaluateIchM12Ddi({
      fmCyp3a4: 0.8,
      inhibitorEfficiency: 0.9,
      imaxU_uM: 0.1,
      kiU_uM: 2.0,
      dose_mg: 200,
      mw_gMol: 500,
    });
    expect(ddi.objectAucr).toBeCloseTo(1 / (1 - 0.72), 2);
    expect(ddi.r1Systemic).toBeCloseTo(1.05, 3);
    expect(ddi.r1SystemicTriggersEvaluation).toBe(true);
    expect(ddi.r1GutTriggersEvaluation).toBe(true);

    const cqtc = evaluateCqtcWaiver({
      intercept_ms: 0.5,
      slope_msPerNgMl: 0.002,
      seIntercept_ms: 1.0,
      seSlope_msPerNgMl: 0.001,
      covInterceptSlope: 0,
      therapeuticCmax_ngMl: 500,
      supratherapeuticMultiplier: 2.0,
      hasNegativeS7bDoubleNegative: true,
    });
    expect(cqtc.upper90AtSupra_ms).toBeLessThan(10);
    expect(cqtc.highExposureStatus).toBe('BELOW_10_MS');
  });
});

import {
  evaluateOrganImpairmentLabeling,
  simulateAdaImpact,
  simulateCartCellularKinetics,
  simulateCnsAriaScBridge,
  simulatePediatricWeightTiers,
  simulateSirnaPkPd,
} from '../web/src/engine/pkpdEngine';

describe('ClinPharm_PMx_edu Wave 2 Quantitative Simulators (C07–C12)', () => {
  it('shows SC QW lowers Cmax & ARIA-E risk vs IV Q2W at matched Cavg in APOE e4 homozygotes', () => {
    const iv = simulateCnsAriaScBridge({
      route: 'IV_Q2W',
      dose_mg: 750,
      scBioavailability: 0.52,
      apoeGenotype: 'HOMOZYGOTE',
      cl_Lday: 0.37,
    });
    const sc = simulateCnsAriaScBridge({
      route: 'SC_QW',
      dose_mg: 720,
      scBioavailability: 0.52,
      apoeGenotype: 'HOMOZYGOTE',
      cl_Lday: 0.37,
    });
    expect(sc.cavgSs_ugMl).toBeCloseTo(iv.cavgSs_ugMl, -1);
    expect(sc.cmaxSs_ugMl).toBeLessThan(iv.cmaxSs_ugMl);
    expect(sc.ariaEProbabilityPct).toBeLessThan(iv.ariaEProbabilityPct);
  });

  it('captures GalNAc-siRNA plasma-vs-hepatic PD decoupling & Month 3 booster durability', () => {
    const withBooster = simulateSirnaPkPd({
      dose_mg: 284,
      includeMonth3Booster: true,
      maintenanceInterval_days: 180,
      hepaticUptakeFactor: 1.0,
      plasmaHalfLife_hr: 9,
    });
    const noBooster = simulateSirnaPkPd({
      dose_mg: 284,
      includeMonth3Booster: false,
      maintenanceInterval_days: 180,
      hepaticUptakeFactor: 1.0,
      plasmaHalfLife_hr: 9,
    });
    expect(withBooster.day180LdlReductionPct).toBeGreaterThan(noBooster.day180LdlReductionPct);
    expect(withBooster.timeAveragedLdlReductionPct).toBeGreaterThan(40);
  });

  it('shows CAR-T cellular kinetics Cmax & CRS driven strongly by tumor burden while tocilizumab lowers CRS without halting Cmax', () => {
    const highBurden = simulateCartCellularKinetics({
      infusedDose_millions: 100,
      baselineTumorBurden: 2.0,
      lymphodepletionAdequate: true,
      tocilizumabGiven: false,
    });
    const withToci = simulateCartCellularKinetics({
      infusedDose_millions: 100,
      baselineTumorBurden: 2.0,
      lymphodepletionAdequate: true,
      tocilizumabGiven: true,
    });
    expect(withToci.cmax_copiesUg).toBe(highBurden.cmax_copiesUg);
    expect(withToci.severeCrsRiskPct).toBeLessThan(highBurden.severeCrsRiskPct);
  });

  it('matches Dupixent-like pediatric weight-tiered dosing into adult 5th-95th exposure band', () => {
    const res = simulatePediatricWeightTiers({
      tier1Dose_mg: 300,
      tier2Dose_mg: 200,
      tier3Dose_mg: 300,
      allometricExponent: 0.75,
    });
    expect(res.pediatricMatchRatePct).toBe(100);
  });

  it('demonstrates persistent neutralizing ADA accelerates CL, attenuates Week 52 PD, and flags low drug-tolerance assay risk', () => {
    const res = simulateAdaImpact({
      adaClMultiplier: 3.5,
      adaOnsetWeek: 8,
      isNeutralizing: true,
      assayDrugTolerance_ugMl: 5.0,
    });
    expect(res.week52TroughAdaPos_ugMl).toBeLessThan(res.week12TroughAdaNeg_ugMl * 0.5);
    expect(res.week52BiomarkerRedPct).toBeLessThan(res.week12BiomarkerRedPct);
    expect(res.falseNegativeRiskAtWeek12).toBe(true);
  });

  it('keeps unbound AUC invariant to binding alone in a low-extraction model', () => {
    const p = { standardDose_mg: 200, feRenal: 0.2, fuNormal: 0.05, fuImpaired: 0.1,
      safetyCeilingMultiplier: 2, efficacyFloorMultiplier: 0.65 };
    const fixed = evaluateOrganImpairmentLabeling({ ...p, fuImpaired: p.fuNormal }).rows;
    const doubled = evaluateOrganImpairmentLabeling(p).rows;
    expect(doubled.at(-1)).toMatchObject({ totalAucRatio: 1.28, unboundAucRatio: 2.56, recommendedDose_mg: 150 });
    for (const i of [3, 5]) {
      expect(doubled[i].totalAucRatio).toBeCloseTo(fixed[i].totalAucRatio / 2, 1);
      expect(doubled[i].unboundAucRatio).toBe(fixed[i].unboundAucRatio);
      expect(doubled[i].recommendedDose_mg).toBe(fixed[i].recommendedDose_mg);
    }
    for (const fuNormal of [0, 1.1, NaN]) {
      expect(() => evaluateOrganImpairmentLabeling({ ...p, fuNormal })).toThrow(RangeError);
    }
  });

  it('distinguishes unbound vs total AUC increase in severe hepatic impairment for USPI dosing', () => {
    const res = evaluateOrganImpairmentLabeling({
      standardDose_mg: 200,
      feRenal: 0.2,
      fuNormal: 0.05,
      fuImpaired: 0.08,
      safetyCeilingMultiplier: 2.0,
      efficacyFloorMultiplier: 0.65,
    });
    const sevHi = res.rows.find((r) => r.group.includes('Child-Pugh C'))!;
    expect(sevHi.unboundAucRatio).toBeGreaterThan(sevHi.totalAucRatio);
    expect(sevHi.uspiAction).not.toBe('NO_CHANGE');
  });
});

import {
  evaluateFoodAndFormulationBridge,
  evaluateScRhuph20Bridge,
  simulateAlphaTatRecoil,
  simulateProtacDegrader,
} from '../web/src/engine/pkpdEngine';

describe('ClinPharm_PMx_edu Wave 3 Quantitative Simulators (C13–C17)', () => {
  it('captures PROTAC catalytic degradation and hook peak concentration sqrt(Kd_T * Kd_E3)', () => {
    const res = simulateProtacDegrader({
      dose_mg: 200,
      foodMultiplier: 1.5,
      targetResynthHalfLife_hr: 48,
      kdTarget_nM: 10,
      kdE3_nM: 250,
      cooperativityAlpha: 8,
    });
    expect(res.hookPeakConc_nM).toBeCloseTo(50, 1);
    expect(res.troughTargetDegradationPct).toBeGreaterThan(50);
  });

  it('increases Ac-225 kidney RBE5 absorbed dose proportionally with recoil daughter redistribution', () => {
    const lowRecoil = simulateAlphaTatRecoil({
      activityPerCycle_MBq: 8,
      cycles: 4,
      recoilKidneyRedistPct: 10,
      rbeFactor: 5,
    });
    const highRecoil = simulateAlphaTatRecoil({
      activityPerCycle_MBq: 8,
      cycles: 4,
      recoilKidneyRedistPct: 50,
      rbeFactor: 5,
    });
    expect(highRecoil.kidneyRbeDose_SvEq).toBeGreaterThan(lowRecoil.kidneyRbeDose_SvEq);
    expect(highRecoil.lateNephropathyAlert).toBe(true);
  });

  it('evaluates oncology rHuPH20 SC co-primary Cavg & Ctrough non-inferiority (>=0.80)', () => {
    const pass = evaluateScRhuph20Bridge({
      scDose_mg: 1200,
      scBioavailability: 0.72,
      ivRefDose_mg: 480,
      sampleSizePerArm: 200,
      pkCvPct: 40,
    });
    expect(pass.passesCoPrimaryNi).toBe(true);
    expect(pass.ctroughLower90).toBeGreaterThan(0.8);
  });

  it('recommends TAKE_WITH_MEAL for Venetoclax-like low-fasted / controllable-fed exposure profile', () => {
    const venetoclaxLike = evaluateFoodAndFormulationBridge({
      tabletFrelVsFfp: 1.0,
      lowFatFoodFactor: 3.2,
      highFatFoodFactor: 5.0,
      safetyCeilingRatio: 6.0,
      efficacyFloorRatio: 2.5,
    });
    expect(venetoclaxLike.recommendedLabelStrategy).toBe('TAKE_WITH_MEAL');
  });
});


import {
  simulateAntimicrobialPta,
  simulateBlqAndTvcBias,
  simulateCnsBbbPetRo,
  simulateCovalentTargetOccupancy,
  simulateFcrnIggQsp,
  simulateLaiFlipFlopTail,
  simulateTgiOsJoint,
  simulateTmddQssSink,
  simulateMbmaBenchmarkPos,
  simulateFribergMyelosuppression,
  evaluateDOptimalFimDesign,
  simulateDiseaseProgAndRtte,
  evaluatePopPkGofDiagnostics,
  simulatePbpkTdiAutoInduction,
  simulateJointBiomarkerSurvival,
  simulateLocalPbbmIvptVbe,
  evaluateMcpModDoseFinding,
  type McpTrueShape,
  simulateNeonatalOntogeny,
  simulateVaccinePersistence,
  simulatePulmonaryOipPbbm,
  evaluateFihStartingDose,
  simulateHumanPkPrediction,
  simulateFihSadMadEscalation,
  evaluateFihSafetyAndMist,
} from '../web/src/engine/pkpdEngine';

describe('ClinPharm_PMx_edu Waves 4–9 Quantitative Simulators (17–24)', () => {
  it('shows extended 3-hr infusion dramatically rescues %fT>MIC & PTA in ICU ARC patients', () => {
    const bolus = simulateAntimicrobialPta({
      dose_g: 2.0,
      interval_hr: 8,
      infusionDuration_hr: 0.5,
      clcr_mLMin: 160,
      fu: 0.85,
      targetFtGtMicPct: 60,
      targetMic_mgL: 8,
    });
    const extended = simulateAntimicrobialPta({
      dose_g: 2.0,
      interval_hr: 8,
      infusionDuration_hr: 3.0,
      clcr_mLMin: 160,
      fu: 0.85,
      targetFtGtMicPct: 60,
      targetMic_mgL: 8,
    });
    expect(extended.typicalFtGtMicPct).toBeGreaterThan(bolus.typicalFtGtMicPct);
    expect(extended.ptaAtTargetMicPct).toBeGreaterThan(bolus.ptaAtTargetMicPct);
  });

  it('captures LAI flip-flop apparent half-life and multi-month resistance PK tail', () => {
    const res = simulateLaiFlipFlopTail({
      dose_mg: 600,
      absorptionHalfLife_days: 42,
      eliminationHalfLife_days: 2,
      paIc90_ngMl: 166,
      nDosesBeforeStop: 4,
    });
    expect(res.isFlipFlop).toBe(true);
    expect(res.apparentHalfLife_days).toBe(42);
    expect(res.daysInResistanceTail).toBeGreaterThan(30);
  });

  it('predicts improved OS HR (<1.0) with stronger tumor kill rate in Claret TGI-OS model', () => {
    const res = simulateTgiOsJoint({
      baselineTumor_mm: 60,
      growthRateKg_perWeek: 0.03,
      killRateKd_perWeek: 0.16,
      resistanceLambda_perWeek: 0.08,
      controlKg_perWeek: 0.045,
    });
    expect(res.week8TsrPct).toBeLessThan(0);
    expect(res.predictedOsHr).toBeLessThan(0.85);
  });

  it('shows TMDD antigen sink depletes low-dose troughs and saturates at high dose', () => {
    const low = simulateTmddQssSink({ dose_mg: 60, clLinear_Lday: 0.25, vmax_mgDay: 18, kss_ugMl: 3.0 });
    const high = simulateTmddQssSink({ dose_mg: 800, clLinear_Lday: 0.25, vmax_mgDay: 18, kss_ugMl: 3.0 });
    expect(low.sinkDepleted).toBe(true);
    expect(high.targetOccupancyAtTroughPct).toBeGreaterThan(90);
    expect(high.effectiveClAtTrough_Lday).toBeLessThan(low.effectiveClAtTrough_Lday);
  });

  it.each([[18, 90], [36, 72], [24, 96], [12, 96]])('uses the last predose point through 96 h for Q%iH', (interval, time) => {
    const input = { dose_mg: 160, dosingInterval_hr: interval, plasmaHalfLife_hr: 6,
      targetResynthHalfLife_hr: 36, kinactOverKi_perHrNm: 0.015 };
    const res = simulateCovalentTargetOccupancy(input);
    expect(res.troughTime_hr).toBe(time);
    expect(res.plasmaTrough_nM).toBeGreaterThan(0);
    expect(res.steadyStateTroughOccupancyPct).toBeLessThan(100);
    expect(res.series[time]).toMatchObject({ hour: time, freeConc_nM: res.plasmaTrough_nM,
      targetOccupancyPct: res.steadyStateTroughOccupancyPct });
    for (const dosingInterval_hr of [0, 97, NaN, 0.012]) {
      expect(() => simulateCovalentTargetOccupancy({ ...input, dosingInterval_hr })).toThrow(RangeError);
    }
  });

  it('maintains >80% covalent target occupancy at 24h trough despite 3-hr plasma half-life', () => {
    const res = simulateCovalentTargetOccupancy({
      dose_mg: 160,
      dosingInterval_hr: 24,
      plasmaHalfLife_hr: 3,
      targetResynthHalfLife_hr: 36,
      kinactOverKi_perHrNm: 0.015,
    });
    expect(res.plasmaTrough_nM).toBeLessThan(1.0);
    expect(res.steadyStateTroughOccupancyPct).toBeGreaterThan(75);
  });

  it('simulates FcRn IgG catabolism blockade showing deep IgG reduction (~60-75%)', () => {
    const res = simulateFcrnIggQsp({
      regimen: 'CYCLIC_4QW_Q8W',
      dose_mgKg: 10,
      maxCatabolismBoost: 3.5,
    });
    expect(res.nadirIggReductionPct).toBeGreaterThan(55);
  });

  it('exposes CSF over-prediction of brain PET RO when P-gp efflux lowers Kp,uu', () => {
    const res = simulateCnsBbbPetRo({
      unboundPlasmaConc_nM: 40,
      kpUuBrain: 0.15,
      csfToPlasmaRatio: 0.85,
      receptorKi_nM: 5,
    });
    expect(res.naiveCsfRoPct).toBeGreaterThan(res.truePetRoPct + 20);
  });

  it('quantifies M1 BLQ drop half-life bias vs unbiased M3 and exposes time-varying CL OS confounding', () => {
    const res = simulateBlqAndTvcBias({
      blqFractionPct: 35,
      trueHalfLife_hr: 18,
      cachexiaClConfoundingStrength: 0.9,
    });
    expect(res.m1BiasPct).toBeGreaterThan(35);
    expect(res.m3LikelihoodHalfLife_hr).toBeCloseTo(18, 0);
    expect(res.naiveQ4VsQ1OsHr).toBeLessThan(0.6);
    expect(res.adjustedQ4VsQ1OsHr).toBeGreaterThan(0.9);
  });
});

describe('ClinPharm_PMx_edu Wave 10 Core PMx Mastery Simulators (25–28)', () => {
  it('computes MBMA Phase 3 PoS that penalizes higher between-trial heterogeneity tau', () => {
    const lowTau = simulateMbmaBenchmarkPos({
      candidateDose_mg: 120,
      candidateEmaxPct: 76,
      candidateEd50_mg: 30,
      socResponsePct: 62,
      tppMarginPct: 8,
      betweenTrialTauPct: 2.0,
      phase3SampleSizePerArm: 150,
    });
    const highTau = simulateMbmaBenchmarkPos({
      candidateDose_mg: 120,
      candidateEmaxPct: 76,
      candidateEd50_mg: 30,
      socResponsePct: 62,
      tppMarginPct: 8,
      betweenTrialTauPct: 8.5,
      phase3SampleSizePerArm: 150,
    });
    expect(lowTau.predictedCandidatePct).toBeCloseTo(highTau.predictedCandidatePct, 1);
    expect(lowTau.probBeatTppPct).toBeGreaterThan(highTau.probBeatTppPct);
  });

  it('shows Friberg Q21D/Q28D schedule allows ANC marrow rebound and lowers Grade 4 risk vs Q14D', () => {
    const q14 = simulateFribergMyelosuppression({
      dose_mg: 240,
      schedule: 'Q14D',
      baselineAnc: 3.8,
      mtt_hr: 160,
      feedbackGamma: 0.12,
      drugSlope_perUgMl: 0.38,
    });
    const q28 = simulateFribergMyelosuppression({
      dose_mg: 240,
      schedule: 'Q28D',
      baselineAnc: 3.8,
      mtt_hr: 160,
      feedbackGamma: 0.12,
      drugSlope_perUgMl: 0.38,
    });
    expect(q14.scheduleSafe).toBe(false);
    expect(q28.scheduleSafe).toBe(true);
    expect(q28.nadirAnc).toBeGreaterThan(q14.nadirAnc);
    expect(q28.grade4RiskPct).toBeLessThan(q14.grade4RiskPct);
  });

  it('proves D-Optimal 4-pt design achieves <15% RSE across CL/V/Ka whereas Naive 3-pt fails Ka identifiability', () => {
    const naive = evaluateDOptimalFimDesign({
      designPreset: 'NAIVE_SPARSE_3PT',
      nSubjects: 24,
      propResidualCvPct: 18,
    });
    const dopt = evaluateDOptimalFimDesign({
      designPreset: 'D_OPTIMAL_4PT',
      nSubjects: 24,
      propResidualCvPct: 18,
    });
    expect(naive.identifiablePass).toBe(false);
    expect(naive.kaRsePct).toBeGreaterThan(40);
    expect(dopt.identifiablePass).toBe(true);
    expect(dopt.kaRsePct).toBeLessThan(15);
    expect(dopt.dEfficiencyPct).toBeGreaterThan(40);
    expect(dopt.dEfficiencyPct).toBeGreaterThan(naive.dEfficiencyPct * 10);
  });

  it('distinguishes true disease modification (persistent M24 delayed-start delta) from symptomatic offset (delta collapses to ~0)', () => {
    const dm = simulateDiseaseProgAndRtte({
      mechanism: 'DISEASE_MODIFYING_SLOPE',
      naturalSlopePerYear: 1.6,
      drugEffectPct: 30,
      delayedStartSwitchMonth: 12,
      baselineAnnualEventRate: 15,
    });
    const symp = simulateDiseaseProgAndRtte({
      mechanism: 'SYMPTOMATIC_OFFSET',
      naturalSlopePerYear: 1.6,
      drugEffectPct: 30,
      delayedStartSwitchMonth: 12,
      baselineAnnualEventRate: 15,
    });
    expect(dm.meetsExerciseCutoff).toBe(true);
    expect(dm.month24DelayedStartDelta).toBeGreaterThan(0.4);
    expect(symp.meetsExerciseCutoff).toBe(false);
    expect(symp.month24DelayedStartDelta).toBeLessThan(0.05);
    expect(dm.activeAnnualEventRate).toBeLessThan(10);
  });
});

describe('ClinPharm_PMx_edu Wave 11 Advanced PMx Engines (29–32)', () => {
  it('detects 1-CMT smile, additive funnel, and $MIX bimodality then resolves all diagnostics cleanly', () => {
    const bad = evaluatePopPkGofDiagnostics({
      structuralModel: 'ONE_CMT',
      absorptionModel: 'FIRST_ORDER',
      residualModel: 'ADDITIVE',
      subpopModel: 'UNIMODAL',
    });
    const clean = evaluatePopPkGofDiagnostics({
      structuralModel: 'TWO_CMT',
      absorptionModel: 'ALAG_TRANSIT',
      residualModel: 'PROPORTIONAL_COMBINED',
      subpopModel: 'MIXTURE_PM',
    });
    expect(bad.etaBimodalDetected).toBe(true);
    expect(bad.iwresFunnelRatio).toBeGreaterThan(2.0);
    expect(clean.allDiagnosticsClean).toBe(true);
    expect(clean.ofv).toBeLessThan(bad.ofv - 150);
    expect(clean.iwresFunnelRatio).toBeLessThan(1.5);
  });

  it('proves hepatic-gut CYP3A4 TDI lingers >72h post-cessation governed by k_deg turnover', () => {
    const tdi = simulatePbpkTdiAutoInduction({
      inhibitorConc_uM: 0.8,
      kinact_perHr: 1.1,
      ki_uM: 1.0,
      emaxInduction: 0.0,
      ec50Ind_uM: 1.5,
      cyp3a4HalfLife_hr: 36.0,
      victimFmCyp3a4: 0.85,
      victimFgBaseline: 0.55,
    });
    const ind = simulatePbpkTdiAutoInduction({
      inhibitorConc_uM: 1.2,
      kinact_perHr: 0.0,
      ki_uM: 1.0,
      emaxInduction: 8.0,
      ec50Ind_uM: 1.0,
      cyp3a4HalfLife_hr: 36.0,
      victimFmCyp3a4: 0.85,
      victimFgBaseline: 0.55,
    });
    expect(tdi.day14Aucr).toBeGreaterThan(5.0);
    expect(tdi.washoutDay3Aucr).toBeGreaterThan(1.3);
    expect(tdi.daysTo80PctRecovery).toBeGreaterThanOrEqual(3.0);
    expect(ind.netRegime).toBe('NET_INDUCTION');
    expect(ind.day14Aucr).toBeLessThan(0.3);
  });

  it('exposes immortal time bias inflation in naive responder HR relative to unbiased joint model HR', () => {
    const res = simulateJointBiomarkerSurvival({
      baselineMProtein_gL: 35,
      drugKillRate_perMo: 0.55,
      resistanceRate_perMo: 0.08,
      regrowthRate_perMo: 0.14,
      hazardAlphaLink: 0.032,
      landmarkMonth: 6,
    });
    expect(res.jointUnbiasedHr).toBeLessThan(0.85);
    expect(res.naiveImmortalBiasHr).toBeLessThan(res.jointUnbiasedHr);
    expect(res.immortalBiasInflationPct).toBeGreaterThan(25);
  });

  it('rejects 1.55x high-viscosity topical gel in Dermal PBPK VBE and passes matched 1.05x batch with N=28 paired donors', () => {
    const bad = simulateLocalPbbmIvptVbe({
      testViscosityRatio: 1.55,
      testSolubilityRatio: 0.92,
      stratumCorneumKp_cmHr: 0.002,
      ivptInterDonorCvPct: 38,
      nDonorsPerArm: 12,
    });
    const good = simulateLocalPbbmIvptVbe({
      testViscosityRatio: 1.05,
      testSolubilityRatio: 1.0,
      stratumCorneumKp_cmHr: 0.002,
      ivptInterDonorCvPct: 36,
      nDonorsPerArm: 28,
    });
    expect(bad.vbePass).toBe(false);
    expect(good.vbePass).toBe(true);
    expect(good.aucCiLow).toBeGreaterThanOrEqual(0.8);
    expect(good.aucCiHigh).toBeLessThanOrEqual(1.25);
  });
});

describe('ClinPharm_PMx_edu Wave 12 Frontier PMx Engines (33–36)', () => {
  it('compares theoretical signals for the umbrella design without claiming observed PoC', () => {
    const res = evaluateMcpModDoseFinding({
      trueShape: 'QUADRATIC_UMBRELLA',
      emaxEffect: 12,
      ed50_mg: 35,
      nPerArm: 45,
      residualSd: 24,
      targetDelta: 9,
    });
    expect(res.reachesReference).toBe(true);
    expect(res.maxMcpTStat).toBeGreaterThanOrEqual(res.contrastReference);
    expect(res.maxPairwiseTStat).toBeLessThan(res.pairwiseReference);
    expect(res.winningCandidate).toContain('Quadratic');
    expect(res.estimatedMed_mg).not.toBeNull();
    expect(res.verdictZh).not.toMatch(/PoC|确证|漏检|显著/);
  });

  it.each([
    [c65, {}, 2.76, 2.32, 70],
    [c65, { emaxEffect: 16, targetDelta: 11 }, 3.68, 3.10, 62],
    [c116, {}, 3.72, 2.81, 100],
    [c116, { residualSd: 34 }, 2.84, 2.15, 102],
    [c116, { residualSd: 34, nPerArm: 95 }, 3.74, 2.82, 98],
  ] as const)('reproduces the design exercises in C65/C116, scenario %#', (lesson, changes, max, pair, med) => {
    const preset = lesson.act3Quantitative.simulatorPreset.params;
    const result = evaluateMcpModDoseFinding({
      ...preset,
      ...changes,
      trueShape: preset.trueShape as McpTrueShape,
      ed50_mg: preset.ed50,
    });
    expect([result.maxMcpTStat, result.maxPairwiseTStat, result.estimatedMed_mg]).toEqual([max, pair, med]);
    expect(result.doseCurve.map(pt => pt.dose_mg)).toContain(med);
    expect(result.candidateStats.reduce((sum, row) => sum + row.weightPct, 0)).toBeCloseTo(100, 0);
  });

  it('distinguishes a skipped search from a target not attained on the grid', () => {
    const spec = { trueShape: 'EMAX' as const, emaxEffect: 6, targetDelta: 20, residualSd: 35, ed50_mg: 50, nPerArm: 25 };
    const weak = evaluateMcpModDoseFinding(spec);
    const unreachable = evaluateMcpModDoseFinding({ ...spec, residualSd: 12, nPerArm: 120 });
    expect(weak.reachesReference).toBe(false);
    expect(weak.estimatedMed_mg).toBeNull();
    expect(weak.verdictZh).toContain('未启动');
    expect(unreachable.reachesReference).toBe(true);
    expect(unreachable.estimatedMed_mg).toBeNull();
    expect(unreachable.verdictZh).toContain('网格内未达到');
  });

  it('quantifies >3x naive WT^0.75 clearance overprediction in 32-week preterm neonates via Rhodin maturation', () => {
    const preterm = simulateNeonatalOntogeny({
      postmenstrualAge_wk: 32,
      bodyWeight_kg: 1.6,
      fractionRenal: 0.85,
      proposedDose_mgKg: 20,
      dosingInterval_hr: 8,
    });
    const infant1yr = simulateNeonatalOntogeny({
      postmenstrualAge_wk: 92,
      bodyWeight_kg: 9.5,
      fractionRenal: 0.85,
      proposedDose_mgKg: 15,
      dosingInterval_hr: 8,
    });
    expect(preterm.naiveOverpredictionFold).toBeGreaterThan(3.5);
    expect(preterm.exposureRatioVsAdult).toBeGreaterThan(2.4);
    expect(infant1yr.combinedMaturationPct).toBeGreaterThan(88);
    expect(preterm.recommendedDose_mgKg).toBeLessThan(8);
  });

  it('reproduces Khoury 2021 dual-threshold waning and Month-12 booster memory restoration', () => {
    const noBoost = simulateVaccinePersistence({
      peakTiterRatioVsConv: 3.2,
      llpcFraction: 0.15,
      slpcHalfLife_days: 55,
      llpcHalfLife_days: 730,
      variantFoldDrop: 3.5,
      boosterMonth: 0,
    });
    const withBoost = simulateVaccinePersistence({
      peakTiterRatioVsConv: 3.2,
      llpcFraction: 0.15,
      slpcHalfLife_days: 55,
      llpcHalfLife_days: 730,
      variantFoldDrop: 3.5,
      boosterMonth: 12,
    });
    expect(noBoost.veSevereMonth12Pct).toBeGreaterThan(noBoost.veInfectionMonth12Pct + 25);
    expect(withBoost.veInfectionMonth12Pct).toBeGreaterThan(noBoost.veInfectionMonth12Pct + 25);
  });

  it('exposes swallowed GI masking in unblocked OIP PK vs charcoal-block sensitivity to MMAD shift', () => {
    const fineBlk = simulatePulmonaryOipPbbm({
      mmad_um: 2.8,
      pifr_Lmin: 60,
      dissolutionRate_perHr: 0.30,
      mccRate_perHr: 0.35,
      oralBioavailabilityPct: 20,
      charcoalBlock: true,
    });
    const coarseBlk = simulatePulmonaryOipPbbm({
      mmad_um: 4.2,
      pifr_Lmin: 60,
      dissolutionRate_perHr: 0.30,
      mccRate_perHr: 0.35,
      oralBioavailabilityPct: 20,
      charcoalBlock: true,
    });
    const coarseUnblk = simulatePulmonaryOipPbbm({
      mmad_um: 4.2,
      pifr_Lmin: 60,
      dissolutionRate_perHr: 0.30,
      mccRate_perHr: 0.35,
      oralBioavailabilityPct: 20,
      charcoalBlock: false,
    });
    expect(coarseBlk.lungBioavailablePct).toBeLessThan(fineBlk.lungBioavailablePct - 10);
    expect(coarseBlk.auc24_pgHrML).toBeLessThan(fineBlk.auc24_pgHrML * 0.72);
    expect(coarseUnblk.giContributionPct).toBeGreaterThan(30);
    expect(coarseUnblk.auc24_pgHrML).toBeGreaterThan(coarseBlk.auc24_pgHrML * 1.4);
  });
});

describe('ClinPharm_PMx_edu FIH Mega-Expansion Engines (37–40)', () => {
  it('enforces MABEL over NOAEL MRSD for high-risk agonist biologics with species sensitivity gap', () => {
    const res = evaluateFihStartingDose({
      modalityMode: 'HIGH_RISK_BIOLOGIC',
      toxSpecies: 'CYNO',
      noaelOrStd10_mgKg: 50,
      safetyFactor: 10,
      humanEc20_nM: 0.1,
      humanVsToxAffinityRatio: 10,
      predHumanCl_Lhr: 0.015,
      mw_Da: 150000,
    });
    expect(res.governingRule).toBe('EMA_MABEL_PHARMACOLOGY');
    expect(res.mabelDose_mg).toBeLessThan(res.noaelMrsd_mg / 100);
    expect(res.recommendedStartDose_mg).toBe(res.mabelDose_mg);
  });

  it('triggers Mahmood brain-weight correction under vertical allometry (b > 1) and flags AO IVIVE underprediction', () => {
    const res = simulateHumanPkPrediction({
      ratCl_mLminKg: 10,
      dogCl_mLminKg: 18,
      cynoCl_mLminKg: 15,
      fuHumanToCynoRatio: 1.5,
      hepClint_uLmin1e6: 20,
      nonCypAoFraction: 0.5,
    });
    expect(res.verticalAllometryAlert).toBe(true);
    expect(res.roeMethodUsed).toBe('BRAIN_WEIGHT_CORRECTION');
    expect(res.roeCorrectedCl_Lhr).toBeLessThan(res.simpleAllometryCl_Lhr);
    expect(res.aoAdjustedTrueCl_Lhr).toBeGreaterThan(res.naiveIviveCl_Lhr * 1.5);
  });

  it('catches supra-proportional MAD exposure cap breach under EMA 2017 stopping rules', () => {
    const res = simulateFihSadMadEscalation({
      startDose_mg: 10,
      escalationScheme: 'TWO_FOLD_STANDARD',
      powerBeta: 1.35,
      halfLife_hr: 24,
      dosingInterval_hr: 24,
      noaelAucCap_ugHrMl: 350,
    });
    expect(res.accumulationRatioRac).toBeCloseTo(2.0, 1);
    expect(res.stoppingCohortIndex).not.toBeNull();
    expect(res.stoppingCohortIndex!).toBeLessThanOrEqual(4);
  });

  it('flags Redfern hERG <30x, species fu shift >2x, and FDA 2020 MIST disproportionate metabolite trigger', () => {
    const res = evaluateFihSafetyAndMist({
      hergIc50_uM: 8,
      humanCmaxTotal_uM: 3.5,
      fuHuman: 0.12,
      fuToxSpecies: 0.04,
      metabolitePctHumanAuc: 16,
      animalToHumanMetabRatio: 0.25,
    });
    expect(res.passesRedfern30x).toBe(false);
    expect(res.unboundShiftFactor).toBeCloseTo(3.0, 2);
    expect(res.mistTriggered).toBe(true);
  });
});
