import { cloneElement, createElement, type FC, type ReactElement } from 'react';
import katex from 'katex';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { LanguageContext } from '../web/src/i18n';
import type { PlotMathProps } from '../web/src/components/PlotMath';
import { AdaImpactSimulator } from '../web/src/components/simulators/AdaImpactSimulator';
import { AdcMultiAnalyteSimulator } from '../web/src/components/simulators/AdcMultiAnalyteSimulator';
import { AlphaTatRecoilSimulator } from '../web/src/components/simulators/AlphaTatRecoilSimulator';
import { CartCkSimulator } from '../web/src/components/simulators/CartCkSimulator';
import { CnsAriaScSimulator } from '../web/src/components/simulators/CnsAriaScSimulator';
import { DdiCqtcLabSimulator } from '../web/src/components/simulators/DdiCqtcLabSimulator';
import { FoodFormulationSimulator } from '../web/src/components/simulators/FoodFormulationSimulator';
import { MabRegimenBridgeSimulator } from '../web/src/components/simulators/MabRegimenBridgeSimulator';
import { OptimusErSimulator } from '../web/src/components/simulators/OptimusErSimulator';
import { OrganImpairmentSimulator } from '../web/src/components/simulators/OrganImpairmentSimulator';
import { PediatricBridgeSimulator } from '../web/src/components/simulators/PediatricBridgeSimulator';
import { ProtacDegraderSimulator } from '../web/src/components/simulators/ProtacDegraderSimulator';
import { RltDosimetrySimulator } from '../web/src/components/simulators/RltDosimetrySimulator';
import { ScRhuph20Simulator } from '../web/src/components/simulators/ScRhuph20Simulator';
import { SimulatorPresetProvider, type SimulatorPresetParams } from '../web/src/components/simulators/SimulatorPresetContext';
import { SirnaPkPdSimulator } from '../web/src/components/simulators/SirnaPkPdSimulator';
import { TceMabelSudSimulator } from '../web/src/components/simulators/TceMabelSudSimulator';
import {
  simulateAdcMultiAnalyte, evaluateCqtcWaiver, simulateProtacDegrader, simulateTceStepUpDosing,
  simulateCnsAriaScBridge, simulateMabRegimenBridge, simulateSirnaPkPd, simulateRltDosimetry,
  simulateCartCellularKinetics, simulateAlphaTatRecoil,
} from '../web/src/engine/pkpdEngine';

// Provide a viewport in SSR so the real axes, markers and paths are rendered.
vi.mock('recharts', async importOriginal => ({
  ...await importOriginal<typeof import('recharts')>(),
  ResponsiveContainer: ({ children }: { children: ReactElement<{ width: number; height: number }> }) =>
    cloneElement(children, { width: 720, height: 300 }),
}));

// Inspect the live example separately from the existing chart legends and KPI cards.
vi.mock('../web/src/components/PlotMath', () => ({
  PlotMath: ({ example, scope, rows }: PlotMathProps) => {
    for (const { latex } of rows) katex.renderToString(latex, { throwOnError: true, strict: 'ignore' });
    return createElement('div', {}, createElement('output', { 'data-example': true }, example), scope, rows.map(r => r.note));
  },
}));

function render(component: FC, params: SimulatorPresetParams, value: 'zh' | 'en' = 'en') {
  const simulator = createElement(SimulatorPresetProvider, { params, children: createElement(component) });
  return renderToStaticMarkup(createElement(LanguageContext.Provider, { value }, simulator));
}

function checkExample(component: FC, params: SimulatorPresetParams, expected: number[]) {
  for (const value of ['zh', 'en'] as const) {
    const html = render(component, params, value);
    if (value === 'en') expect(html).not.toMatch(/[\p{Script=Han}，。]/u);
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
    const example = html.match(/<output data-example="true">([^<]*)<\/output>/)?.[1];
    expect(example).toBeDefined();
    expect(example?.match(/\d+(?:\.\d+)?/g)?.map(Number)).toEqual(expect.arrayContaining(expected));
  }
}

