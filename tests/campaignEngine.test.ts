import { describe, expect, it } from 'vitest';
import {
  ARCHETYPE_CATALOG,
  computeCampaignScorecard,
  evaluateStage1Fih,
  evaluateStage2SadMad,
  evaluateStage3PopPkLab,
  evaluateStage4Crises,
  evaluateStage5Optimus,
  evaluateStage6ClinPharm,
  evaluateStage7FdaIrs,
  generateCampaignAsset,
  generateStage7FdaIrs,
  type CohortConfounderCause,
  type PopPkModelSpec,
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

describe('Campaign Simulator Quantitative Engine v2 (3× Depth — 9 Archetypes, 8 Stages)', () => {
  it('generates mutually cross-consistent assets across ALL 9 archetypes with deterministic seeds', () => {
    expect(ARCHETYPE_CATALOG).toHaveLength(9);
    for (const item of ARCHETYPE_CATALOG) {
      const a1 = generateCampaignAsset(item.id, 202604);
      const a2 = generateCampaignAsset(item.id, 202604);
      expect(a1.physics).toEqual(a2.physics);
      expect(a1.preclinicalPk).toHaveLength(3);
      expect(a1.allometricPrediction.rSquared).toBeGreaterThan(0.95);
      expect(a1.cohortObservations).toHaveLength(180); // 15 subj * 3 cohorts * 4 times
      expect(a1.sadMadData.points).toHaveLength(5);

      // Verify GLP Tox TK exact mathematical consistency with Animal PK
      const firstRow = a1.glpToxTable[0];
      const spPk = a1.preclinicalPk.find((p) => p.species === firstRow.species)!;
      const expectedAuc =
        (firstRow.dose_mgKg * spPk.bw_kg * (spPk.bioavailabilityPct / 100)) / spPk.cl_Lhr;
      expect(Math.abs(firstRow.auc0to24_ugHrMl - expectedAuc)).toBeLessThan(0.25);
    }
  });

  it('triggers Clinical Hold if CD3 TCE uses Cyno NOAEL instead of MABEL and resolves with MABEL + SUD', () => {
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

  it('drops OFV, collapses Cohort B & C CWRES, and shrinks omega_CL when BOTH hidden confounders are diagnosed in Stage 3 PopPK Lab', () => {
    const asset = generateCampaignAsset('ORAL_PROTAC', 551122, 'PRINCIPAL_HARDCORE');
    const baseSpec: PopPkModelSpec = {
      includeWtAllometry: false,
      includeFormulationF1: false,
      includeFoodF1: false,
      includeMetabolicOrAdaCl: false,
      includeRenalOrWeightCl: false,
      includeCroAssayOffset: false,
    };
    const optSpec = buildOptimalPopPkSpec(
      asset.physics.cohortBConfounder,
      asset.physics.cohortCConfounder
    );

    const baseOut = evaluateStage3PopPkLab(asset, baseSpec);
    const optOut = evaluateStage3PopPkLab(asset, optSpec);

    expect(baseOut.foundCohortB).toBe(false);
    expect(optOut.foundCohortB).toBe(true);
    expect(optOut.foundCohortC).toBe(true);
    expect(optOut.deltaOfv).toBeLessThan(-30);
    expect(optOut.omegaClPct).toBeLessThan(baseOut.omegaClPct);
    expect(optOut.vpcBins).toHaveLength(4);
    expect(Math.abs(optOut.cohortBMeanCwres)).toBeLessThan(0.5);
    expect(Math.abs(optOut.cohortCMeanCwres)).toBeLessThan(0.5);
  });

  it('penalizes PROTAC Hook Zone at HIGH dose and delivers First-Cycle Clean Approval for full 8-stage mastery', () => {
    const asset = generateCampaignAsset('ORAL_PROTAC', 778899);
    const s1 = evaluateStage1Fih(asset, {
      startingDoseStrategy: 'ALLOMETRIC_BALANCED',
      escalationDesign: 'ATD_TO_BOIN',
      samplingStrategy: 'D_OPTIMAL_BALANCED',
    });
    const s2 = evaluateStage2SadMad(asset, 'OPTIMAL');
    const s3 = evaluateStage3PopPkLab(
      asset,
      buildOptimalPopPkSpec(asset.physics.cohortBConfounder, asset.physics.cohortCConfounder)
    );
    const s4 = evaluateStage4Crises(asset, {
      cmcChoice: 'RBA_BRIDGE_POPPK_POOL',
      clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME',
      extraChoice: 'STRATEGIC_QUANT',
    });
    const s5 = evaluateStage5Optimus(
      asset,
      { selectedTier: 'MODIFIED', optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS' },
      s4.residualExposureBiasPct
    );
    // Verify PROTAC high dose gets Hook Effect penalty relative to optimal!
    const midArm = s5.arms.find((a) => a.tier === 'MID')!;
    const highArm = s5.arms.find((a) => a.tier === 'HIGH')!;
    expect(highArm.netUtility).toBeLessThan(midArm.netUtility);

    const s6 = evaluateStage6ClinPharm(asset, {
      ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK',
      qtcStrategy: 'CQTC_WAIVER',
      renalStrategy: 'UNBOUND_RENAL_POPPK',
      hepaticStrategy: 'UNBOUND_HEPATIC_2026',
      pediatricStrategy: 'ICH_E11A_ALLOMETRY_IPSP',
      mrctStrategy: 'ICH_E17_UNIFIED_PGX',
    });

    const irs = generateStage7FdaIrs({ asset, stage3: s3, stage4: s4, stage5: s5, stage6: s6 });
    expect(irs).toHaveLength(3);
    const s7 = evaluateStage7FdaIrs({
      [irs[0].id]: 'STRONG_QUANT',
      [irs[1].id]: 'STRONG_QUANT',
      [irs[2].id]: 'STRONG_QUANT',
    });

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
    expect(score.peakSalesEstimateB).toBeGreaterThan(3.0);
    expect(score.uspiLabelSnippetEn).toContain(asset.physics.codeName);
  });
});
