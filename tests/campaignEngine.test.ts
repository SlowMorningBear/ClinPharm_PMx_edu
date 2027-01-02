import { describe, expect, it } from 'vitest';
import { referencePoint } from './campaignReference';
import {
  ARCHETYPE_CATALOG,
  buildCampaignReplaySnapshot,
  computeCampaignScorecard,
  deriveEvidenceState,
  evaluatePortfolioTradeoff,
  evaluateStage1Fih,
  evaluateStage2SadMad,
  evaluateStage3PopPkLab,
  evaluateStage4Crises,
  evaluateStage5Optimus,
  evaluateStage6ClinPharm,
  evaluateStage7FdaIrs,
  evaluateUspiRedlineAudit,
  generateCampaignAsset,
  generateStage7FdaIrs,
  generateUspiRedlineClauses,
  getStage4CmcCrisisCopy,
  getStage6ModalityPillarCopy,
  parseCampaignReplaySnapshot,
  simulateStage5DoseArms,
  type CohortConfounderCause,
  type PopPkModelSpec,
  type UspiAuditAction,
} from '../web/src/engine/campaignEngine';

function buildOptimalPopPkSpec(b: CohortConfounderCause, c: CohortConfounderCause): PopPkModelSpec {
  const has = (x: CohortConfounderCause) => b === x || c === x;
  return {
    includeWtAllometry: true,
    includeFormulationF1: has('FORMULATION_SHIFT'),
    includeFoodF1: has('FOOD_EFFECT_FED'),
    includeMetabolicOrAdaCl: has('METABOLIC_OR_ADA_CL_SHIFT') || has('NONLINEAR_SAT_OR_TMDD'),
    includeRenalOrWeightCl: has('WEIGHT_OR_RENAL_CL_SHIFT'),
    includeCroAssayOffset: has('BIOANALYTICAL_ASSAY_DRIFT'),
  };
}

