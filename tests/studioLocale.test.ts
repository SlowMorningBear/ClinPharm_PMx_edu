import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { englishCatalog, englishDimensions, hasAssignment } from '../library/assignments/catalog';
import { englishAssignments } from '../library/assignments/english';
import { assignments } from '../library/assignments/tasks';
import { assignmentSchema } from '../library/assignments/validate';
import { artifactFiles, englishNonmemFields, verificationScope } from '../library/artifactDelivery';
import type { CaseModule } from '../library/schema/schemas';
import { example, prepare } from '../scripts/prepare_assignment_review';
import { LanguageContext } from '../web/src/i18n';
import AssignmentStudio from '../web/src/components/AssignmentStudio';
import { CourseArtifactCard } from '../web/src/components/CourseArtifactCard';
import { displayTable, submitWork } from '../web/src/utils/assignmentWork';
import { exportDraft, readDraft } from '../web/src/utils/worksheetDraft';

const english = (child: ReactElement) => renderToStaticMarkup(
  createElement(LanguageContext.Provider, { value: 'en' }, child));
const han = /\p{Script=Han}/u;

it.each(Object.keys(assignments).filter(hasAssignment))('%s keeps both English tasks complete and on the same revision', id => {
  const item = englishAssignments[id];
  expect(assignmentSchema.safeParse(item).success).toBe(true);
  expect(item.version).toBe(assignments[id].version);
  expect(JSON.stringify(item)).not.toMatch(han);
  const page = english(createElement(AssignmentStudio, { id }));
  expect(page).toContain(englishCatalog[id][0]);
  expect(page).not.toMatch(han);
  for (const mode of ['main', 'transfer'] as const) {
    const data = { answers: ['自拟答案', 'a\nb', '1', '0'], confidence: '4' };
    const rows = displayTable(id, mode, item);
    const source = displayTable(id, mode, assignments[id]);
    expect(rows.map(row => row.length)).toEqual(source.map(row => row.length));
    source.forEach((row, i) => row.forEach((cell, j) => {
      if (!han.test(cell)) expect(rows[i][j]).toBe(cell);
    }));
    const draft = exportDraft(id, mode, item, data)!;
    expect(readDraft(id, mode, item, draft)).toEqual(data);
    const work = submitWork(id, mode, item, data.answers, data.confidence, 'en')!;
    expect(work.responses.map(r => r.answer)).toEqual(data.answers);
    expect(work.responses.map(r => r.dimension)).toEqual(englishDimensions);
    expect(work.responses.map(r => r.prompt)).toEqual(item[mode].prompts);
    for (const answer of item[mode].reference) {
      expect(page).not.toContain(answer);
      expect(draft).not.toContain(answer);
      expect(JSON.stringify(work)).not.toContain(answer);
    }
  }
});

it('accepts English work alongside existing Chinese submissions but rejects mixed worksheet metadata', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pmx-bilingual-'));
  try {
    const src = join(dir, 'source');
    example(src, 'C105');
    const batch = join(src, 'batch.json');
    const file = join(src, 'A-main.json');
    const work = submitWork('C105', 'main', englishAssignments.C105, ['a', 'b', 'c', 'd'], '4', 'en')!;
    writeFileSync(file, JSON.stringify(work));
    expect(prepare(batch, join(dir, 'packet'))).toBe(3);
    writeFileSync(file, JSON.stringify({ ...work, brief: assignments.C105.main.brief }));
    expect(() => prepare(batch, join(dir, 'mixed'))).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('translates every code card and leaves all scripts, data headers and examples byte-identical', () => {
  const files = readdirSync('library/cases').filter(file => file.endsWith('.json'));
  expect(files).toHaveLength(118);
  for (const file of files) {
    const lesson: CaseModule = JSON.parse(readFileSync(join('library/cases', file), 'utf8'));
    const { id: caseId } = lesson;
    const raw = lesson.act3Quantitative.codeSnippets[0];
    const original = artifactFiles(caseId, raw, 0);
    const localized = artifactFiles(caseId, raw, 0, 'en');
    for (const key of ['source', 'template', 'example'] as const) {
      expect(localized[key], caseId).toEqual(original[key]);
    }
    const { artifact } = localized;
    if (original.artifact.note) expect(artifact.note).toBeTruthy();
    if (artifact.language === 'NONMEM') {
      expect(verificationScope(artifact, 'en')).toContain('has not been compiled or fitted in NONMEM');
      for (const name of artifact.fields) expect(englishNonmemFields[name]).toBeTruthy();
    }
    // Lesson-owned strings are supplied by the content loader, independent of the card UI.
    const snippet = { ...raw, title: caseId, purposeZh: 'Example' };
    const card = english(createElement(CourseArtifactCard, { caseId, index: 0, snippet }));
    expect(card, caseId).not.toMatch(han);
    if (caseId === 'C58' || caseId === 'C109') {
      const guide = 'docs/models/' + caseId.toLowerCase() + '.md';
      expect(card).toContain('href="https://github.com/SlowMorningBear/ClinPharm_PMx_edu/blob/main/' + guide + '"');
      expect(readFileSync(guide, 'utf8')).toContain('# ' + caseId);
    }
  }
});
