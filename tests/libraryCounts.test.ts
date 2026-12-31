import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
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
    counts.guidances + ' 条 FDA、ICH 和 EMA 指南及项目资料', counts.auditEntries + ' 条核查记录',
    counts.cases + ' 个案例', counts.simulators + ' 套模拟器', counts.clinic + ' 道排错题',
    counts.numericalChecks + ' 项数值对照', counts.citations + ' 条引文记录', counts.exercises + ' 项练习',
    counts.structured + ' 项均提供分步操作', counts.readings + ' 个数值核对项',
  ]) expect(chinese).toContain(label);
  for (const label of [
    counts.cases + ' cases', counts.simulators + ' interactive simulators', counts.clinic + ' troubleshooting exercises',
    counts.numericalChecks + ' numerical comparisons', counts.citations + ' citation records',
    counts.exercises + ' guided exercises', counts.readings + ' numeric checks',
    CURRICULUM_TRACKS.length + ' learning tracks', counts.guidances + ' entries on FDA, ICH and EMA guidance and programs',
    counts.precedents + ' regulatory and historical cases', counts.auditEntries + ' review ledger entries',
  ]) expect(readme).toContain(label);
  expect(readFileSync('index.html', 'utf-8')).not.toMatch(/68 flagship|36 cross-verified|War Room v4/);
});

it('opens the course and guides in English and keeps local documentation links usable', () => {
  expect(readFileSync('index.html', 'utf8')).toContain('<html lang="en">');
  const files = [
    ...readdirSync('.'),
    ...readdirSync('docs', { recursive: true, encoding: 'utf8' }).map(file => join('docs', file)),
  ].filter(file => file.endsWith('.md'));
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    if (file.endsWith('.zh-CN.md')) {
      const english = file.replace('.zh-CN.md', '.md');
      expect(text, file).toContain('](' + basename(english) + ')');
      expect(readFileSync(english, 'utf8'), english).toContain('](' + basename(file) + ')');
    } else {
      const heading = text.split('\n')[0];
      expect(heading, file).toMatch(/^# .*[A-Za-z]/);
      expect(heading, file).not.toMatch(/\p{Script=Han}/u);
    }
    for (const [, target] of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
      if (/^\w+:/.test(target)) continue;
      expect(existsSync(join(dirname(file), decodeURIComponent(target))), file + ' → ' + target).toBe(true);
    }
  }
});
