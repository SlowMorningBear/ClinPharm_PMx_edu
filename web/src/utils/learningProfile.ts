import { questionRevision } from './assessment';
import type { CaseSummary } from '@web/data/libraryMeta';
import { CURRICULUM_TRACKS, type TrackId } from '@web/data/curriculumTracks';

export type DecisionVerdict = 'OPTIMAL' | 'SUBOPTIMAL' | 'HIGH_RISK';

export interface RecordedDecision {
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
  codeName: string;
  difficulty: string;
  overallScore: number;
  letterGrade: string;
  verdict: string;
  pmrCount: number;
  seed: number;
}

export interface LearningProfile {
  schemaVersion: 1;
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
  score: number; // 0-100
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

const PROFILE_STORAGE_KEY = 'pmx_edu_learning_profile_v1';
const LEGACY_COMPLETED_KEY = 'pmx_edu_completed_cases_v1';

export function createEmptyProfile(): LearningProfile {
  return {
    schemaVersion: 1,
    completedCaseIds: [],
    completedClinicIds: [],
    caseDecisions: {},
    campaignRuns: [],
  };
}

export function loadLearningProfile(): LearningProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LearningProfile>;
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.completedCaseIds)) {
        return {
          schemaVersion: 1,
          completedCaseIds: Array.from(new Set(parsed.completedCaseIds.filter((x): x is string => typeof x === 'string'))),
          completedClinicIds: Array.isArray(parsed.completedClinicIds)
            ? Array.from(new Set(parsed.completedClinicIds.filter((x): x is string => typeof x === 'string')))
            : [],
          caseDecisions: parsed.caseDecisions && typeof parsed.caseDecisions === 'object' ? parsed.caseDecisions : {},
          campaignRuns: Array.isArray(parsed.campaignRuns) ? parsed.campaignRuns.slice(0, 30) : [],
          lastVisitedCaseId: typeof parsed.lastVisitedCaseId === 'string' ? parsed.lastVisitedCaseId : undefined,
        };
      }
    }
    const legacy = localStorage.getItem(LEGACY_COMPLETED_KEY);
    if (legacy) {
      const ids = JSON.parse(legacy);
      if (Array.isArray(ids)) {
        return {
          ...createEmptyProfile(),
          completedCaseIds: ids.filter((x): x is string => typeof x === 'string'),
        };
      }
    }
  } catch {
    // ignore storage read errors
  }
  return createEmptyProfile();
}

export function saveLearningProfile(profile: LearningProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    localStorage.setItem(LEGACY_COMPLETED_KEY, JSON.stringify(profile.completedCaseIds));
  } catch {
    // ignore storage quota errors
  }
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

