import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import c67 from '../library/cases/C67-pmx-vaccine-immune-persistence-cop.json';
import { DdiCqtcLabSimulator } from '../web/src/components/simulators/DdiCqtcLabSimulator';
import { FihSadMadEscalationSimulator, HumanPkPredictionSimulator } from '../web/src/components/simulators/FihFrontierSimulatorsPack';
import { VaccinePersistenceSimulator } from '../web/src/components/simulators/FrontierPmxSimulatorsPack';
import { OptimusErSimulator } from '../web/src/components/simulators/OptimusErSimulator';
import { SimulatorPresetProvider, type SimulatorPresetParams } from '../web/src/components/simulators/SimulatorPresetContext';
import {
  evaluateCqtcWaiver, evaluateMcpModDoseFinding, simulateCnsBbbPetRo, simulateFihSadMadEscalation,
  simulateHumanPkPrediction, simulateOptimusTradeoff,
} from '../web/src/engine/pkpdEngine';

function render(component: ComponentType, params: SimulatorPresetParams) {
  return renderToStaticMarkup(createElement(SimulatorPresetProvider, { params, children: createElement(component) }));
}

it('C65 matches the exact linear MED at every eligible grid setting', () => {
  let checked = 0, wrong = 0;
  for (let e = 6; e <= 30; e++) for (let n = 25; n <= 120; n += 5) for (let sd = 12; sd <= 35; sd++) {
    const input = { trueShape: 'LINEAR' as const, emaxEffect: e, nPerArm: n, residualSd: sd, ed50_mg: 35, targetDelta: 6 };
    const first = evaluateMcpModDoseFinding(input);
    const selected = first.candidateStats.filter(c => c.reachesReference);
    if (selected.length !== 1 || selected[0].name !== 'Linear') continue;
    for (let t = 6; t <= 20; t++) {
      const result = t === 6 ? first : evaluateMcpModDoseFinding({ ...input, targetDelta: t });
      // MED = 2 × the first integer i with e × i ≥ 150 × t.
      const expected = t > e ? null : 2 * Math.ceil(150 * t / e);
      const chartMed = result.doseCurve.find(p => p.modelAvgPred >= t)?.dose_mg ?? null;
      if (result.estimatedMed_mg !== expected || chartMed !== expected) wrong++;
      checked++;
    }
  }
  expect(checked).toBe(6180);
  expect(wrong).toBe(0);
}, 30_000);

it('C65 still rejects a real shortfall even when the displayed precision would hide it', () => {
  const input = { trueShape: 'LINEAR' as const, emaxEffect: 15 - 1e-9, nPerArm: 25, residualSd: 26, ed50_mg: 35 };
  expect(evaluateMcpModDoseFinding({ ...input, targetDelta: 7 }).estimatedMed_mg).toBe(142);
  expect(evaluateMcpModDoseFinding({ ...input, targetDelta: 15 }).estimatedMed_mg).toBeNull();
});

it('C93 compares the card and curve to exact integer cross-products for the closed RO window', () => {
  let checked = 0, edges = 0, wrong = 0;
  for (let x = 5; x <= 120; x += 5) for (let p = 1; p <= 20; p++) for (let k = 1; k <= 25; k++) {
    const r = simulateCnsBbbPetRo({ unboundPlasmaConc_nM: x, kpUuBrain: p / 20, receptorKi_nM: k, csfToPlasmaRatio: 0.8 });
    const num = 100 * x * p, den = x * p + 20 * k;
    const expected = num >= 60 * den && num <= 85 * den;
    const edge = num === 60 * den || num === 85 * den;
    if (edge) edges++;
    if (r.inTherapeuticRoWindow !== expected || (r.truePetRoPct >= 60 && r.truePetRoPct <= 85) !== expected ||
      (edge && r.truePetRoPct !== num / den) || r.roCurve[10].trueBrainRoPct !== r.truePetRoPct) wrong++;
    checked++;
  }
  expect([checked, edges, wrong]).toEqual([12000, 131, 0]);
});

