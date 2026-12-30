import { expect, test } from 'vitest';
import { CURRICULUM_TRACKS, learningTarget, nextLessonId } from '../web/src/data/curriculumTracks';
import { CASE_SUMMARIES } from '../web/src/data/libraryMeta';

const all = CURRICULUM_TRACKS.flatMap(track => track.caseIds);

test('every published lesson can be reached once from the foundations entry', () => {
  expect([...all].sort()).toEqual(CASE_SUMMARIES.map(c => c.id).sort());
  expect(learningTarget([])).toMatchObject({ caseId: 'C105', act: 1 });
  expect(nextLessonId([], 'C112')).toBe('C13');
  expect(nextLessonId([], 'C13')).toBe('C69');
});

test('resume keeps the exact question or step only for an unfinished lesson', () => {
  const recent = { caseId: 'C105', act: 2, question: 'main' };
  expect(learningTarget([], recent)).toMatchObject(recent);
  expect(learningTarget([], { caseId: 'C47', act: 5 }).act).toBe(5);
  expect(learningTarget(['C105'], recent)).toEqual({ caseId: 'C106', act: 1, label: '学习下一课' });
});

test('skip completed lessons, wrap to an earlier gap, offer review when finished', () => {
  expect(nextLessonId(['C106'], 'C105')).toBe('C107');
  expect(nextLessonId(all.filter(id => id !== 'C105'), all.at(-1))).toBe('C105');
  expect(nextLessonId(all.slice(1), 'C105')).toBeUndefined();
  expect(learningTarget(all).label).toBe('复习案例');
});
