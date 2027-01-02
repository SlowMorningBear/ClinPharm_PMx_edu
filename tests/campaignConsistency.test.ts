import { describe, expect, it } from 'vitest';
import {
  ARCHETYPE_CATALOG,
  deriveEvidenceState,
  estimatePhase3Plan,
  evaluateStage3PopPkLab,
  generateCampaignAsset,
  simulateStage5DoseArms,
  type CampaignAsset,
  type CohortConfounderCause,
  type PopPkModelSpec,
} from '../web/src/engine/campaignEngine';

// Same input convention as campaignEngine.test.ts.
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

describe('Campaign teaching consistency', () => {
  it.each([
    { label: 'original seeds, M1', count: 100, holdout: false },
    { label: 'held-out seeds, M3', count: 20, holdout: true },
  ])('W1: reconciles BLQ, ΔOFV, review and scores for $label', ({ count, holdout }) => {
    const failures: string[] = [];
    let total = 0;
    for (const { id } of ARCHETYPE_CATALOG) {
      for (let i = 0; i < count; i++) {
        const seed = holdout ? 123457 + i * 7919 : 202600 + i;
        const asset = generateCampaignAsset(id, seed, holdout ? 'PRINCIPAL_HARDCORE' : 'STANDARD');
        const rows = asset.cohortObservations;
        const flagged = rows.filter((o) => o.blq).length;
        const pct = 100 * flagged / rows.length;
        const out = evaluateStage3PopPkLab(asset, {
          ...reviewSpec(asset),
          estimationMethod: holdout ? 'SAEM_IMP_M3_BLQ' : 'FOCE_I_M1_DROP',
        });
        const required = pct >= 15;
        const ofvMet = out.deltaOfv <= -10.83;
        const passed = ofvMet && (!required || holdout);
        const check = (test: boolean, label: string) => {
          if (!test) failures.push(`${id}/${seed}: ${label}`);
        };
        check(out.observationCount === rows.length && out.blqCount === flagged, 'BLQ counts');
        check(out.blqFractionPct === Number(pct.toFixed(1)), 'BLQ display');
        check(out.m3Required === required && out.m3BiasRescued === (required && holdout), 'M3');
        check(out.summaryZh.includes(`全时段 BLQ ${flagged}/${rows.length}`), 'BLQ feedback');
        check(Number.isFinite(out.deltaOfv) && out.ofvRuleMet === ofvMet, 'ΔOFV');
        check(out.summaryZh.includes(ofvMet ? '达到教学阈值' : '未达教学阈值'), 'ΔOFV feedback');
        check(out.foundCohortB && out.foundCohortC && !out.overParameterized, 'preset factors');
        check(out.reviewPassed === passed && out.summaryZh.includes(passed ? '本关通过' : '本关需复核'), 'review');
        check((out.modelCredibilityDelta >= 22) === passed && (out.regTrustDelta >= 12) === passed, 'score');
        check((deriveEvidenceState({ asset, stage3: out }).middCredibilityTier === 'ICH_M15_HIGH') === passed, 'tier');
        total++;
      }
    }
    expect(total).toBe(count * 9);
    expect(failures).toEqual([]);
  }, 15000);

  it('W1: CD3_TCE/202604 has 0/180 BLQ rows and no M3 credit', () => {
    const asset = generateCampaignAsset('CD3_TCE', 202604);
    const spec = reviewSpec(asset);
    const m1 = evaluateStage3PopPkLab(asset, spec);
    const m3 = evaluateStage3PopPkLab(asset, { ...spec, estimationMethod: 'SAEM_IMP_M3_BLQ' });
    expect(m1).toMatchObject({ observationCount: 180, blqCount: 0, blqFractionPct: 0, m3Required: false });
    expect(m3).toMatchObject({
      m3BiasRescued: false, deltaOfv: m1.deltaOfv,
      modelCredibilityDelta: m1.modelCredibilityDelta, regTrustDelta: m1.regTrustDelta,
    });
    const unchanged = evaluateStage3PopPkLab(asset, {
      includeWtAllometry: false, includeFormulationF1: false, includeFoodF1: false,
      includeMetabolicOrAdaCl: false, includeRenalOrWeightCl: false, includeCroAssayOffset: false,
    });
    expect(unchanged.deltaOfv).toBe(0);
  });

  it('W1: rejects an empty BLQ denominator and uses exact counts before display rounding', () => {
    const asset = generateCampaignAsset('CD3_TCE', 202604);
    const spec = { ...reviewSpec(asset), estimationMethod: 'SAEM_IMP_M3_BLQ' as const };
    const review = (count: number, total: number) => evaluateStage3PopPkLab({
      ...asset,
      cohortObservations: Array.from({ length: total }, (_, i) => ({
        ...asset.cohortObservations[i % asset.cohortObservations.length], blq: i < count,
      })),
    }, spec);
    expect(() => review(0, 0)).toThrow(RangeError);
    expect(review(50, 334)).toMatchObject({ blqFractionPct: 15, m3Required: false, m3BiasRescued: false });
    expect(review(27, 180)).toMatchObject({ blqFractionPct: 15, m3Required: true, m3BiasRescued: true });
  });

  it('W1: recognizes both factors without awarding a pass when the proxy misses its threshold', () => {
    // Both cohort effects selected, but participant weight is omitted.
    const asset = generateCampaignAsset('AUTOIMMUNE_MAB', 29);
    const spec = { ...reviewSpec(asset), includeWtAllometry: false };
    const out = evaluateStage3PopPkLab(asset, spec);
    expect(out).toMatchObject({ foundCohortB: true, foundCohortC: true, ofvRuleMet: false, reviewPassed: false });
    expect(out.deltaOfv).toBeGreaterThan(-10.83);
    expect(deriveEvidenceState({ asset, stage3: out }).middCredibilityTier).toBe('MODERATE');
    const withDelta = (delta: number) => evaluateStage3PopPkLab({
      ...asset, baseDiagnostics: { ...asset.baseDiagnostics, baseOfv: out.ofv - delta },
    }, spec);
    expect(withDelta(-10.83)).toMatchObject({ ofvRuleMet: true, reviewPassed: true });
    expect(withDelta(-10.82)).toMatchObject({ ofvRuleMet: false, reviewPassed: false });
    expect(withDelta(3)).toMatchObject({ ofvRuleMet: false, reviewPassed: false });
  });

  it('W3: gives no Phase 3 N when the expected response is below the 34% comparator', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 202604);
    const evidence = deriveEvidenceState({ asset });
    const low = simulateStage5DoseArms(asset, evidence).find((arm) => arm.tier === 'LOW')!;
    // Even before dropout, this arm cannot reach 80% assurance for superiority.
    expect(low.efficacyPct).toBeLessThan(34);
    expect(low.phase3PlanStatus).toBe('UNREACHABLE');
    expect(low.expectedIttPct).toBeLessThan(34);
    expect(low.recommendedPhase3N).toBeNull();
    expect(low.assuranceAtRecommendedNPct).toBeNull();
  });

  it('W3: reproduces normal-CDF references with balanced groups and the first passing total N', () => {
    // Independent normal-CDF reference: 79.773896% at N=730, 80.059073% at N=740.
    const plan = estimatePhase3Plan(46, 20);
    expect(plan.phase3PlanStatus).toBe('REACHED');
    expect(plan.bayesianAssurancePct).toBeCloseTo(64.231749, 4);
    expect(plan.assuranceAtMaxNPct).toBeCloseTo(84.903044, 4);
    expect(plan.recommendedPhase3N).toBe(740);
    expect(plan.assuranceAtRecommendedNPct).toBeCloseTo(80.059073, 4);
    expect(estimatePhase3Plan(50, 20).recommendedPhase3N).toBe(360);
    expect(estimatePhase3Plan(60, 15).recommendedPhase3N).toBe(220);
  });

  it('W3: tests the unrounded boundary at the last grid point', () => {
    const below = estimatePhase3Plan(44.911, 20);
    expect(below.assuranceAtMaxNPct).toBeCloseTo(80, 2);
    expect(below.assuranceAtMaxNPct).toBeLessThan(80);
    expect(below).toMatchObject({ phase3PlanStatus: 'OUT_OF_RANGE', recommendedPhase3N: null });
    const above = estimatePhase3Plan(44.912, 20);
    expect(above).toMatchObject({ phase3PlanStatus: 'REACHED', recommendedPhase3N: 960 });
    expect(above.assuranceAtRecommendedNPct).toBeGreaterThanOrEqual(80);
  });

  it('W3: distinguishes a limited search from an unreachable target at zero or small positive effects', () => {
    const limited = estimatePhase3Plan(41, 20);
    expect(limited).toMatchObject({ phase3PlanStatus: 'OUT_OF_RANGE', recommendedPhase3N: null });
    expect(limited.assuranceAtMaxNPct).toBeCloseTo(56.261406, 4);
    expect(limited.assuranceLimitPct).toBeGreaterThan(80);
    for (const itt of [34, 35]) {
      const plan = estimatePhase3Plan(itt, 15);
      expect(plan).toMatchObject({
        phase3PlanStatus: 'UNREACHABLE', recommendedPhase3N: null, assuranceAtRecommendedNPct: null,
      });
      expect(plan.assuranceLimitPct).toBeLessThan(80);
    }
  });

  it('W3: gives no probability or recommendation for invalid inputs', () => {
    for (const [itt, omega] of [[NaN, 20], [-1, 20], [101, 20], [50, Infinity], [50, -1]]) {
      expect(estimatePhase3Plan(itt, omega)).toMatchObject({
        phase3PlanStatus: 'INVALID_INPUT', phase3PowerAtN400Pct: null, bayesianAssurancePct: null,
        recommendedPhase3N: null, assuranceAtRecommendedNPct: null,
      });
    }
  });
});