it.each([59.999999, 85.000001])('C93 retains a true departure from the window at %s percent', pct => {
  const r = simulateCnsBbbPetRo({ unboundPlasmaConc_nM: pct, kpUuBrain: 1, receptorKi_nM: 100 - pct, csfToPlasmaRatio: 1 });
  expect(r.inTherapeuticRoWindow).toBe(false);
  expect(r.truePetRoPct).toBe(pct);
  expect(r.roCurve[10].trueBrainRoPct).toBe(pct);
});

it.each([9.9999, 10, 10.0001, 23.17])('C06 keeps the same clinical signal with either S7B assumption at %s ms', upper => {
  const params = upper === 23.17
    ? { intercept_ms: 0.8, slope_msPerNgMl: 0.012, seIntercept_ms: 1.1, seSlope_msPerNgMl: 0.0005,
        covInterceptSlope: -0.0005, therapeuticCmax_ngMl: 600, supratherapeuticMultiplier: 3 }
    : { intercept_ms: upper - 2, slope_msPerNgMl: 0.002, seIntercept_ms: 0, seSlope_msPerNgMl: 0,
        covInterceptSlope: 0, therapeuticCmax_ngMl: 500, supratherapeuticMultiplier: 2 };
  for (const negative of [false, true]) {
    const input = { ...params, hasNegativeS7bDoubleNegative: negative };
    const r = evaluateCqtcWaiver(input);
    expect(r.upper90AtSupra_ms).toBe(upper);
    expect(r.upper90AtTherapeutic_ms).toBeLessThan(10);
    expect(r.highExposureStatus).toBe(upper < 10 ? 'BELOW_10_MS' : 'AT_OR_ABOVE_10_MS');
    const markup = render(DdiCqtcLabSimulator, input);
    const status = markup.match(/<div role="status".*?<\/div>/s)?.[0];
    expect(status).toContain(upper < 10 ? 'bg-emerald-50' : 'bg-rose-50');
    const condition = upper < 10 ? '低于 10 ms' : '达到或超过 10 ms';
    expect(status).toContain(`aria-label="高暴露 QTc 上限${condition}"`);
    expect(status).toContain(`90% 区间上限${condition}`);
    expect(status).toContain('aria-hidden="true"');
    expect(status?.includes('lucide-circle-check')).toBe(upper < 10);
    expect(status?.includes('双阴性仅')).toBe(negative);
  }
});

it.each([[29, 39.5, 5.5], [30, 39.5, 5.5], [25, 12, 36.5], [25, 12, 37], [12, 12, 12]])(
  'C70 preserves the side of each exponent cutoff for CL values %s, %s, %s', (rat, cyno, dog) => {
    // Pairwise log-ratios give the slope without the engine's centered regression.
    const weights = [0.25, 5, 10], cl = [rat, cyno, dog];
    let xy = 0, xx = 0;
    for (const [i, j] of [[0, 1], [1, 2], [0, 2]]) {
      const dx = Math.log(weights[i] / weights[j]);
      xy += dx * Math.log(cl[i] / cl[j]);
      xx += dx ** 2;
    }
    const b = 1 + xy / xx;
    const r = simulateHumanPkPrediction({ ratCl_mLminKg: rat, cynoCl_mLminKg: cyno, dogCl_mLminKg: dog,
      fuHumanToCynoRatio: 1, hepClint_uLmin1e6: 45, nonCypAoFraction: 0.2 });
    for (const bound of [0.71, 1]) expect(Math.sign(r.allometricExponentB - bound)).toBe(Math.sign(b - bound));
    expect(r.roeMethodUsed).toBe(b > 1 ? 'BRAIN_WEIGHT_CORRECTION' : b > 0.71 ? 'MLP_CORRECTION' : 'SIMPLE_ALLOMETRY');
    const text = render(HumanPkPredictionSimulator, { ratCl: rat, cynoCl: cyno, dogCl: dog }).replace(/<[^>]*>/g, '');
    expect(text).toContain(`异速缩放指数 b${r.allometricExponentB}${b > 1 ? '脑重校正' : b > 0.71 ? 'MLP 校正' : '朴素缩放'}`);
  }
);

