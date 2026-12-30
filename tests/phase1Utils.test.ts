import { describe, expect, it } from 'vitest';
import { buildHashUrl, parseHashRoute } from '../web/src/utils/hashRouter';
import {
  computeCompetencyRadar,
  createEmptyProfile,
  exportLearningProfileJson,
  getDecisionStats,
  getWrongDecisionItems,
  importLearningProfileJson,
  recordCampaignRun,
  recordClinicLabCompleted,
  recordMainDecision,
  recordMiniDecision,
  toggleCaseCompleted,
} from '../web/src/utils/learningProfile';
import { CASE_SUMMARIES } from '../web/src/data/libraryMeta';

describe('Phase 1 Hash Router & Learning Profile Utilities', () => {
  it('parses and builds bidirectional deep links across all views', () => {
    expect(parseHashRoute('#/case/C69/act3')).toEqual({
      tab: 'studio',
      caseId: 'C69',
      act: 3,
    });
    expect(buildHashUrl({ tab: 'studio', caseId: 'C69', act: 3 })).toBe('#/case/C69/act3');

    expect(parseHashRoute('#/sandbox/mcp_mod_dose_finding')).toEqual({
      tab: 'sandbox',
      caseId: 'C01',
      simulator: 'mcp_mod_dose_finding',
      sandboxMode: 'SIMULATORS',
    });

    expect(parseHashRoute('#/sandbox/pmx_clinic')).toEqual({
      tab: 'sandbox',
      caseId: 'C01',
      sandboxMode: 'PMX_CLINIC',
    });
    expect(buildHashUrl({ tab: 'sandbox', sandboxMode: 'PMX_CLINIC' })).toBe('#/sandbox/pmx_clinic');

    expect(parseHashRoute('#/campaign?archetype=CD3_TCE&seed=888123')).toEqual({
      tab: 'campaign',
      caseId: 'C01',
      archetype: 'CD3_TCE',
      seed: 888123,
    });

    expect(parseHashRoute('#/catalog?track=TRACK_FIH_SM_DMPK')).toEqual({
      tab: 'catalog',
      caseId: 'C01',
      track: 'TRACK_FIH_SM_DMPK',
      phase: 'ALL',
    });
  });

  it('tracks first-attempt blind accuracy, wrong-answer notebook, 6-axis radar, and JSON round-trip', () => {
    let p = createEmptyProfile();
    p = toggleCaseCompleted(p, 'C69');
    p = recordMainDecision(p, 'C69', 'OPT_B', 'HIGH_RISK');
    // Retry with OPTIMAL preserves firstAttemptOptimal === false
    p = recordMainDecision(p, 'C69', 'OPT_A', 'OPTIMAL');
    p = recordMiniDecision(p, 'C69', 'C69-ISS-1', 'OPT_C', 'SUBOPTIMAL');
    p = recordCampaignRun(p, {
      archetypeId: 'ORAL_KINASE',
      codeName: 'PMX-KIN',
      difficulty: 'STANDARD',
      overallScore: 91,
      letterGrade: 'S',
      verdict: 'FIRST_CYCLE_CLEAN_APPROVAL',
      pmrCount: 0,
      seed: 202604,
    });

    const stats = getDecisionStats(p);
    expect(stats.totalAttempted).toBe(2);
    expect(stats.totalOptimal).toBe(1);
    expect(stats.firstAttemptOptimalCount).toBe(0);
    expect(stats.accuracyPct).toBe(50);

    const wrong = getWrongDecisionItems(p, CASE_SUMMARIES);
    expect(wrong).toHaveLength(1);
    expect(wrong[0].caseId).toBe('C69');
    expect(wrong[0].issueId).toBe('C69-ISS-1');

    const radar = computeCompetencyRadar(p, CASE_SUMMARIES);
    expect(radar).toHaveLength(6);
    expect(radar.find((d) => d.id === 'war_room_campaign')!.score).toBeGreaterThan(60);

    p = recordClinicLabCompleted(p, 'LAB_D1_UNIT_DRIFT');
    p = recordClinicLabCompleted(p, 'NM_01_ZERO_GRADIENT_ALAG');

    const roundTrip = importLearningProfileJson(exportLearningProfileJson(p));
    expect(roundTrip).not.toBeNull();
    expect(roundTrip!.completedCaseIds).toEqual(['C69']);
    expect(roundTrip!.completedClinicIds).toEqual(['LAB_D1_UNIT_DRIFT', 'NM_01_ZERO_GRADIENT_ALAG']);
    expect(roundTrip!.campaignRuns).toHaveLength(1);
  });
});
