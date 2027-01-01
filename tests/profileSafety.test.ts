import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CompetencyRadarPanel } from '../web/src/components/CompetencyRadarPanel';
import {
  createEmptyProfile, currentDecisions, getDecisionStats, recordMainDecision, recordMiniDecision, getWrongDecisionItems, recordCampaignRun,
  importLearningProfileJson, exportLearningProfileJson, computeCompetencyRadar, type LearningProfile,
} from '../web/src/utils/learningProfile';
import { persistProfile, PROFILE_KEY, profileChanges, readProfile } from '../web/src/utils/profileStore';
import { CASE_SUMMARIES } from '../web/src/data/libraryMeta';
import { ARCHETYPE_CATALOG } from '../web/src/engine/campaignEngine';
import { DIRTY_DATA_LABS, NONMEM_CLINIC_CASES } from '../web/src/engine/pmxClinicEngine';
import { archetypes, clinicIds } from '../web/src/utils/registry';
import type { CaseModule } from '../library/schema/schemas';

const run = {
  archetypeId: 'CD3_TCE', difficulty: 'STANDARD', seed: 202604, letterGrade: 'A', codeName: 'PMX-CD3',
  overallScore: 88, verdict: 'APPROVAL_WITH_PMR', pmrCount: 2,
};
const parse = (obj: unknown) => importLearningProfileJson(JSON.stringify(obj));
const wrong = recordMainDecision(createEmptyProfile(), 'C69', 'OPT_B', 'HIGH_RISK');
const main = wrong.caseDecisions.C69.main!;
const storage = (raw?: string) => {
  const data = new Map<string, string>();
  if (raw) data.set(PROFILE_KEY, raw);
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
};