it('integrates intact ADC, deconjugated antibody and released payload through the third cycle', () => {
  const params = { dose_mgKg: 4, dar: 4, ddiAucFactor: 2, renalFactor: 0.75, linkerDeconjRate_perDay: 0.04 };
  // Propagate the masses in mg using a midpoint integrator independent of the analytical dose sum.
  const dt = 1 / 2048;
  const result = simulateAdcMultiAnalyte(params);
  const point = result.series.find(p => p.day === 42.5)!;
  let adc = 0, antibody = 0, payload = 0, auc = 0, peak = 0;
  const disappearance = 0.42 / 3.2 + 0.04;
  const release = 4 * (493 / 150000) * (0.04 + 0.35 * 0.42 / 3.2);
  const loss = 280 * 0.75 / (2 * 45);
  for (let i = 0; i < 63 / dt; i++) {
    if (i % (21 / dt) === 0) adc += 280;
    peak = Math.max(peak, adc / 3.2);
    const a = adc * (1 - disappearance * dt / 2);
    const b = antibody + dt / 2 * (0.04 * adc - 0.25 * antibody / 3.2);
    const p = payload + dt / 2 * (release * adc - loss * payload);
    if (i >= 42 / dt) auc += p * 1000 / 45 * dt;
    adc -= dt * disappearance * a;
    antibody += dt * (0.04 * a - 0.25 * b / 3.2);
    payload += dt * (release * a - loss * p);
    if ((i + 1) * dt === 42.5) {
      expect(point.adc_ugMl).toBeCloseTo(adc / 3.2, 2);
      expect(point.totalAb_ugMl).toBeCloseTo((adc + antibody) / 3.2, 2);
      expect(point.payload_ngMl).toBeCloseTo(payload * 1000 / 45, 3);
    }
  }
  expect(result.payloadAucCycle3_ngDayMl).toBeCloseTo(auc, 2);
  expect(result.neutropeniaG3Pct).toBeCloseTo(100 / (1 + Math.exp(2.6 - 0.042 * auc)), 1);
  expect(result.ildAnyGradePct).toBeCloseTo(100 / (1 + Math.exp(2.9 - 0.011 * peak - 0.018 * auc)), 1);
  checkExample(AdcMultiAnalyteSimulator, params, [42.5, point.adc_ugMl, point.totalAb_ugMl, point.payload_ngMl]);
});

it('uses the first eight IV doses through day 112 and a separate steady-state plaque endpoint', () => {
  // CL = 0.5 and D = 420 give exactly 60 µg/mL on average.
  const params = { route: 'IV_Q2W', dose_mg: 420, cl_Lday: 0.5 };
  let c = 0;
  for (let i = 0; i < 8; i++) c = (c + 420 / 5.5) * Math.exp(-14 / 11);
  const plaque = 100 * (1 - 0.85 / (1 + (65 / 60) ** 1.3)) ** (112 / 540);
  checkExample(CnsAriaScSimulator, params, [60, 112, Number(c.toFixed(1)), Number(plaque.toFixed(1))]);
});

it('combines physical and renal survival fractions independently of activity and cycles', () => {
  // At 48 h the normal and impaired biological components have undergone two and one half-lives.
  const params = { tHalfPhys_hr: 48, tHalfBiolNormal_hr: 24, renalFraction: 1, clcr_mLMin: 50 };
  for (const cycles of [2, 6]) {
    checkExample(RltDosimetrySimulator, { ...params, cycles }, [48, 12.5, 25]);
  }
});

it('converts the oral dose to a 250 mL gut concentration in the DDI tab', () => {
  // 100 mg at 400 g/mol gives 250 µmol and a concentration of 1000 µM.
  checkExample(DdiCqtcLabSimulator, { tab: 'ddi', dose_mg: 100, mw_gMol: 400, kiU_uM: 10 }, [1000, 101]);
});

it('uses both covariance terms in the C-QTc band and reports the same upper limit in its example', () => {
  // Independent standard normals X,Y give coefficient errors 0.75X and 0.002Y-0.0015X.
  // At 500 ng/mL the intercept error cancels, leaving just Y.
  const params = { tab: 'cqtc', intercept_ms: 1, slope_msPerNgMl: 0.006, seIntercept_ms: 0.75,
    seSlope_msPerNgMl: 0.0025, covInterceptSlope: -0.001125, therapeuticCmax_ngMl: 250,
    supratherapeuticMultiplier: 2, hasNegativeS7bDoubleNegative: false };
  const point = evaluateCqtcWaiver(params).curve.find(p => p.conc_ngMl === 500)!;
  expect(point.meanDdQtc_ms).toBe(4);
  expect(point.lower90_ms).toBeCloseTo(4 - 1.644854, 2);
  expect(point.upper90_ms).toBeCloseTo(4 + 1.644854, 2);
  checkExample(DdiCqtcLabSimulator, params, [500, 4, point.upper90_ms]);
});

