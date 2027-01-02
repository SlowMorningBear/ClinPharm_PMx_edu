import { createElement, type FC } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import c105 from '../library/cases/C105-nca-trapezoidal-extrapolation-pitfalls.json';
import c106 from '../library/cases/C106-one-vs-two-compartment-accumulation.json';
import c107 from '../library/cases/C107-dose-proportionality-power-model.json';
import c108 from '../library/cases/C108-exposure-response-logistic-foundations.json';
import c109 from '../library/cases/C109-poppk-covariate-scm-foundations.json';
import c110 from '../library/cases/C110-ddi-static-model-fm-aucr-foundations.json';
import c111 from '../library/cases/C111-food-effect-rba-be-90ci-foundations.json';
import c112 from '../library/cases/C112-renal-hepatic-impairment-foundations.json';
import { GuidedTaskSchema } from '../library/schema/schemas';
import { isSliderValue } from '../library/schema/sliderRanges';
import { PopPkGofDiagnosticsSimulator } from '../web/src/components/simulators/AdvancedPmxSimulatorsPack';
import { DdiCqtcLabSimulator } from '../web/src/components/simulators/DdiCqtcLabSimulator';
import { FihSadMadEscalationSimulator } from '../web/src/components/simulators/FihFrontierSimulatorsPack';
import { FoodFormulationSimulator } from '../web/src/components/simulators/FoodFormulationSimulator';
import { MabRegimenBridgeSimulator } from '../web/src/components/simulators/MabRegimenBridgeSimulator';
import { OptimusErSimulator } from '../web/src/components/simulators/OptimusErSimulator';
import { OrganImpairmentSimulator } from '../web/src/components/simulators/OrganImpairmentSimulator';
import { SimulatorPresetProvider, type SimulatorPresetParams } from '../web/src/components/simulators/SimulatorPresetContext';
import {
  evaluateFoodAndFormulationBridge, evaluateIchM12Ddi, evaluateOrganImpairmentLabeling,
  evaluatePopPkGofDiagnostics, simulateFihSadMadEscalation, simulateMabRegimenBridge,
  simulateOptimusTradeoff, type FihEscalationScheme, type PopPkGofInput,
} from '../web/src/engine/pkpdEngine';

const lessons = [c105, c106, c107, c108, c109, c110, c111, c112];
type Lesson = typeof lessons[number];

function verify(lesson: Lesson, exercise: 1 | 2, readings: number[]) {
  const { simulatorType, guidedExperimentsZh } = lesson.act3Quantitative;
  expect(guidedExperimentsZh).toHaveLength(2);
  const task = GuidedTaskSchema.parse(guidedExperimentsZh[exercise - 1].task);
  expect(task.id).toBe(`${lesson.id}-E${exercise}`);
  expect(task.simulatorType).toBe(simulatorType);
  expect(task.startZh).toMatch(/^载入本案参数/);
  expect(task.checks).toHaveLength(readings.length);
  task.checks.forEach(({ value, tolerance, labelZh }, i) => {
    expect(tolerance).toBeLessThanOrEqual(0.1);
    expect(Math.abs(readings[i] - value), labelZh).toBeLessThanOrEqual(tolerance + 1e-10);
  });
}

// Read the actual range domains from the rendered controls, including min-relative step alignment.
function controls(component: FC, params: SimulatorPresetParams, targets: Record<string, number[]> = {}) {
  const html = renderToStaticMarkup(createElement(SimulatorPresetProvider, { params, children: createElement(component) }));
  const labels = html.match(/<label\b[^>]*>.*?<\/label>/gs) ?? [];
  for (const [label, values] of Object.entries(targets)) {
    const input = labels.find((block) => block.includes(label))?.match(/<input[^>]*type="range"[^>]*>/)?.[0];
    expect(input, label).toBeDefined();
    const attr = (name: string) => Number(new RegExp(' ' + name + '="([^"]+)"').exec(input!)?.[1]);
    expect(attr('value'), label).toBe(values[0]);
    for (const value of values) {
      expect(isSliderValue(value, { min: attr('min'), max: attr('max'), step: attr('step') }), label).toBe(true);
    }
  }
  return html;
}

