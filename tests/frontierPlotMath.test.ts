import { createElement, type FC } from 'react';
import katex from 'katex';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { LanguageContext } from '../web/src/i18n';
import type { PlotMathProps } from '../web/src/components/PlotMath';
import { SimulatorPresetProvider, type SimulatorPresetParams } from '../web/src/components/simulators/SimulatorPresetContext';
import {
  JointBiomarkerSurvivalSimulator, LocalPbbmIvptSimulator, PbpkTdiAutoInductionSimulator, PopPkGofDiagnosticsSimulator,
} from '../web/src/components/simulators/AdvancedPmxSimulatorsPack';
import {
  McpModDoseFindingSimulator, NeonatalOntogenySimulator, PulmonaryOipPbbmSimulator, VaccinePersistenceSimulator,
} from '../web/src/components/simulators/FrontierPmxSimulatorsPack';
import {
  FihSadMadEscalationSimulator, FihSafetyMistSimulator, FihStartingDoseSimulator, HumanPkPredictionSimulator,
} from '../web/src/components/simulators/FihFrontierSimulatorsPack';
import {
  evaluatePopPkGofDiagnostics, simulateJointBiomarkerSurvival,
  simulateLocalPbbmIvptVbe, simulatePbpkTdiAutoInduction,
} from '../web/src/engine/pkpd/pmxMastery';
import {
  evaluateFihSafetyAndMist, evaluateFihStartingDose, evaluateMcpModDoseFinding,
  simulateFihSadMadEscalation, simulateHumanPkPrediction, simulateNeonatalOntogeny,
  simulatePulmonaryOipPbbm, simulateVaccinePersistence,
} from '../web/src/engine/pkpd/frontierAndFih';

it('reproduces both standardized residuals for the low-clearance subgroup after the lag', () => {
  const result = evaluatePopPkGofDiagnostics({
    structuralModel: 'TWO_CMT', absorptionModel: 'ALAG_TRANSIT',
    subpopModel: 'MIXTURE_PM', residualModel: 'PROPORTIONAL_COMBINED',
  });
  // Seed 20260901, Box–Muller draws 1 (subject effect) and 4 (third sample).
  const eta = -0.29522640496398 * 0.2, z = 0.15425211372816;
  const concentration = (m: number) => {
    const absorbed = (k: number) => Math.exp(-1.7 * k) * -Math.expm1(-1.7 * (1.4 - k)) / (1 - k / 1.4);
    return 240 * absorbed(0.38 * m ** 0.45) + 85 * absorbed(0.055 * m);
  };
  const individual = concentration(0.36 * Math.exp(eta)), population = concentration(0.36);
  const sd = Math.hypot(0.5, 0.12 * individual);
  // The positive lag baseline 0.25 rounds to 0.3 on the IPRED axis.
  const early = result.cwresVsTime.filter(p => p.time_hr === 0.5);
  expect(early).toHaveLength(40);
  expect(early.every(p => p.ipred === 0.3)).toBe(true);
  const sample = result.cwresVsTime[2];
  expect(sample.time_hr).toBe(2.5);
  expect(sample.ipred).toBeCloseTo(individual, 1);
  expect(sample.absIwres).toBeCloseTo(Math.abs(z), 2);
  expect(sample.cwres).toBeCloseTo((individual + z * sd - population) / Math.hypot(sd, 0.22 * population), 2);
});

it('applies distinct liver and gut induction and halves the excess one day after withdrawal', () => {
  const { series } = simulatePbpkTdiAutoInduction({
    inhibitorConc_uM: 1, kinact_perHr: 0, ki_uM: 1, emaxInduction: 2, ec50Ind_uM: 1,
    cyp3a4HalfLife_hr: 24, victimFmCyp3a4: 0.8, victimFgBaseline: 0.6,
  });
  const excess = (1 - 2 ** -14) / 2;
  const day15 = series.find(p => p.day === 15)!;
  expect(day15.hepaticCypPct).toBeCloseTo(100 * (1 + excess), 1);
  expect(day15.gutCypPct).toBeCloseTo(100 * (1 + 1.6 * excess), 1);
  expect(day15.victimAucr).toBeCloseTo(1 / (1 + 0.8 * excess) / (1 + 0.64 * excess), 2);
});

