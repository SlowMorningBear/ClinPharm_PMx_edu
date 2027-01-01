import { expect, it, vi } from 'vitest';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PlotMathProps } from '../web/src/components/PlotMath';
import { LanguageContext } from '../web/src/i18n';
import { SimulatorPresetProvider } from '../web/src/components/simulators/SimulatorPresetContext';
import { FcrnIggQspSimulator, LaiFlipFlopSimulator } from '../web/src/components/simulators/AdvancedSimulatorsPack';
import { DiseaseProgRtteSimulator } from '../web/src/components/simulators/PmxMasterySimulatorsPack';
import {
  evaluateDOptimalFimDesign, simulateAntimicrobialPta, simulateBlqAndTvcBias,
  simulateCnsBbbPetRo, simulateCovalentTargetOccupancy, simulateDiseaseProgAndRtte,
  simulateFcrnIggQsp, simulateFribergMyelosuppression, simulateLaiFlipFlopTail,
  simulateMbmaBenchmarkPos, simulateTgiOsJoint, simulateTmddQssSink,
} from '../web/src/engine/pkpdEngine';

it('uses a steady-state infusion profile and counts only qualifying CL quantiles in each bar', () => {
  const result = simulateAntimicrobialPta({ dose_g: 2, interval_hr: 8, infusionDuration_hr: 3,
    clcr_mLMin: 150, fu: 0.85, targetFtGtMicPct: 50, targetMic_mgL: 8 });
  const k = 13.95 / 22;
  const peak = 1700 / (3 * 13.95) * (1 - Math.exp(-3 * k)) / (1 - Math.exp(-8 * k));
  const at = (h: number) => result.concSeries.find(p => p.hour === h)!;
  expect(at(3).micLine).toBe(8);
  expect(at(3).freeConc_mgL).toBeCloseTo(peak, 2);
  expect(at(6).freeConc_mgL).toBeCloseTo(peak * Math.exp(-3 * k), 2);
  // Independent midpoint counts on a 40,000-bin time grid at scipy.stats.norm.ppf(i/100).
  expect(result.ptaCurve.find(p => p.mic_mgL === 8)?.ptaPct).toBeCloseTo(100 * 87 / 99, 1);
});

it('superposes two depot injections at a weekly sample after the first omitted dose', () => {
  const result = simulateLaiFlipFlopTail({ dose_mg: 480, absorptionHalfLife_days: 28,
    eliminationHalfLife_days: 7, paIc90_ngMl: 120, nDosesBeforeStop: 2 });
  const bateman = (age: number) => 40000 / 3 * (2 ** (-age / 28) - 2 ** (-age / 7));
  const sample = result.series.find(p => p.day === 119)!;
  expect(sample.conc_ngMl).toBeCloseTo(bateman(119) + bateman(63), 1);
  expect(sample.halfIc90).toBe(60);
  expect(sample.target4xIc90).toBe(480);
});

it('applies the weaker, faster-decaying kill term only to the TGI control arm', () => {
  const result = simulateTgiOsJoint({ baselineTumor_mm: 55, growthRateKg_perWeek: 0.03,
    controlKg_perWeek: 0.05, killRateKd_perWeek: 0.2, resistanceLambda_perWeek: 0.1 });
  const point = result.series.find(p => p.week === 10)!;
  expect(point.treatment_mm).toBeCloseTo(55 * Math.exp(0.3 - 2 * (1 - Math.exp(-1))), 1);
  expect(point.control_mm).toBeCloseTo(55 * Math.exp(0.5 - 0.75 * (1 - Math.exp(-1.2))), 1);
});

// Reference ODE values below use scipy.solve_ivp DOP853 (rtol 1e-12, atol 1e-13),
// restarting at doses. Assertions allow for rounding to the plot's precision.
it('plots both day 14 concentrations after the dose but reports the TMDD trough before it', () => {
  const result = simulateTmddQssSink({ dose_mg: 270, clLinear_Lday: 0.25, vmax_mgDay: 18, kss_ugMl: 3 });
  const point = result.series.find(p => p.day === 14)!;
  const preDose = 0.26503787;
  expect(result.day14Trough_ugMl).toBeCloseTo(preDose, 2);
  expect(point.conc_ugMl).toBeCloseTo(preDose + 60, 2);
  expect(point.linearRef_ugMl).toBeCloseTo(60 * (1 + Math.exp(-14 / 18)), 2);
});

