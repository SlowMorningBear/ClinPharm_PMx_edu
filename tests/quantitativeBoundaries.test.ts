import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DdiCqtcLabSimulator } from '../web/src/components/simulators/DdiCqtcLabSimulator';
import { ScRhuph20Simulator } from '../web/src/components/simulators/ScRhuph20Simulator';
import { SimulatorPresetProvider, type SimulatorPresetParams } from '../web/src/components/simulators/SimulatorPresetContext';
import { evaluateCqtcWaiver, evaluateIchM12Ddi, evaluateScRhuph20Bridge } from '../web/src/engine/pkpdEngine';

function renderText(component: ComponentType, params: SimulatorPresetParams) {
  return renderToStaticMarkup(
    createElement(SimulatorPresetProvider, { params, children: createElement(component) })
  ).replace(/<[^>]+>/g, '');
}

describe('Display precision at simulator decision thresholds', () => {
  it.each([
    { scDose_mg: 540, scBioavailability: 0.78, pkCvPct: 61, index: 0, expected: 0.79996 },
    { scDose_mg: 480, scBioavailability: 0.75, pkCvPct: 28, index: 1, expected: 0.79999 },
  ])('keeps SC endpoint $index below 0.80 on the card and chart', ({ index, expected, ...params }) => {
    const input = { ...params, ivRefDose_mg: 480, sampleSizePerArm: 200 };
    const result = evaluateScRhuph20Bridge(input);
    expect(result.passesCoPrimaryNi).toBe(false);
    expect(result.metrics[index].lower90).toBe(expected);
    expect([result.cavgLower90, result.ctroughLower90][index]).toBe(expected);
    expect(renderText(ScRhuph20Simulator, input)).toContain(`90% CI 下限 = ${expected}`);
  });

  it('keeps the upper bound below 10 ms on both the HCES card and curve', () => {
    const input = {
      intercept_ms: 0.8, slope_msPerNgMl: 0.0025, seIntercept_ms: 1.1, seSlope_msPerNgMl: 0.0021,
      covInterceptSlope: -0.0005, therapeuticCmax_ngMl: 600, supratherapeuticMultiplier: 2.6,
      hasNegativeS7bDoubleNegative: true,
    };
    const result = evaluateCqtcWaiver(input);
    expect(result.highExposureStatus).toBe('BELOW_10_MS');
    expect(result.upper90AtSupra_ms).toBe(9.9999);
    expect(result.curve.find(pt => pt.conc_ngMl === 600)?.upper90_ms).toBe(result.upper90AtTherapeutic_ms);
    expect(result.curve.find(pt => pt.conc_ngMl === 1560)?.upper90_ms).toBe(result.upper90AtSupra_ms);
    const text = renderText(DdiCqtcLabSimulator, input);
    expect(text).toContain('9.9999 ms');
    expect(text).toContain('低于 10 ms 红线');
  });

  it('treats equality as reaching the 10 ms cutoff', () => {
    const input = {
      intercept_ms: 10, slope_msPerNgMl: 0, seIntercept_ms: 0, seSlope_msPerNgMl: 0,
      covInterceptSlope: 0, therapeuticCmax_ngMl: 600, supratherapeuticMultiplier: 2,
      hasNegativeS7bDoubleNegative: true,
    };
    expect(evaluateCqtcWaiver(input)).toMatchObject({
      upper90AtSupra_ms: 10, upper90AtTherapeutic_ms: 10, highExposureStatus: 'AT_OR_ABOVE_10_MS',
    });
    expect(renderText(DdiCqtcLabSimulator, input)).toContain('10 ms达到或超过 10 ms');
  });

  it('distinguishes systemic R1 just below 1.02 from an inclusive cutoff', () => {
    const input = {
      tab: 'ddi', fmCyp3a4: 0.58, inhibitorEfficiency: 0.86, imaxU_uM: 0.1, kiU_uM: 5.05,
      dose_mg: 200, mw_gMol: 500,
    };
    expect(evaluateIchM12Ddi(input)).toMatchObject({ objectAucr: 1.995, r1Systemic: 1.0198, r1SystemicTriggersEvaluation: false });
    expect(renderText(DdiCqtcLabSimulator, input)).toContain('1.0198');
    expect(evaluateIchM12Ddi({ ...input, kiU_uM: 5 })).toMatchObject({
      r1Systemic: 1.02, r1SystemicTriggersEvaluation: true,
    });
  });
});