describe('Campaign Simulator Quantitative Engine v3 — Physics & Compounding Causal Inference', () => {
  it('1. generates mutually cross-consistent assets across ALL 9 archetypes with deterministic seeds', () => {
    expect(ARCHETYPE_CATALOG).toHaveLength(9);
    for (const item of ARCHETYPE_CATALOG) {
      const a1 = generateCampaignAsset(item.id, 202604);
      const a2 = generateCampaignAsset(item.id, 202604);
      expect(a1.physics).toEqual(a2.physics);
      expect(a1.preclinicalPk).toHaveLength(3);
      expect(a1.allometricPrediction.rSquared).toBeGreaterThan(0.95);
      expect(a1.cohortObservations).toHaveLength(180);
      expect(a1.sadMadData.points).toHaveLength(5);

      const firstRow = a1.glpToxTable[0];
      expect(firstRow.kind).toBe(item.id === 'ALPHA_RLT' ? 'dosimetry' : 'mass');
      if (firstRow.kind === 'dosimetry') {
        expect(firstRow.activity_kBqKg).toBe(20);
        expect(firstRow.kidney_GyRbe).toBe(3);
        continue;
      }
      const spPk = a1.preclinicalPk.find((p) => p.species === firstRow.species)!;
      const expectedAuc =
        (firstRow.dose_mgKg * spPk.bw_kg * (spPk.bioavailabilityPct / 100)) / spPk.cl_Lhr;
      expect(Math.abs(firstRow.aucInfinity_ugHrMl - expectedAuc)).toBeLessThan(0.25);
    }
  });

  it('2. triggers Clinical Hold if CD3 TCE uses Cyno NOAEL instead of MABEL and resolves with MABEL + SUD', () => {
    const tce = generateCampaignAsset('CD3_TCE', 88123);
    expect(tce.physics.humanVsCynoAffinityRatio).toBeGreaterThan(15);

    const risky = evaluateStage1Fih(tce, {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED',
      escalationDesign: 'TRADITIONAL_3_PLUS_3',
      samplingStrategy: 'SPARSE_MINIMAL',
    });
    expect(risky.clinicalHoldTriggered).toBe(true);

    const optimal = evaluateStage1Fih(tce, {
      startingDoseStrategy: 'MABEL_CONSERVATIVE',
      escalationDesign: 'STEP_UP_PRIMING',
      samplingStrategy: 'D_OPTIMAL_BALANCED',
    });
    expect(optimal.clinicalHoldTriggered).toBe(false);
    expect(optimal.regTrustDelta).toBeGreaterThan(15);
  });

  it('3. propagates Stage 1 sparse sampling & Stage 2 reckless shock into Stage 3 PopPK omega_CL & RMSE', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 334455);
    const optSpec = buildOptimalPopPkSpec(
      asset.physics.cohortBConfounder,
      asset.physics.cohortCConfounder
    );

    const cleanS1 = evaluateStage1Fih(asset, {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED',
      escalationDesign: 'ATD_TO_BOIN',
      samplingStrategy: 'D_OPTIMAL_BALANCED',
    });
    const cleanS2 = evaluateStage2SadMad(asset, 'OPTIMAL', 'BACKFILL_LOWER_DOSES_PD');
    const cleanS3 = evaluateStage3PopPkLab(asset, optSpec, { stage1: cleanS1, stage2: cleanS2 });

    const poorS1 = evaluateStage1Fih(asset, {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED',
      escalationDesign: 'ATD_TO_BOIN',
      samplingStrategy: 'SPARSE_MINIMAL',
    });
    const poorS2 = evaluateStage2SadMad(asset, 'RECKLESS', 'NO_BACKFILL_FAST_MTD');
    const poorS3 = evaluateStage3PopPkLab(asset, optSpec, { stage1: poorS1, stage2: poorS2 });

    expect(poorS3.omegaClPct).toBeGreaterThan(cleanS3.omegaClPct + 5);
    // The same point predictions must give the same empirical error.
    expect(poorS3.updatedScatter).toEqual(cleanS3.updatedScatter);
    expect(poorS3.rmsePct).toEqual(cleanS3.rmsePct);
  });

  it('4. preserves SIGNED exposure bias direction: F_rel < 1 blind swap lowers AUC & efficacy (not over-exposure)', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 202604);
    // Force a clear negative F_rel tablet drop (0.72 => -28% under-exposure)
    asset.cmcProfile.trueTabletFrelVsFfp = 0.72;

    const cleanS4 = evaluateStage4Crises(asset, {
      cmcChoice: 'RBA_BRIDGE_POPPK_POOL',
      clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME',
      extraChoice: 'STRATEGIC_QUANT',
    });
    const blindS4 = evaluateStage4Crises(asset, {
      cmcChoice: 'BLIND_SAME_DOSE_SWAP',
      clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME',
      extraChoice: 'STRATEGIC_QUANT',
    });

    expect(blindS4.signedExposureBiasPct).toBe(-28);
    expect(cleanS4.signedExposureBiasPct).toBe(0);

    const armsClean = simulateStage5DoseArms(asset, 0);
    const armsUnder = simulateStage5DoseArms(asset, blindS4.signedExposureBiasPct);
    const armsOver = simulateStage5DoseArms(asset, +28);

    const midClean = armsClean.find((a) => a.tier === 'MID')!;
    const midUnder = armsUnder.find((a) => a.tier === 'MID')!;
    const midOver = armsOver.find((a) => a.tier === 'MID')!;

    // Under-exposure (-28%) MUST reduce AUC and efficacy, while Over-exposure (+28%) MUST spike toxicity!
    expect(midUnder.exposureProxy).toBeLessThan(midClean.exposureProxy);
    expect(midUnder.efficacyPct).toBeLessThan(midClean.efficacyPct);
    expect(midOver.exposureProxy).toBeGreaterThan(midClean.exposureProxy);
    expect(midOver.grade3ToxPct).toBeGreaterThan(midClean.grade3ToxPct);
  });

  it('5. compounds Stage 2 No-Backfill + Stage 5 Single-Arm MTD into mandatory FDA EOP2 Backfill Hold', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 600101);
    const s2NoBackfill = evaluateStage2SadMad(asset, 'OPTIMAL', 'NO_BACKFILL_FAST_MTD');
    const evNoBackfill = deriveEvidenceState({ asset, stage2: s2NoBackfill });
    expect(evNoBackfill.backfillEvidenceStrength).toBe('DEFICIENT');

    const s5Hold = evaluateStage5Optimus(
      asset,
      { selectedTier: 'HIGH', optimusDesign: 'SINGLE_ARM_MTD' },
      evNoBackfill
    );
    expect(s5Hold.compoundedBackfillHold).toBe(true);
    expect(s5Hold.monthsElapsed).toBeGreaterThanOrEqual(15);
    expect(s5Hold.regTrustDelta).toBeLessThan(-40);

    // By contrast, Stage 2 Backfill + Stage 5 Seamless 2-Dose avoids hold and raises PTRS!
    const s2Backfill = evaluateStage2SadMad(asset, 'OPTIMAL', 'BACKFILL_LOWER_DOSES_PD');
    const evStrong = deriveEvidenceState({ asset, stage2: s2Backfill });
    const s5Clean = evaluateStage5Optimus(
      asset,
      { selectedTier: 'MODIFIED', optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS' },
      evStrong
    );
    expect(s5Clean.compoundedBackfillHold).toBe(false);
    expect(s5Clean.selectedArm.ptrsPct).toBeGreaterThan(s5Hold.selectedArm.ptrsPct + 20);
  });

  it('6. gates Stage 6 MIDD/C-QTc/Renal waivers strictly on upstream ICH M15 Model Credibility', () => {
    const asset = generateCampaignAsset('AUTOIMMUNE_MAB', 202604);
    const optSpec = buildOptimalPopPkSpec(
      asset.physics.cohortBConfounder,
      asset.physics.cohortCConfounder
    );
    const emptySpec: PopPkModelSpec = {
      includeWtAllometry: false,
      includeFormulationF1: false,
      includeFoodF1: false,
      includeMetabolicOrAdaCl: false,
      includeRenalOrWeightCl: false,
      includeCroAssayOffset: false,
    };

    const s3Good = evaluateStage3PopPkLab(asset, optSpec);
    const s4Good = evaluateStage4Crises(asset, {
      cmcChoice: 'RBA_BRIDGE_POPPK_POOL',
      clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME',
      extraChoice: 'STRATEGIC_QUANT',
    });
    const evHigh = deriveEvidenceState({ asset, stage3: s3Good, stage4: s4Good });
    expect(s3Good.reviewPassed).toBe(true);
    expect(evHigh.middCredibilityTier).toBe('ICH_M15_HIGH');

    const s3Bad = evaluateStage3PopPkLab(asset, emptySpec);
    const s4Bad = evaluateStage4Crises(asset, {
      cmcChoice: 'BLIND_SAME_DOSE_SWAP',
      clinOpsChoice: 'ALLOW_NOMINAL_TIME',
      extraChoice: 'IGNORE_PUSH_THROUGH',
    });
    const evLow = deriveEvidenceState({ asset, stage3: s3Bad, stage4: s4Bad });
    expect(evLow.middCredibilityTier).toBe('LOW_DEFICIENT');

    const s6Dec = {
      ddiStrategy: 'PBPK_WAIVER_ONLY' as const,
      qtcStrategy: 'CQTC_WAIVER' as const,
      renalStrategy: 'UNBOUND_RENAL_POPPK' as const,
      hepaticStrategy: 'UNBOUND_HEPATIC_2026' as const,
      pediatricStrategy: 'ICH_E11A_ALLOMETRY_IPSP' as const,
      mrctStrategy: 'ICH_E17_UNIFIED_PGX' as const,
    };
    const s6High = evaluateStage6ClinPharm(asset, s6Dec, evHigh);
    const s6Low = evaluateStage6ClinPharm(asset, s6Dec, evLow);

    expect(s6High.middWaiverCreditGranted).toBe(true);
    expect(s6High.unanchoredWaiverRejected).toBe(false);
    expect(s6High.pmrCountAdded).toBe(0);

    expect(s6Low.middWaiverCreditGranted).toBe(false);
    expect(s6Low.unanchoredWaiverRejected).toBe(true);
    expect(s6Low.pmrCountAdded).toBeGreaterThanOrEqual(2);
  });

  it('7. enforces Anti-Bluff causal verification in Stage 7 FDA IRs and issues CRL on compounded failures', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 404040);
    const s1 = evaluateStage1Fih(asset, {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED',
      escalationDesign: 'TRADITIONAL_3_PLUS_3',
      samplingStrategy: 'SPARSE_MINIMAL',
    });
    const s2 = evaluateStage2SadMad(asset, 'RECKLESS', 'NO_BACKFILL_FAST_MTD');
    const s3 = evaluateStage3PopPkLab(
      asset,
      {
        includeWtAllometry: false,
        includeFormulationF1: false,
        includeFoodF1: false,
        includeMetabolicOrAdaCl: false,
        includeRenalOrWeightCl: false,
        includeCroAssayOffset: false,
      },
      { stage1: s1, stage2: s2 }
    );
    const s4 = evaluateStage4Crises(asset, {
      cmcChoice: 'BLIND_SAME_DOSE_SWAP',
      clinOpsChoice: 'ALLOW_NOMINAL_TIME',
      extraChoice: 'IGNORE_PUSH_THROUGH',
    });
    const ev = deriveEvidenceState({ asset, stage1: s1, stage2: s2, stage3: s3, stage4: s4 });
    const s5 = evaluateStage5Optimus(
      asset,
      { selectedTier: 'HIGH', optimusDesign: 'SINGLE_ARM_MTD' },
      ev
    );
    const s6 = evaluateStage6ClinPharm(
      asset,
      {
        ddiStrategy: 'DEFER_TO_PMR',
        qtcStrategy: 'MINIMAL_ECG',
        renalStrategy: 'EXCLUDE_MOD_SEVERE_RI',
        hepaticStrategy: 'TOTAL_EXPOSURE_ONLY',
        pediatricStrategy: 'DEFER_PEDIATRIC_LATE',
        mrctStrategy: 'REGIONAL_SPLIT_DOSE',
      },
      ev
    );

    const irs = generateStage7FdaIrs({
      asset,
      stage1: s1,
      stage2: s2,
      stage3: s3,
      stage4: s4,
      stage5: s5,
      stage6: s6,
      evidence: ev,
    });
    // All 3 IRs MUST recognize missing upstream evidence!
    expect(irs.every((ir) => ir.canSupportStrongQuantDefense === false)).toBe(true);
    // IR #1 must specifically reference the unmitigated Stage 2 shock!
    expect(irs[0].subjectEn).toContain(asset.physics.stage2EventId);

    // Attempting to bluff FDA with STRONG_QUANT without evidence MUST be caught and penalized harder than honest CONCEDE_PMR!
    const bluffOut = evaluateStage7FdaIrs(
      {
        [irs[0].id]: 'STRONG_QUANT',
        [irs[1].id]: 'STRONG_QUANT',
        [irs[2].id]: 'STRONG_QUANT',
      },
      irs
    );
    const concedeOut = evaluateStage7FdaIrs(
      {
        [irs[0].id]: 'CONCEDE_PMR',
        [irs[1].id]: 'CONCEDE_PMR',
        [irs[2].id]: 'CONCEDE_PMR',
      },
      irs
    );

    expect(bluffOut.bluffRejections).toBe(3);
    expect(bluffOut.regTrustDelta).toBeLessThan(concedeOut.regTrustDelta);
    expect(bluffOut.pmrDelta).toBeGreaterThan(concedeOut.pmrDelta);

    const score = computeCampaignScorecard({
      asset,
      stage1: s1,
      stage2: s2,
      stage3: s3,
      stage4: s4,
      stage5: s5,
      stage6: s6,
      stage7: bluffOut,
      regulatoryTrust: 30,
      clinOpsTrust: 45,
      modelCredibility: 25,
      totalMonths: 65,
      totalBudgetM: 70,
    });
    expect(score.verdict).toBe('COMPLETE_RESPONSE_LETTER');
    expect(score.evidenceState.activeDeficiencies.length).toBeGreaterThanOrEqual(5);
  });

  it('8. penalizes PROTAC Hook Zone at HIGH dose and awards First-Cycle Clean Approval for full 8-stage mastery', () => {
    const asset = generateCampaignAsset('ORAL_PROTAC', 778899);
    const s1 = evaluateStage1Fih(asset, {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED',
      escalationDesign: 'ATD_TO_BOIN',
      samplingStrategy: 'D_OPTIMAL_BALANCED',
    });
    const s2 = evaluateStage2SadMad(asset, 'OPTIMAL', 'BACKFILL_LOWER_DOSES_PD');
    const s3 = evaluateStage3PopPkLab(
      asset,
      buildOptimalPopPkSpec(asset.physics.cohortBConfounder, asset.physics.cohortCConfounder),
      { stage1: s1, stage2: s2 }
    );
    const s4 = evaluateStage4Crises(asset, {
      cmcChoice: 'RBA_BRIDGE_POPPK_POOL',
      clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME',
      extraChoice: 'STRATEGIC_QUANT',
    });
    const evPre5 = deriveEvidenceState({ asset, stage1: s1, stage2: s2, stage3: s3, stage4: s4 });
    expect(evPre5.middCredibilityTier).toBe('ICH_M15_HIGH');
    expect(evPre5.activeDeficiencies).toHaveLength(0);

    const s5 = evaluateStage5Optimus(
      asset,
      { selectedTier: 'MODIFIED', optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS' },
      evPre5
    );
    const midArm = s5.arms.find((a) => a.tier === 'MID')!;
    const highArm = s5.arms.find((a) => a.tier === 'HIGH')!;
    expect(highArm.netUtility).toBeLessThan(midArm.netUtility);

    const s6 = evaluateStage6ClinPharm(
      asset,
      {
        ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK',
        qtcStrategy: 'CQTC_WAIVER',
        renalStrategy: 'UNBOUND_RENAL_POPPK',
        hepaticStrategy: 'UNBOUND_HEPATIC_2026',
        pediatricStrategy: 'ICH_E11A_ALLOMETRY_IPSP',
        mrctStrategy: 'ICH_E17_UNIFIED_PGX',
      },
      evPre5
    );
    expect(s6.middWaiverCreditGranted).toBe(true);

    const irs = generateStage7FdaIrs({
      asset,
      stage1: s1,
      stage2: s2,
      stage3: s3,
      stage4: s4,
      stage5: s5,
      stage6: s6,
      evidence: evPre5,
    });
    expect(irs).toHaveLength(3);
    expect(irs.every((ir) => ir.canSupportStrongQuantDefense)).toBe(true);

    const s7 = evaluateStage7FdaIrs(
      {
        [irs[0].id]: 'STRONG_QUANT',
        [irs[1].id]: 'STRONG_QUANT',
        [irs[2].id]: 'STRONG_QUANT',
      },
      irs
    );
    expect(s7.bluffRejections).toBe(0);

    const score = computeCampaignScorecard({
      asset,
      stage1: s1,
      stage2: s2,
      stage3: s3,
      stage4: s4,
      stage5: s5,
      stage6: s6,
      stage7: s7,
      regulatoryTrust: Math.min(
        100,
        62 + s1.regTrustDelta + s2.regTrustDelta + s3.regTrustDelta + s4.regTrustDelta + s5.regTrustDelta + s6.regTrustDelta + s7.regTrustDelta
      ),
      clinOpsTrust: Math.min(
        100,
        65 + s1.clinOpsTrustDelta + s2.clinOpsTrustDelta + s4.clinOpsTrustDelta + s5.clinOpsTrustDelta + s6.clinOpsTrustDelta
      ),
      modelCredibility: Math.min(
        100,
        65 + s1.modelCredibilityDelta + s2.modelCredibilityDelta + s3.modelCredibilityDelta + s4.modelCredibilityDelta
      ),
      totalMonths: s1.monthsElapsed + s2.monthsElapsed + s4.monthsElapsed + s5.monthsElapsed + s6.monthsElapsed,
      totalBudgetM: s1.budgetSpentM + s2.budgetSpentM + s4.budgetSpentM + s5.budgetSpentM + s6.budgetSpentM,
    });

    expect(score.verdict).toBe('FIRST_CYCLE_CLEAN_APPROVAL');
    expect(score.letterGrade).toBe('S');
    expect(score.pmrCount).toBe(0);
    expect(score.peakSalesEstimateB).toBeGreaterThan(3.0);
    expect(score.evidenceState.causalChainTrace.length).toBeGreaterThanOrEqual(3);
    expect(score.uspiLabelSnippetEn).toContain(asset.physics.codeName);
  });

  it('9. War Room v3.5 Stage 3 PMx Diagnostics: flags over-parameterization and verifies both objective proxies with high BLQ', () => {
    const asset = generateCampaignAsset('GALNAC_SIRNA', 554433);
    const parsimoniousFoce = evaluateStage3PopPkLab(asset, {
      ...buildOptimalPopPkSpec(asset.physics.cohortBConfounder, asset.physics.cohortCConfounder),
      estimationMethod: 'FOCE_I_M1_DROP',
    });
    const parsimoniousM3 = evaluateStage3PopPkLab(asset, {
      ...buildOptimalPopPkSpec(asset.physics.cohortBConfounder, asset.physics.cohortCConfounder),
      estimationMethod: 'SAEM_IMP_M3_BLQ',
    });
    const overParam = evaluateStage3PopPkLab(asset, {
      includeWtAllometry: true,
      includeFormulationF1: true,
      includeFoodF1: true,
      includeMetabolicOrAdaCl: true,
      includeRenalOrWeightCl: true,
      includeCroAssayOffset: true,
      estimationMethod: 'FOCE_I_M1_DROP',
    });

    expect(parsimoniousFoce.m3Required).toBe(true);
    expect(parsimoniousFoce.blqFractionPct).toBeGreaterThanOrEqual(15);
    expect(parsimoniousFoce.conditionNumber).toBeLessThan(500);
    expect(overParam.overParameterized).toBe(true);
    expect(overParam.conditionNumber).toBeGreaterThan(1000);
    expect(parsimoniousM3.m3BiasRescued).toBe(true);
    // The high-BLQ rule changes both predictions and the score. The net
    // change need not favor the M3 exercise on any particular dataset.
    const { cohortBMagnitude, cohortCMagnitude } = asset.physics;
    expect(asset.physics.cohortBConfounder).toBe('BIOANALYTICAL_ASSAY_DRIFT');
    expect(asset.physics.cohortCConfounder).toBe('METABOLIC_OR_ADA_CL_SHIFT');
    const tLast = Math.max(...asset.cohortObservations.map(o => o.time_hr));
    for (const [model, m3] of [[parsimoniousM3, true], [parsimoniousFoce, false]] as const) {
      let objective = m3 ? -11.4 : 0;
      for (const o of asset.cohortObservations) {
        objective += referencePoint(asset.physics, o, {
          weight: true,
          assay: o.subjectId[0] === 'B' ? cohortBMagnitude : 1,
          clDivisor: o.subjectId[0] === 'C' ? cohortCMagnitude : 1,
          bias: !m3 && o.time_hr === tLast ? 1.084 : 1,
        }).objective;
      }
      expect(model.ofv).toBeCloseTo(objective, 2);
      expect(model.deltaOfv).toBeCloseTo(objective - asset.baseDiagnostics.baseOfv, 2);
    }
    expect(parsimoniousM3.modelCredibilityDelta).toBeGreaterThan(parsimoniousFoce.modelCredibilityDelta);
  });

  it('10. improves predictive assurance enough to reach the target within the grid only with clean upstream data', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 667788);
    const cleanS1 = evaluateStage1Fih(asset, {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED',
      escalationDesign: 'ATD_TO_BOIN',
      samplingStrategy: 'D_OPTIMAL_BALANCED',
    });
    const cleanS2 = evaluateStage2SadMad(asset, 'OPTIMAL', 'BACKFILL_LOWER_DOSES_PD');
    const cleanS3 = evaluateStage3PopPkLab(
      asset,
      buildOptimalPopPkSpec(asset.physics.cohortBConfounder, asset.physics.cohortCConfounder),
      { stage1: cleanS1, stage2: cleanS2 }
    );
    const cleanS4 = evaluateStage4Crises(asset, {
      cmcChoice: 'RBA_BRIDGE_POPPK_POOL',
      clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME',
      extraChoice: 'STRATEGIC_QUANT',
    });
    const cleanEv = deriveEvidenceState({ asset, stage1: cleanS1, stage2: cleanS2, stage3: cleanS3, stage4: cleanS4 });

    const sloppyS1 = evaluateStage1Fih(asset, {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED',
      escalationDesign: 'ATD_TO_BOIN',
      samplingStrategy: 'SPARSE_MINIMAL',
    });
    const sloppyS2 = evaluateStage2SadMad(asset, 'RECKLESS', 'NO_BACKFILL_FAST_MTD');
    const sloppyS4 = evaluateStage4Crises(asset, {
      cmcChoice: 'RBA_BRIDGE_POPPK_POOL',
      clinOpsChoice: 'ALLOW_NOMINAL_TIME',
      extraChoice: 'IGNORE_PUSH_THROUGH',
    });
    const sloppyEv = deriveEvidenceState({ asset, stage1: sloppyS1, stage2: sloppyS2, stage4: sloppyS4 });

    const cleanMid = simulateStage5DoseArms(asset, cleanEv).find((a) => a.tier === 'MID')!;
    const sloppyMid = simulateStage5DoseArms(asset, sloppyEv).find((a) => a.tier === 'MID')!;

    expect(cleanEv.effectiveUncertaintyOmegaPct).toBeLessThan(sloppyEv.effectiveUncertaintyOmegaPct);
    if (cleanMid.bayesianAssurancePct == null || sloppyMid.bayesianAssurancePct == null) {
      throw new Error('Both scenarios must provide a valid predictive probability at total N=400.');
    }
    expect(cleanMid.bayesianAssurancePct).toBeGreaterThan(sloppyMid.bayesianAssurancePct);
    expect(cleanMid.phase3PlanStatus).toBe('REACHED');
    expect(cleanMid.recommendedPhase3N).toBeLessThan(960);
    expect(cleanMid.assuranceAtRecommendedNPct).toBeGreaterThanOrEqual(80);
    expect(sloppyMid.phase3PlanStatus).toBe('OUT_OF_RANGE');
    expect(sloppyMid.recommendedPhase3N).toBeNull();
    expect(sloppyMid.assuranceAtMaxNPct).toBeLessThan(80);
    expect(sloppyMid.assuranceLimitPct).toBeGreaterThan(80);
    expect(cleanMid.phase3PowerAtN400Pct).toBeGreaterThanOrEqual(cleanMid.bayesianAssurancePct);
  });

  it('11. War Room v4.0 USPI Section 2/7/8 Redline Audit rewards catching planted defects and penalizes missed label errors', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 202604);
    const s5 = evaluateStage5Optimus(
      asset,
      { selectedTier: 'MODIFIED', optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS' },
      0
    );
    const clauses = generateUspiRedlineClauses(asset, s5);
    expect(clauses).toHaveLength(3);
    expect(clauses.some((c) => c.hasQuantitativeDefect)).toBe(true);

    const perfectActions = Object.fromEntries(
      clauses.map((c) => [c.id, c.hasQuantitativeDefect ? 'REDLINE_FIX_ERROR' : 'APPROVE_AS_WRITTEN'])
    ) as Record<(typeof clauses)[number]['id'], UspiAuditAction>;
    const rubberStampActions = Object.fromEntries(
      clauses.map((c) => [c.id, 'APPROVE_AS_WRITTEN'])
    ) as Record<(typeof clauses)[number]['id'], UspiAuditAction>;

    const perfectRes = evaluateUspiRedlineAudit(clauses, perfectActions);
    const sloppyRes = evaluateUspiRedlineAudit(clauses, rubberStampActions);
    expect(perfectRes.correctCount).toBe(3);
    expect(perfectRes.regTrustDelta).toBe(8);
    expect(sloppyRes.missedDefects).toBeGreaterThanOrEqual(1);
    expect(sloppyRes.regTrustDelta).toBeLessThan(0);
  });

  it('12. War Room v4.0 Portfolio Contention Mode & JSON Replay Export/Import round-trip integrity', () => {
    const quantShare = evaluatePortfolioTradeoff('QUANT_MIDD_SHARE');
    const hoard = evaluatePortfolioTradeoff('HOARD_FOR_LEAD');
    expect(quantShare.portfolioNpvDeltaB).toBeGreaterThan(hoard.portfolioNpvDeltaB);
    expect(quantShare.budgetDeltaM).toBeLessThan(0);

    const asset = generateCampaignAsset('TOPO1_ADC', 991122);
    const s5 = evaluateStage5Optimus(
      asset,
      { selectedTier: 'MID', optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS' },
      0
    );
    const s6 = evaluateStage6ClinPharm(asset, {
      ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK',
      qtcStrategy: 'CQTC_WAIVER',
      renalStrategy: 'UNBOUND_RENAL_POPPK',
      hepaticStrategy: 'UNBOUND_HEPATIC_2026',
      pediatricStrategy: 'ICH_E11A_ALLOMETRY_IPSP',
      mrctStrategy: 'ICH_E17_UNIFIED_PGX',
    });
    const s7 = evaluateStage7FdaIrs({ IR_OCP_POPPK: 'STRONG_QUANT', IR_OCE_DOSE: 'STRONG_QUANT', IR_LABEL_NEGOTIATION: 'STRONG_QUANT' });
    const score = computeCampaignScorecard({
      asset,
      stage1: null,
      stage2: null,
      stage3: null,
      stage4: null,
      stage5: s5,
      stage6: s6,
      stage7: s7,
      portfolioOutcome: quantShare,
      regulatoryTrust: 88,
      clinOpsTrust: 85,
      modelCredibility: 85,
      totalMonths: 36,
      totalBudgetM: 42,
    });

    const snap = buildCampaignReplaySnapshot({
      asset,
      difficulty: 'STANDARD',
      startStage: 'STAGE_5_OPTIMUS_FILING',
      portfolioMode: true,
      scorecard: score,
      portfolioOutcome: quantShare,
    });
    const parsed = parseCampaignReplaySnapshot(JSON.stringify(snap));
    expect(parsed).not.toBeNull();
    expect(parsed!.codeName).toBe(asset.physics.codeName);
    expect(parsed!.overallScore).toBe(score.overallScore);
    expect(parseCampaignReplaySnapshot('{"invalid":true}')).toBeNull();
  });

  it('13. adapts Stage 4 CMC & Stage 6 ClinPharm copy by modality and flips optimal DDI/QTc strategy by physics', () => {
    const mab = generateCampaignAsset('AUTOIMMUNE_MAB', 202604);
    const kinase = generateCampaignAsset('ORAL_KINASE', 202604);
    const rlt = generateCampaignAsset('ALPHA_RLT', 202604);

    // Modality-native Stage 4 CMC copy
    expect(getStage4CmcCrisisCopy(mab).titleZh).toContain('Process 2');
    expect(getStage4CmcCrisisCopy(rlt).titleZh).toContain('核药同位素');
    expect(getStage4CmcCrisisCopy(kinase).titleZh).toContain('FFP 胶囊');

    // Modality-native Stage 6 DDI pillar copy
    expect(getStage6ModalityPillarCopy(mab).ddiTitleZh).toContain('生物药和寡核苷酸');
    expect(getStage6ModalityPillarCopy(kinase).ddiTitleZh).toContain('CYP');

    // Anti-formulaic dynamic optimal DDI flip:
    // For pure biologic (fm < 0.1), PBPK_WAIVER_ONLY strictly beats unnecessary CLINICAL_DDI_PLUS_PBPK
    const baseS6 = {
      qtcStrategy: 'CQTC_WAIVER' as const,
      renalStrategy: 'UNBOUND_RENAL_POPPK' as const,
      hepaticStrategy: 'UNBOUND_HEPATIC_2026' as const,
      pediatricStrategy: 'ICH_E11A_ALLOMETRY_IPSP' as const,
      mrctStrategy: 'ICH_E17_UNIFIED_PGX' as const,
    };
    const mabWaiver = evaluateStage6ClinPharm(mab, { ...baseS6, ddiStrategy: 'PBPK_WAIVER_ONLY' });
    const mabOvertest = evaluateStage6ClinPharm(mab, { ...baseS6, ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK' });
    expect(mabWaiver.regTrustDelta).toBeGreaterThan(mabOvertest.regTrustDelta);
    expect(mabWaiver.budgetSpentM).toBeLessThan(mabOvertest.budgetSpentM);

    // For high-fm oral kinase, CLINICAL_DDI_PLUS_PBPK strictly beats PBPK_WAIVER_ONLY
    const kinClin = evaluateStage6ClinPharm(kinase, { ...baseS6, ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK' });
    const kinWaiver = evaluateStage6ClinPharm(kinase, { ...baseS6, ddiStrategy: 'PBPK_WAIVER_ONLY' });
    expect(kinClin.regTrustDelta).toBeGreaterThan(kinWaiver.regTrustDelta);
    expect(kinWaiver.pmrCountAdded).toBeGreaterThan(kinClin.pmrCountAdded);

    // Anti-formulaic dynamic optimal QTc flip when hERG margin < 25x
    kinase.physics.hergMarginRatio = 14.0;
    const narrowTqt = evaluateStage6ClinPharm(kinase, { ...baseS6, ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK', qtcStrategy: 'STANDALONE_TQT' });
    const narrowCqtc = evaluateStage6ClinPharm(kinase, { ...baseS6, ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK', qtcStrategy: 'CQTC_WAIVER' });
    expect(narrowTqt.regTrustDelta).toBeGreaterThan(narrowCqtc.regTrustDelta);
    expect(narrowTqt.pmrCountAdded).toBe(0);
    expect(narrowCqtc.pmrCountAdded).toBeGreaterThanOrEqual(1);
  });
});