it('uses separate trough multipliers for the SC/IV ratio and log standard error', () => {
  const params = { scDose_mg: 960, scBioavailability: 0.5, ivRefDose_mg: 480, sampleSizePerArm: 200, pkCvPct: 50 };
  const width = 1.644854 * Math.sqrt(Math.log(1.25)) / 10;
  checkExample(ScRhuph20Simulator, params, [1, 1.12, Number(Math.exp(-width).toFixed(3)),
    Number((1.12 * Math.exp(-1.08 * width)).toFixed(3))]);
});

it('couples the PROTAC hook signal to saturable degradation across all seven oral doses', () => {
  const params = { dose_mg: 100, foodMultiplier: 1.5, targetResynthHalfLife_hr: 36,
    kdTarget_nM: 10, kdE3_nM: 250, cooperativityAlpha: 1 };
  const result = simulateProtacDegrader(params);
  const end = result.series[168];
  checkExample(ProtacDegraderSimulator, params, [168, end.conc_nM, end.ternaryDrivePct, end.targetRemainingPct]);
  const changed = simulateProtacDegrader({ ...params, cooperativityAlpha: 12 });
  for (const hour of [1, 24, 148, 168]) {
    let c = 0;
    for (let age = hour; age >= 0 && age > hour - 168; age -= 24) {
      c += (2 ** (-age / 12) - Math.exp(-0.6 * age)) * (0.5e6 / 750) / (1 - Math.LN2 / 7.2);
    }
    const p = result.series[hour];
    expect(p.conc_nM).toBeCloseTo(c, 1);
    const inverseSignal = (260 + c + 2500 / c) / 250;
    expect(p.ternaryDrivePct).toBeCloseTo(100 / (1 + inverseSignal), 1);
    expect(changed.series[hour].ternaryDrivePct).toBeCloseTo(100 / (1 + inverseSignal / 12), 1);
    expect(changed.series[hour].targetRemainingPct).toBeLessThan(p.targetRemainingPct);
  }
});

it('compares both IL-6 curves with a fine-step solution of the response pool before the second dose', () => {
  const params = { targetDose_mg: 10, step1Dose_mg: 1, step2Dose_mg: 4, step2Day: 3, targetDay: 8, halfLife_days: 5 };
  const result = simulateTceStepUpDosing(params);
  checkExample(TceMabelSudSimulator, { ...params, tab: 'sud' }, [result.peakIl6Direct_pgMl, result.peakIl6Sud_pgMl]);
  const point = result.series.find(p => p.day === 0.2)!;
  // Hold stimulus constant within each tiny interval and use exponential relaxation.
  function il6(dose: number) {
    const dt = 1e-5;
    let pool = 1, excess = 0;
    for (let i = 0; i < 20000; i++) {
      const c = dose / 0.675 * 2 ** (-(i + 0.5) * dt / 5);
      const h = 1 / (1 + (1.8 / c) ** 1.4);
      const loss = 0.08 + 2.4 * h;
      const next = 0.08 / loss + (pool - 0.08 / loss) * Math.exp(-loss * dt);
      const rate = 6 * Math.LN2;
      excess += (4200 * h * (pool + next) / (2 * rate) - excess) * -Math.expm1(-rate * dt);
      pool = next;
    }
    return 5 + excess;
  }
  expect(Math.abs(point.il6Direct_pgMl - il6(10))).toBeLessThan(0.1);
  expect(Math.abs(point.il6Sud_pgMl - il6(1))).toBeLessThan(0.1);
});

it('relates the equilibrium trimer peak to both affinities independently of the MABEL marker', () => {
  checkExample(TceMabelSudSimulator, { kdTumor_nM: 0.4, kdCd3_nM: 40, mabelConc_nM: 0.05 }, [4, 0.05]);
});