it('tracks plasma concentration and turnover of covalently occupied sites on separate axes', () => {
  const result = simulateCovalentTargetOccupancy({ dose_mg: 160, dosingInterval_hr: 24,
    plasmaHalfLife_hr: 3, targetResynthHalfLife_hr: 36, kinactOverKi_perHrNm: 0.015 });
  const point = result.series.find(p => p.hour === 7)!;
  expect(point.freeConc_nM).toBeCloseTo(18.0440642, 2);
  expect(point.targetOccupancyPct).toBeCloseTo(92.9782617, 1);
});

it.each([
  ['CONTINUOUS_Q2W', 56.92286973, 87.45820387],
  ['CYCLIC_4QW_Q8W', 49.92236031, 90.09859227],
] as const)('uses postdose FcRn blockade with continuous IgG on day 14 of %s', (regimen, igg, occupancy) => {
  const result = simulateFcrnIggQsp({ regimen, dose_mgKg: 10, maxCatabolismBoost: 3.5 });
  const point = result.series.find(p => p.day === 14)!;
  expect(point.iggRemainingPct).toBeCloseTo(igg, 1);
  expect(point.fcrnOccupancyPct).toBeCloseTo(occupancy, 1);
});

it('sweeps both brain and CSF estimates to twice the selected plasma concentration', () => {
  const result = simulateCnsBbbPetRo({ unboundPlasmaConc_nM: 40, kpUuBrain: 0.25,
    csfToPlasmaRatio: 0.75, receptorKi_nM: 5 });
  const point = result.roCurve.at(-1)!;
  expect(point.plasmaCu_nM).toBe(80);
  expect(point.trueBrainRoPct).toBe(80);
  expect(point.csfPredRoPct).toBeCloseTo(100 * 60 / 65, 1);
});

it('keeps the illustrative quartile medians independent of the BLQ settings', () => {
  const run = (blqFractionPct: number) => simulateBlqAndTvcBias({
    blqFractionPct, trueHalfLife_hr: 30, cachexiaClConfoundingStrength: 0.4,
  });
  const bars = run(10).quartileChart;
  expect(bars.map(q => q.naiveOsMonths)).toEqual([14.6, 16.8, 19, 21]);
  expect(bars.map(q => q.adjustedOsMonths)).toEqual([17.2, 17.8, 18.1, 18.4]);
  expect(run(40).quartileChart).toEqual(bars);
});

it('uses a Hill response with independent SOC and target lines at twice ED50', () => {
  const result = simulateMbmaBenchmarkPos({ candidateDose_mg: 120, candidateEd50_mg: 50,
    candidateEmaxPct: 72, socResponsePct: 58, tppMarginPct: 7,
    betweenTrialTauPct: 5, phase3SampleSizePerArm: 160 });
  const point = result.doseCurve.find(p => p.dose_mg === 100)!;
  expect(point.candidatePct).toBeCloseTo(14 + 72 / (1 + 2 ** -1.25), 1);
  expect(point.socRefPct).toBe(58);
  expect(point.tppTargetPct).toBe(65);
});

it.each([
  ['Q14D', 21, 1.87057299],
  ['Q21D', 28, 2.27365351],
  ['Q28D', 35, 1.96218682],
] as const)('reproduces ANC one week into the second %s cycle', (schedule, day, anc) => {
  const result = simulateFribergMyelosuppression({ schedule, dose_mg: 160, baselineAnc: 4.2,
    mtt_hr: 110, feedbackGamma: 0.18, drugSlope_perUgMl: 0.24 });
  expect(result.series.find(p => p.day === day)?.anc).toBeCloseTo(anc, 2);
});

