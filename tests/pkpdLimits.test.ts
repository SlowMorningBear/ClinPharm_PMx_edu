import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import c05 from '../library/cases/C05-mab-midd-bridging-ichm15.json';
import c21 from '../library/cases/C21-lai-antiretroviral-flipflop-tail.json';
import c22 from '../library/cases/C22-infant-rsv-mab-yte-fcrn.json';
import c36 from '../library/cases/C36-intravitreal-inhaled-local-pkpd.json';
import c90 from '../library/cases/C90-fih-fc-engineered-yte-ls-long-washout.json';
import c106 from '../library/cases/C106-one-vs-two-compartment-accumulation.json';
import { PopPkGofDiagnosticsSimulator } from '../web/src/components/simulators/AdvancedPmxSimulatorsPack';
import { LaiFlipFlopSimulator } from '../web/src/components/simulators/AdvancedSimulatorsPack';
import { MabRegimenBridgeSimulator } from '../web/src/components/simulators/MabRegimenBridgeSimulator';
import { SimulatorPresetProvider, type SimulatorPresetParams } from '../web/src/components/simulators/SimulatorPresetContext';
import {
  evaluatePopPkGofDiagnostics,
  simulateLaiFlipFlopTail,
  simulateMabRegimenBridge,
  type MabBridgeInput,
  type PopPkGofInput,
} from '../web/src/engine/pkpdEngine';

function renderText(component: ComponentType, params: SimulatorPresetParams) {
  return renderToStaticMarkup(
    createElement(SimulatorPresetProvider, { params, children: createElement(component) })
  ).replace(/<[^>]+>/g, '');
}

describe('M3 · C21 equal-rate limit', () => {
  const input = { ...c21.act3Quantitative.simulatorPreset.params, absorptionHalfLife_days: 10, eliminationHalfLife_days: 10 };
  const k = Math.LN2 / 10;
  const single = (age: number) => (input.dose_mg / 12) * 1000 * k * age * Math.exp(-k * age);

  it.each([10, 10 - 1e-8, 10 + 1e-8])('tracks the continuous limit at t½,el = %s days', (halfLife) => {
    const { series } = simulateLaiFlipFlopTail({ ...input, eliminationHalfLife_days: halfLife });
    expect(series.every(({ conc_ngMl }) => Number.isFinite(conc_ngMl) && conc_ngMl >= 0)).toBe(true);
    expect(series.find(({ day }) => day === 7)?.conc_ngMl).toBeCloseTo(single(7), 1);
    expect(series.find(({ day }) => day === 63)?.conc_ngMl).toBeCloseTo(single(63) + single(7), 1);
  });

  it('conserves cumulative input across the depot, central compartment and elimination', () => {
    const { series } = simulateLaiFlipFlopTail(input);
    for (const { day, conc_ngMl } of series) {
      const count = Math.min(input.nDosesBeforeStop, Math.floor(day / 56) + 1);
      let depot = 0, eliminated = 0;
      for (let j = 0; j < count; j++) {
        const kt = k * (day - j * 56);
        depot += input.dose_mg * Math.exp(-kt);
        // Integrate the elimination flux k² × age × D × exp(−k × age).
        eliminated += input.dose_mg * (1 - (1 + kt) * Math.exp(-kt));
      }
      const central = conc_ngMl * 12 / 1000;
      expect(Math.abs(depot + central + eliminated - count * input.dose_mg)).toBeLessThan(0.000601);
    }
  });

  it('distinguishes equal rates and the finite pre-dose observation in the UI', () => {
    const text = renderText(LaiFlipFlopSimulator, { ...input, nDosesBeforeStop: 3 });
    expect(text).toContain('吸收与消除等速');
    expect(text).toContain('末次给药前浓度');
    expect(text).toContain('Q8W×3');
  });
});

