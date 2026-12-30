import { RUN_LIMIT } from './profileCodec';
export { importLearningProfileJson } from './profileCodec';
import { questionRevision } from './assessment';
import { archetypes, clinicIds } from './registry';
import type { CaseSummary } from '@web/data/libraryMeta';
import { CURRICULUM_TRACKS, getTrackForCase, type TrackId } from '@web/data/curriculumTracks';

export type DecisionVerdict = 'OPTIMAL' | 'SUBOPTIMAL' | 'HIGH_RISK';

export interface AnswerSnapshot {
  attemptId: string;
  optionId: string;
  verdict: DecisionVerdict;
  questionRevision: number;
  updatedAt: string;
}

export interface RecordedDecision {
  attemptId?: string;
  firstAnswer?: AnswerSnapshot;
  optionId: string;
  verdict: DecisionVerdict;
  firstAttemptOptimal: boolean;
  // Missing on pre-revision records. Preserve their first answer as revision 1.
  firstQuestionRevision?: number;
  questionRevision?: number;
  attempts: number;
  updatedAt: string;
}

export interface CaseDecisionRecord {
  main?: RecordedDecision;
  mini: Record<string, RecordedDecision>;
}

export interface CampaignRunSummary {
  id: string;
  timestamp: string;
  archetypeId: string;
  startStage?: string;
  portfolioMode?: boolean;
  codeName: string;
  difficulty: string;
  overallScore: number;
  letterGrade: string;
  verdict: string;
  pmrCount: number;
  seed: number;
}

export interface LearningProfile {
  schemaVersion: 2;
  completedCaseIds: string[];
  completedClinicIds?: string[];
  caseDecisions: Record<string, CaseDecisionRecord>;
  campaignRuns: CampaignRunSummary[];
  lastVisitedCaseId?: string;
}

export interface CompetencyDimension {
  id: string;
  labelZh: string;
  shortLabelZh: string;
  score: number; // ignore if hasEvidence is false
  hasEvidence: boolean;
  completedCases: number;
  totalCases: number;
  optimalDecisions: number;
  attemptedDecisions: number;
  recommendedTrackId?: TrackId;
  recommendedCaseIds: string[];
}

export interface WrongDecisionItem {
  caseId: string;
  caseTitleZh: string;
  scope: 'MAIN' | 'MINI';
  issueId?: string;
  verdict: Exclude<DecisionVerdict, 'OPTIMAL'>;
  optionId: string;
  updatedAt: string;
}

export function createEmptyProfile(): LearningProfile {
  return {
    schemaVersion: 2,
    completedCaseIds: [],
    completedClinicIds: [],
    caseDecisions: {},
    campaignRuns: [],
  };
}

export function recordClinicLabCompleted(profile: LearningProfile, labId: string): LearningProfile {
  const prev = profile.completedClinicIds ?? [];
  if (prev.includes(labId)) return profile;
  return {
    ...profile,
    completedClinicIds: [...prev, labId],
  };
}

export function toggleCaseCompleted(profile: LearningProfile, caseId: string): LearningProfile {
  const exists = profile.completedCaseIds.includes(caseId);
  const completedCaseIds = exists
    ? profile.completedCaseIds.filter((id) => id !== caseId)
    : [...profile.completedCaseIds, caseId];
  return { ...profile, completedCaseIds };
}

function nextDecision(
  cid: string, question: string, optionId: string, verdict: DecisionVerdict, previous?: RecordedDecision
): RecordedDecision {
  const attempts = (previous?.attempts ?? 0) + 1;
  const prefix = cid + '/' + question + '/';
  const current: AnswerSnapshot = {
    attemptId: prefix + attempts, optionId, verdict, questionRevision: questionRevision(cid, question),
    updatedAt: new Date().toISOString(),
  };
  const firstAnswer = previous ? previous.firstAnswer ?? (previous.attempts === 1 ? {
    attemptId: prefix + '1', optionId: previous.optionId, verdict: previous.verdict,
    questionRevision: previous.questionRevision ?? 1, updatedAt: previous.updatedAt,
  } : undefined) : { ...current };
  return {
    ...current, attempts, firstAnswer,
    firstQuestionRevision: previous ? previous.firstQuestionRevision ?? 1 : current.questionRevision,
    firstAttemptOptimal: previous?.firstAttemptOptimal ?? (verdict === 'OPTIMAL'),
  };
}

export function recordMainDecision(
  profile: LearningProfile,
  caseId: string,
  optionId: string,
  verdict: DecisionVerdict
): LearningProfile {
  const prevCase = profile.caseDecisions[caseId] ?? { mini: {} };
  const prevMain = prevCase.main;
  const nextMain = nextDecision(caseId, 'main', optionId, verdict, prevMain);
  return {
    ...profile,
    caseDecisions: {
      ...profile.caseDecisions,
      [caseId]: {
        ...prevCase,
        main: nextMain,
      },
    },
  };
}

