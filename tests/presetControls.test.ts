import { readFileSync, readdirSync } from 'node:fs';
import { Writable } from 'node:stream';
import { createElement } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CaseModuleSchema, SimulatorTypeSchema, type CaseModule } from '../library/schema/schemas';
import { presetSchemas } from '../library/schema/presetParameters';
import { sliderDomains } from '../library/schema/sliderDomains';
import { isSliderValue } from '../library/schema/sliderRanges';
import { SimulatorHost } from '../web/src/components/simulators/SimulatorHost';

// Wait for the real lazy component, including any nested Suspense boundary.
// Use the JSX min/max/step as the single source of truth for each visible range.
function renderLesson({ id, act3Quantitative: act }: CaseModule): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const sink = new Writable({
      write(chunk, _encoding, done) { chunks.push(chunk); done(); },
    });
    // React 18 streaming SSR can zero-pad the end of a chunk inside a multibyte label.
    sink.on('finish', () => resolve(Buffer.concat(chunks).toString().replaceAll('\0', '')));
    sink.on('error', reject);
    const stream = renderToPipeableStream(createElement(SimulatorHost, {
      caseId: id, type: act.simulatorType, preset: act.simulatorPreset,
    }), { onAllReady: () => stream.pipe(sink), onError: reject });
  });
}

it('rejects off-grid and out-of-domain settings without relying on browser normalization', () => {
  const canSet = (value: number, min: number, max: number, step: number) => isSliderValue(value, { min, max, step });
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
    expect(html.match(/<input[^>]+type="number"[^>]+精确输入/g)?.length ?? 0, lesson.id)
      .toBe(html.match(/<input[^>]+type="range"/g)?.length ?? 0);
    let index = 0;
    for (const [element] of html.matchAll(/<input\b[^>]*\btype="range"[^>]*>/g)) {
      const attr = (k: string) => Number(new RegExp(' ' + k + '="([^"]*)"').exec(element)?.[1]);
      const parameter = / data-parameter="([^"]+)"/.exec(element)?.[1];
      expect(parameter, lesson.id).toBeTruthy();
      expect(attr('value'), lesson.id + '.' + parameter).toBe(simulatorPreset!.params[parameter!]);
      index++;
      count++;
      if (!isSliderValue(attr('value'), { min: attr('min'), max: attr('max'), step: attr('step') })) {
        failures.push(`${lesson.id} slider ${index}: ${attr('value')} outside ${attr('min')}..${attr('max')} step ${attr('step')}`);
      }
    }
  }
  console.info(`Rendered ${files.length} cases, ${types.size} types, ${count} visible sliders`);
  expect(files.length).toBeGreaterThanOrEqual(118);
  expect(types.size).toBeGreaterThanOrEqual(40);
  // The C58 and C59 lesson views omit one unrelated slider each.
  expect(count).toBe(496);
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

const acts = readdirSync('library/cases').filter(f => f.endsWith('.json')).map(f =>
  (JSON.parse(readFileSync(`library/cases/${f}`, 'utf8')) as CaseModule).act3Quantitative);
const parseAct = (act: typeof acts[number], params: Record<string, unknown>) =>
  CaseModuleSchema.shape.act3Quantitative.safeParse({
    ...act, simulatorPreset: { ...act.simulatorPreset, params },
  });

it.each(SimulatorTypeSchema.options)('validates the published %s keys without coercion or fallback', type => {
  const act = acts.find(a => a.simulatorType === type)!;
  const params = act.simulatorPreset!.params;
  const result = parseAct(act, params);
  expect(result.success && result.data.simulatorPreset?.params).toEqual(params);
  const wrongKey = parseAct(act, { ...params, dose_wrong_unit: 1 });
  expect(wrongKey.success).toBe(false);
  expect(wrongKey.error?.issues[0].path).toEqual(['simulatorPreset', 'params']);
  for (const [key, value] of Object.entries(params)) {
    const invalid = typeof value === 'boolean' ? String(value) :
      typeof value === 'number' ? String(value) : 'UNKNOWN_MODE';
    const bad = parseAct(act, { ...params, [key]: invalid });
    expect(bad.success, key).toBe(false);
    expect(bad.error?.issues[0].path).toEqual(['simulatorPreset', 'params', key]);
  }
});

