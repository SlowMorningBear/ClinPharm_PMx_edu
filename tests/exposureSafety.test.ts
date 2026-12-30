import { describe, expect, it } from 'vitest';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import c48 from '../library/cases/C48-oral-peptide-snac-ultra-low-f.json';
import c113 from '../library/cases/C113-bcs3-negative-food-effect-transporter.json';
import { FoodFormulationSimulator } from '../web/src/components/simulators/FoodFormulationSimulator';
import { FihSadMadEscalationSimulator } from '../web/src/components/simulators/FihFrontierSimulatorsPack';
import { SimulatorPresetProvider, type SimulatorPresetParams } from '../web/src/components/simulators/SimulatorPresetContext';
import {
  evaluateFoodAndFormulationBridge,
  simulateFihSadMadEscalation,
  type FihSadMadInput,
} from '../web/src/engine/pkpdEngine';

function renderText(component: ComponentType, params: SimulatorPresetParams) {
  return renderToStaticMarkup(
    createElement(SimulatorPresetProvider, { params, children: createElement(component) })
  ).replace(/<[^>]+>/g, '');
}

describe('M1 · Food effect and the exposure window', () => {
  it.each([
    { lesson: c48, low: 0.65, high: 0.35, ceiling: 2.5, strategy: 'TAKE_FASTED' },
    { lesson: c113, low: 0.72, high: 0.48, ceiling: 1.8, strategy: 'MEAL_DEPENDENT' },
  ])('$lesson.id reports a high-fat result below the floor', ({ lesson, low, high, ceiling, strategy }) => {
    const input = lesson.act3Quantitative.simulatorPreset.params;
    expect(input).toMatchObject({
      tabletFrelVsFfp: 1, lowFatFoodFactor: low, highFatFoodFactor: high,
      efficacyFloorRatio: 0.7, safetyCeilingRatio: ceiling,
    });
    const result = evaluateFoodAndFormulationBridge(input);
    const highFat = result.scenarios[3];
    expect(highFat.aucRatio).toBeLessThan(input.efficacyFloorRatio);
    expect(highFat.withinWindow).toBe(false);
    expect(result.recommendedLabelStrategy).not.toBe('NO_FOOD_RESTRICTION');
    expect(result.recommendedLabelStrategy).toBe(strategy);
    expect(result.scenarios.slice(1).map((s) => s.aucRatio)).toEqual([1, low, high]);
    const text = renderText(FoodFormulationSimulator, input);
    expect(text).toContain(`高脂餐商业片暴露${high}×低于下限`);
    expect(text).not.toMatch(/无进餐限制|击穿安全上限|高于上限/);
  });

  const base = { ...c113.act3Quantitative.simulatorPreset.params, efficacyFloorRatio: 0.8, safetyCeilingRatio: 1.2 };
  it('classifies all 27 combinations independently of the order of meal effects', () => {
    const values = [0.6, 1, 1.5];
    const labels = ['BELOW', 'WITHIN', 'ABOVE'];
    // Index by fasted/low-fat/high-fat membership in the simulated window.
    const summary = {
      '000': 'REFORMULATE_OR_DOSE_ADJUST', '001': 'MEAL_DEPENDENT',
      '010': 'MEAL_DEPENDENT', '011': 'TAKE_WITH_MEAL',
      '100': 'TAKE_FASTED', '101': 'MEAL_DEPENDENT',
      '110': 'MEAL_DEPENDENT', '111': 'NO_FOOD_RESTRICTION',
    };
    for (const fasted of values) for (const low of values) for (const high of values) {
      const result = evaluateFoodAndFormulationBridge({
        ...base, tabletFrelVsFfp: fasted, lowFatFoodFactor: low / fasted, highFatFoodFactor: high / fasted,
      });
      const ratios = [fasted, low, high];
      const membership = ratios.map((v) => v === 1);
      const key = membership.map(Number).join('') as keyof typeof summary;
      const tablets = result.scenarios.slice(1);
      expect(tablets.map((s) => s.status)).toEqual(ratios.map((v) => labels[values.indexOf(v)]));
      expect(tablets.map((s) => s.withinWindow)).toEqual(membership);
      expect(result.recommendedLabelStrategy).toBe(summary[key]);
    }
  });

  it('includes both boundaries, including equal bounds, without rounding away a genuine breach', () => {
    const evaluate = (low: number, high: number) =>
      evaluateFoodAndFormulationBridge({ ...base, lowFatFoodFactor: low, highFatFoodFactor: high });
    expect(evaluate(0.8, 1.2).recommendedLabelStrategy).toBe('NO_FOOD_RESTRICTION');
    expect(evaluate(0.7999, 1.2001).scenarios.slice(1).map((s) => s.status)).toEqual(['WITHIN', 'BELOW', 'ABOVE']);
    const equal = evaluateFoodAndFormulationBridge({
      ...base, tabletFrelVsFfp: 0.8, lowFatFoodFactor: 1.5, highFatFoodFactor: 1.5, efficacyFloorRatio: 1.2,
    });
    expect(equal.recommendedLabelStrategy).toBe('TAKE_WITH_MEAL');
  });

  it.each([1.3, NaN, -1])('withholds the summary for an invalid floor %s', (floor) => {
    const result = evaluateFoodAndFormulationBridge({ ...base, efficacyFloorRatio: floor });
    expect(result.recommendedLabelStrategy).toBe('INVALID_WINDOW');
    expect(result.scenarios.every((s) => !s.withinWindow && s.status === 'INVALID')).toBe(true);
  });

  it('explains reversed bounds on the page', () => {
    const text = renderText(FoodFormulationSimulator, { ...base, efficacyFloorRatio: 2, safetyCeilingRatio: 1.8 });
    expect(text).toContain('下限不高于上限');
    expect(text.match(/无法判断/g)).toHaveLength(3);
    expect(text).not.toMatch(/×低于下限|×高于上限|均在窗内/);
  });
});