// Independent reference: integrate the two amount ODEs by midpoint steps until
// both pre-dose amounts recur. No exponential modes or transient chart samples.
function periodicTrough(p: MabBridgeInput, dose: number, tau: number) {
  const weight = p.bodyWeight_kg / 75;
  const v1 = p.v1Ref_L * Math.sqrt(weight);
  const v2 = p.v2Ref_L * Math.sqrt(weight);
  const cl = p.clRef_Lday * weight ** 0.6;
  const q = p.q_Lday * weight ** 0.6;
  const h = 1 / 64;
  let a = 0, b = 0;
  for (let cycle = 0; cycle < 200; cycle++) {
    const a0 = a, b0 = b;
    a += dose;
    for (let step = 0; step < tau / h; step++) {
      const flux = q * (a / v1 - b / v2);
      const am = a - 0.5 * h * (flux + cl * a / v1);
      const bm = b + 0.5 * h * flux;
      const midFlux = q * (am / v1 - bm / v2);
      a -= h * (midFlux + cl * am / v1);
      b += h * midFlux;
    }
    if (Math.max(Math.abs(a - a0), Math.abs(b - b0)) < 1e-9) return a / v1;
  }
  throw new Error('Independent periodic reference did not converge');
}

describe('M4 · periodic mAb metrics and 24-week observations', () => {
  const cases = [
    { lesson: c05, ref: '200 mg Q3W', test: '400 mg Q6W' },
    { lesson: c22, ref: '100 mg Q30D', test: '100 mg Q12W' },
    { lesson: c36, ref: '200 mg Q4W', test: '800 mg Q12W' },
    { lesson: c90, ref: '150 mg Q4W', test: '300 mg Q12W' },
    { lesson: c106, ref: '200 mg Q2W', test: '400 mg Q4W' },
  ];
  it.each(cases)('$lesson.id meets mass balance and an independent periodic ODE reference', ({ lesson }) => {
    const p = lesson.act3Quantitative.simulatorPreset.params;
    const r = simulateMabRegimenBridge(p);
    const cl = p.clRef_Lday * (p.bodyWeight_kg / 75) ** 0.6;
    const v1 = p.v1Ref_L * Math.sqrt(p.bodyWeight_kg / 75);
    for (const [metrics, dose, tau] of [
      [r.ref, p.refDose_mg, p.refInterval_days],
      [r.test, p.testDose_mg, p.testInterval_days],
    ] as const) {
      expect(metrics.cavgSs_ugMl).toBeCloseTo(dose / (cl * tau), 2);
      const trough = periodicTrough(p, dose, tau);
      // 0.005 µg/mL for display rounding, 0.0001 for midpoint discretisation.
      expect(Math.abs(metrics.ctroughSs_ugMl - trough)).toBeLessThan(0.0051);
      expect(Math.abs(metrics.cmaxSs_ugMl - (trough + dose / v1))).toBeLessThan(0.0051);
    }
    expect(r.series).toHaveLength(169);
    expect(r.series[0].refConc_ugMl).toBeCloseTo(p.refDose_mg / v1, 2);
  });

  it.each(cases)('$lesson.id renders the actual regimen labels and distinguishes finite time', ({ lesson, ref, test }) => {
    const text = renderText(MabRegimenBridgeSimulator, lesson.act3Quantitative.simulatorPreset.params);
    expect(text).toContain(ref);
    expect(text).toContain(test);
    expect(text).toContain('理论周期稳态');
    expect(text).toContain('168 天');
    if (lesson !== c05) expect(text).not.toMatch(/Q3W|Q6W/);
  });

  it('keeps C90 at day 168 below the asymptotic trough in both arms', () => {
    const r = simulateMabRegimenBridge(c90.act3Quantitative.simulatorPreset.params);
    expect(r.series[168].refConc_ugMl).toBeLessThan(r.ref.ctroughSs_ugMl);
    expect(r.series[168].testConc_ugMl).toBeLessThan(r.test.ctroughSs_ugMl);
  });

  it('handles Q = 0 and day 168 falling between C22 reference doses', () => {
    const p = { ...c22.act3Quantitative.simulatorPreset.params, q_Lday: 0 };
    const r = simulateMabRegimenBridge(p);
    const v = p.v1Ref_L * Math.sqrt(p.bodyWeight_kg / 75);
    const k = p.clRef_Lday * (p.bodyWeight_kg / 75) ** 0.6 / v;
    const expected = [0, 30, 60, 90, 120, 150].reduce((sum, day) => sum + p.refDose_mg / v * Math.exp(-k * (168 - day)), 0);
    expect(r.series[168].refConc_ugMl).toBeCloseTo(expected, 2);
    expect(r.ref.ctroughSs_ugMl).toBeCloseTo(p.refDose_mg / v / Math.expm1(k * 30), 2);
  });

  it('refuses a periodic solution without elimination or a positive interval', () => {
    const p = c05.act3Quantitative.simulatorPreset.params;
    expect(() => simulateMabRegimenBridge({ ...p, clRef_Lday: 0 })).toThrow(RangeError);
    expect(() => simulateMabRegimenBridge({ ...p, testInterval_days: 0 })).toThrow(RangeError);
  });

  it.each([
    { testDose_mg: 340, bodyWeight_kg: 105, clRef_Lday: 0.07, key: 'ctrough', shown: 74.97 },
    { testDose_mg: 520, bodyWeight_kg: 55, clRef_Lday: 0.34, key: 'cmax', shown: 220.002 },
  ] as const)('keeps an out-of-window $key visible on the card', ({ key, shown, ...params }) => {
    const p = { ...c05.act3Quantitative.simulatorPreset.params, ...params };
    const result = simulateMabRegimenBridge(p);
    expect(result.matches[key]).toBe(false);
    expect(key === 'ctrough' ? result.ratioCtroughPct : result.ratioCmaxPct).toBe(shown);
    expect(renderText(MabRegimenBridgeSimulator, p)).toContain(shown + '%');
  });

  it('keeps exact and just-outside Cavg values distinct at display precision', () => {
    const p = c05.act3Quantitative.simulatorPreset.params;
    const check = (dose: number) => simulateMabRegimenBridge({ ...p, testDose_mg: dose });
    for (const [boundary, outside] of [[320, 319.99], [500, 500.01]]) {
      const limit = boundary === 320 ? 80 : 125;
      expect(check(boundary).ratioCavgPct).toBe(limit);
      expect(Math.sign(check(outside).ratioCavgPct - limit)).toBe(Math.sign(outside - boundary));
      expect(check(boundary).matches.cavg).toBe(true);
      expect(check(outside).matches.cavg).toBe(false);
    }
  });
});

