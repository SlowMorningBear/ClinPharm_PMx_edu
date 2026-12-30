import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { assignmentCatalog, dimensions, goals, hasAssignment } from '../library/assignments/catalog';
import { assignments } from '../library/assignments/tasks';
import { assignmentSchema, validateAssignments } from '../library/assignments/validate';
import AssignmentStudio from '../web/src/components/AssignmentStudio';
import { CASE_SUMMARIES } from '../web/src/data/libraryMeta';
import { CURRICULUM_TRACKS } from '../web/src/data/curriculumTracks';
import { displayTable, observationsCsv, submitWork } from '../web/src/utils/assignmentWork';

const ids = Object.keys(assignmentCatalog).filter(hasAssignment);
const { main, transfer } = assignments.C105;

it('requires one registered, reachable assignment per track', () => {
  const check = (data: Record<string, unknown>, tracks = CURRICULUM_TRACKS) =>
    validateAssignments(data, CASE_SUMMARIES, tracks);
  expect(check(assignments)).toEqual([]);
  expect(ids).toHaveLength(13);
  expect(check({ ...assignments, C117: undefined })).not.toEqual([]);
  expect(check({ ...assignments, C999: assignments.C105 })).not.toEqual([]);
  expect(check(assignments, CURRICULUM_TRACKS.slice(1))).not.toEqual([]);
  expect(check(assignments, [...CURRICULUM_TRACKS, CURRICULUM_TRACKS[0]])).not.toEqual([]);
  expect(validateAssignments(assignments, CASE_SUMMARIES.filter(c => c.id !== 'C105'), CURRICULUM_TRACKS)).not.toEqual([]);
  expect(hasAssignment('constructor')).toBe(false);
});

it('rejects repeated material, invalid tables and incomplete or duplicated rubrics', () => {
  for (const change of [
    { ...main }, { ...transfer, reference: main.reference }, { ...transfer, table: main.table },
    { ...transfer, prompts: main.prompts }, { ...transfer, table: [['a', 'b'], [0]] },
    { ...transfer, table: [['a', 'a'], [0, 0]] }, { ...transfer, table: [['a', 'b'], [Infinity, 0]] },
    { ...transfer, prompts: transfer.prompts.slice(1) }, { ...transfer, reference: Array(4).fill('same') },
    { ...transfer, brief: ' ' }, { ...transfer, answer: true },
  ]) expect(assignmentSchema.safeParse({ version: 1, main, transfer: change }).success).toBe(false);
});

it.each(ids)('%s hides reference answers and exports only the selected task and student snapshot', id => {
  const item = assignments[id];
  const html = renderToStaticMarkup(createElement(AssignmentStudio, { id }));
  expect(goals[id].trim()).not.toBe('');
  expect(html).toContain(goals[id]);
  expect(html).not.toContain('下载作品 JSON');
  for (const mode of ['main', 'transfer'] as const) {
    const answers = [' a ', '0', 'x\ny', '=2+1'];
    const work = submitWork(id, mode, item, answers, '4')!;
    const text = JSON.stringify(work);
    expect(work.table).toEqual(displayTable(id, mode, item));
    expect(work.responses.map(r => r.dimension)).toEqual(dimensions);
    expect(work.responses.map(r => r.prompt)).toEqual(item[mode].prompts);
    expect(work.responses.map(r => r.answer)).toEqual(answers.map(a => a.trim()));
    expect(work.version).toBe(item.version);
    expect(work.confidence).toBe(4);
    answers[1] = 'changed';
    expect(work.responses[1].answer).toBe('0');
    expect(work).not.toHaveProperty('reference');
    for (const ref of [...item.main.reference, ...item.transfer.reference]) {
      expect(html).not.toContain(ref);
      expect(text).not.toContain(ref);
    }
  }
});

it('rejects partial or blank answers and missing or malformed confidence', () => {
  const submit = (answers: string[], value: string) => submitWork('C105', 'main', assignments.C105, answers, value);
  expect(submit(['1'], '4')).toBeNull();
  expect(submit(['a', 'b', 'c', ' \t'], '1')).toBeNull();
  for (const value of ['', '0', '6', '12', '0.2', '1 ']) expect(submit(['a', 'b', 'c', 'd'], value)).toBeNull();
});

it('associates each mode with a distinct named form and starts without errors or a lock', () => {
  const html = renderToStaticMarkup(createElement(AssignmentStudio, { id: 'C105' }));
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  expect(new Set(ids).size).toBe(ids.length);
  for (const [mode, title] of [['main', '主作业'], ['transfer', '迁移题']]) {
    const target = 'assignment-' + mode;
    const toggle = html.match(new RegExp('<button[^>]+aria-controls="' + target + '"[^>]*>'))?.[0];
    expect(toggle).toContain('aria-pressed="' + (mode === 'main') + '"');
    expect(ids).toContain(target);
    expect(html).toContain('aria-label="' + title + '回答"');
  }
  expect(html).not.toMatch(/role="alert"|aria-invalid="true"|aria-describedby="[^"]+-(locked|error)"/);
});

it('quotes CSV cells, preserves missing values and distinguishes precision from the visual label', () => {
  expect(observationsCsv([['x,y', 'a"b', '=1+2', '-1']])).toBe('\uFEFF"x,y","a""b","\'=1+2","-1"\r\n');
  expect(observationsCsv(displayTable('C105', 'transfer', assignments.C105))).toContain('"8","NA"');
  const csv = observationsCsv(displayTable('C113', 'transfer', assignments.C113));
  expect(csv).toContain('"Q","1.80","1.8"');
  expect(csv).toContain('"R","1.81","1.8"');
});