const escalation: FihSadMadInput = {
  startDose_mg: 20,
  escalationScheme: 'TWO_FOLD_STANDARD',
  powerBeta: 1,
  halfLife_hr: 24,
  dosingInterval_hr: 24,
  noaelAucCap_ugHrMl: 50,
};

describe('M2 · SAD/MAD cohort cap', () => {
  it('returns no qualifying dose when all six cohorts exceed the cap', () => {
    const result = simulateFihSadMadEscalation(escalation);
    expect(result.cohorts).toHaveLength(6);
    expect(result.cohorts[0].madAucSs).toBe(72);
    expect(result.cohorts.every((c) => c.breachesCap)).toBe(true);
    expect(result.stoppingCohortIndex).toBe(1);
    expect(result.maxSafeCohortDose_mg).toBeNull();
    expect(result.capStatus).toBe('NONE_WITHIN');
    const text = renderText(FihSadMadEscalationSimulator, { startDose: 20, beta: 1, cap: 50 });
    expect(text).toContain('无符合条件的队列');
    expect(text).not.toMatch(/最大安全|安全封顶剂量|null mg/);
  });

  it.each([
    [71.99, 'NONE_WITHIN', 1, null],
    [72, 'SOME_WITHIN', 2, 20],
    [72.01, 'SOME_WITHIN', 2, 20],
    [144, 'SOME_WITHIN', 3, 40],
  ] as const)('classifies cap %s before rounding', (cap, status, first, maximum) => {
    const result = simulateFihSadMadEscalation({ ...escalation, noaelAucCap_ugHrMl: cap });
    expect(result.capStatus).toBe(status);
    expect(result.stoppingCohortIndex).toBe(first);
    expect(result.maxSafeCohortDose_mg).toBe(maximum);
  });

  it('keeps the final cohort when it exactly reaches the cap', () => {
    const result = simulateFihSadMadEscalation({ ...escalation, startDose_mg: 5, noaelAucCap_ugHrMl: 576 });
    expect(result.cohorts.every((c) => !c.breachesCap)).toBe(true);
    expect(result.capStatus).toBe('ALL_WITHIN');
    expect(result.stoppingCohortIndex).toBeNull();
    expect(result.maxSafeCohortDose_mg).toBe(160);
  });

  it('reports an actual breach before the subproportional trend', () => {
    const result = simulateFihSadMadEscalation({ ...escalation, powerBeta: 0.75 });
    expect(result.capStatus).toBe('SOME_WITHIN');
    expect(result.verdictZh).toMatch(/超过设定上限.*亚比例/);
  });
});
