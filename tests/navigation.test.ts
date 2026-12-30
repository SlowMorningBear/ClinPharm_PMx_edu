import { describe, expect, it } from 'vitest';
import { buildHashUrl, parseHashRoute, type AppRouteState } from '../web/src/utils/hashRouter';
import { CASE_SUMMARIES } from '../web/src/data/libraryMeta';
import { loadCaseById } from '../web/src/data/libraryLoader';
import { archetypes, difficulties, startStages } from '../web/src/utils/registry';

describe('Shared URLs and history state', () => {
  it.each([
    '#/case/C999/act2', '#/case/C00', '#/studio', '#/case/C105/act6', '#/case/C105/act3/trailing',
    '#/case/C105/act2?question=C106-ISS-1', '#/case/C11/act2?question=C11-ISS-1',
    '#/case/C105/act3?question=main', '#/catalog?track=missing', '#/catalog?phase=0',
    '#/catalog?modality=missing', '#/campaign?seed=1&seed=2', '#/campaign?seed=-1',
    '#/campaign?seed=1.0', '#/campaign?seed=9007199254740992', '#/campaign?archetype=UNKNOWN',
    '#/campaign?startStage=wrong', '#/campaign?portfolioMode=true', '#/campaign?difficulty=HARD',
    '#/vault?tab=books', '#/vault/extra', '#/sandbox/unknown', '#/sandbox/clinic/extra', '#/oops',
  ])('does not fall back to C01 for %s', link => {
    const result = parseHashRoute(link);
    expect(result.error).toBeTruthy();
    expect(result.caseId).toBe('');
  });

  it('rejects an absent resource even if the route check is bypassed', async () => {
    await expect(loadCaseById('C999')).rejects.toThrow(/C999/);
    expect((await loadCaseById('C01')).id).toBe('C01');
    await expect(loadCaseById('C999')).rejects.toThrow(/C999/);
  });

  it('round-trips every actual case, question and simulator ID', () => {
    for (const c of CASE_SUMMARIES) {
      expect(parseHashRoute('#/case/' + c.id).act).toBe(1);
      for (const question of ['main', ...c.issueIds]) {
        const route = { tab: 'studio' as const, caseId: c.id, act: 2, question };
        expect(parseHashRoute(buildHashUrl(route))).toEqual(route);
      }
      expect(parseHashRoute('#/sandbox/' + c.simulatorType).simulator).toBe(c.simulatorType);
    }
  });

  it('round-trips the 108 opening configurations, including seed zero', () => {
    for (const archetype of archetypes) for (const difficulty of difficulties) {
      for (const startStage of startStages) for (const portfolioMode of [true, false]) {
        const config = { archetype, difficulty, startStage, portfolioMode, seed: 0 };
        expect(parseHashRoute(buildHashUrl({ tab: 'campaign', ...config }))).toMatchObject(config);
      }
    }
    expect(parseHashRoute('#/campaign').seed).toBeUndefined();
  });

  it('keeps vault and catalog selectors in the URL without sharing typed search text', () => {
    for (const tab of ['precedents', 'guidances', 'audit', 'playbooks']) {
      expect(parseHashRoute('#/vault?tab=' + tab).vaultTab).toBe(tab);
    }
    const catalog: AppRouteState = { tab: 'catalog', caseId: 'C01', group: 'TA', modality: 'Small Molecule',
      track: 'TRACK_FOUNDATIONS', phase: 'Phase 1b / 2', onlyIncomplete: true };
    const link = buildHashUrl({ ...catalog, ...{ search: 'private' } });
    expect(link).not.toContain('private');
    expect(parseHashRoute(link)).toEqual(catalog);
  });
});
