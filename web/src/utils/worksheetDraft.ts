import { z } from 'zod';
import { dimensions, type Assignment, type AssignmentId } from '@library/assignments/catalog';
import { displayTable, type Mode } from './assignmentWork';

export const MAX_DRAFT_BYTES = 2 * 1024 * 1024;
const draft = z.strictObject({
  format: z.literal('pmx-draft-v1'),
  id: z.string(), mode: z.enum(['main', 'transfer']), version: z.int().positive(),
  brief: z.string(), table: z.array(z.array(z.string())), prompts: z.array(z.string()),
  answers: z.array(z.string()).length(dimensions.length), confidence: z.string().regex(/^[1-5]?$/),
});
export type DraftAnswers = Pick<z.infer<typeof draft>, 'answers' | 'confidence'>;

// Include the displayed task, never the rubric, self-scores or the other worksheet.
function context(id: AssignmentId, mode: Mode, assignment: Assignment) {
  const { brief, prompts } = assignment[mode];
  return { format: 'pmx-draft-v1', id, mode, version: assignment.version, brief,
    table: displayTable(id, mode, assignment), prompts };
}

export function exportDraft(id: AssignmentId, mode: Mode, assignment: Assignment, { answers, confidence }: DraftAnswers) {
  const text = JSON.stringify({ ...context(id, mode, assignment), answers, confidence });
  return new Blob([text]).size <= MAX_DRAFT_BYTES ? text : null;
}

export function readDraft(id: AssignmentId, mode: Mode, assignment: Assignment, text: string): DraftAnswers | null {
  try {
    const parsed = draft.safeParse(JSON.parse(text.replace(/^\uFEFF/, '')));
    if (!parsed.success) return null;
    const { answers, confidence, ...source } = parsed.data;
    if (JSON.stringify(source) !== JSON.stringify(context(id, mode, assignment))) return null;
    if (!confidence && !answers.some(s => s.trim())) return null;
    return { answers, confidence };
  } catch {
    return null;
  }
}
