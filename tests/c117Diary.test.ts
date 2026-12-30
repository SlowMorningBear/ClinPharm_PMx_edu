import { readFileSync, readdirSync } from 'node:fs';
import { Writable } from 'node:stream';
import { createElement } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CaseModuleSchema } from '../library/schema/schemas';
import { diarySummary } from '../web/src/components/simulators/C117Diary';
import { SimulatorHost } from '../web/src/components/simulators/SimulatorHost';
import { simulateLaiFlipFlopTail, type LaiFlipFlopInput } from '../web/src/engine/pkpd/bridgingSpecialtyPkpd';

function lesson(id: string) {
  const file = readdirSync('library/cases').find(name => name.startsWith(id + '-'));
  return CaseModuleSchema.parse(JSON.parse(readFileSync(`library/cases/${file}`, 'utf8'))).act3Quantitative;
}
const act = lesson('C117');
const [diary, injection] = act.guidedExperimentsZh.map(exercise => exercise.task!);

describe('C117 distinguishes observed events from assumed dose histories', () => {
  it('never assigns actual adherence from device openings or diary entries alone', () => {
    for (const backup of [true, false]) {
      const facts = diarySummary('observed', backup);
      expect(facts.missedDoses).toBeNull();
      expect(facts.missedLogs).toBeNull();
      expect(facts.days.every(d => d.taken === undefined)).toBe(true);
      expect(facts.days[2]).toMatchObject({ opened: '08:10', report: '12:20 自报未服' });
      expect(facts.days[3]).toMatchObject({ opened: null, report: null });
    }
  });

  it('replays E1 against identical observations, then adds one device event without changing ingestion', () => {
    const raw = diarySummary('observed', false);
    const a = diarySummary('A', false), b = diarySummary('B', false);
    const extra = diarySummary('A', true);
    const records = (summary: typeof raw) => summary.days.map(d => [d.date, d.opened, d.report]);
    expect(records(a)).toEqual(records(raw));
    expect(records(b)).toEqual(records(raw));
    expect(a.days[3].taken).toBe('08:16');
    expect(b.days[3].taken).toBeNull();
    expect(extra.days[1]).toMatchObject({ opened: '08:12', taken: '08:13', report: '09:35 自报已服，使用备用盒' });
    expect(extra.days.map(d => d.taken)).toEqual(a.days.map(d => d.taken));
    expect(extra.openedDays).toBe(a.openedDays + 1);
    const results = [raw.openedDays, raw.missingBoth, a.missedDoses, a.missedLogs, b.missedDoses, extra.missedLogs];
    expect(results).toEqual([2, 1, 1, 2, 2, 1]);
    expect(diary.id).toBe('C117-E1');
    expect(diary.checks.map(c => c.value)).toEqual(results);
    expect(diary.checks.every(c => c.unit === '天' && c.tolerance === 0)).toBe(true);
    expect(diarySummary('observed', false)).toEqual(raw);
  });

  it('replays E2 with only the depot half-life changing, including the daily count boundaries', () => {
    const preset = act.simulatorPreset!.params as unknown as LaiFlipFlopInput;
    const stop = preset.nDosesBeforeStop * 56;
    expect(stop - 56).toBe(336);
    expect(stop).toBe(392);
    const results = [3, 14, 42].flatMap(absorptionHalfLife_days => {
      const result = simulateLaiFlipFlopTail({ ...preset, absorptionHalfLife_days });
      // The plot samples weekly. Recompute all 300 daily counts separately from the exact
      // superposition solution for the three unequal-rate examples in this exercise.
      expect(result.series.at(-1)?.day).toBe(686);
      const ka = Math.LN2 / absorptionHalfLife_days;
      const ke = Math.LN2 / preset.eliminationHalfLife_days;
      const days = Array.from({ length: 300 }, (_, i) => stop + i + 1);
      const inBand = days.filter(day => {
        let y = 0;
        for (let j = 0; j < preset.nDosesBeforeStop; j++) {
          const t = day - 56 * j;
          y += preset.dose_mg * 1000 / 12 * ka / (ka - ke) * (Math.exp(-ke * t) - Math.exp(-ka * t));
        }
        return y >= 0.5 * preset.paIc90_ngMl && y < 4 * preset.paIc90_ngMl;
      });
      expect(result.daysInResistanceTail).toBe(inBand.length);
      return [result.preLastDose_ngMl, result.daysInResistanceTail];
    });
    expect(results).toEqual([0, 0, 128.2, 15, 399.6, 115]);
    expect(injection.id).toBe('C117-E2');
    expect(injection.checks.map(c => c.value)).toEqual(results);
    expect(injection.checks.map(c => c.unit)).toEqual(['ng/mL', '天', 'ng/mL', '天', 'ng/mL', '天']);
  });

  it.each(['C117', 'C21', 'C35'])('routes the diary only to C117 and preserves %s presets', async id => {
    const { simulatorType, simulatorPreset } = lesson(id);
    const html = await new Promise<string>((resolve, reject) => {
      const chunks: Buffer[] = [];
      const sink = new Writable({ write(chunk, _enc, done) { chunks.push(chunk); done(); } });
      sink.on('finish', () => resolve(Buffer.concat(chunks).toString().replaceAll('<!-- -->', '')));
      sink.on('error', reject);
      const stream = renderToPipeableStream(createElement(SimulatorHost, {
        caseId: id, type: simulatorType, preset: simulatorPreset,
      }), { onAllReady: () => stream.pipe(sink), onError: reject });
    });
    expect(html.includes('口服事件时间线')).toBe(id === 'C117');
    expect(html).toContain('长效注射 Q8W×' + simulatorPreset!.params.nDosesBeforeStop);
    if (id === 'C117') expect(html).toContain('第 393 至 692 天');
  });
});
