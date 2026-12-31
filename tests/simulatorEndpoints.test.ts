import { createElement, type FC } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import c08 from '../library/cases/C08-sirna-pkpd-decoupling.json';
import c09 from '../library/cases/C09-cart-aav-cgt-clinpharm.json';
import c42 from '../library/cases/C42-autoimmune-cd19-cart-sle-reset.json';
import c44 from '../library/cases/C44-invivo-crispr-lnp-knockdown.json';
import c99 from '../library/cases/C99-fih-galnac-sirna-liver-risc-scaling.json';
import c101 from '../library/cases/C101-fih-aav-gene-therapy-first-in-patient-nab.json';
import c102 from '../library/cases/C102-fih-cart-tcrt-empirical-cell-dose-ld.json';
import { presetSchemas } from '../library/schema/presetParameters';
import { simulateCartCellularKinetics, simulateSirnaPkPd } from '../web/src/engine/pkpdEngine';
import { AdcMultiAnalyteSimulator, ADC_DDI_EXAMPLE } from '../web/src/components/simulators/AdcMultiAnalyteSimulator';
import { SirnaPkPdSimulator } from '../web/src/components/simulators/SirnaPkPdSimulator';
import { TceMabelSudSimulator } from '../web/src/components/simulators/TceMabelSudSimulator';
import { SimulatorPresetProvider, type SimulatorPresetParams } from '../web/src/components/simulators/SimulatorPresetContext';

function render(component: FC, params: SimulatorPresetParams) {
  return renderToStaticMarkup(createElement(SimulatorPresetProvider, { params, children: createElement(component) }));
}

// The chart already sampled day 90 before the summary advanced to day 90.25.
// Pin those original chart totals as well as requiring the two views to agree.
it.each([
  [c09, 2085], [c42, 849], [c101, 1530], [c102, 1550],
] as const)('reports the final sampled day for case %#', (lesson, reference) => {
  const result = simulateCartCellularKinetics(lesson.act3Quantitative.simulatorPreset.params);
  const last = result.series.at(-1)!;
  expect(last.day).toBe(90);
  expect(last.totalCarT_copiesUg).toBe(reference);
  expect(result.day90Persistence_copiesUg).toBe(last.totalCarT_copiesUg);
});

it.each([c08, c44, c99])('$id reports the configured half-life and the actual averaging window', lesson => {
  const params = lesson.act3Quantitative.simulatorPreset.params;
  const html = render(SirnaPkPdSimulator, params);
  expect(html).toContain('模型半衰期 ' + params.plasmaHalfLife_hr + ' 小时');
  expect(html).toContain('第 30 至 360 天');
  expect(html).not.toMatch(/清零|半年谷值|ORION/);
  // A positive exponential tail can display as zero after rounding (C44).
  const day3 = simulateSirnaPkPd(params).series.find(point => point.day === 3)!;
  const concentration = 500 * (params.dose_mg / 284) * 2 ** (-72 / params.plasmaHalfLife_hr);
  expect(concentration).toBeGreaterThan(0);
  expect(day3.plasmaConc_ngMl).toBe(Number(concentration.toFixed(1)));
});

it('the DDI shortcut matches the input grid, the displayed button and the numeric entry', () => {
  const params = presetSchemas.adc_multianalyte.parse(ADC_DDI_EXAMPLE);
  const html = render(AdcMultiAnalyteSimulator, params);
  expect(params.ddiAucFactor).toBe(1.2);
  expect(html).toContain('DDI 倍数 1.20×');
  const numeric = html.match(/<input[^>]*type="number"[^>]*DDI[^>]*>/)?.[0];
  expect(numeric).toContain('aria-invalid="false"');
  expect(numeric).toContain('value="1.2"');
});

it('the peak comparison states the time window, reference and interpretation of both signs', () => {
  const html = render(TceMabelSudSimulator, { tab: 'sud' });
  expect(html).toContain('比较 21 天内的 IL-6 峰值');
  expect(html).toContain('以起始即用全剂量时的峰值为基准');
  expect(html).toContain('降幅为正表示阶梯给药时峰值较低，为负表示较高');
  expect(html).toContain('该比较无法预测临床 CRS 风险');
  expect(html).not.toMatch(/调小 Step 1|可大幅削平|高发 Grade|Day 21 稳态/);
});