it('links each survival curve to its own biomarker trajectory', () => {
  const { series } = simulateJointBiomarkerSurvival({
    baselineMProtein_gL: 35, drugKillRate_perMo: 0.55, resistanceRate_perMo: 0.08,
    regrowthRate_perMo: 0.14, hazardAlphaLink: 0.032, landmarkMonth: 6,
  });
  const m = (t: number, k: number) => 35 * Math.exp(0.14 * t + k * Math.expm1(-0.08 * t) / 0.08);
  // Simpson quadrature, before either arm reaches the concentration cap.
  const survival = (k: number) => {
    let total = 0;
    for (let i = 0; i <= 120; i++) {
      const weight = i === 0 || i === 120 ? 1 : i % 2 === 0 ? 2 : 4;
      total += weight * Math.exp(0.032 * m(i / 10, k));
    }
    return 100 * Math.exp(-0.012 * total / 30);
  };
  const sample = series.find(p => p.month === 12)!;
  expect(sample.mProtein_gL).toBeCloseTo(m(12, 0.55), 1);
  expect(sample.jointOsPct).toBeCloseTo(survival(0.55), 1);
  expect(sample.controlOsPct).toBeCloseTo(survival(0.55 * 0.45), 1);
});

it('allows viscosity to shift both the peak and time scale independently of the AUC interval', () => {
  const input = { testViscosityRatio: 2, testSolubilityRatio: 1.2, stratumCorneumKp_cmHr: 0.002,
    ivptInterDonorCvPct: 32, nDonorsPerArm: 24 };
  const out = simulateLocalPbbmIvptVbe(input);
  const ref = 90 * 12 / 14 * Math.exp(1 - 12 / 14);
  const ratio = 2 ** -0.52 * 1.2 ** 0.85 * Math.exp(12 / 14 * (1 - 2 ** -0.2));
  expect(out.fluxCurve[4].rldFlux_ngCm2Hr).toBeCloseTo(ref, 1);
  expect(out.fluxCurve[4].testFlux_ngCm2Hr).toBeCloseTo(ref * ratio, 1);
  // The area of q(t,p) over all time is e × p. This gives mass/area, not dermal AUC.
  const massRatio = 2 ** -0.12 * 1.2 ** 0.85;
  expect(out.aucDermisGmr).toBeCloseTo(2 ** -0.26 * 1.2 ** 0.85, 3);
  expect(out.aucDermisGmr).not.toBeCloseTo(massRatio, 2);
  const larger = simulateLocalPbbmIvptVbe({ ...input, nDonorsPerArm: 48 });
  expect(larger.fluxCurve).toEqual(out.fluxCurve);
  expect(larger.aucCiHigh).toBeLessThan(out.aucCiHigh);
});

it('plots the strongest candidate alone when all four design contrasts miss the reference', () => {
  const result = evaluateMcpModDoseFinding({ trueShape: 'LINEAR', emaxEffect: 6, ed50_mg: 30,
    residualSd: 35, nPerArm: 25, targetDelta: 6 });
  // Linear means at the five arms are 0, 0.2, 0.6, 2 and 6 points.
  const centeredNorm = Math.sqrt(0.04 + 0.36 + 4 + 36 - 8.8 ** 2 / 5);
  expect(result.candidateStats[3].tStat).toBeCloseTo(centeredNorm / 7, 2);
  expect(result.reachesReference).toBe(false);
  expect(result.doseCurve[50]).toMatchObject({ dose_mg: 100, trueResponse: 2, modelAvgPred: 2 });
});

