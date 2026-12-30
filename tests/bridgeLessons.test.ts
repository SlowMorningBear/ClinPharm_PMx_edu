import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import c05 from '../library/cases/C05-mab-midd-bridging-ichm15.json';
import c22 from '../library/cases/C22-infant-rsv-mab-yte-fcrn.json';
import c36 from '../library/cases/C36-intravitreal-inhaled-local-pkpd.json';
import c90 from '../library/cases/C90-fih-fc-engineered-yte-ls-long-washout.json';
import c106 from '../library/cases/C106-one-vs-two-compartment-accumulation.json';
import { MabRegimenBridgeSimulator } from '../web/src/components/simulators/MabRegimenBridgeSimulator';
import { SimulatorPresetProvider } from '../web/src/components/simulators/SimulatorPresetContext';
import { simulateMabRegimenBridge } from '../web/src/engine/pkpdEngine';

const exercises = [
  { lesson: c05, change: { clRef_Lday: 0.35 }, action: '0.35 L/day', limit: '受体占有率' },
  { lesson: c22, change: { bodyWeight_kg: 75 }, action: '75 kg', limit: '婴儿生长' },
  { lesson: c36, change: { clRef_Lday: 0.18 }, action: '0.18 L/day', limit: '没有玻璃体室' },
  { lesson: c90, change: { clRef_Lday: 0.14 }, action: '0.14 L/day', limit: '单次给药后的洗脱' },
  { lesson: c106, change: { testDose_mg: 200 }, action: '200 mg', limit: '拟合优劣' },
];

describe('mAb bridge lesson instructions', () => {
  it.each(exercises)('$lesson.id uses a reachable control and the fixed intervals', ({ lesson, change, action, limit }) => {
    const { simulatorTitleZh, simulatorPreset, guidedExperimentsZh } = lesson.act3Quantitative;
    const p = simulatorPreset.params;
    const changed = { ...p, ...change };
    for (const days of [p.refInterval_days, p.testInterval_days]) {
      const interval = days % 7 ? `Q${days}D` : `Q${days / 7}W`;
      expect(simulatorTitleZh).toContain(interval);
      expect(simulatorPreset.labelZh).toContain(interval);
    }
    const text = JSON.stringify([simulatorTitleZh, simulatorPreset.targetHintZh, guidedExperimentsZh]);
    expect(text).toContain(limit);
    expect(text).not.toMatch(/Q150D|Q16W|眼内注射|全季保护/);
    expect(guidedExperimentsZh[1].instructionZh).toContain(action);
    const html = renderToStaticMarkup(createElement(SimulatorPresetProvider, {
      params: changed, children: createElement(MabRegimenBridgeSimulator),
    }));
    const inputs = html.match(/<input[^>]*type="range"[^>]*>/g) ?? [];
    expect(inputs).toHaveLength(3);
    const controls = [changed.testDose_mg, changed.bodyWeight_kg, changed.clRef_Lday];
    inputs.forEach((input, index) => {
      const attr = (name: string) => Number(new RegExp(' ' + name + '="([^"]+)"').exec(input)?.[1]);
      const value = controls[index];
      expect(attr('value')).toBe(value);
      expect(value).toBeGreaterThanOrEqual(attr('min'));
      expect(value).toBeLessThanOrEqual(attr('max'));
      const steps = (value - attr('min')) / attr('step');
      expect(steps).toBeCloseTo(Math.round(steps), 8);
    });
  });

  it.each(exercises)('$lesson.id reports the actual ratios and concentration readings', ({ lesson, change }) => {
    const { simulatorPreset, guidedExperimentsZh } = lesson.act3Quantitative;
    const p = simulatorPreset.params;
    const base = simulateMabRegimenBridge(p);
    const next = simulateMabRegimenBridge({ ...p, ...change });
    [base, next].forEach((result, index) => {
      const text = guidedExperimentsZh[index].instructionZh;
      expect(text).toContain(`Ctrough 比值`);
      expect(text).toContain(`${result.ratioCtroughPct}%`);
      if (text.includes('Cavg')) expect(text).toContain(`${result.ratioCavgPct}%`);
      if (text.includes('Cmax')) expect(text).toContain(`${result.ratioCmaxPct}%`);
      if (lesson === c90) {
        expect(text).toContain(`${result.series[168].testConc_ugMl} µg/mL`);
        expect(text).toContain(`${result.test.ctroughSs_ugMl} µg/mL`);
        expect(result.series[168].testConc_ugMl).toBeLessThan(result.test.ctroughSs_ugMl);
      }
    });
    const second = guidedExperimentsZh[1].instructionZh;
    if (lesson === c05 || lesson === c36) {
      expect(second).toContain(`${base.test.ctroughSs_ugMl} 降至 ${next.test.ctroughSs_ugMl} µg/mL`);
      expect(base.matches.ctrough).toBe(false);
    } else if (lesson === c22) {
      expect(guidedExperimentsZh[0].instructionZh).toContain(`${base.ref.cavgSs_ugMl} 和 ${base.test.cavgSs_ugMl} µg/mL`);
      expect(second).toContain(`${base.test.cavgSs_ugMl} 降至 ${next.test.cavgSs_ugMl} µg/mL`);
    } else if (lesson === c106) {
      expect(base.passesExposureMatch).toBe(true);
      expect(next.matches).toEqual({ cavg: false, ctrough: false, cmax: true });
    }
  });
});
