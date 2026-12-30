import type { DevelopmentPhase, Modality, SimulatorType } from '@library/schema/schemas';
import { CURRICULUM_TRACKS, type TrackId } from '@web/data/curriculumTracks';
import { CASE_SUMMARIES } from '@web/data/libraryMeta';
import type { CampaignArchetypeId, CampaignDifficulty, CampaignStartStage } from '@web/engine/campaignEngine';
import { archetypes, casesById, difficulties, startStages } from './registry';

export type NavTab = 'map' | 'catalog' | 'campaign' | 'studio' | 'sandbox' | 'vault';
const groups = ['TRACK', 'PHASE', 'MODALITY', 'TA'] as const;
const vaultTabs = ['guidances', 'precedents', 'playbooks', 'audit'] as const;
export type VaultTab = typeof vaultTabs[number];
export interface CatalogFilters {
  track?: TrackId | 'ALL';
  phase?: DevelopmentPhase | 'ALL';
  modality?: Modality | 'ALL';
  onlyIncomplete?: boolean;
  group?: typeof groups[number];
}
export interface AppRouteState extends CatalogFilters {
  tab: NavTab;
  caseId: string;
  act?: number;
  question?: string;
  simulator?: SimulatorType;
  sandboxMode?: 'SIMULATORS' | 'PMX_CLINIC';
  archetype?: CampaignArchetypeId;
  seed?: number;
  difficulty?: CampaignDifficulty;
  startStage?: CampaignStartStage;
  portfolioMode?: boolean;
  vaultTab?: VaultTab;
  error?: string;
}

const home: AppRouteState = { tab: 'map', caseId: 'C01' };
const tracks = CURRICULUM_TRACKS.map(t => t.id);
const phases = [...new Set(CASE_SUMMARIES.flatMap(c => c.phases))];
const modalities = [...new Set(CASE_SUMMARIES.map(c => c.modality))];
const simulators = [...new Set(CASE_SUMMARIES.map(c => c.simulatorType))];
const invalid = (error: string): AppRouteState => ({ tab: 'map', caseId: '', error });

function member<T extends string>(value: string | null, choices: readonly T[]): T | undefined {
  return choices.find(choice => choice === value);
}