it('combines maturation fractions before rounding and applies body size only to clearance', () => {
  const input = { postmenstrualAge_wk: 40, bodyWeight_kg: 3, fractionRenal: 0.8,
    proposedDose_mgKg: 15, dosingInterval_hr: 12 };
  const out = simulateNeonatalOntogeny(input);
  const r = 100 / (1 + (47.7 / 40) ** 3.4);
  const h = 8 + 92 / (1 + (20.5 / 16) ** 2.6);
  const point = out.maturationCurve.find(p => p.pma_wk === 40)!;
  expect(point.renalMatPct).toBeCloseTo(r, 1);
  expect(point.hepaticMatPct).toBeCloseTo(h, 1);
  expect(point.combinedPct).toBeCloseTo(0.8 * r + 0.2 * h, 1);
  expect(simulateNeonatalOntogeny({ ...input, bodyWeight_kg: 4 }).maturationCurve).toEqual(out.maturationCurve);
});

it('uses the GFR midpoint only for the renal route and evaluates off-grid ages directly', () => {
  const input = { postmenstrualAge_wk: 47.7, bodyWeight_kg: 5, fractionRenal: 1,
    proposedDose_mgKg: 15, dosingInterval_hr: 12 };
  const renal = simulateNeonatalOntogeny(input);
  const mixed = simulateNeonatalOntogeny({ ...input, fractionRenal: 0.4 });
  expect(renal.combinedMaturationPct).toBe(50);
  expect(mixed.combinedMaturationPct).toBeGreaterThan(50);
  const cl = 3 * (5 / 70) ** 0.75;
  expect(renal.predictedAuc24_mgHrL).toBeCloseTo(150 / cl, 1);
  expect(renal.recommendedDose_mgKg).toBeCloseTo(525 * cl / 10, 1);
});

it('adds the booster before the reading and uses separate protection thresholds on a log10 scale', () => {
  const { series } = simulateVaccinePersistence({ peakTiterRatioVsConv: 2, llpcFraction: 0.2,
    slpcHalfLife_days: 60, llpcHalfLife_days: 720, variantFoldDrop: 4, boosterMonth: 12 });
  const titer = (0.8 / 64 + 0.2 / Math.sqrt(2) + 1.6) / 2;
  const protection = (c: number) => 100 / (1 + (c / titer) ** (3 / Math.LN10));
  const before = (0.8 * 2 ** (-11 / 2) + 0.2 * 2 ** (-11 / 24)) / 2;
  expect(series[11].effTiter).toBeCloseTo(before, 3);
  expect(series[12].effTiter).toBeCloseTo(titer, 3);
  expect(series[12].veInfectionPct).toBeCloseTo(protection(0.202), 1);
  expect(series[12].veSeverePct).toBeCloseTo(protection(0.030), 1);
});

it('matches an analytic convolution of the lung, swallowed and mucociliary pathways at 2 h', () => {
  const { pkSeries } = simulatePulmonaryOipPbbm({ mmad_um: 3, pifr_Lmin: 60, dissolutionRate_perHr: 0.35,
    mccRate_perHr: 0.35, oralBioavailabilityPct: 20, charcoalBlock: true });
  const gut = 500 * (0.25 + 0.55 * 540 / 1490);
  const central = (460 - gut) * 0.43;
  const peripheral = 460 - gut - central;
  const ke = 55 / 120;
  // Convolve one or two sequential first-order stages with systemic elimination.
  const one = (k: number) => (Math.exp(-2 * ke) - Math.exp(-2 * k)) / (k - ke);
  const two = (a: number, b: number) => (one(a) - one(b)) / (b - a);
  const lung = 0.35 * (central * 1.8 * two(0.7, 1.8) + peripheral * 3.2 * two(0.35, 3.2));
  const oral = 0.2 * (gut * one(1) + central * 0.35 * two(0.7, 1));
  expect(pkSeries[2].blockedConc_pgML).toBeCloseTo(lung * 1000 / 120, 1);
  expect(pkSeries[2].unblockedConc_pgML).toBeCloseTo((lung + oral) * 1000 / 120, 1);
});

