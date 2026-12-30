import type { DevelopmentPhase, SimulatorType } from '@library/schema/schemas';
import type { TrackId } from '@web/data/curriculumTracks';
import type { CampaignArchetypeId } from '@web/engine/campaignEngine';

export type NavTab = 'map' | 'catalog' | 'campaign' | 'studio' | 'sandbox' | 'vault';

export interface AppRouteState {
  tab: NavTab;
  caseId: string;
  act?: number;
  question?: string;
  track?: TrackId | 'ALL';
  phase?: DevelopmentPhase | 'ALL';
  simulator?: SimulatorType;
  sandboxMode?: 'SIMULATORS' | 'PMX_CLINIC';
  archetype?: CampaignArchetypeId;
  seed?: number;
  vaultTab?: 'guidances' | 'precedents' | 'playbooks';
}

const DEFAULT_ROUTE: AppRouteState = {
  tab: 'map',
  caseId: 'C01',
};

export function parseHashRoute(hashStr: string): AppRouteState {
  const cleaned = hashStr.replace(/^#\/?/, '').trim();
  if (!cleaned) return { ...DEFAULT_ROUTE };

  const [pathPart, queryPart] = cleaned.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const params = new URLSearchParams(queryPart ?? '');
  const root = (segments[0] ?? 'map').toLowerCase();

  if (root === 'case' || root === 'studio') {
    const rawId = (segments[1] ?? 'C01').toUpperCase();
    const caseId = /^C\d{2,3}$/.test(rawId) ? rawId : 'C01';
    const actSeg = segments[2]?.toLowerCase();
    const actMatch = actSeg?.match(/^act([1-5])$/);
    const act = actMatch ? Number(actMatch[1]) : undefined;
    const question = act === 2 ? params.get('question') ?? undefined : undefined;
    return { tab: 'studio', caseId, act, question };
  }

  if (root === 'catalog') {
    const track = (params.get('track') as TrackId | 'ALL' | null) ?? 'ALL';
    const phase = (params.get('phase') as DevelopmentPhase | 'ALL' | null) ?? 'ALL';
    return { tab: 'catalog', caseId: 'C01', track, phase };
  }

  if (root === 'sandbox') {
    const seg = segments[1];
    if (seg === 'pmx_clinic' || seg === 'clinic') {
      return { tab: 'sandbox', caseId: 'C01', sandboxMode: 'PMX_CLINIC' };
    }
    const simulator = seg as SimulatorType | undefined;
    return { tab: 'sandbox', caseId: 'C01', simulator, sandboxMode: 'SIMULATORS' };
  }

  if (root === 'campaign' || root === 'war-room') {
    const archetype = (params.get('archetype') as CampaignArchetypeId | null) ?? undefined;
    const rawSeed = params.get('seed');
    const seed = rawSeed && /^\d+$/.test(rawSeed) ? Number(rawSeed) : undefined;
    return { tab: 'campaign', caseId: 'C01', archetype, seed };
  }

  if (root === 'vault') {
    const rawVt = params.get('tab');
    const vaultTab =
      rawVt === 'guidances' || rawVt === 'precedents' || rawVt === 'playbooks' ? rawVt : undefined;
    return { tab: 'vault', caseId: 'C01', vaultTab };
  }

  return { ...DEFAULT_ROUTE };
}

export function buildHashUrl(state: Partial<AppRouteState> & { tab: NavTab }): string {
  switch (state.tab) {
    case 'map':
      return '#/map';
    case 'catalog': {
      const qs = new URLSearchParams();
      if (state.track && state.track !== 'ALL') qs.set('track', state.track);
      if (state.phase && state.phase !== 'ALL') qs.set('phase', state.phase);
      const q = qs.toString();
      return q ? `#/catalog?${q}` : '#/catalog';
    }
    case 'studio': {
      const cid = state.caseId ?? 'C01';
      if (state.act === 2 && state.question) return `#/case/${cid}/act2?question=${encodeURIComponent(state.question)}`;
      return state.act && state.act >= 1 && state.act <= 5 ? `#/case/${cid}/act${state.act}` : `#/case/${cid}`;
    }
    case 'sandbox':
      if (state.sandboxMode === 'PMX_CLINIC') return '#/sandbox/pmx_clinic';
      return state.simulator ? `#/sandbox/${state.simulator}` : '#/sandbox';
    case 'campaign': {
      const qs = new URLSearchParams();
      if (state.archetype) qs.set('archetype', state.archetype);
      if (state.seed) qs.set('seed', String(state.seed));
      const q = qs.toString();
      return q ? `#/campaign?${q}` : '#/campaign';
    }
    case 'vault':
      return state.vaultTab ? `#/vault?tab=${state.vaultTab}` : '#/vault';
  }
}

export function buildAbsoluteShareUrl(state: Partial<AppRouteState> & { tab: NavTab }): string {
  const hash = buildHashUrl(state);
  if (typeof window === 'undefined') return hash;
  return `${window.location.origin}${window.location.pathname}${hash}`;
}