export function recordMainDecision(
  profile: LearningProfile,
  caseId: string,
  optionId: string,
  verdict: DecisionVerdict
): LearningProfile {
  const prevCase = profile.caseDecisions[caseId] ?? { mini: {} };
  const prevMain = prevCase.main;
  const nextMain: RecordedDecision = {
    optionId,
    verdict,
    firstQuestionRevision: prevMain ? prevMain.firstQuestionRevision ?? 1 : questionRevision(caseId),
    questionRevision: questionRevision(caseId),
    firstAttemptOptimal: prevMain ? prevMain.firstAttemptOptimal : verdict === 'OPTIMAL',
    attempts: (prevMain?.attempts ?? 0) + 1,
    updatedAt: new Date().toISOString(),
  };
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
  const nextMini: RecordedDecision = {
    optionId,
    verdict,
    firstQuestionRevision: prevMini ? prevMini.firstQuestionRevision ?? 1 : questionRevision(caseId),
    questionRevision: questionRevision(caseId),
    firstAttemptOptimal: prevMini ? prevMini.firstAttemptOptimal : verdict === 'OPTIMAL',
    attempts: (prevMini?.attempts ?? 0) + 1,
    updatedAt: new Date().toISOString(),
  };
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

export function recordCampaignRun(
  profile: LearningProfile,
  run: Omit<CampaignRunSummary, 'id' | 'timestamp'>
): LearningProfile {
  const entry: CampaignRunSummary = {
    ...run,
    id: `run_${Date.now()}_${run.seed}`,
    timestamp: new Date().toISOString(),
  };
  // Deduplicate identical seed+archetype+score fired back-to-back within same session
  const deduped = profile.campaignRuns.filter(
    (r) => !(r.archetypeId === run.archetypeId && r.seed === run.seed && r.overallScore === run.overallScore)
  );
  return {
    ...profile,
    campaignRuns: [entry, ...deduped].slice(0, 25),
  };
}

export function getDecisionStats(profile: LearningProfile): {
  totalAttempted: number;
  totalOptimal: number;
  firstAttemptOptimalCount: number;
  accuracyPct: number;
  firstAttemptAccuracyPct: number;
} {
  let totalAttempted = 0;
  let totalOptimal = 0;
  let firstAttemptOptimalCount = 0;

  for (const rec of Object.values(profile.caseDecisions)) {
    if (rec.main) {
      totalAttempted++;
      if (rec.main.verdict === 'OPTIMAL') totalOptimal++;
      if (rec.main.firstAttemptOptimal) firstAttemptOptimalCount++;
    }
    for (const mini of Object.values(rec.mini ?? {})) {
      totalAttempted++;
      if (mini.verdict === 'OPTIMAL') totalOptimal++;
      if (mini.firstAttemptOptimal) firstAttemptOptimalCount++;
    }
  }

  return {
    totalAttempted,
    totalOptimal,
    firstAttemptOptimalCount,
    accuracyPct: totalAttempted > 0 ? Math.round((totalOptimal / totalAttempted) * 100) : 0,
    firstAttemptAccuracyPct:
      totalAttempted > 0 ? Math.round((firstAttemptOptimalCount / totalAttempted) * 100) : 0,
  };
}

export function getWrongDecisionItems(
  profile: LearningProfile,
  caseSummaries: CaseSummary[]
): WrongDecisionItem[] {
  const titleMap = new Map(caseSummaries.map((c) => [c.id, c.titleZh]));
  const items: WrongDecisionItem[] = [];

  for (const [caseId, rec] of Object.entries(profile.caseDecisions)) {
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

  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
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
      const rec = profile.caseDecisions[cid];
      if (!rec) continue;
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
        ? Math.min(25, Math.round(((profile.completedClinicIds ?? []).length / 12) * 25))
        : 0;
    const baseScore =
      attemptedDecisions > 0
        ? Math.round(completionRate * 50 + decisionRate * 50)
        : Math.round(completionRate * 100);
    const score = Math.min(100, baseScore + clinicBonus);

    const uncompleted = caseIds.filter((id) => !profile.completedCaseIds.includes(id)).slice(0, 3);
    return {
      id: grp.id,
      labelZh: grp.labelZh,
      shortLabelZh: grp.shortLabelZh,
      score: Math.min(100, Math.max(0, score)),
      completedCases,
      totalCases: caseIds.length,
      optimalDecisions,
      attemptedDecisions,
      recommendedTrackId: grp.trackIds[0],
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
    labelZh: '全生命周期模拟盘实战',
    shortLabelZh: '模拟盘实战',
    score: warRoomScore,
    completedCases: uniqueArchetypes,
    totalCases: 9,
    optimalDecisions: runs.filter((r) => r.letterGrade === 'S' || r.letterGrade === 'A').length,
    attemptedDecisions: runs.length,
    recommendedCaseIds: [],
  });

  return dims;
}

export function exportLearningProfileJson(profile: LearningProfile): string {
  return JSON.stringify(profile, null, 2);
}

export function importLearningProfileJson(raw: string): LearningProfile | null {
  try {
    const parsed = JSON.parse(raw) as Partial<LearningProfile>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.completedCaseIds)) {
      return null;
    }
    return {
      schemaVersion: 1,
      completedCaseIds: Array.from(
        new Set(parsed.completedCaseIds.filter((x): x is string => typeof x === 'string'))
      ),
      completedClinicIds: Array.isArray(parsed.completedClinicIds)
        ? Array.from(new Set(parsed.completedClinicIds.filter((x): x is string => typeof x === 'string')))
        : [],
      caseDecisions:
        parsed.caseDecisions && typeof parsed.caseDecisions === 'object' ? parsed.caseDecisions : {},
      campaignRuns: Array.isArray(parsed.campaignRuns) ? parsed.campaignRuns.slice(0, 30) : [],
      lastVisitedCaseId:
        typeof parsed.lastVisitedCaseId === 'string' ? parsed.lastVisitedCaseId : undefined,
    };
  } catch {
    return null;
  }
}
