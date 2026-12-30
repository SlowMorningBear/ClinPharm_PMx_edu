import { questionRevision } from '../web/src/utils/assessment';
import { expect, it } from 'vitest';
import { CASE_SUMMARIES } from '../web/src/data/libraryMeta';
import { CURRICULUM_TRACKS } from '../web/src/data/curriculumTracks';
import {
  computeCompetencyRadar, createEmptyProfile, currentDecisions, exportLearningProfileJson,
  getDecisionStats, getWrongDecisionItems, importLearningProfileJson, recordMainDecision, recordMiniDecision,
} from '../web/src/utils/learningProfile';

const lesson = CASE_SUMMARIES.find(c => c.id === 'C105')!;
const id = lesson.issueIds[0];
const choice = (key: string, grade: string) => 'OPT_' + 'ABCD'[key.indexOf(grade)];
const legacy = (key: string) => ({
  optionId: choice(key, 'O'), firstAttemptOptimal: true, attempts: 1, verdict: 'OPTIMAL', updatedAt: '2025-12-20T00:00:00Z',
});

it('does not show old answers as work on a revised question or replace the original first attempt', () => {
  const rec = { main: legacy(lesson.answerKeys[0]), mini: { [id]: legacy(lesson.answerKeys[1]) } };
  const old = importLearningProfileJson(JSON.stringify({ completedCaseIds: [], caseDecisions: { C105: rec } }))!;
  expect(currentDecisions('C105', old.caseDecisions.C105)).toEqual({ main: undefined, mini: {} });
  expect(getDecisionStats(old)).toMatchObject({
    lifetimeAttempted: 2, totalAttempted: 0, firstAttemptAccuracyPct: 100, earlierFirstAttempts: 2,
    outdated: [{ caseId: 'C105', question: 'main' }, { caseId: 'C105', question: id }],
  });
  expect(computeCompetencyRadar(old, CASE_SUMMARIES)[0].hasEvidence).toBe(false);
  const key = lesson.answerKeys[0];
  const grade = key.includes('H') ? 'HIGH_RISK' : 'SUBOPTIMAL';
  const retry = recordMainDecision(old, 'C105', choice(key, grade[0]), grade);
  expect(getWrongDecisionItems(retry, CASE_SUMMARIES)).toHaveLength(1);
  expect(getDecisionStats(retry)).toMatchObject({
    lifetimeAttempted: 2, totalAttempted: 1, firstAttemptAccuracyPct: 100, accuracyPct: 0,
    outdated: [{ caseId: 'C105', question: id }],
  });
  const both = recordMiniDecision(retry, 'C105', id, rec.mini[id].optionId, 'OPTIMAL');
  expect(getDecisionStats(both)).toMatchObject({ accuracyPct: 50, earlierFirstAttempts: 2, outdated: [] });
  expect(computeCompetencyRadar(both, CASE_SUMMARIES)[0]).toMatchObject({ attemptedDecisions: 2, optimalDecisions: 1 });
  expect(both.caseDecisions.C105.main?.firstAnswer).toEqual(old.caseDecisions.C105.main?.firstAnswer);
  expect(importLearningProfileJson(exportLearningProfileJson(both))).toEqual(both);
});

it('separates superseded mistakes and sorts current mistakes by actual instants across time zones', () => {
  const profile = createEmptyProfile();
  for (const [caseId, updatedAt] of [['C105', '2026-01-02T00:00:00Z'], ['C69', '2026-01-02T01:00:00+08:00'],
    ['C70', '2026-01-01T20:00:00Z']]) {
    profile.caseDecisions[caseId] = { main: {
      optionId: 'OPT_B', verdict: 'HIGH_RISK', firstAttemptOptimal: false, attempts: 1, updatedAt,
      questionRevision: caseId === 'C105' ? 1 : questionRevision(caseId),
    }, mini: {} };
  }
  expect(getWrongDecisionItems(profile, CASE_SUMMARIES).map(q => q.caseId)).toEqual(['C70', 'C69']);
  expect(getDecisionStats(profile).outdated).toEqual([{ caseId: 'C105', question: 'main' }]);
});

it('recommends the track of the next unfinished lesson instead of the finished introductory track', () => {
  const p = { ...createEmptyProfile(), completedCaseIds: [...CURRICULUM_TRACKS[0].caseIds] };
  const [dimension] = computeCompetencyRadar(p, CASE_SUMMARIES);
  expect(dimension.recommendedTrackId).toBe(CURRICULUM_TRACKS[1].id);
  expect(dimension.recommendedCaseIds[0]).toBe(CURRICULUM_TRACKS[1].caseIds[0]);
});

it('keeps the original edition of unchanged questions beside a revised question', () => {
  expect(questionRevision('C105')).toBe(2);
  expect(questionRevision('C105', 'C105-ISS-4')).toBe(3);
  expect(questionRevision('C105', id)).toBe(2);
  expect(questionRevision('C69')).toBe(2);
  expect(questionRevision('C69', 'C69-ISS-1')).toBe(1);
});