it('places the selected daily dose at half efficacy and accounts for the local toxicity increment', () => {
  // At the absorption midpoint, AUC is 40. The log odds of severe toxicity are -2.6 + 0.88 + 0.24.
  checkExample(OptimusErSimulator, { selectedDose_mg: 120, d50Abs_mg: 120, aucMax_ugHrMl: 80,
    ec50Eff_ugHrMl: 40, emaxOrrPct: 50, giToxSlopePer100mg: 0.2 },
    [120, 40, 25, Number((100 / (1 + Math.exp(1.48))).toFixed(1))]);
});

it('computes both day 168 concentrations without a final bolus when the peripheral compartment is disconnected', () => {
  const params = { refDose_mg: 200, testDose_mg: 400, refInterval_days: 21, testInterval_days: 42,
    bodyWeight_kg: 75, q_Lday: 0, v1Ref_L: 4, clRef_Lday: 0.2 };
  let a = 0, b = 0;
  for (let day = 0; day < 168; day++) {
    a = (a + (day % 21 ? 0 : 50)) * Math.exp(-0.05);
    b = (b + (day % 42 ? 0 : 100)) * Math.exp(-0.05);
  }
  checkExample(MabRegimenBridgeSimulator, params, [168, Number(a.toFixed(2)), Number(b.toFixed(2))]);
});

it('convolves a single RISC load with LDL turnover up to the day 360 maintenance dose', () => {
  const params = { dose_mg: 142, hepaticUptakeFactor: 0.8, maintenanceInterval_days: 360, includeMonth3Booster: false };
  // The second pulse occurs at the endpoint, before any LDL response to that dose.
  const k = Math.LN2 / 7;
  let reduction = 0;
  for (let i = 0; i < 36000; i++) {
    const t = (i + 0.5) / 100;
    const load = 40 * 2 ** (-t / 95);
    reduction += k * Math.exp(-k * (360 - t)) * 58 * load / (14 + load) / 100;
  }
  checkExample(SirnaPkPdSimulator, params, [250, 360, Number(reduction.toFixed(1))]);
});

it('splits the peak copy count on the correct day for inadequate lymphodepletion', () => {
  const peak = 18 * 1.3 * Math.exp(0.42 * 12);
  checkExample(CartCkSimulator, { infusedDose_millions: 100, baselineTumorBurden: 1,
    lymphodepletionAdequate: false }, [12, Math.round(0.92 * peak), Math.round(0.08 * peak)]);
});

it('uses all three weight tiers, including the four-week interval below 30 kg', () => {
  const params = { tier1Dose_mg: 300, tier2Dose_mg: 200, tier3Dose_mg: 300, allometricExponent: 0.75 };
  const ref = 192 / 1.96;
  checkExample(PediatricBridgeSimulator, params,
    [ref / 2 * (75 / 20) ** 0.75, ref * 2 / 3 * (75 / 45) ** 0.75, ref].map(x => Number(x.toFixed(1))));
});

it('recovers a geometric series of 26 prior doses without clearance acceleration or neutralization', () => {
  const trough = 19.5 * (1 - Math.exp(-0.7 * 26)) / Math.expm1(0.7);
  checkExample(AdaImpactSimulator, { adaClMultiplier: 1, isNeutralizing: false },
    [52, Number(trough.toFixed(2)), Number((62 / (1 + 6 / trough)).toFixed(1))]);
});

it('scales only the unbound bar by the change in protein binding', () => {
  // With equal renal and hepatic fractions the retained clearance is (0.22 + 0.88)/2.
  checkExample(OrganImpairmentSimulator, { feRenal: 0.5, fuNormal: 0.05, fuImpaired: 0.1 }, [0.91, 1.82]);
});

it('adds redistributed daughter dose before RBE weighting', () => {
  checkExample(AlphaTatRecoilSimulator, { activityPerCycle_MBq: 5, cycles: 4, rbeFactor: 4,
    recoilKidneyRedistPct: 50 }, [20, 3.6, 14.4]);
});

it('uses the high-fat multiplier independently of the low-fat meal', () => {
  checkExample(FoodFormulationSimulator, { tabletFrelVsFfp: 1.25, lowFatFoodFactor: 3, highFatFoodFactor: 2 },
    [1.25, 2, 2.5]);
});

