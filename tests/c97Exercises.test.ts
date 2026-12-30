import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw from '../library/cases/C97-fih-oral-peptide-glp1-titration-snac.json';
import { presetSchemas } from '../library/schema/presetParameters';
import { CaseModuleSchema } from '../library/schema/schemas';
import { isSliderValue } from '../library/schema/sliderRanges';
import { matchesReading } from '../web/src/components/GuidedExercise';
import { FihSadMadEscalationSimulator } from '../web/src/components/simulators/FihFrontierSimulatorsPack';
import { SimulatorPresetProvider } from '../web/src/components/simulators/SimulatorPresetContext';
import { simulateFihSadMadEscalation } from '../web/src/engine/pkpd/frontierAndFih';

const act = CaseModuleSchema.parse(raw).act3Quantitative;
const preset = presetSchemas.fih_sad_mad_escalation.parse(act.simulatorPreset!.params);
const [e1, e2] = act.guidedExperimentsZh.map(experiment => experiment.task!);
const halfLives = [24, 72, 144];
const betas = [0.7, 1, 1.35];

function run(halfLife = preset.halfLife, beta = preset.beta) {
  return simulateFihSadMadEscalation({
    startDose_mg: preset.startDose, escalationScheme: preset.scheme, powerBeta: beta,
    halfLife_hr: halfLife, dosingInterval_hr: preset.tau, noaelAucCap_ugHrMl: preset.cap,
  });
}

describe('C97 separates fixed-interval accumulation from changing daily inputs', () => {
  it('exposes the scenario preset and every exercise target on the actual sliders', () => {
    expect(preset).toEqual({ startDose: 3, scheme: 'MODIFIED_FIBONACCI', beta: 1, halfLife: 144, tau: 24, cap: 450 });
    const html = renderToStaticMarkup(createElement(SimulatorPresetProvider, {
      params: preset, children: createElement(FihSadMadEscalationSimulator),
    }));
    for (const [label, initial, values] of [
      ['消除半衰期', preset.halfLife, halfLives], ['剂量比例幂指数', preset.beta, betas],
    ] as const) {
      const block = html.match(/<label\b.*?<\/label>/gs)?.find(s => s.includes(label));
      const input = block?.match(/<input[^>]+type="range"[^>]*>/)?.[0];
      expect(input, label).toBeDefined();
      const attr = (name: string) => Number(new RegExp(' ' + name + '="([^"]+)"').exec(input!)?.[1]);
      expect(attr('value')).toBe(initial);
      for (const v of values) {
        expect(isSliderValue(v, { min: attr('min'), max: attr('max'), step: attr('step') })).toBe(true);
      }
    }
    expect(html).toContain('9.17×');
    expect(html).toContain('Cohort 6');
    expect(html).toContain('单次 AUC₀–∞');
  });

  it('E1 reproduces the first-interval ratios and the first breach with a fixed 24 h interval', () => {
    const results = halfLives.map(h => run(h));
    expect(e1.id).toBe('C97-E1');
    expect(e1.checks.map(c => c.value)).toEqual([2, 4.85, 9.17]);
    results.forEach((r, i) => {
      const exact = 1 / (1 - 2 ** (-24 / halfLives[i]));
      expect(r.accumulationRatioRac).toBeCloseTo(exact, 2);
      expect(matchesReading(String(r.accumulationRatioRac), e1.checks[i])).toBe(true);
    });
    expect(results.map(r => r.stoppingCohortIndex)).toEqual([null, null, 6]);
    expect(results[2].cohorts.at(-1)).toMatchObject({ dose_mg: 27.9, madAucSs: 460.3 });
    expect(e1.rubricZh.join(' ')).toContain('第 6 个队列');
  });

  it('E2 changes the number of qualifying cohorts without changing the geometric ratio', () => {
    const results = betas.map(beta => run(preset.halfLife, beta));
    expect(e2.id).toBe('C97-E2');
    expect(e2.checks.map(c => c.value)).toEqual([6, 5, 3]);
    results.forEach((r, i) => {
      const count = r.cohorts.filter(c => !c.breachesCap).length;
      expect(matchesReading(String(count), e2.checks[i])).toBe(true);
      expect(e2.checks[i].tolerance).toBe(0);
      expect(r.accumulationRatioRac).toBe(9.17);
    });
    expect(results.map(r => r.stoppingCohortIndex)).toEqual([null, 6, 4]);
    expect(e2.rubricZh.join(' ')).toContain('第 4 个队列');
  });

  it('recomputes the linear-model figures separately from the uncalibrated R example', () => {
    const q = 2 ** (-preset.tau / preset.halfLife);
    const figures = [q ** 7, 1 - q ** 7, 1 - q ** 14, 1 - q ** 28, 0.78 * Math.sqrt((1 - q) / (1 + q))];
    expect(figures.map(f => (100 * f).toFixed(1))).toEqual(['44.5', '55.5', '80.2', '96.1', '18.7']);
    for (const f of figures) expect(JSON.stringify(raw)).toContain((100 * f).toFixed(1) + '%');

    // Independent daily recurrence. The endpoint and the largest deviation have concentration units.
    const r = 2 ** (-24 / 72);
    function repeat(blocks: number[]) {
      let concentration = 0, mean = 0, peak = 0;
      for (const dose of blocks) {
        for (let day = 0; day < 14; day++) {
          concentration = q * concentration + dose * 1000 * 0.008 / 12;
          mean += (concentration - mean) * (1 - r);
          peak = Math.max(peak, concentration - 0.85 * mean);
        }
      }
      return [concentration.toFixed(1), peak.toFixed(1)];
    }
    const readings = [...repeat([28, 28, 28, 28]), ...repeat([3, 7, 14, 28])];
    expect(readings).toEqual(['170.8', '46.5', '152.2', '38.3']);
    const example = act.codeSnippets[0];
    readings.forEach(n => expect(example.purposeZh).toContain(n));
    expect(example.code).toContain('log(2) / 144');
    expect(example.code).toContain('log(2) / 72');
    expect(JSON.stringify(raw)).not.toMatch(/72 hr 最高档|t1\/2=120h|HIGH EMESIS|TOLERABLE!|超调量压半/);
  });
});
