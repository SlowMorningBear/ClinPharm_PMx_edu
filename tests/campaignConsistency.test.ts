import { describe, expect, it } from 'vitest';
import {
  ARCHETYPE_CATALOG,
  deriveEvidenceState,
  evaluateStage3PopPkLab,
  generateCampaignAsset,
  simulateStage5DoseArms,
  type CampaignAsset,
  type CohortConfounderCause,
  type PopPkModelSpec,
} from '../web/src/engine/campaignEngine';

// Same input convention as campaignEngine.test.ts and the bdc95a9 review.
// These tests check the simulator's own teaching rules, not regulatory criteria.
function reviewSpec({ physics }: CampaignAsset): PopPkModelSpec {
  const has = (cause: CohortConfounderCause) =>
    [physics.cohortBConfounder, physics.cohortCConfounder].includes(cause);
  return {
    includeWtAllometry: true,
    includeFormulationF1: has('FORMULATION_SHIFT'),
    includeFoodF1: has('FOOD_EFFECT_FED'),
    includeMetabolicOrAdaCl: has('METABOLIC_OR_ADA_CL_SHIFT') || has('NONLINEAR_SAT_OR_TMDD'),
    includeRenalOrWeightCl: has('WEIGHT_OR_RENAL_CL_SHIFT'),
    includeCroAssayOffset: has('BIOANALYTICAL_ASSAY_DRIFT'),
  };
}

describe('Campaign teaching consistency (review bdc95a9)', () => {
  it('W1: displays observed BLQ counts and never claims an unmet ΔOFV threshold', () => {
    const mismatches = { blqPct: 0, m3Rule: 0, ofvClaim: 0, positiveOfvClaim: 0 };
    let total = 0;
    for (const { id } of ARCHETYPE_CATALOG) {
      for (let seed = 202600; seed <= 202699; seed++) {
        const asset = generateCampaignAsset(id, seed);
        const rows = asset.cohortObservations;
        const pct = 100 * rows.filter((o) => o.blq).length / rows.length;
        const outcome = evaluateStage3PopPkLab(asset, reviewSpec(asset));
        if (outcome.blqFractionPct !== Number(pct.toFixed(1))) mismatches.blqPct++;
        if (outcome.m3Required !== (pct >= 15)) mismatches.m3Rule++;
        if (outcome.summaryZh.includes('远超') && outcome.deltaOfv >= -10.83) {
          mismatches.ofvClaim++;
          if (outcome.deltaOfv > 0) mismatches.positiveOfvClaim++;
        }
        total++;
      }
    }
    expect(total).toBe(900);
    expect(mismatches).toEqual({ blqPct: 0, m3Rule: 0, ofvClaim: 0, positiveOfvClaim: 0 });
  }, 15000);

  it('W3: gives no Phase 3 N when the expected response is below the 34% comparator', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 202604);
    const evidence = deriveEvidenceState({ asset });
    const low = simulateStage5DoseArms(asset, evidence).find((arm) => arm.tier === 'LOW')!;
    // Even before dropout, this arm cannot reach 80% assurance for superiority.
    expect(low.efficacyPct).toBeLessThan(34);
    expect(low.recommendedPhase3N).toBeNull();
  });
});