export function recordMiniDecision(
  profile: LearningProfile,
  caseId: string,
  issueId: string,
  optionId: string,
  verdict: DecisionVerdict
): LearningProfile {
  const prevCase = profile.caseDecisions[caseId] ?? { mini: {} };
  const prevMini = prevCase.mini[issueId];
  const nextMini = nextDecision(caseId, issueId, optionId, verdict, prevMini);
  return {
    ...profile,
    caseDecisions: {
      ...profile.caseDecisions,
      [caseId]: {
        ...prevCase,
        mini: {
          ...prevCase.mini,
          [issueId]: nextMini,
        },
      },
    },
  };
}

export type CampaignRunInput = Omit<CampaignRunSummary, 'id' | 'timestamp'> & { runId?: string };

export function recordCampaignRun(profile: LearningProfile, input: CampaignRunInput): LearningProfile {
  const { runId, ...run } = input;
  const id = runId ?? crypto.randomUUID();
  if (profile.campaignRuns.some(item => item.id === id)) return profile;
  const entry = { ...run, id, timestamp: new Date().toISOString() };
  return { ...profile, campaignRuns: [entry, ...profile.campaignRuns].slice(0, RUN_LIMIT) };
}

// Old answers stay in the portable record for lifetime first-attempt statistics.
// They cannot lock a revised question, reveal its solution or count as new work.
export function currentDecisions(caseId: string, rec?: CaseDecisionRecord): CaseDecisionRecord {
  const current = (answer: RecordedDecision, key = 'main') => (answer.questionRevision ?? 1) === questionRevision(caseId, key);
  return {
    main: rec?.main && current(rec.main) ? rec.main : undefined,
    mini: Object.fromEntries(Object.entries(rec?.mini ?? {}).filter(([key, answer]) => current(answer, key))),
  };
}

export function getDecisionStats(profile: LearningProfile) {
  let totalAttempted = 0;
  let totalOptimal = 0;
  let lifetimeAttempted = 0;
  let firstAttemptOptimalCount = 0;
  let earlierFirstAttempts = 0;
  const outdated: { caseId: string; question: string }[] = [];
  for (const [caseId, rec] of Object.entries(profile.caseDecisions)) {
    for (const [question, answer] of Object.entries({ main: rec.main, ...rec.mini })) {
      if (!answer) continue;
      const revision = questionRevision(caseId, question);
      lifetimeAttempted++;
      if (answer.firstAttemptOptimal) firstAttemptOptimalCount++;
      if ((answer.firstQuestionRevision ?? 1) < revision) earlierFirstAttempts++;
      if ((answer.questionRevision ?? 1) < revision) {
        outdated.push({ caseId, question });
        continue;
      }
      totalAttempted++;
      if (answer.verdict === 'OPTIMAL') totalOptimal++;
    }
  }
  return {
    totalAttempted, totalOptimal, lifetimeAttempted, firstAttemptOptimalCount, earlierFirstAttempts, outdated,
    accuracyPct: totalAttempted ? Math.round((totalOptimal / totalAttempted) * 100) : 0,
    firstAttemptAccuracyPct: lifetimeAttempted ? Math.round((firstAttemptOptimalCount / lifetimeAttempted) * 100) : 0,
  };
}