it.each([20, 35, 95])('C02 distinguishes Emax from the oral ORR limit for maximum AUC %s', aucMax_ugHrMl => {
  const input = { selectedDose_mg: 960, d50Abs_mg: 120, aucMax_ugHrMl, ec50Eff_ugHrMl: 35,
    emaxOrrPct: 45, giToxSlopePer100mg: 0.09, tabletStrength_mg: 120 };
  const r = simulateOptimusTradeoff(input);
  const limit = 45 / (1 + (35 / aucMax_ugHrMl) ** 1.5);
  expect(r.selectedPoint).toEqual(r.curve.at(-1));
  for (const point of r.curve) {
    const dose = point.dose_mg;
    expect(point.orrPct).toBeCloseTo(45 / (1 + (35 * (1 + 120 / dose) / aucMax_ugHrMl) ** 1.5), 1);
    expect(point.orrPct).toBeLessThan(limit);
  }
  const text = render(OptimusErSimulator, input).replace(/<[^>]*>/g, '');
  expect(text).toContain(`预测客观缓解率 ORR${r.selectedPoint.orrPct}%Emax 参数 45%`);
});

it('C67 labels both months with one detectable-infection endpoint and a separate severe endpoint', () => {
  const act = c67.act3Quantitative;
  const text = render(VaccinePersistenceSimulator, act.simulatorPreset.params).replace(/<[^>]*>/g, '');
  expect(text).toContain('M6 防感染保护力49%');
  expect(text).toContain('M12 防感染保护力93.5%');
  expect(text).toContain('防感染 93.5%、防重症 99.4%');
  expect(text).toContain('可检出感染');
  expect(text).not.toContain('防症状');
  expect(act.guidedExperimentsZh[0].task.checks.map(c => c.value)).toEqual([93.5, 99.4, 5.9]);
  expect(act.codeSnippets[0].code).toContain('ve_infection');
});

it.each([[12, 491.6, 4], [24, 288, 5], [168, 145.1, 6]])(
  'FIH distinguishes constant first-interval exposure from a constant total at Q%sh', (tau, steady, first) => {
    const result = simulateFihSadMadEscalation({ startDose_mg: 10, escalationScheme: 'TWO_FOLD_STANDARD', powerBeta: 1,
      halfLife_hr: 24, dosingInterval_hr: tau, noaelAucCap_ugHrMl: 350 });
    expect(result.cohorts[3]).toMatchObject({ dose_mg: 80, sdAuc: 144, madAucSs: steady });
    expect(result.stoppingCohortIndex).toBe(first);
    // In a linear model calibrated at 24 h, half the single-dose area lies after the first interval.
    const total = 288;
    const ref = result.cohorts[3].fixedTotalReference;
    expect(ref?.steadyIntervalAuc).toBe(total);
    expect(ref?.firstIntervalAuc).toBeCloseTo(total * (1 - 2 ** (-tau / 24)), 2);
    expect(ref?.averageConc).toBeCloseTo(total / tau, 2);
    const text = render(FihSadMadEscalationSimulator, { startDose: 10, beta: 1, halfLife: 24, tau });
    expect(text).toContain('固定首间隔 AUC');
    expect(text).toContain('单次 AUC₀–∞');
    expect(text).toContain('稳态间隔 AUC 固定为 36');
  }
);

it('FIH limits the constant-total comparison to the linear scenario', () => {
  const r = simulateFihSadMadEscalation({ startDose_mg: 10, escalationScheme: 'TWO_FOLD_STANDARD', powerBeta: 1.35,
    halfLife_hr: 24, dosingInterval_hr: 12, noaelAucCap_ugHrMl: 350 });
  expect(r.cohorts.every(c => c.fixedTotalReference === null)).toBe(true);
  expect(render(FihSadMadEscalationSimulator, { beta: 1.35 })).toContain('不能当作同一药物仅改间隔');
});
