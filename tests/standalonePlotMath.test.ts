import { createElement, type FC } from 'react';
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
import { simulateAdcMultiAnalyte, evaluateCqtcWaiver, simulateProtacDegrader, simulateTceStepUpDosing } from '../web/src/engine/pkpdEngine';

// Inspect the live example separately from the existing chart legends and KPI cards.
vi.mock('../web/src/components/PlotMath', () => ({
  PlotMath: ({ example }: PlotMathProps) => createElement('output', { 'data-example': true }, example),
}));

function checkExample(component: FC, params: SimulatorPresetParams, expected: number[]) {
  for (const value of ['zh', 'en'] as const) {
    const simulator = createElement(SimulatorPresetProvider, { params, children: createElement(component) });
    const html = renderToStaticMarkup(createElement(LanguageContext.Provider, { value }, simulator));
    const example = html.match(/<output data-example="true">([^<]*)<\/output>/)?.[1];
    expect(example).toBeDefined();
    expect(example?.match(/\d+(?:\.\d+)?/g)?.map(Number)).toEqual(expect.arrayContaining(expected));
  }
}

it('integrates intact ADC, deconjugated antibody and released payload through half a day after dose three', () => {
  const params = { dose_mgKg: 4, dar: 4, ddiAucFactor: 2, renalFactor: 0.75, linkerDeconjRate_perDay: 0.04 };
  // Propagate the masses in mg using a midpoint integrator independent of the analytical dose sum.
  const dt = 1 / 2048;
  let adc = 0, antibody = 0, payload = 0;
  const disappearance = 0.42 / 3.2 + 0.04;
  const release = 4 * (493 / 150000) * (0.04 + 0.35 * 0.42 / 3.2);
  const loss = 280 * 0.75 / (2 * 45);
  for (let i = 0; i < 42.5 / dt; i++) {
    if (i % (21 / dt) === 0) adc += 280;
    const a = adc * (1 - disappearance * dt / 2);
    const b = antibody + dt / 2 * (0.04 * adc - 0.25 * antibody / 3.2);
    const p = payload + dt / 2 * (release * adc - loss * payload);
    adc -= dt * disappearance * a;
    antibody += dt * (0.04 * a - 0.25 * b / 3.2);
    payload += dt * (release * a - loss * p);
  }
  const point = simulateAdcMultiAnalyte(params).series.find(p => p.day === 42.5)!;
  expect(point.adc_ugMl).toBeCloseTo(adc / 3.2, 2);
  expect(point.totalAb_ugMl).toBeCloseTo((adc + antibody) / 3.2, 2);
  expect(point.payload_ngMl).toBeCloseTo(payload * 1000 / 45, 3);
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

it('normalizes the PROTAC hook signal at its theoretical maximum across all seven oral doses', () => {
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
    // Dividing the bell by its maximum at 50 nM gives 360/(260 + C + 2500/C).
    expect(p.ternaryDrivePct).toBeCloseTo(36000 / (260 + c + 2500 / c), 1);
    expect(changed.series[hour].targetRemainingPct).toBe(p.targetRemainingPct);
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
  checkExample(OrganImpairmentSimulator, { feRenal: 0.5, fuNormal: 0.05, fuImpaired: 0.1 }, [1.82, 3.64]);
});

it('adds redistributed daughter dose before RBE weighting', () => {
  checkExample(AlphaTatRecoilSimulator, { activityPerCycle_MBq: 5, cycles: 4, rbeFactor: 4,
    recoilKidneyRedistPct: 50 }, [20, 3.6, 14.4]);
});

it('uses the high-fat multiplier independently of the low-fat meal', () => {
  checkExample(FoodFormulationSimulator, { tabletFrelVsFfp: 1.25, lowFatFoodFactor: 3, highFatFoodFactor: 2 },
    [1.25, 2, 2.5]);
});