it('compares all three FIM bar groups against analytic log-sensitivities', () => {
  const { comparisonRows } = evaluateDOptimalFimDesign({
    designPreset: 'D_OPTIMAL_4PT', nSubjects: 24, propResidualCvPct: 18,
  });
  // Analytic g = d log C / d log CL = 1/9 - 0.1t/(1-exp(-0.9t)).
  // NumPy inverse with log-gradient (g, -1-g, -1/9+t/(exp(0.9t)-1))
  // and weights 24 / (0.18² + (0.002/C)²) at the three preset schedules.
  const expected = [
    [27.81552432, 16.21509518, 41.16863502],
    [2.08535115, 3.66718096, 6.89884878],
    [1.44122096, 2.19800050, 4.05288193],
  ];
  expect(comparisonRows).toHaveLength(3);
  comparisonRows.forEach(({ clRsePct, vRsePct, kaRsePct }, i) => {
    [clRsePct, vRsePct, kaRsePct].forEach((rse, j) => expect(rse).toBeCloseTo(expected[i][j], 1));
  });
});

it.each(['DISEASE_MODIFYING_SLOPE', 'SYMPTOMATIC_OFFSET'] as const)(
  '%s offsets natural history by time on treatment while the event rate depends only on effect and baseline',
  mechanism => {
    const result = simulateDiseaseProgAndRtte({ mechanism, naturalSlopePerYear: 1.8,
      drugEffectPct: 30, delayedStartSwitchMonth: 12, baselineAnnualEventRate: 18 });
    const point = result.series.find(p => p.month === 16)!;
    const benefit = (months: number) => mechanism === 'DISEASE_MODIFYING_SLOPE'
      ? 0.045 * months : 0.55 * (1 - Math.exp(-0.55 * months));
    expect(point.purePlaceboScore).toBe(5.6);
    expect(point.activeScore).toBeCloseTo(5.6 - benefit(16), 2);
    expect(point.delayedStartScore).toBeCloseTo(5.6 - benefit(4), 2);
    expect(result.activeAnnualEventRate).toBeCloseTo(18 * 0.565, 2);
  },
);

// Capture disclosure props before the shared component defers typesetting until expansion.
const capture = vi.hoisted(() => vi.fn((_props: PlotMathProps) => null));
vi.mock('../web/src/components/PlotMath', () => ({
  PlotMath: (props: PlotMathProps) => capture(props),
}));

function disclosure(children: ReactElement, params: Record<string, string | number> = {}) {
  capture.mockClear();
  renderToStaticMarkup(createElement(LanguageContext.Provider, { value: 'en' },
    createElement(SimulatorPresetProvider, { params, children })));
  expect(capture).toHaveBeenCalledTimes(1);
  const { rows, example } = capture.mock.calls[0][0];
  return { formulas: rows.map(r => r.latex).join(' '), notes: rows.map(r => r.note).join(' '), example };
}

it('includes oral records only in the C117 variant of the injection example', () => {
  const plain = disclosure(createElement(LaiFlipFlopSimulator));
  const diary = disclosure(createElement(LaiFlipFlopSimulator, { showDiary: true }));
  expect(plain.notes).not.toContain('oral diary');
  expect(diary.notes).toContain('oral diary');
  expect(diary.example).toBe(plain.example);
});

it('keeps C58 progression and C59 events separate and switches the progression equation', () => {
  const progression = createElement(DiseaseProgRtteSimulator, { view: 'progression' });
  const slope = disclosure(progression);
  const symptoms = disclosure(progression, { mech: 'SYMPTOMATIC_OFFSET' });
  const events = disclosure(createElement(DiseaseProgRtteSimulator, { view: 'events' }), { baseRate: 24, effect: 60 });
  expect(slope.formulas).toContain(String.raw`\alpha f u/12`);
  expect(slope.formulas).not.toContain('HR');
  expect(symptoms.formulas).toContain('e^{-0.55u}');
  expect(symptoms.formulas).not.toContain(String.raw`\alpha f u/12`);
  expect(events.formulas).toContain('HR');
  expect(events.formulas).not.toContain('P(t)');
  expect(events.example).toContain('3.12 events/year');
  const combined = disclosure(createElement(DiseaseProgRtteSimulator));
  expect(combined.formulas).toContain('P(t)');
  expect(combined.formulas).toContain('HR');
});

it('describes the selected FcRn dosing calendar and recomputes the example', () => {
  const simulator = createElement(FcrnIggQspSimulator);
  const cyclic = disclosure(simulator);
  const continuous = disclosure(simulator, { regimen: 'CONTINUOUS_Q2W' });
  expect(cyclic.notes).toContain('0, 7, 14, 21');
  expect(continuous.notes).toContain('every 14 days');
  expect(continuous.example).not.toBe(cyclic.example);
});
