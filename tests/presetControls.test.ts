import { readFileSync, readdirSync } from 'node:fs';
import { Writable } from 'node:stream';
import { createElement } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { CaseModule } from '../library/schema/schemas';
import { SimulatorHost } from '../web/src/components/simulators/SimulatorHost';

// Wait for the real lazy component, including any nested Suspense boundary.
// Use the JSX min/max/step as the single source of truth for each visible range.
function renderLesson({ id, act3Quantitative: act }: CaseModule): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const sink = new Writable({
      write(chunk, _encoding, done) { chunks.push(chunk); done(); },
    });
    sink.on('finish', () => resolve(Buffer.concat(chunks).toString()));
    sink.on('error', reject);
    const stream = renderToPipeableStream(createElement(SimulatorHost, {
      caseId: id, type: act.simulatorType, preset: act.simulatorPreset,
    }), { onAllReady: () => stream.pipe(sink), onError: reject });
  });
}

function canSet(value: number, min: number, max: number, step: number) {
  if (![value, min, max, step].every(Number.isFinite) || value < min || value > max || step <= 0) return false;
  const offset = (value - min) / step;
  return Math.abs(offset - Math.round(offset)) < 1e-8;
}

it('rejects off-grid and out-of-domain settings without relying on browser normalization', () => {
  expect(canSet(0.7, 0.5, 1, 0.1)).toBe(true);
  expect(canSet(0.72, 0.5, 1, 0.1)).toBe(false);
  expect(canSet(0.48, 1, 5, 0.1)).toBe(false);
  expect(canSet(NaN, 1, 5, 1)).toBe(false);
});

it('renders every published case and checks each initial slider against the actual control', async () => {
  const failures: string[] = [];
  const types = new Set<string>();
  let count = 0;
  const files = readdirSync('library/cases').filter(name => name.endsWith('.json'));
  for (const file of files) {
    const lesson: CaseModule = JSON.parse(readFileSync(`library/cases/${file}`, 'utf8'));
    const { simulatorType, simulatorPreset } = lesson.act3Quantitative;
    expect(simulatorPreset, lesson.id).toBeDefined();
    types.add(simulatorType);
    const html = await renderLesson(lesson);
    expect(html, lesson.id).not.toMatch(/正在按需加载定量模拟引擎|NaN|[+-]?Infinity/);
    let index = 0;
    for (const [element] of html.matchAll(/<input\b[^>]*\btype="range"[^>]*>/g)) {
      const attr = (k: string) => Number(new RegExp(' ' + k + '="([^"]*)"').exec(element)?.[1]);
      index++;
      count++;
      if (!canSet(attr('value'), attr('min'), attr('max'), attr('step'))) {
        failures.push(`${lesson.id} slider ${index}: ${attr('value')} outside ${attr('min')}..${attr('max')} step ${attr('step')}`);
      }
    }
  }
  console.info(`Rendered ${files.length} cases, ${types.size} types, ${count} visible sliders`);
  expect(files.length).toBeGreaterThanOrEqual(118);
  expect(types.size).toBeGreaterThanOrEqual(40);
  expect(count).toBeGreaterThanOrEqual(498);
  expect(failures).toEqual([]);
}, 30000);

it('distinguishes the C117 oral event diary from the fixed-interval injection example', async () => {
  const { simulateLaiFlipFlopTail } = await import('../web/src/engine/pkpdEngine');
  const file = readdirSync('library/cases').find(name => name.startsWith('C117-'));
  const act = JSON.parse(readFileSync(`library/cases/${file}`, 'utf8')).act3Quantitative;
  expect(act.simulatorPreset.targetHintZh).toContain('只模拟固定间隔注射');
  expect([3, 14, 42].map(absorptionHalfLife_days => {
    const result = simulateLaiFlipFlopTail({ ...act.simulatorPreset.params, absorptionHalfLife_days });
    return [result.preLastDose_ngMl, result.daysInResistanceTail];
  })).toEqual([[0, 0], [128.2, 15], [399.6, 115]]);
});