it('rejects impossible covariance and accepts perfect anticorrelation without a false confidence band', () => {
  const p = { intercept_ms: 1, slope_msPerNgMl: 0.003, seIntercept_ms: 1.2,
    seSlope_msPerNgMl: 0.001, covInterceptSlope: -0.0012, therapeuticCmax_ngMl: 600,
    supratherapeuticMultiplier: 2, hasNegativeS7bDoubleNegative: true };
  expect(evaluateCqtcWaiver(p).upper90AtSupra_ms).toBe(4.6);
  for (const q of [-0.00121, 0.00121]) {
    const invalid = { ...p, covInterceptSlope: q };
    expect(() => evaluateCqtcWaiver(invalid)).toThrow(RangeError);
    for (const lang of ['zh', 'en'] as const) {
      const html = render(DdiCqtcLabSimulator, invalid, lang);
      expect(html).toContain(lang === 'zh' ? '协方差无效' : 'Invalid covariance');
      expect(html).not.toContain('data-example');
      expect(html).not.toContain('recharts-area-curve');
    }
  }
});

it('preserves both sides of a bolus only in the arm that receives it', () => {
  const mab = simulateMabRegimenBridge({
    bodyWeight_kg: 75, q_Lday: 0, v1Ref_L: 4, v2Ref_L: 3, clRef_Lday: 4 * Math.LN2 / 21,
    refInterval_days: 21, refDose_mg: 200, testInterval_days: 42, testDose_mg: 400,
  });
  expect(mab.series[21]).toMatchObject({
    preDose: { refConc_ugMl: 25, testConc_ugMl: 50 }, refConc_ugMl: 75, testConc_ugMl: 50,
  });
  expect(mab.series[42]).toMatchObject({
    preDose: { refConc_ugMl: 37.5, testConc_ugMl: 25 }, refConc_ugMl: 87.5, testConc_ugMl: 125,
  });
  expect(mab.series[168].preDose).toBeUndefined();

  const p = { dose_mg: 550, cl_Lday: 5.5 * Math.LN2 / 14, scBioavailability: 0.5, apoeGenotype: 'HETEROZYGOTE' } as const;
  const iv = simulateCnsAriaScBridge({ ...p, route: 'IV_Q2W' });
  expect(iv.series[14]).toMatchObject({ preDose: { conc_ugMl: 50 }, conc_ugMl: 150 });
  expect(iv.series[112].preDose).toBeUndefined();
  expect(simulateCnsAriaScBridge({ ...p, route: 'SC_QW' }).series.every(x => !x.preDose)).toBe(true);
});

it('preserves continuous payload release and LDL turnover across discrete inputs', () => {
  const adc = simulateAdcMultiAnalyte({ dose_mgKg: 4, dar: 4, ddiAucFactor: 1, renalFactor: 1, linkerDeconjRate_perDay: 0.04 });
  const second = adc.series.find(p => p.day === 21)!;
  expect(second.preDose?.adc_ugMl).toBeCloseTo(87.5 * Math.exp(-21 * 0.17125), 2);
  expect(second.totalAb_ugMl - second.preDose!.totalAb_ugMl).toBeCloseTo(87.5, 2);
  expect(second.preDose).not.toHaveProperty('payload_ngMl');

  const sirna = simulateSirnaPkPd({ dose_mg: 284, includeMonth3Booster: true,
    maintenanceInterval_days: 180, hepaticUptakeFactor: 1, plasmaHalfLife_hr: 9 });
  const booster = sirna.series.find(p => p.day === 90)!;
  expect(booster.preDose?.hepaticRiscPct).toBeCloseTo(100 * 2 ** (-90 / 95), 1);
  expect(booster.preDose?.plasmaConc_ngMl).toBe(0);
  expect(booster.plasmaConc_ngMl).toBe(500);
  expect(booster.preDose).not.toHaveProperty('ldlChangePct');
});

it('scales kidney, marrow and salivary doses by different fractions of residence time', () => {
  // Equal physical and biological half-lives, half the biological clearance: residence ratio 4/3.
  const r = simulateRltDosimetry({ tHalfPhys_hr: 48, tHalfBiolNormal_hr: 48, renalFraction: 1,
    clcr_mLMin: 50, activityPerCycle_GBq: 6, cycles: 4 });
  expect(r.kidneyTotalDose_Gy).toBeCloseTo(32 * 0.43, 2);
  expect(r.redMarrowTotalDose_Gy).toBeCloseTo((24 + 8 * 0.35) * 0.035, 2);
  expect(r.salivaryTotalDose_Gy).toBeCloseTo((24 + 8 * 0.15) * 0.63, 2);
});