export function parseHashRoute(hash: string): AppRouteState {
  const cleaned = hash.replace(/^#\/?/, '').replace(/\/$/, '');
  if (!cleaned) return { ...home };
  const [path, query = '', extra] = cleaned.split('?');
  const [root, id, segment, tail] = path.split('/');
  const params = new URLSearchParams(query);
  const keys = [...params.keys()];
  const only = (...allowed: string[]) => keys.every(k => allowed.includes(k));
  if (extra !== undefined || tail !== undefined || new Set(keys).size !== keys.length) {
    return invalid('路径过长或参数重复。');
  }
  switch (root.toLowerCase()) {
    case 'map':
      if (id !== undefined || !only()) break;
      return { ...home };
    case 'case':
    case 'studio': {
      const caseId = id?.toUpperCase();
      const lesson = casesById.get(caseId);
      if (!lesson) return invalid('未找到该案例，请在案例库中核对编号。');
      if ((segment !== undefined && !/^act[1-5]$/i.test(segment)) || !only('question')) {
        return invalid('案例幕次或参数无效，请选择第一至第五幕。');
      }
      const act = segment ? Number(segment[3]) : 1;
      const question = params.get('question') ?? undefined;
      if (question !== undefined && (act !== 2 || (question !== 'main' && !lesson.issueIds.includes(question)))) {
        return invalid('该决策题不属于当前案例的第二幕。');
      }
      return { tab: 'studio', caseId, act, question };
    }
    case 'catalog': {
      if (id !== undefined || !only('track', 'phase', 'modality', 'group', 'incomplete')) break;
      const track = member(params.get('track') ?? 'ALL', [...tracks, 'ALL'] as const);
      const phase = member(params.get('phase') ?? 'ALL', [...phases, 'ALL'] as const);
      const modality = member(params.get('modality') ?? 'ALL', [...modalities, 'ALL'] as const);
      const group = member(params.get('group'), groups);
      const incomplete = params.get('incomplete');
      if (!track || !phase || !modality || (params.has('group') && !group)
        || (incomplete !== null && !['0', '1'].includes(incomplete))) return invalid('未识别的案例筛选条件。');
      return { ...home, tab: 'catalog', track, phase, group,
        ...(modality === 'ALL' ? {} : { modality }), ...(incomplete === '1' ? { onlyIncomplete: true } : {}) };
    }
    case 'sandbox': {
      if (segment !== undefined || !only()) break;
      if (id === 'pmx_clinic' || id === 'clinic') return { ...home, tab: 'sandbox', sandboxMode: 'PMX_CLINIC' };
      const simulator = member(id, simulators);
      if (id !== undefined && !simulator) return invalid('未找到该模拟器，请从定量实验室重新选择。');
      return { ...home, tab: 'sandbox', simulator, sandboxMode: 'SIMULATORS' };
    }
    case 'campaign':
    case 'war-room': {
      if (id !== undefined || !only('archetype', 'seed', 'difficulty', 'startStage', 'portfolioMode')) break;
      const archetype = member(params.get('archetype'), archetypes);
      const difficulty = member(params.get('difficulty'), difficulties);
      const startStage = member(params.get('startStage'), startStages);
      const portfolio = params.get('portfolioMode');
      const rawSeed = params.get('seed');
      if ((params.has('archetype') && !archetype) || (params.has('difficulty') && !difficulty)
        || (params.has('startStage') && !startStage) || (portfolio !== null && !['0', '1'].includes(portfolio))) {
        return invalid('模拟盘原型、难度、开局或组合模式无效。');
      }
      if (rawSeed !== null && (!/^\d+$/.test(rawSeed) || !Number.isSafeInteger(Number(rawSeed)))) {
        return invalid('模拟种子必须为可精确表示的非负整数。');
      }
      return { ...home, tab: 'campaign', archetype, difficulty, startStage,
        seed: rawSeed === null ? undefined : Number(rawSeed),
        portfolioMode: portfolio === null ? undefined : portfolio === '1' };
    }
    case 'vault': {
      if (id !== undefined || !only('tab')) break;
      const vaultTab = member(params.get('tab') ?? 'guidances', vaultTabs);
      if (!vaultTab) return invalid('资料库没有此栏目。');
      return { ...home, tab: 'vault', vaultTab };
    }
  }
  return invalid('无法识别链接中的路径或参数。');
}

export function buildHashUrl(state: Partial<AppRouteState> & { tab: NavTab }): string {
  const params = new URLSearchParams();
  const withParams = (path: string) => params.size ? path + '?' + params : path;
  switch (state.tab) {
    case 'map': return '#/map';
    case 'catalog':
      if (state.track && state.track !== 'ALL') params.set('track', state.track);
      if (state.phase && state.phase !== 'ALL') params.set('phase', state.phase);
      if (state.modality && state.modality !== 'ALL') params.set('modality', state.modality);
      if (state.group) params.set('group', state.group);
      if (state.onlyIncomplete) params.set('incomplete', '1');
      return withParams('#/catalog');
    case 'studio':
      if (state.act === 2 && state.question) params.set('question', state.question);
      return withParams(`#/case/${state.caseId ?? 'C01'}${state.act === undefined ? '' : '/act' + state.act}`);
    case 'sandbox':
      if (state.sandboxMode === 'PMX_CLINIC') return '#/sandbox/pmx_clinic';
      return state.simulator ? `#/sandbox/${state.simulator}` : '#/sandbox';
    case 'campaign':
      if (state.archetype) params.set('archetype', state.archetype);
      if (state.seed !== undefined) params.set('seed', String(state.seed));
      if (state.difficulty) params.set('difficulty', state.difficulty);
      if (state.startStage) params.set('startStage', state.startStage);
      if (state.portfolioMode !== undefined) params.set('portfolioMode', state.portfolioMode ? '1' : '0');
      return withParams('#/campaign');
    case 'vault': return state.vaultTab ? `#/vault?tab=${state.vaultTab}` : '#/vault';
  }
}

export function buildAbsoluteShareUrl(state: Partial<AppRouteState> & { tab: NavTab }): string {
  const hash = buildHashUrl(state);
  if (typeof window === 'undefined') return hash;
  return `${window.location.origin}${window.location.pathname}${hash}`;
}