describe('M5 · relative OFV', () => {
  const base: PopPkGofInput = {
    structuralModel: 'ONE_CMT', absorptionModel: 'FIRST_ORDER', residualModel: 'ADDITIVE', subpopModel: 'UNIMODAL',
  };
  it('subtracts the same baseline across all 16 models and returns to zero after switching back', () => {
    const initial = evaluatePopPkGofDiagnostics(base);
    expect(initial.ofv).toBe(5115.2);
    expect(initial.deltaOfvVsBase).toBe(0);
    for (let mask = 0; mask < 16; mask++) {
      const current = evaluatePopPkGofDiagnostics({
        structuralModel: mask & 1 ? 'TWO_CMT' : base.structuralModel,
        absorptionModel: mask & 2 ? 'ALAG_TRANSIT' : base.absorptionModel,
        residualModel: mask & 4 ? 'PROPORTIONAL_COMBINED' : base.residualModel,
        subpopModel: mask & 8 ? 'MIXTURE_PM' : base.subpopModel,
      });
      expect(current.baseOfv).toBe(initial.ofv);
      // Subtract unrounded scores, allowing a 0.1 display discrepancy.
      expect(Math.abs(current.deltaOfvVsBase - (current.ofv - initial.ofv))).toBeLessThan(0.10001);
      if (mask === 15) {
        expect(current.ofv).toBe(1063.8);
        expect(current.deltaOfvVsBase).toBe(-4051.4);
      }
    }
    expect(evaluatePopPkGofDiagnostics(base)).toEqual(initial);
  });

  it('shows the computed fixed reference even when a lesson opens with another model', () => {
    const text = renderText(PopPkGofDiagnosticsSimulator, { ...base, structuralModel: 'TWO_CMT' });
    expect(text).toContain(`基准 OFV ${evaluatePopPkGofDiagnostics(base).ofv}`);
  });
});
