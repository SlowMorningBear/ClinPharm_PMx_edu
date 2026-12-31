import { z } from 'zod';
import { questionRevision } from './assessment';
import { archetypes, casesById, clinicIds, difficulties, startStages } from './registry';
import type { LearningProfile, RecordedDecision } from './learningProfile';

export const RUN_LIMIT = 30;
const id = z.string().min(1).max(200);
const date = z.iso.datetime({ offset: true });
const caseId = id.refine(v => casesById.has(v));
const verdict = z.enum(['OPTIMAL', 'HIGH_RISK', 'SUBOPTIMAL']);
const revision = z.int().positive();
const attempt = z.strictObject({
  attemptId: id,
  optionId: z.string().regex(/^OPT_[ABCD]$/),
  verdict,
  questionRevision: revision,
  updatedAt: date,
});
const decision = attempt.extend({
  attemptId: id.optional(),
  firstAnswer: attempt.optional(),
  questionRevision: revision.optional(),
  firstQuestionRevision: revision.optional(),
  firstAttemptOptimal: z.boolean(),
  attempts: z.int().positive(),
});
const run = z.strictObject({
  id, timestamp: date, archetypeId: z.enum(archetypes), codeName: id,
  difficulty: z.enum(difficulties), startStage: z.enum(startStages).optional(),
  portfolioMode: z.boolean().optional(),
  overallScore: z.number().min(0).max(100), letterGrade: z.enum(['S', 'A', 'B', 'C', 'D']),
  verdict: z.enum(['FIRST_CYCLE_CLEAN_APPROVAL', 'APPROVAL_WITH_PMR', 'APPROVAL_WITH_LIMITATIONS',
    'COMPLETE_RESPONSE_LETTER', 'CLINICAL_HOLD_FAILURE']),
  pmrCount: z.int().nonnegative(), seed: z.int().nonnegative(),
});
const stored = z.strictObject({
  schemaVersion: z.union([z.literal(1), z.literal(2)]).optional(),
  completedCaseIds: z.array(caseId),
  completedClinicIds: z.array(z.enum(clinicIds)).optional(),
  lastVisitedCaseId: caseId.optional(),
  campaignRuns: z.array(run).optional(),
  caseDecisions: z.record(caseId, z.strictObject({
    main: decision.optional(), mini: z.record(id, decision),
  })).optional(),
});

// A newer schema or question bank must never be treated as corruption.
export function hasUnknownVersion(raw: string) {
  let data;
  try { data = JSON.parse(raw); } catch { return false; }
  if (data?.schemaVersion !== undefined && ![1, 2].includes(data.schemaVersion)) return true;
  for (const cid of Object.keys(data?.caseDecisions ?? {})) {
    const record = data.caseDecisions[cid];
    for (const [question, entry] of Object.entries({ main: record?.main, ...record?.mini })) {
      if (!entry) continue;
      const answer = entry as RecordedDecision;
      const revision = questionRevision(cid, question);
      if ([answer.questionRevision, answer.firstQuestionRevision, answer.firstAnswer?.questionRevision]
        .some(v => v !== undefined && v > revision)) return true;
    }
  }
  return false;
}

function checkDecision(record: RecordedDecision, cid: string, question: string, key: string, legacy: boolean) {
  const revision = questionRevision(cid, question);
  const matches = (a: Pick<RecordedDecision, 'optionId' | 'verdict'>) =>
    key['ABCD'.indexOf(a.optionId.slice(-1))] === a.verdict[0];
  if (!matches(record)) return false;
  if (!legacy && (!record.attemptId || !record.questionRevision || !record.firstQuestionRevision)) return false;
  record.questionRevision ??= 1;
  record.firstQuestionRevision ??= 1;
  if (record.firstQuestionRevision > record.questionRevision || record.questionRevision > revision) return false;
  const prefix = cid + '/' + question + '/';
  const expected = prefix + record.attempts;
  record.attemptId ??= expected;
  if (record.attemptId !== expected) return false;
  // V1 stored only a boolean for an earlier, superseded first response.
  // Its time and option cannot be reconstructed after multiple attempts.
  if (record.attempts === 1 && !record.firstAnswer && legacy) {
    const { optionId, verdict, questionRevision, updatedAt } = record;
    record.firstAnswer = { attemptId: expected, optionId, verdict, questionRevision, updatedAt };
  }
  const first = record.firstAnswer;
  if (!first) return record.attempts > 1;
  return first.attemptId === prefix + '1' && matches(first)
    && first.questionRevision === record.firstQuestionRevision
    && (first.verdict === 'OPTIMAL') === record.firstAttemptOptimal
    && (record.attempts > 1 || (first.optionId === record.optionId && first.updatedAt === record.updatedAt
      && first.questionRevision === record.questionRevision));
}

export function importLearningProfileJson(raw: string): LearningProfile | null {
  try {
    const result = stored.safeParse(JSON.parse(raw));
    if (!result.success) return null;
    const data = result.data;
    const legacy = data.schemaVersion !== 2;
    if (!legacy && (!data.caseDecisions || !data.campaignRuns)) return null;
    for (const [cid, answers] of Object.entries(data.caseDecisions ?? {})) {
      const lesson = casesById.get(cid)!;
      if (answers.main && !checkDecision(answers.main, cid, 'main', lesson.answerKeys[0], legacy)) return null;
      for (const [issue, entry] of Object.entries(answers.mini)) {
        const index = lesson.issueIds.indexOf(issue);
        if (index < 0 || !checkDecision(entry, cid, issue, lesson.answerKeys[index + 1], legacy)) return null;
      }
    }
    const runs = new Map<string, LearningProfile['campaignRuns'][number]>();
    for (const item of data.campaignRuns ?? []) {
      const previous = runs.get(item.id);
      if (previous && JSON.stringify(previous) !== JSON.stringify(item)) return null;
      runs.set(item.id, item);
    }
    if (runs.size > RUN_LIMIT) return null;
    return {
      schemaVersion: 2,
      completedCaseIds: [...new Set(data.completedCaseIds)],
      completedClinicIds: [...new Set(data.completedClinicIds)],
      caseDecisions: data.caseDecisions ?? {},
      // The next completed run evicts the last entry. Imported records may
      // arrive out of order or with ISO timestamps using different offsets.
      campaignRuns: [...runs.values()].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)),
      lastVisitedCaseId: data.lastVisitedCaseId,
    };
  } catch {
    return null;
  }
}