it('uses proportional dose spacing and places a selected dose between grid points', () => {
  const html = render(OptimusErSimulator, { selectedDose_mg: 260 });
  const points = Array.from(html.matchAll(/<circle[^>]*\bcx="([^"]+)"/g), m => Number(m[1]));
  const marker = Number(html.match(/<line x="260"[^>]*\bx1="([^"]+)"/)?.[1]);
  // 60, 120, 180, 240, 360 mg are the first five grid points.
  expect(points[4] - points[3]).toBeCloseTo(2 * (points[1] - points[0]), 6);
  expect(marker).toBeCloseTo(points[3] + (points[4] - points[3]) / 6, 6);
});

it.each([
  [AdcMultiAnalyteSimulator, 2], [CnsAriaScSimulator, 7],
  [MabRegimenBridgeSimulator, 7], [SirnaPkPdSimulator, 2],
] as const)('draws same-time rather than anticipatory jumps for %s', (component, jumps) => {
  const html = render(component, {});
  const d = html.match(/<path[^>]*recharts-(?:line|area)-curve[^>]* d="([^"]+)"/)?.[1] ?? '';
  const points = Array.from(d.matchAll(/[ML]([\d.]+),([\d.]+)/g), m => [Number(m[1]), Number(m[2])]);
  expect(points.filter(([x, y], i) => i > 0 && x === points[i - 1][0] && y < points[i - 1][1])).toHaveLength(jumps);
});

it('keeps comparison lines visible when all modeled values are smaller', () => {
  expect(render(TceMabelSudSimulator, { tab: 'sud', targetDose_mg: 5 })).toContain('Reference 500 pg/mL');
  expect(render(AlphaTatRecoilSimulator, { activityPerCycle_MBq: 3, cycles: 2, rbeFactor: 1 })).toContain('Renal 23');
  expect(render(OrganImpairmentSimulator, { fuImpaired: 0.02, fuNormal: 0.2, safetyCeilingMultiplier: 3 })).toContain('Unbound upper limit');
});

it('converts illustrative risk scores to percentages and limits intervention effects to the stated endpoint', () => {
  const oddsPct = (logOdds: number) => 100 * Math.exp(logOdds) / (1 + Math.exp(logOdds));
  const cart = { infusedDose_millions: 100, baselineTumorBurden: 1, lymphodepletionAdequate: true };
  const peak = 23.4 * Math.exp(7.2);
  const base = simulateCartCellularKinetics({ ...cart, tocilizumabGiven: false });
  const treated = simulateCartCellularKinetics({ ...cart, tocilizumabGiven: true });
  expect(base.crProbabilityPct).toBe(treated.crProbabilityPct);
  expect(base.severeCrsRiskPct).toBeCloseTo(oddsPct(2.4 * Math.log10(peak / 10 ** 4.55)), 1);
  expect(treated.severeCrsRiskPct).toBeCloseTo(oddsPct(2.4 * Math.log10(peak / 10 ** 4.55) - 0.9), 1);
  const cns = { dose_mg: 550, cl_Lday: 5.5 * Math.LN2 / 14, scBioavailability: 0.5, route: 'IV_Q2W' } as const;
  const carrier = simulateCnsAriaScBridge({ ...cns, apoeGenotype: 'HOMOZYGOTE' });
  const nonCarrier = simulateCnsAriaScBridge({ ...cns, apoeGenotype: 'NON_CARRIER' });
  expect(carrier.series).toEqual(nonCarrier.series);
  expect(carrier.ariaEProbabilityPct).toBeCloseTo(oddsPct(-3.35 + 0.0068 * 200 + 1.75), 1);
  expect(nonCarrier.ariaEProbabilityPct).toBeCloseTo(oddsPct(-3.35 + 0.0068 * 200 - 0.45), 1);
  const alpha = { activityPerCycle_MBq: 10, cycles: 5, recoilKidneyRedistPct: 50 };
  expect(simulateAlphaTatRecoil({ ...alpha, rbeFactor: 1 }).severeXerostomiaRiskPct).toBeCloseTo(oddsPct(-0.96), 1);
  expect(simulateAlphaTatRecoil({ ...alpha, rbeFactor: 5 }).severeXerostomiaRiskPct).toBe(98);
});