export function getWrongDecisionItems(
  profile: LearningProfile,
  caseSummaries: CaseSummary[]
): WrongDecisionItem[] {
  const titleMap = new Map(caseSummaries.map((c) => [c.id, c.titleZh]));
  const items: WrongDecisionItem[] = [];

  for (const [caseId, saved] of Object.entries(profile.caseDecisions)) {
    const rec = currentDecisions(caseId, saved);
    const title = titleMap.get(caseId) ?? caseId;
    if (rec.main && rec.main.verdict !== 'OPTIMAL') {
      items.push({
        caseId,
        caseTitleZh: title,
        scope: 'MAIN',
        verdict: rec.main.verdict,
        optionId: rec.main.optionId,
        updatedAt: rec.main.updatedAt,
      });
    }
    for (const [issueId, m] of Object.entries(rec.mini ?? {})) {
      if (m.verdict !== 'OPTIMAL') {
        items.push({
          caseId,
          caseTitleZh: title,
          scope: 'MINI',
          issueId,
          verdict: m.verdict,
          optionId: m.optionId,
          updatedAt: m.updatedAt,
        });
      }
    }
  }

  return items.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

const COMPETENCY_GROUPS: Array<{
  id: string;
  labelZh: string;
  shortLabelZh: string;
  trackIds: TrackId[];
}> = [
  {
    id: 'fih_translation',
    labelZh: '基础阶梯与 FIH 首次人体转化',
    shortLabelZh: '基础与 FIH',
    trackIds: [
      'TRACK_FOUNDATIONS',
      'TRACK_FIH_SM_DMPK',
      'TRACK_FIH_ONC',
      'TRACK_FIH_BIOLOGICS',
      'TRACK_FIH_NEXTGEN',
    ],
  },
  {
    id: 'dose_biopharm',
    labelZh: '剂量优化与制剂/食物桥接',
    shortLabelZh: '剂量与制剂',
    trackIds: ['TRACK_ONC_OPT', 'TRACK_BIOPHARM'],
  },
  {
    id: 'ddi_special_pop',
    labelZh: 'DDI / QTc / 器官损与特殊人群',
    shortLabelZh: 'DDI与特殊人群',
    trackIds: ['TRACK_DDI_SAFETY', 'TRACK_INFECTIOUS_SP'],
  },
  {
    id: 'biologics_frontier',
    labelZh: '大分子、CNS 与前沿模态',
    shortLabelZh: '生物药与前沿',
    trackIds: ['TRACK_IMMUNO_RARE', 'TRACK_CNS_NEXTGEN'],
  },
  {
    id: 'pmx_modeling',
    labelZh: 'PMx 核心建模与全球治理',
    shortLabelZh: 'PMx 建模',
    trackIds: ['TRACK_PMX_MASTERY', 'TRACK_PMX_GOV'],
  },
];

export function computeCompetencyRadar(
  profile: LearningProfile,
  _caseSummaries: CaseSummary[]
): CompetencyDimension[] {
  const trackMap = new Map(CURRICULUM_TRACKS.map((t) => [t.id, t]));

  const dims: CompetencyDimension[] = COMPETENCY_GROUPS.map((grp) => {
    const caseIds = grp.trackIds.flatMap((tid) => trackMap.get(tid)?.caseIds ?? []);
    const completedCases = caseIds.filter((id) => profile.completedCaseIds.includes(id)).length;
    let attemptedDecisions = 0;
    let optimalDecisions = 0;

    for (const cid of caseIds) {
      if (!profile.caseDecisions[cid]) continue;
      const rec = currentDecisions(cid, profile.caseDecisions[cid]);
      if (rec.main) {
        attemptedDecisions++;
        if (rec.main.verdict === 'OPTIMAL') optimalDecisions++;
      }
      for (const m of Object.values(rec.mini ?? {})) {
        attemptedDecisions++;
        if (m.verdict === 'OPTIMAL') optimalDecisions++;
      }
    }

    const completionRate = caseIds.length > 0 ? completedCases / caseIds.length : 0;
    const decisionRate = attemptedDecisions > 0 ? optimalDecisions / attemptedDecisions : 0;
    const clinicBonus =
      grp.id === 'pmx_modeling'
        ? Math.min(25, Math.round(((profile.completedClinicIds ?? []).length / clinicIds.length) * 25))
        : 0;
    const baseScore = Math.round(completionRate * 50 + decisionRate * 50);
    const score = Math.min(100, baseScore + clinicBonus);

    const uncompleted = caseIds.filter((id) => !profile.completedCaseIds.includes(id)).slice(0, 3);
    return {
      id: grp.id,
      hasEvidence: attemptedDecisions > 0 || clinicBonus > 0,
      labelZh: grp.labelZh,
      shortLabelZh: grp.shortLabelZh,
      score: Math.min(100, Math.max(0, score)),
      completedCases,
      totalCases: caseIds.length,
      optimalDecisions,
      attemptedDecisions,
      recommendedTrackId: uncompleted.length ? getTrackForCase(uncompleted[0]).id : grp.trackIds[0],
      recommendedCaseIds: uncompleted.length > 0 ? uncompleted : caseIds.slice(0, 3),
    };
  });

  // 6th dimension: Campaign War Room full-lifecycle mastery
  const runs = profile.campaignRuns;
  const bestScore = runs.length > 0 ? Math.max(...runs.map((r) => r.overallScore)) : 0;
  const uniqueArchetypes = new Set(runs.map((r) => r.archetypeId)).size;
  const warRoomScore =
    runs.length > 0
      ? Math.min(100, Math.round(bestScore * 0.75 + Math.min(uniqueArchetypes / 4, 1) * 25))
      : 0;

  dims.push({
    id: 'war_room_campaign',
    hasEvidence: runs.length > 0,
    labelZh: '全生命周期模拟盘实战',
    shortLabelZh: '模拟盘实战',
    score: warRoomScore,
    completedCases: uniqueArchetypes,
    totalCases: archetypes.length,
    optimalDecisions: runs.filter((r) => r.letterGrade === 'S' || r.letterGrade === 'A').length,
    attemptedDecisions: runs.length,
    recommendedCaseIds: [],
  });

  return dims;
}

export function exportLearningProfileJson(profile: LearningProfile): string {
  return JSON.stringify(profile, null, 2);
}