describe('Local profiles and imports', () => {
  it.each([
    { completedCaseIds: ['C01'], caseDecisions: { C01: null } },
    { ...wrong, schemaVersion: 3 }, { ...wrong, completedCaseIds: ['C999'] },
    { ...wrong, lastVisitedCaseId: 'C999' }, { ...wrong, completedClinicIds: ['NOT_A_LAB'] },
    { ...wrong, caseDecisions: { C69: { mini: { 'C02-ISS-1': main } } } },
    { ...wrong, caseDecisions: { C69: { mini: {}, main: { ...main, updatedAt: 'yesterday' } } } },
    { ...wrong, caseDecisions: { C69: { mini: {}, main: { ...main, optionId: 'OPT_A' } } } },
    { ...wrong, caseDecisions: { C69: { mini: {}, main: { ...main, firstAttemptOptimal: true } } } },
    { ...wrong, caseDecisions: { C69: { mini: {}, main: { ...main, attempts: -1 } } } },
    { ...wrong, caseDecisions: { C69: { mini: {}, main: { ...main, questionRevision: 42 } } } },
    { ...wrong, campaignRuns: [{ ...run, id: 'r1', timestamp: main.updatedAt, overallScore: 101 }] },
  ])('rejects malformed input %i without rewriting any bytes', (bad) => {
    const raw = JSON.stringify(bad, null, 2);
    const db = storage(raw);
    expect(parse(bad)).toBeNull();
    const initial = readProfile(db);
    expect(initial.error).toBeTruthy();
    expect(persistProfile(initial, wrong, 'save', db).error).toBeTruthy();
    expect(db.getItem(PROFILE_KEY)).toBe(raw);
  });

  it('migrates V1 without guessing an earlier answer and validates the next export', () => {
    const legacy = { schemaVersion: 1, completedCaseIds: ['C69', 'C69'],
      caseDecisions: { C69: { mini: {}, main: { optionId: 'OPT_A', verdict: 'OPTIMAL',
        firstAttemptOptimal: false, attempts: 2, updatedAt: main.updatedAt } } } };
    const migrated = parse(legacy)!;
    expect(migrated.completedCaseIds).toEqual(['C69']);
    expect(migrated.caseDecisions.C69.main?.firstAnswer).toBeUndefined();
    expect(migrated.caseDecisions.C69.main?.firstAttemptOptimal).toBe(false);
    expect(parse(migrated)).toEqual(migrated);
    const db = storage();
    db.setItem('ClinPharm_PMx_edu_completed_cases_v1', '["C69"]');
    expect(readProfile(db).profile.completedCaseIds).toEqual(['C69']);
    expect(db.getItem(PROFILE_KEY)).toBeNull();
  });

  it('keeps first answers across retries and round-trips all real question IDs', () => {
    let p = createEmptyProfile();
    for (const file of readdirSync('library/cases').filter(f => f.endsWith('.json'))) {
      const lesson: CaseModule = JSON.parse(readFileSync('library/cases/' + file, 'utf8'));
      for (const o of lesson.act2Decision.options) p = recordMainDecision(p, lesson.id, o.id, o.verdict);
      for (const issue of lesson.programDossier.lifecycleIssues) {
        for (const o of issue.miniDecision.options) p = recordMiniDecision(p, lesson.id, issue.issueId, o.id, o.verdict);
      }
    }
    const restored = importLearningProfileJson(exportLearningProfileJson(p));
    expect(restored).toEqual(p);
    const retry = recordMainDecision(wrong, 'C69', 'OPT_A', 'OPTIMAL');
    expect(retry.caseDecisions.C69.main).toMatchObject({ attempts: 2, firstAttemptOptimal: false,
      attemptId: 'C69/main/2', firstAnswer: main.firstAnswer, verdict: 'OPTIMAL' });
    expect(getWrongDecisionItems(retry, CASE_SUMMARIES)).toHaveLength(0);
  });

  it('expires exactly the eight rewritten C80/C97 decisions and preserves first answers through retries', () => {
    const original = createEmptyProfile();
    const changed = ['C80/main', 'C80/C80-ISS-2', 'C80/C80-ISS-4',
      'C97/main', 'C97/C97-ISS-1', 'C97/C97-ISS-2', 'C97/C97-ISS-3', 'C97/C97-ISS-4'];
    for (const id of ['C80', 'C97', 'C109']) {
      const lesson = CASE_SUMMARIES.find(c => c.id === id)!;
      const response = (key: string) => ({
        optionId: 'OPT_' + 'ABCD'[key.indexOf('O')], verdict: 'OPTIMAL' as const,
        attempts: 1, firstAttemptOptimal: true, updatedAt: main.updatedAt,
        questionRevision: id === 'C109' ? 2 : 1, firstQuestionRevision: id === 'C109' ? 2 : 1,
      });
      original.caseDecisions[id] = {
        main: response(lesson.answerKeys[0]),
        mini: Object.fromEntries(lesson.issueIds.map((issue, i) => [issue, response(lesson.answerKeys[i + 1])])),
      };
    }
    let restored = parse({ ...original, schemaVersion: 1 })!;
    const stats = getDecisionStats(restored);
    expect(stats.outdated.map(q => q.caseId + '/' + q.question)).toEqual(changed);
    expect(stats.totalAttempted).toBe(7);
    for (const { caseId, question } of stats.outdated) {
      const rec = restored.caseDecisions[caseId];
      const visible = currentDecisions(caseId, rec);
      const isMain = question === 'main';
      expect(isMain ? visible.main : visible.mini[question]).toBeUndefined();
      const first = (isMain ? rec.main! : rec.mini[question]).firstAnswer!;
      restored = isMain ? recordMainDecision(restored, caseId, first.optionId, first.verdict)
        : recordMiniDecision(restored, caseId, question, first.optionId, first.verdict);
      const retry = restored.caseDecisions[caseId];
      expect(isMain ? retry.main : retry.mini[question]).toMatchObject({ attempts: 2, firstAnswer: first, questionRevision: 2 });
    }
    expect(getDecisionStats(parse(restored)!)).toMatchObject({ totalAttempted: 15, earlierFirstAttempts: 8, outdated: [] });
  });

  it('keeps one recoverable backup and reports conflicts without writing stale data', () => {
    const db = storage(JSON.stringify(wrong));
    const start = readProfile(db);
    const after = recordMainDecision(wrong, 'C69', 'OPT_A', 'OPTIMAL');
    expect(profileChanges(wrong, after)).toEqual({ added: 0, removed: 0, changed: 1 });
    expect(profileChanges(after, parse(after)!)).toEqual({ added: 0, removed: 0, changed: 0 });
    const saved = persistProfile(start, after, 'replace', db);
    expect(saved.error).toBeUndefined();
    expect(readProfile(db).backup).toEqual(wrong);
    expect(persistProfile(start, wrong, 'save', db).error).toContain('另一个页面');
    expect(readProfile(db).profile).toEqual(after);
    expect(persistProfile(saved, saved.backup!, 'replace', db).profile).toEqual(wrong);
    expect(readProfile(db).profile).toEqual(wrong);
  });

  it('refuses a stale import when only the backup changed after preview', () => {
    const db = storage(JSON.stringify(wrong));
    const initial = readProfile(db);
    db.setItem('ClinPharm_PMx_edu_before_import', JSON.stringify(recordMainDecision(wrong, 'C69', 'OPT_A', 'OPTIMAL')));
    const before = new Map(db.data);
    expect(persistProfile(initial, createEmptyProfile(), 'replace', db).error).toContain('另一个页面');
    expect(db.data).toEqual(before);
  });

  it('recovers from disabled storage and failed writes, including failed imports', () => {
    const db = storage();
    const limited = { ...db, setItem: () => { throw Error('quota'); } };
    const disabled = { ...limited, getItem: () => { throw Error('blocked'); } };
    expect(readProfile(disabled).error).toBeTruthy();
    const initial = readProfile(db);
    expect(persistProfile(initial, wrong, 'replace', limited).profile).toEqual(initial.profile);
    const pending = persistProfile(initial, wrong, 'save', limited);
    expect(pending.error).toBeTruthy();
    expect(pending.profile).toEqual(wrong);
    expect(persistProfile(pending, wrong, 'save', db).error).toBeUndefined();
    expect(readProfile(db).profile).toEqual(wrong);
  });

  it.each([false, true])('restores the exact backup if only the second write fails (existing %s)', hasBackup => {
    const db = storage(JSON.stringify(wrong));
    if (hasBackup) db.setItem('ClinPharm_PMx_edu_before_import', JSON.stringify(createEmptyProfile(), null, 2));
    const before = new Map(db.data);
    const initial = readProfile(db);
    const full = { ...db, setItem(key: string, value: string) {
      if (key === PROFILE_KEY) throw Error('quota');
      db.setItem(key, value);
    } };
    const next = recordMainDecision(wrong, 'C69', 'OPT_A', 'OPTIMAL');
    const failed = persistProfile(initial, next, 'replace', full);
    expect(failed.error).toBeTruthy();
    expect(failed.profile).toEqual(initial.profile);
    expect(db.data).toEqual(before);
    expect(readProfile(db)).toEqual(initial);
    expect(persistProfile(failed, next, 'replace', db).error).toBeUndefined();
    expect(readProfile(db).backup).toEqual(initial.profile);
  });

  it.each(['{', '', '{"schemaVersion":2}'])('restores only on confirmation and preserves both originals: %s', raw => {
    const db = storage();
    db.setItem(PROFILE_KEY, raw);
    const valid = JSON.stringify(wrong, null, 2);
    db.setItem('ClinPharm_PMx_edu_before_import', valid);
    const start = readProfile(db);
    expect(start.unreadable).toBe('corrupt');
    expect(start.backup).toEqual(wrong);
    expect(persistProfile(start, wrong, 'save', db).error).toBeTruthy();
    expect(db.getItem(PROFILE_KEY)).toBe(raw);
    expect(persistProfile(start, start.backup!, 'replace', db).error).toBeUndefined();
    expect(readProfile(db)).toMatchObject({ profile: wrong, original: raw, backupRaw: valid });
  });

  it('accepts a validated external recovery when the local backup is invalid', () => {
    const db = storage('broken');
    db.setItem('ClinPharm_PMx_edu_before_import', 'broken too');
    const start = readProfile(db);
    expect(start.backup).toBeUndefined();
    expect(persistProfile(start, wrong, 'replace', db).error).toBeUndefined();
    expect(readProfile(db)).toMatchObject({ profile: wrong, original: 'broken' });
  });

  it.each([{ schemaVersion: 3 }, { schemaVersion: 'next' },
    { ...wrong, caseDecisions: { C69: { mini: {}, main: { ...main, questionRevision: 42 } } } },
  ])('refuses to overwrite an unsupported version %i even with a valid backup', value => {
    const db = storage(JSON.stringify(value));
    db.setItem('ClinPharm_PMx_edu_before_import', JSON.stringify(wrong));
    const start = readProfile(db);
    expect(start.unreadable).toBe('protected');
    expect(persistProfile(start, start.backup!, 'replace', db).error).toBeTruthy();
    expect(db.getItem(PROFILE_KEY)).toBe(JSON.stringify(value));
  });

  it.each([PROFILE_KEY, 'ClinPharm_PMx_edu_before_import', 'ClinPharm_PMx_edu_before_recovery'])('checks for changes to %s during recovery', key => {
    const db = storage('broken');
    const start = readProfile(db);
    db.setItem(key, 'other tab');
    const before = new Map(db.data);
    expect(persistProfile(start, wrong, 'replace', db).error).toContain('另一个页面');
    expect(db.data).toEqual(before);
  });

  it.each([PROFILE_KEY, 'ClinPharm_PMx_edu_before_recovery'])('rolls back recovery on quota error writing %s and keeps autosave blocked', blocked => {
    const db = storage('broken');
    db.setItem('ClinPharm_PMx_edu_before_import', JSON.stringify(wrong));
    db.setItem('ClinPharm_PMx_edu_before_recovery', 'prior');
    const before = new Map(db.data);
    const full = { ...db, setItem(key: string, value: string) {
      if (key === blocked) throw Error('quota');
      db.setItem(key, value);
    } };
    const failed = persistProfile(readProfile(db), wrong, 'replace', full);
    expect(failed.error).toBeTruthy();
    expect(persistProfile(failed, wrong, 'save', db).error).toBeTruthy();
    expect(db.data).toEqual(before);
    expect(persistProfile(failed, wrong, 'replace', db).error).toBeUndefined();
  });

  it('scores and exports only the latest 30 finished campaigns', () => {
    let p = recordCampaignRun(createEmptyProfile(), { ...run, runId: 'r1', overallScore: 90 });
    for (let i = 2; i <= 31; i++) {
      p = recordCampaignRun(p, { ...run, runId: 'r' + i, archetypeId: 'TOPO1_ADC', overallScore: 60 });
      if (i < 29) continue;
      const restored = importLearningProfileJson(exportLearningProfileJson(p))!;
      expect(restored).toEqual(p);
      expect(Math.max(...restored.campaignRuns.map(r => r.overallScore))).toBe(i <= 30 ? 90 : 60);
      expect(computeCompetencyRadar(restored, CASE_SUMMARIES).find(d => d.id === 'war_room_campaign'))
        .toMatchObject({ attemptedDecisions: Math.min(i, 30), completedCases: i <= 30 ? 2 : 1, score: i <= 30 ? 80 : 51 });
    }
  });

  it('shows all retained runs and evicts the oldest after an unordered import', () => {
    const campaignRuns = Array.from({ length: 30 }, (_, i) => ({
      ...run, id: 'r' + i, codeName: 'case-' + i,
      timestamp: i === 0 ? '2024-02-01T00:00:00+08:00' : new Date(Date.UTC(2024, 0, i + 1)).toISOString(),
    }));
    const p = parse({ ...createEmptyProfile(), campaignRuns })!;
    expect(p.campaignRuns[0].id).toBe('r0');
    expect(p.campaignRuns.at(-1)?.id).toBe('r1');
    const html = renderToStaticMarkup(createElement(CompetencyRadarPanel, {
      profile: p, onImportProfile: () => true, onOpenCase: () => {}, onLaunchCampaign: () => {}, onOpenTrack: () => {},
    }));
    expect(html.match(/case-\d+/g)).toEqual(p.campaignRuns.map(r => r.codeName));
    const next = recordCampaignRun(p, { ...run, runId: 'new' });
    expect(next.campaignRuns.map(r => r.id)).toEqual(['new', ...p.campaignRuns.slice(0, 29).map(r => r.id)]);
  });

  it('deduplicates by run ID, retaining distinct same-score runs and the newest 30', () => {
    let p = createEmptyProfile();
    for (let i = 1; i <= 35; i++) p = recordCampaignRun(p, { ...run, runId: 'r' + i });
    expect(p.campaignRuns).toHaveLength(30);
    expect(recordCampaignRun(p, { ...run, runId: 'r35' })).toBe(p);
    expect(parse(p)).toEqual(p);
    expect(parse({ ...p, campaignRuns: [...p.campaignRuns, { ...p.campaignRuns[0], seed: 17 }] })).toBeNull();
    expect([...archetypes].sort()).toEqual(ARCHETYPE_CATALOG.map(a => a.id).sort());
    expect([...clinicIds].sort()).toEqual([...DIRTY_DATA_LABS, ...NONMEM_CLINIC_CASES].map(l => l.id).sort());
  });

  it('makes the seventh mistake reachable and distinguishes unattempted dimensions', () => {
    const render = (profile: LearningProfile) => renderToStaticMarkup(createElement(CompetencyRadarPanel, {
      profile, onImportProfile: () => true, onOpenCase: () => {}, onLaunchCampaign: () => {}, onOpenTrack: () => {},
    }));
    const empty = createEmptyProfile();
    expect(render(empty)).toContain('暂无数据');
    expect(render(empty)).toContain('模拟盘统计和导出只取最近 30 局');
    expect(computeCompetencyRadar(empty, CASE_SUMMARIES).every(d => !d.hasEvidence)).toBe(true);
    expect(render(empty)).toContain('暂无待复习的题目');
    expect(render(wrong)).toContain('待复习题目 (1)');
    let p = empty;
    for (const c of CASE_SUMMARIES.slice(0, 7)) {
      const idx = c.answerKeys[1].indexOf('H');
      const other = c.answerKeys[1].indexOf('S');
      p = recordMiniDecision(p, c.id, c.issueIds[0], 'OPT_' + 'ABC'[idx < 0 ? other : idx], idx < 0 ? 'SUBOPTIMAL' : 'HIGH_RISK');
    }
    const html = render(p);
    expect(parse(p)).toEqual(p);
    expect(getWrongDecisionItems(p, CASE_SUMMARIES)).toHaveLength(7);
    for (const c of CASE_SUMMARIES.slice(0, 7)) expect(html).toContain(c.issueIds[0]);
  });
});