it('rejects invalid published values even in controls hidden on first load', () => {
  const rejected = (type: keyof typeof presetSchemas, changes: Record<string, number | undefined>) => {
    const act = acts.find(a => a.simulatorType === type)!;
    expect(parseAct(act, { ...act.simulatorPreset!.params, ...changes }).success).toBe(false);
  };
  rejected('food_formulation_rba', { lowFatFoodFactor: 0.725 });
  rejected('food_formulation_rba', { efficacyFloorRatio: 2, safetyCeilingRatio: 1.8 });
  const bridge = acts.find(a => a.simulatorType === 'mab_regimen_bridge')!;
  expect(parseAct(bridge, { ...bridge.simulatorPreset!.params, q_Lday: 0 }).success).toBe(true);
  rejected('mab_regimen_bridge', { q_Lday: -1 });
  rejected('mab_regimen_bridge', { testDose_mg: 810 });
  rejected('mab_regimen_bridge', { testDose_mg: 110 });
  rejected('mab_regimen_bridge', { clRef_Lday: undefined });
  rejected('fih_sad_mad_escalation', { halfLife: 0 });
  rejected('cns_aria_sc_bridge', { scBioavailability: 1.1 });
  rejected('mcp_mod_dose_finding', { ed50: -1 });
  rejected('mcp_mod_dose_finding', { nPerArm: 30.5 });
});


it('rejects off-grid values for every slider, including secondary tabs and optional fields', () => {
  let controls = 0;
  for (const type of SimulatorTypeSchema.options) {
    const act = acts.find(a => a.simulatorType === type)!;
    for (const [key, range] of Object.entries(sliderDomains[type])) {
      const label = type + '.' + key;
      controls++;
      expect(isSliderValue(range.max, range), label).toBe(true);
      for (const invalid of [range.min - range.step, range.min + range.step / 2, range.max + range.step]) {
        const validation = parseAct(act, { ...act.simulatorPreset!.params, [key]: invalid });
        expect(validation.success, label).toBe(false);
        expect(validation.error?.issues.some(i => i.path.includes(key)), label).toBe(true);
      }
    }
  }
  expect(controls).toBe(179);
});

it('keeps conditional days and dosing intervals consistent with the visible controls', () => {
  const tce = acts.find(a => a.simulatorType === 'tce_mabel_sud')!;
  const days = (step2Day: number, targetDay: number) =>
    parseAct(tce, { ...tce.simulatorPreset!.params, tab: 'sud', step2Day, targetDay }).success;
  expect(days(7, 8)).toBe(false);
  expect(days(7, 9)).toBe(true);
  const mad = acts.find(a => a.simulatorType === 'fih_sad_mad_escalation')!;
  for (const tau of [12, 24, 168, 13]) {
    expect(parseAct(mad, { ...mad.simulatorPreset!.params, tau }).success).toBe(tau !== 13);
  }
  const pbpk = acts.find(a => a.simulatorType === 'pbpk_tdi_autoinduction')!;
  expect(parseAct(pbpk, { ...pbpk.simulatorPreset!.params, ki: 1.5 }).success).toBe(true);
});

it('shows just the two relevant controls in each lesson and keeps both outputs in the lab', async () => {
  const lesson = (id: string) => {
    const name = readdirSync('library/cases').find(f => f.startsWith(id + '-'));
    return CaseModuleSchema.parse(JSON.parse(readFileSync('library/cases/' + name, 'utf8')));
  };
  const progression = lesson('C58');
  const slope = await renderLesson(progression);
  const events = await renderLesson(lesson('C59'));
  const lab = await renderLesson({ ...progression, id: '' });
  for (const [html, fields] of [
    [slope, ['slope', 'effect']],
    [events, ['effect', 'baseRate']],
    [lab, ['slope', 'effect', 'baseRate']],
  ] as const) {
    expect([...html.matchAll(/type="range"[^>]*data-parameter="([^"]+)"/g)].map(m => m[1])).toEqual(fields);
  }
  expect(slope).toContain('0.48 分');
  expect(slope).not.toMatch(/RTTE|baseRate=/);
  expect(events).toContain('3.12 次/年 (HR 0.13)');
  expect(events).not.toMatch(/残余差值|进展斜率|slope=|mech=/);
  expect(lab).toContain('残余差值');
  expect(lab).toContain('6.78 次/年 (HR 0.565)');
});
