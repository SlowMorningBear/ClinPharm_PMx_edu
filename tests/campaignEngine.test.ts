import { describe, expect, it } from 'vitest';
import {
  computeCampaignScorecard,
  evaluateStage1Fih,
  evaluateStage2Crises,
  evaluateStage3Optimus,
  evaluateStage4ClinPharm,
  generateCampaignAsset,
  type PopPkFixChoice,
} from '../web/src/engine/campaignEngine';

describe('Campaign Simulator Quantitative Engine ("模拟盘")', () => {
  it('generates deterministic, mutually cross-consistent preclinical PK and GLP Tox TK data', () => {
    const a1 = generateCampaignAsset('ORAL_KINASE', 202604);
    const a2 = generateCampaignAsset('ORAL_KINASE', 202604);
    expect(a1.physics).toEqual(a2.physics);
    expect(a1.preclinicalPk).toHaveLength(3);
    expect(a1.allometricPrediction.rSquared).toBeGreaterThan(0.95);

    // Verify GLP Tox TK AUC mathematically matches Animal PK CL & F!
    const ratPk = a1.preclinicalPk.find((p) => p.species === 'Rat')!;
    const ratNoael = a1.glpToxTable.find((r) => r.species === 'Rat' && r.classification === 'NOAEL')!;
    const expectedAuc = (ratNoael.dose_mgKg * ratPk.bw_kg * (ratPk.bioavailabilityPct / 100)) / ratPk.cl_Lhr;
    expect(Math.abs(ratNoael.auc0to24_ugHrMl - expectedAuc)).toBeLessThan(0.2);
    expect(Math.abs(ratNoael.unboundAuc_ugHrMl - expectedAuc * ratPk.fuPlasma)).toBeLessThan(0.05);
  });

  it('triggers Clinical Hold if CD3 TCE uses Cyno NOAEL instead of human MABEL', () => {
    const tce = generateCampaignAsset('CD3_TCE', 88123);
    expect(tce.physics.humanVsCynoAffinityRatio).toBeGreaterThan(15);

    const risky = evaluateStage1Fih(tce, {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED',
      escalationDesign: 'TRADITIONAL_3_PLUS_3',
      samplingStrategy: 'SPARSE_MINIMAL',
    });
    expect(risky.clinicalHoldTriggered).toBe(true);
    expect(risky.dltOrCrsRatePct).toBeGreaterThan(30);

    const optimal = evaluateStage1Fih(tce, {
      startingDoseStrategy: 'MABEL_CONSERVATIVE',
      escalationDesign: 'STEP_UP_PRIMING',
      samplingStrategy: 'D_OPTIMAL_BALANCED',
    });
    expect(optimal.clinicalHoldTriggered).toBe(false);
    expect(optimal.regTrustDelta).toBeGreaterThan(15);
  });

  it('collapses Cohort B CWRES bias and drops OFV only when the true hidden covariate cause is fixed', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 424242);
    expect(Math.abs(asset.baseDiagnostics.cohortBMeanCwres)).toBeGreaterThan(0.6);

    const causeToFix: Record<typeof asset.physics.cohortBMismatchCause, PopPkFixChoice> = {
      FORMULATION_SHIFT: 'FIX_FORMULATION',
      FOOD_EFFECT_FED: 'FIX_FOOD',
      METABOLIC_CL_SHIFT: 'FIX_METABOLIC_CL',
      BIOANALYTICAL_ASSAY_DRIFT: 'FIX_ASSAY_REVALIDATE',
    };

    const rightOut = evaluateStage2Crises(asset, {
      popPkFix: causeToFix[asset.physics.cohortBMismatchCause],
      cmcChoice: 'RBA_BRIDGE_POPPK_POOL',
      clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME',
    });
    const noFixOut = evaluateStage2Crises(asset, {
      popPkFix: 'NO_FIX_KEEP_BASE',
      cmcChoice: 'BLIND_SAME_DOSE_SWAP',
      clinOpsChoice: 'ALLOW_NOMINAL_TIME',
    });

    expect(rightOut.diagnosisCorrect).toBe(true);
    expect(rightOut.deltaOfv).toBeLessThan(-20);
    expect(Math.abs(rightOut.updatedCohortBMeanCwres)).toBeLessThan(0.45);
    expect(rightOut.etaShrinkagePct).toBeLessThan(20);
    expect(noFixOut.etaShrinkagePct).toBeGreaterThan(30);
    expect(noFixOut.cmaxBiasPct).toBeGreaterThan(rightOut.cmaxBiasPct);
  });

  it('produces First-Cycle Clean Approval for optimal end-to-end campaign and CRL/Hold for reckless choices', () => {
    const asset = generateCampaignAsset('TOPO1_ADC', 90909);
    const causeToFix: Record<typeof asset.physics.cohortBMismatchCause, PopPkFixChoice> = {
      FORMULATION_SHIFT: 'FIX_FORMULATION',
      FOOD_EFFECT_FED: 'FIX_FOOD',
      METABOLIC_CL_SHIFT: 'FIX_METABOLIC_CL',
      BIOANALYTICAL_ASSAY_DRIFT: 'FIX_ASSAY_REVALIDATE',
    };

    const s1 = evaluateStage1Fih(asset, {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED',
      escalationDesign: 'ATD_TO_BOIN',
      samplingStrategy: 'D_OPTIMAL_BALANCED',
    });
    const s2 = evaluateStage2Crises(asset, {
      popPkFix: causeToFix[asset.physics.cohortBMismatchCause],
      cmcChoice: 'RBA_BRIDGE_POPPK_POOL',
      clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME',
    });
    const s3 = evaluateStage3Optimus(
      asset,
      { selectedTier: 'MID', optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS' },
      s2.residualExposureBiasPct
    );
    const s4 = evaluateStage4ClinPharm(asset, {
      ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK',
      qtcStrategy: 'CQTC_WAIVER',
      organStrategy: 'UNBOUND_EXPOSURE_LABEL',
    });

    const cleanScore = computeCampaignScorecard({
      asset,
      stage1: s1,
      stage2: s2,
      stage3: s3,
      stage4: s4,
      regulatoryTrust: Math.min(100, 60 + s1.regTrustDelta + s2.regTrustDelta + s3.regTrustDelta + s4.regTrustDelta),
      clinOpsTrust: Math.min(100, 65 + s1.clinOpsTrustDelta + s2.clinOpsTrustDelta + s3.clinOpsTrustDelta + s4.clinOpsTrustDelta),
      modelCredibility: Math.min(100, 65 + s1.modelCredibilityDelta + s2.modelCredibilityDelta),
      totalMonths: s1.monthsElapsed + s2.monthsElapsed + s3.monthsElapsed + s4.monthsElapsed,
      totalBudgetM: s1.budgetSpentM + s2.budgetSpentM + s3.budgetSpentM + s4.budgetSpentM,
    });

    expect(cleanScore.verdict).toBe('FIRST_CYCLE_CLEAN_APPROVAL');
    expect(cleanScore.overallScore).toBeGreaterThanOrEqual(82);

    const crlScore = computeCampaignScorecard({
      asset,
      stage1: s1,
      stage2: evaluateStage2Crises(asset, {
        popPkFix: 'NO_FIX_KEEP_BASE',
        cmcChoice: 'BLIND_SAME_DOSE_SWAP',
        clinOpsChoice: 'ALLOW_NOMINAL_TIME',
      }),
      stage3: evaluateStage3Optimus(asset, { selectedTier: 'HIGH', optimusDesign: 'SINGLE_ARM_MTD' }, 25),
      stage4: evaluateStage4ClinPharm(asset, {
        ddiStrategy: 'DEFER_TO_PMR',
        qtcStrategy: 'MINIMAL_ECG',
        organStrategy: 'TOTAL_EXPOSURE_ONLY',
      }),
      regulatoryTrust: 28,
      clinOpsTrust: 45,
      modelCredibility: 30,
      totalMonths: 58,
      totalBudgetM: 64,
    });
    expect(crlScore.verdict).toBe('COMPLETE_RESPONSE_LETTER');
  });
});