function escalation(p: typeof c105.act3Quantitative.simulatorPreset.params) {
  return simulateFihSadMadEscalation({
    startDose_mg: p.startDose, escalationScheme: p.scheme as FihEscalationScheme,
    powerBeta: p.beta, halfLife_hr: p.halfLife, dosingInterval_hr: p.tau, noaelAucCap_ugHrMl: p.cap,
  });
}

describe('Foundation tasks replayed from case presets', () => {
  it('C105-E1 separates the toy integration window from the preset half-life', () => {
    const p = c105.act3Quantitative.simulatorPreset.params;
    expect(controls(FihSadMadEscalationSimulator, p)).toContain('MAD 理论蓄积比 R_ac');
    const up = (1 - 0) * (0 + 4) / 2;
    const down = (3 - 1) * (4 + 2) / 2;
    const logDown = (3 - 1) * (4 - 2) / Math.log(4 / 2);
    verify(c105, 1, [up + down, up + logDown, escalation(p).accumulationRatioRac]);
  });

  it('C105-E2 changes one assumption at a time', () => {
    const p = c105.act3Quantitative.simulatorPreset.params;
    const html = controls(FihSadMadEscalationSimulator, p, { '消除半衰期 t1/2': [36, 19] });
    expect(html).toContain('MAD Q24H');
    expect(html).toContain('MAD Q12H');
    const runs = [escalation({ ...p, halfLife: 19 }), escalation(p), escalation({ ...p, tau: 12 })];
    expect(runs.map(r => r.stoppingCohortIndex)).toEqual([5, 4, 4]);
    verify(c105, 2, runs.map(r => r.accumulationRatioRac));
  });

  it.each([1, 2] as const)('C106-E%i compares periodic steady-state ratios', (exercise) => {
    const p = c106.act3Quantitative.simulatorPreset.params;
    controls(MabRegimenBridgeSimulator, p, { '桥接方案剂量': [400, 200] });
    const r = simulateMabRegimenBridge(exercise === 1 ? p : { ...p, testDose_mg: 200 });
    expect(r.passesExposureMatch).toBe(exercise === 1);
    verify(c106, exercise, [r.ratioCavgPct, r.ratioCtroughPct, r.ratioCmaxPct]);
  });

  it('C107-E1 checks the first step against both the power law and plotted values', () => {
    const p = c107.act3Quantitative.simulatorPreset.params;
    controls(FihSadMadEscalationSimulator, p, { '剂量比例幂指数 β': [1.38, 0.64] });
    const runs = [escalation(p), escalation({ ...p, beta: 0.64 })];
    expect(runs.map(r => r.stoppingCohortIndex)).toEqual([2, null]);
    verify(c107, 1, [2 ** p.beta, 2 ** 0.64]);
    verify(c107, 1, runs.map(({ cohorts }) => cohorts[1].sdAuc / cohorts[0].sdAuc));
  });

  it('C107-E2 locates the first difference between schemes', () => {
    const p = c107.act3Quantitative.simulatorPreset.params;
    const html = controls(FihSadMadEscalationSimulator, p);
    expect(html).toContain('剂量逐次加倍');
    expect(html).toContain('改良斐波那契');
    const a = escalation(p);
    const b = escalation({ ...p, scheme: 'MODIFIED_FIBONACCI' });
    expect(a.cohorts.slice(0, 2)).toEqual(b.cohorts.slice(0, 2));
    expect(a.accumulationRatioRac).toBe(b.accumulationRatioRac);
    verify(c107, 2, [a.stoppingCohortIndex!, b.stoppingCohortIndex!, a.accumulationRatioRac,
      b.cohorts[2].madAucSs / a.cohorts[2].madAucSs]);
  });

  it('C108-E1 uses the case tablet strength and reads the off-grid input from the cards', () => {
    const p = c108.act3Quantitative.simulatorPreset.params;
    const html = controls(OptimusErSimulator, p, { '评估候选剂量': [300, 180, 480] });
    expect(html).toContain('75 mg/片');
    expect(html).not.toContain('120 mg/片');
    const base = simulateOptimusTradeoff(p);
    expect(base.curve.map(point => point.dose_mg)).not.toContain(p.selectedDose_mg);
    expect(html).toContain(`CUI: ${base.selectedPoint.utilityIndex}`);
    const [a, b] = [180, 480].map(selectedDose_mg => simulateOptimusTradeoff({ ...p, selectedDose_mg }).selectedPoint);
    verify(c108, 1, [a.utilityIndex, base.selectedPoint.utilityIndex, b.utilityIndex,
      b.orrPct - a.orrPct, b.grade3AePct - a.grade3AePct]);
  });

  it('C108-E2 keeps exposure and AE probability fixed when changing efficacy EC50', () => {
    const p = c108.act3Quantitative.simulatorPreset.params;
    controls(OptimusErSimulator, p, { '疗效半数暴露 EC50,eff': [28, 60] });
    const a = simulateOptimusTradeoff(p).selectedPoint;
    const b = simulateOptimusTradeoff({ ...p, ec50Eff_ugHrMl: 60 }).selectedPoint;
    expect(a).toMatchObject({ orrPct: 36.1, auc_ugHrMl: b.auc_ugHrMl, grade3AePct: b.grade3AePct });
    verify(c108, 2, [b.auc_ugHrMl, b.orrPct, b.grade3AePct, b.utilityIndex]);
  });

  it('C109-E1 compares cumulative toggles with a common baseline and the previous step', () => {
    const p = c109.act3Quantitative.simulatorPreset.params as PopPkGofInput;
    const html = controls(PopPkGofDiagnosticsSimulator, { ...p });
    for (const option of ['二房室（双指数）', '比例误差与加和误差', 'ALAG / Transit', '$MIX 低清除率亚群']) {
      expect(html).toContain(option);
    }
    const changes: Partial<PopPkGofInput>[] = [
      { structuralModel: 'TWO_CMT' }, { residualModel: 'PROPORTIONAL_COMBINED' },
      { absorptionModel: 'ALAG_TRANSIT' }, { subpopModel: 'MIXTURE_PM' },
    ];
    const spec = { ...p };
    const runs = [evaluatePopPkGofDiagnostics(p), ...changes.map(change => evaluatePopPkGofDiagnostics(Object.assign(spec, change)))];
    expect(runs[0].deltaOfvVsBase).toBe(0);
    expect(runs[2].deltaOfvVsBase).toBe(354.5);
    expect(runs[2].ofv - runs[1].ofv).toBeCloseTo(-1102.3);
    verify(c109, 1, [...runs.map(r => r.ofv), runs[4].deltaOfvVsBase]);
  });

  it('C109-E2 distinguishes fixed forest examples from the changing diagnostics', () => {
    const p = c109.act3Quantitative.simulatorPreset.params as PopPkGofInput;
    const rows = evaluatePopPkGofDiagnostics(p).ffemForestRows;
    expect(evaluatePopPkGofDiagnostics({ ...p, structuralModel: 'TWO_CMT' }).ffemForestRows).toEqual(rows);
    const row = (prefix: string) => rows.find(r => r.covariate.startsWith(prefix))!;
    const age = row('Age 75 yr');
    expect(row('Female Sex').ciLow).toBeLessThan(1);
    expect(row('Female Sex').ciHigh).toBeGreaterThan(1);
    expect(row('CYP2D6 PM').ciLow).toBeGreaterThan(1.25);
    verify(c109, 2, [age.ciLow, age.ciHigh, Number(age.pValue)]);
  });

  it('C110-E1 compares AUCR under partial inhibition', () => {
    const p = c110.act3Quantitative.simulatorPreset.params;
    const values = [0.78, 0.25, 0.5, 0.75, 0.95];
    const html = controls(DdiCqtcLabSimulator, p, { 'Object Drug CYP3A4 代谢占比 fm': values });
    expect(html).toContain('静态模型筛查演示');
    expect(html).not.toContain('自动化监管决策');
    verify(c110, 1, values.map(fmCyp3a4 => evaluateIchM12Ddi({ ...p, fmCyp3a4 }).objectAucr));
  });

  it('C110-E2 distinguishes isolated input changes from their joint result', () => {
    const p = c110.act3Quantitative.simulatorPreset.params;
    controls(DdiCqtcLabSimulator, p, { '口服最高单次剂量 Dose': [200, 20], '可逆抑制常数 Ki,u': [1.8, 20] });
    const runs = [{}, { dose_mg: 20 }, { kiU_uM: 20 }, { dose_mg: 20, kiU_uM: 20 }]
      .map(change => evaluateIchM12Ddi({ ...p, ...change }));
    const [base, dose, ki, both] = runs;
    expect(runs.map(r => r.r1GutTriggersEvaluation)).toEqual([true, true, true, false]);
    expect(dose.r1Systemic).toBe(base.r1Systemic);
    verify(c110, 2, [base.r1Systemic, base.r1Gut, dose.r1Gut, ki.r1Gut, both.r1Systemic, both.r1Gut]);
  });

  it('C111-E1 separates the three tablet point estimates from the supplied interval exercise', () => {
    const p = c111.act3Quantitative.simulatorPreset.params;
    const tablets = evaluateFoodAndFormulationBridge(p).scenarios.slice(1);
    expect(tablets.map(t => t.status)).toEqual(['BELOW', 'WITHIN', 'WITHIN']);
    verify(c111, 1, tablets.map(t => t.aucRatio));
    const step = c111.act3Quantitative.guidedExperimentsZh[0].task.stepsZh[1];
    const intervals = [...step.matchAll(/\[([\d.]+), ([\d.]+)\]/g)].map(m => [Number(m[1]), Number(m[2])]);
    const [low, high] = intervals[2];
    expect(intervals.slice(0, 2).map(([a, b]) => a >= low && b <= high)).toEqual([true, false]);
  });

  it('C111-E2 crosses the upper limit in one real slider step', () => {
    const p = c111.act3Quantitative.simulatorPreset.params;
    controls(FoodFormulationSimulator, p, { '高脂餐暴露倍数': [1.62, 3.04, 3.05] });
    const [a, b] = [3.04, 3.05].map(highFatFoodFactor =>
      evaluateFoodAndFormulationBridge({ ...p, highFatFoodFactor }).scenarios);
    expect(a[3].status).toBe('WITHIN');
    expect(b.slice(1).map(t => t.status)).toEqual(['BELOW', 'WITHIN', 'ABOVE']);
    verify(c111, 2, [a[3].aucRatio, b[3].aucRatio, b[2].aucRatio]);
  });

  it('C112-E1 compares the unscaled total and unbound columns', () => {
    const p = c112.act3Quantitative.simulatorPreset.params;
    const html = controls(OrganImpairmentSimulator, p, { '肾脏原形排泄占比': [0.62, 0.90] });
    expect(html).toContain('模拟输入档位');
    expect(html).not.toContain('推荐剂量');
    const runs = [p, { ...p, feRenal: 0.90 }].map(input =>
      evaluateOrganImpairmentLabeling(input).rows.find(r => r.group.startsWith('Moderate RI'))!);
    verify(c112, 1, runs.flatMap(r => [r.totalAucRatio, r.unboundAucRatio]));
  });

  it('C112-E2 only changes the severe HI total ratio among the four HI readings', () => {
    const p = c112.act3Quantitative.simulatorPreset.params;
    controls(OrganImpairmentSimulator, p, { '重度肝/肾损游离分数': [0.08, 0.05] });
    const [a, b] = [p, { ...p, fuImpaired: 0.05 }].map(input =>
      evaluateOrganImpairmentLabeling(input).rows.filter(r => r.group.includes(' HI ')));
    expect(a.map(r => r.unboundAucRatio)).toEqual(b.map(r => r.unboundAucRatio));
    expect(a[1].totalAucRatio).toBeLessThan(b[1].totalAucRatio);
    expect(b[0].unboundAucRatio).toBe(a[0].unboundAucRatio);
    expect(b[1].unboundAucRatio).toBe(b[1].totalAucRatio);
    verify(c112, 2, [...a.flatMap(r => [r.totalAucRatio, r.unboundAucRatio]), ...b.map(r => r.totalAucRatio)]);
  });
});