it('converts all four starting-dose bars to mg before selecting the modality comparison', () => {
  const out = evaluateFihStartingDose({ modalityMode: 'HIGH_RISK_BIOLOGIC', toxSpecies: 'DOG',
    noaelOrStd10_mgKg: 37, safetyFactor: 20, humanEc20_nM: 4, humanVsToxAffinityRatio: 2,
    predHumanCl_Lhr: 10, mw_Da: 500 });
  // 1200 mg HED, and 4 nM × 500 Da = 2 µg/L in the initial 3 L.
  expect(out.bars.map(b => b.dose_mg)).toEqual([60, 200, 0.018, 0.006]);
  expect(out.recommendedStartDose_mg).toBe(0.006);
  const unadjusted = evaluateFihStartingDose({ modalityMode: 'HIGH_RISK_BIOLOGIC', toxSpecies: 'DOG',
    noaelOrStd10_mgKg: 37, safetyFactor: 20, humanEc20_nM: 4, humanVsToxAffinityRatio: 1,
    predHumanCl_Lhr: 10, mw_Da: 500 });
  expect(unadjusted.bars.map(b => b.dose_mg)).toEqual(out.bars.map(b => b.dose_mg));
});

it('separates allometry and monkey scaling from the two well-stirred liver bars', () => {
  const out = simulateHumanPkPrediction({ ratCl_mLminKg: 10, cynoCl_mLminKg: 10, dogCl_mLminKg: 10,
    fuHumanToCynoRatio: 1.5, hepClint_uLmin1e6: 10, nonCypAoFraction: 0.5 });
  // A constant clearance per kg yields b = 1. The IVIVE scale gives 129.6 L/h.
  const cl = out.comparison.map(b => b.cl_Lhr);
  expect(cl[0]).toBe(42);
  expect(out.roeMethodUsed).toBe('MLP_CORRECTION');
  expect(cl[2]).toBeCloseTo(4.5 * 14 ** 0.75, 2);
  expect(cl[3]).toBeCloseTo(1 / (1 / 90 + 1 / (0.15 * 129.6)), 2);
  expect(cl[4]).toBeCloseTo(1 / (1 / 90 + 1 / (0.15 * 129.6 * 2.1)), 2);
});

it('applies the fixed dose ladder and accumulation to first-interval exposure only', () => {
  const { cohorts } = simulateFihSadMadEscalation({ startDose_mg: 10, escalationScheme: 'MODIFIED_FIBONACCI',
    powerBeta: 1, halfLife_hr: 24, dosingInterval_hr: 24, noaelAucCap_ugHrMl: 100 });
  expect(cohorts[2]).toMatchObject({ dose_mg: 33, sdAuc: 59.4, madAucSs: 118.8, capLine: 100, breachesCap: true });
});

it('plots hERG in folds and both metabolite measures in percent', () => {
  const out = evaluateFihSafetyAndMist({ hergIc50_uM: 6, humanCmaxTotal_uM: 2, fuHuman: 0.1,
    fuToxSpecies: 0.04, metabolitePctHumanAuc: 10, animalToHumanMetabRatio: 0.45 });
  expect(out.metrics.map(m => [m.value, m.threshold])).toEqual([[30, 30], [10, 10], [45, 50]]);
  expect(out.mistTriggered).toBe(true);
});

// Inspect the disclosure independently of the metric tiles and chart legends.
const capture = vi.hoisted(() => vi.fn((_props: PlotMathProps) => null));
vi.mock('../web/src/components/PlotMath', () => ({
  PlotMath: (props: PlotMathProps) => capture(props),
}));

