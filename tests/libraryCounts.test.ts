import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CASE_SUMMARIES, LIBRARY_COUNTS as counts } from '../web/src/data/libraryMeta';
import { CURRICULUM_TRACKS } from '../web/src/data/curriculumTracks';
import { SimulatorTypeSchema } from '../library/schema/schemas';

it('keeps current curriculum and coverage claims tied to the build manifest', () => {
  expect(new Set(CASE_SUMMARIES.map(c => c.simulatorType))).toEqual(new Set(SimulatorTypeSchema.options));
  expect(counts.structured).toBe(counts.exercises);
  const chinese = readFileSync('README.zh-CN.md', 'utf-8');
  const readme = readFileSync('README.md', 'utf-8');
  for (const label of [
    counts.cases + ' 个案例', counts.simulators + ' 套模拟器', counts.clinic + ' 道排错题',
    counts.numericalChecks + ' 项数值对照', counts.citations + ' 条引文记录', counts.exercises + ' 项练习',
    counts.structured + ' 项均提供分步操作', counts.readings + ' 个数值核对项',
  ]) expect(chinese).toContain(label);
  for (const label of [
    counts.cases + ' cases', counts.simulators + ' interactive simulators', counts.clinic + ' troubleshooting exercises',
    counts.numericalChecks + ' numerical comparisons', counts.citations + ' citation records',
    counts.exercises + ' guided exercises', counts.readings + ' numeric checks',
    CURRICULUM_TRACKS.length + ' learning tracks', counts.guidances + ' FDA, ICH and EMA guidance documents',
    counts.precedents + ' regulatory and historical cases', counts.auditEntries + ' review ledger entries',
  ]) expect(readme).toContain(label);
  expect(readFileSync('index.html', 'utf-8')).not.toMatch(/68 flagship|36 cross-verified|War Room v4/);
});
