import { z } from 'zod';
import { assignmentCatalog, hasAssignment } from './catalog';

const text = z.string().trim().min(1);
const four = z.tuple([text, text, text, text]).refine(a => new Set(a).size === 4, 'Duplicate rubric entries');
const problem = z.strictObject({
  brief: text,
  table: z.array(z.array(z.union([text, z.number().finite()])).min(2)).min(2),
  prompts: four,
  reference: four,
}).superRefine(({ table }, ctx) => {
  const header = table[0];
  if (!header) return;
  if (!header.every(c => typeof c === 'string') || new Set(header).size !== header.length) {
    ctx.addIssue({ code: 'custom', path: ['table', 0], message: 'Expected unique column names' });
  }
  table.forEach((row, i) => {
    if (row.length !== header.length) ctx.addIssue({ code: 'custom', path: ['table', i], message: 'Wrong column count' });
  });
});

export const assignmentSchema = z.strictObject({
  version: z.number().int().positive(),
  main: problem,
  transfer: problem,
}).superRefine(({ main, transfer }, ctx) => {
  // An external worksheet renders numeric and string cells with the same text.
  const visible = (part: typeof main, field: 'table' | 'prompts' | 'reference') =>
    JSON.stringify(field === 'table' ? part.table.map(row => row.map(String)) : part[field]);
  for (const field of ['table', 'prompts', 'reference'] as const) {
    if (visible(main, field) === visible(transfer, field)) {
      ctx.addIssue({ code: 'custom', path: ['transfer', field], message: 'Repeated main assignment' });
    }
  }
});

export function validateAssignments(data: Record<string, unknown>, cases: { id: string }[],
  tracks: { id: string; caseIds: string[] }[]) {
  const errors: string[] = [];
  const lessons = new Set(cases.map(c => c.id));
  for (const id of Object.keys(data)) if (!hasAssignment(id)) errors.push('Unlisted assignment ' + id);
  for (const id of Object.keys(assignmentCatalog)) {
    if (!lessons.has(id)) errors.push('Missing lesson for assignment ' + id);
    if (tracks.filter(t => t.caseIds.includes(id)).length !== 1) errors.push('Ambiguous assignment track ' + id);
    const parsed = assignmentSchema.safeParse(data[id]);
    if (!parsed.success) errors.push('Invalid assignment ' + id + ' ' + parsed.error.message);
  }
  for (const track of tracks) {
    if (track.caseIds.filter(hasAssignment).length !== 1) errors.push('Expected one assignment in ' + track.id);
  }
  return errors;
}
