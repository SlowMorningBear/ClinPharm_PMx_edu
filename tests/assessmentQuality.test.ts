import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CaseModule } from '../library/schema/schemas';
import { CURRICULUM_TRACKS } from '../web/src/data/curriculumTracks';
import { shuffledOptions, visibleOptionLabel } from '../web/src/utils/assessment';
import { createEmptyProfile, recordMainDecision, recordMiniDecision } from '../web/src/utils/learningProfile';

const cases: CaseModule[] = readdirSync('library/cases')
  .filter(name => name.endsWith('.json'))
  .map(name => JSON.parse(readFileSync(`library/cases/${name}`, 'utf8')));
const foundations = CURRICULUM_TRACKS.find(t => t.id === 'TRACK_FOUNDATIONS')!;
const batch = cases.filter(c => foundations.caseIds.includes(c.id));
type Choice = { label: string; verdict: string; summaryZh?: string };

// Same source-order tie break as review L1. Report ties separately because the UI shuffles.
function report(label: string, rows: Choice[][], field: 'label' | 'summaryZh') {
  let hits = 0, ties = 0;
  const positions: number[] = [];
  for (const options of rows) {
    const lengths = options.map(o => Array.from(field === 'label' ? visibleOptionLabel(o.label) : o.summaryZh!).length);
    const best = options.findIndex(o => o.verdict === 'OPTIMAL');
    positions[best] = (positions[best] ?? 0) + 1;
    const longest = Math.max(...lengths);
    if (lengths.indexOf(longest) === best) hits++;
    if (lengths.filter(n => n === longest).length > 1) ties++;
  }
  const n = rows.length;
  const p = hits / n;
  const baseline = rows.reduce((sum, r) => sum + 1 / r.length, 0) / n;
  // Wilson interval is descriptive only. These questions are clustered within lessons.
  const z = 1.96;
  const centre = (p + z ** 2 / (2 * n)) / (1 + z ** 2 / n);
  const half = z * Math.sqrt(p * (1 - p) / n + z ** 2 / (4 * n ** 2)) / (1 + z ** 2 / n);
  const pct = (x: number) => (100 * x).toFixed(1);
  console.info(`${label}: ${hits}/${n}, ties=${ties}, baseline=${pct(baseline)}%, Wilson 95%=[${pct(centre - half)},${pct(centre + half)}]%, key positions=${positions.join('/')}`);
  return p - baseline;
}

describe('Assessment quality and backward compatibility', () => {
  it('checks all decision IDs and reports the full bank separately from the rewritten questions', () => {
    expect(batch).toHaveLength(8);
    for (const [name, group] of [['bank', cases], ['foundations', batch]] as const) {
      const main = group.map(c => c.act2Decision.options);
      const micro = group.flatMap(c => c.programDossier.lifecycleIssues.map(i => i.miniDecision.options));
      for (const opts of [...main, ...micro]) {
        expect(new Set(opts.map(o => o.id)).size).toBe(opts.length);
        expect(opts.filter(o => o.verdict === 'OPTIMAL')).toHaveLength(1);
      }
      const signals = [
        report(name + ' main summaries', main, 'summaryZh'),
        report(name + ' main labels', main, 'label'),
        report(name + ' micro labels', micro, 'label'),
      ];
      if (name === 'foundations') {
        expect(micro).toHaveLength(32);
        for (const gap of signals) expect(gap, 'Review longest-answer cue').toBeLessThanOrEqual(0.10);
      }
    }
  });

  it('shuffles a copy and keeps answer identity independent of display order', () => {
    const options = batch[0].act2Decision.options;
    const keys = options.map(o => o.id);
    const mixed = shuffledOptions(options, () => 0);
    expect(options.map(o => o.id)).toEqual(keys);
    expect(mixed.map(o => o.id)).toEqual([...keys.slice(1), keys[0]]);
    expect(visibleOptionLabel('方案 A：复核数据（最优解）')).toBe('复核数据');
    for (const c of batch) {
      for (const { label } of c.act2Decision.options) expect(visibleOptionLabel(label)).not.toMatch(/^方案\s*[A-D]/);
    }
  });

  it('keeps the first answer on its original revision when a legacy question is retried', () => {
    const legacy = createEmptyProfile();
    const first = { optionId: 'OPT_B', verdict: 'HIGH_RISK' as const, firstAttemptOptimal: false, attempts: 1, updatedAt: '2026-01-01T00:00:00Z' };
    legacy.caseDecisions.C109 = { main: first, mini: {} };
    const next = recordMainDecision(legacy, 'C109', 'OPT_A', 'OPTIMAL');
    expect(next.caseDecisions.C109.main).toMatchObject({
      firstAttemptOptimal: false, firstQuestionRevision: 1, questionRevision: 2, attempts: 2,
    });
    const micro = recordMiniDecision(next, 'C109', 'C109-ISS-1', 'OPT_B', 'OPTIMAL');
    expect(micro.caseDecisions.C109.mini['C109-ISS-1']).toMatchObject({ firstQuestionRevision: 2, questionRevision: 2 });
    expect(legacy.caseDecisions.C109.main).toEqual(first);
  });
});