function panel(component: FC, value: 'zh' | 'en', params: SimulatorPresetParams = {}) {
  capture.mockClear();
  const simulator = createElement(SimulatorPresetProvider, { params, children: createElement(component) });
  renderToStaticMarkup(createElement(LanguageContext.Provider, { value }, simulator));
  expect(capture).toHaveBeenCalledTimes(1);
  return capture.mock.calls[0][0];
}

it('separates the dosing interval from the preceding word in the linear English reference', () => {
  const children = createElement(SimulatorPresetProvider, {
    params: { beta: 1, tau: 24 }, children: createElement(FihSadMadEscalationSimulator),
  });
  const html = renderToStaticMarkup(createElement(LanguageContext.Provider, { value: 'en' }, children));
  expect(html).toContain('. At Q24H, first-interval AUC');
});

it('typesets the same equations with localized assumptions and current readouts across the 12 panels', () => {
  for (const simulator of [
    PopPkGofDiagnosticsSimulator, PbpkTdiAutoInductionSimulator, JointBiomarkerSurvivalSimulator, LocalPbbmIvptSimulator,
    McpModDoseFindingSimulator, NeonatalOntogenySimulator, VaccinePersistenceSimulator, PulmonaryOipPbbmSimulator,
    FihStartingDoseSimulator, HumanPkPredictionSimulator, FihSadMadEscalationSimulator, FihSafetyMistSimulator,
  ]) {
    const en = panel(simulator, 'en');
    const zh = panel(simulator, 'zh');
    expect(en.rows.map(r => r.latex)).toEqual(zh.rows.map(r => r.latex));
    for (const { latex } of en.rows) {
      expect(katex.renderToString(latex, { displayMode: true, throwOnError: true, strict: false })).toContain('katex');
    }
    const prose = (p: PlotMathProps) => [p.scope, p.example, ...p.rows.map(r => r.note)];
    for (const line of prose(zh)) expect(line).toMatch(/\p{Script=Han}/u);
    for (const line of prose(en)) expect(line).not.toMatch(/\p{Script=Han}|NaN|undefined/u);
  }
});

it.each(['zh', 'en'] as const)('updates %s examples only for inputs that affect the displayed quantities', value => {
  const example = (component: FC, params: SimulatorPresetParams) => panel(component, value, params).example;
  const safety = example(FihSafetyMistSimulator, { herg: 6, cmax: 2, fuH: 0.1, metPct: 10, metCov: 0.45 });
  expect(safety).toMatch(/0\.2 µM.*30[ ×].*10%.*45%/);
  expect(example(PbpkTdiAutoInductionSimulator, { kinact: 0, emaxInd: 0 })).toMatch(/100%.*100%.*1/);
  const survival = example(JointBiomarkerSurvivalSimulator, { lmMo: 3 });
  expect(example(JointBiomarkerSurvivalSimulator, { lmMo: 9 })).toBe(survival);
  const flux = example(LocalPbbmIvptSimulator, { donors: 12 });
  expect(example(LocalPbbmIvptSimulator, { donors: 48 })).toBe(flux);
  expect(example(LocalPbbmIvptSimulator, { kp: 0.004 })).not.toBe(flux);
  const pk = example(PulmonaryOipPbbmSimulator, { charcoalBlock: true });
  expect(example(PulmonaryOipPbbmSimulator, { charcoalBlock: false })).toBe(pk);
  expect(example(PulmonaryOipPbbmSimulator, { oralF: 35 })).not.toBe(pk);
  // Fourth doubling cohort at 80 mg. Half-life 24 h gives 2-fold accumulation at Q24H.
  const auc = example(FihSadMadEscalationSimulator, { beta: 1, tau: 24 });
  expect(auc).toContain('144');
  expect(auc).toContain('288');
  expect(example(FihSadMadEscalationSimulator, { beta: 1, tau: 12 })).toContain('491.6');
});