describe('Course rename', () => {
  it('keeps legacy progress and backups intact and gives the new key priority even if unreadable', () => {
    const db = storage();
    const original = JSON.stringify(wrong);
    db.setItem('pmx_edu_learning_profile_v1', original);
    db.setItem('pmx_edu_before_import', original);
    db.setItem('pmx_edu_before_recovery', 'archive');
    const before = readProfile(db);
    expect(before.raw).toBe(original);
    expect(before.backupRaw).toBe(original);
    expect(before.original).toBe('archive');
    expect(persistProfile(before, createEmptyProfile(), 'save', db).error).toBeUndefined();
    expect(db.getItem('pmx_edu_learning_profile_v1')).toBe(original);
    expect(readProfile(db).profile.caseDecisions).toEqual({});
    db.setItem(PROFILE_KEY, '');
    expect(readProfile(db).unreadable).toBe('corrupt');
  });

  it('detects a write by an old tab before the first save', () => {
    const db = storage();
    db.setItem('pmx_edu_learning_profile_v1', JSON.stringify(wrong));
    const before = readProfile(db);
    db.setItem('pmx_edu_learning_profile_v1', JSON.stringify(createEmptyProfile()));
    expect(persistProfile(before, wrong, 'save', db).error).toBeTruthy();
    expect(db.getItem(PROFILE_KEY)).toBeNull();
  });
});
