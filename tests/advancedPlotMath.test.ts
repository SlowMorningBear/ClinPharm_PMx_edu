import { expect, it, vi } from 'vitest';
import { Children, createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import katex from 'katex';
import { Tooltip, XAxis, type TooltipProps } from 'recharts';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PlotMathProps } from '../web/src/components/PlotMath';
import { LanguageContext } from '../web/src/i18n';
import { SimulatorPresetProvider } from '../web/src/components/simulators/SimulatorPresetContext';
import {
  AntimicrobialPtaSimulator, BlqM3TvcSimulator, CnsBbbPetRoSimulator, CovalentToSimulator,
  FcrnIggQspSimulator, LaiFlipFlopSimulator, TgiOsJointSimulator, TmddQssSinkSimulator,
} from '../web/src/components/simulators/AdvancedSimulatorsPack';
import {
  DOptimalFimSimulator, DiseaseProgRtteSimulator, FribergMyeloSimulator, MbmaBenchmarkSimulator,
} from '../web/src/components/simulators/PmxMasterySimulatorsPack';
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

// ResponsiveContainer needs a browser size to render. Inspect the chart data
// and tooltip callbacks passed to it, including coincident dose-time points.
type Chart = ReactElement<{ data: Record<string, number>[]; children: ReactNode }>;
const chart = vi.hoisted(() => vi.fn((_element: Chart) => null));
vi.mock('recharts', async importOriginal => ({
  ...await importOriginal<typeof import('recharts')>(),
  ResponsiveContainer: ({ children }: { children: Chart }) => chart(children),
}));

function disclosure(children: ReactElement, params: Record<string, string | number> = {}, value: 'en' | 'zh' = 'en') {
  capture.mockClear();
  chart.mockClear();
  const markup = renderToStaticMarkup(createElement(LanguageContext.Provider, { value },
    createElement(SimulatorPresetProvider, { params, children })));
  expect(capture).toHaveBeenCalledTimes(1);
  const { rows, example, scope } = capture.mock.calls[0][0];
  return { formulas: rows.map(r => r.latex).join(' '), notes: rows.map(r => r.note).join(' '), rows, example, scope, markup };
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
  expect(symptoms.scope).toContain('rounds to zero');
  expect(symptoms.formulas).not.toContain(String.raw`\alpha f u/12`);
  expect(events.formulas).toContain('HR');
  expect(events.formulas).not.toContain('P(t)');
  expect(events.example).toContain('3.12 events/year');
  const combined = disclosure(createElement(DiseaseProgRtteSimulator));
  expect(combined.formulas).toContain('P(t)');
  expect(combined.formulas).toContain('HR');
  expect(combined.scope).toContain('independently of the score trajectory');
});

it('describes the selected FcRn dosing calendar and recomputes the example', () => {
  const simulator = createElement(FcrnIggQspSimulator);
  const cyclic = disclosure(simulator);
  const continuous = disclosure(simulator, { regimen: 'CONTINUOUS_Q2W' });
  expect(cyclic.notes).toContain('0, 7, 14, 21');
  expect(continuous.notes).toContain('every 14 days');
  expect(continuous.example).not.toBe(cyclic.example);
});

it('keeps the same typeset equations in both languages in every panel and mode', () => {
  const examples: [ReactElement, Record<string, string | number>?][] = [
    [createElement(AntimicrobialPtaSimulator)], [createElement(LaiFlipFlopSimulator)],
    [createElement(LaiFlipFlopSimulator, { showDiary: true })], [createElement(TgiOsJointSimulator)],
    [createElement(TmddQssSinkSimulator)], [createElement(CovalentToSimulator)],
    [createElement(CovalentToSimulator), { dosingInterval_hr: 12 }],
    [createElement(FcrnIggQspSimulator)], [createElement(FcrnIggQspSimulator), { regimen: 'CONTINUOUS_Q2W' }],
    [createElement(CnsBbbPetRoSimulator)], [createElement(BlqM3TvcSimulator)], [createElement(MbmaBenchmarkSimulator)],
    [createElement(DiseaseProgRtteSimulator, { view: 'events' })],
  ];
  for (const schedule of ['Q14D', 'Q21D', 'Q28D']) {
    examples.push([createElement(FribergMyeloSimulator), { schedule }]);
  }
  for (const designPreset of ['NAIVE_SPARSE_3PT', 'D_OPTIMAL_4PT', 'DENSE_REF_10PT']) {
    examples.push([createElement(DOptimalFimSimulator), { designPreset }]);
  }
  for (const view of ['progression', 'both'] as const) {
    for (const mech of ['DISEASE_MODIFYING_SLOPE', 'SYMPTOMATIC_OFFSET']) {
      examples.push([createElement(DiseaseProgRtteSimulator, { view }), { mech }]);
    }
  }
  for (const [element, params] of examples) {
    const en = disclosure(element, params);
    const zh = disclosure(element, params, 'zh');
    expect(en.formulas).toEqual(zh.formulas);
    expect(en.notes + en.scope + en.example).not.toMatch(/\p{Script=Han}/u);
    expect(zh.scope).toMatch(/\p{Script=Han}/u);
    for (const { latex } of en.rows) {
      expect(katex.renderToString(latex, { displayMode: true, throwOnError: true })).toContain('katex');
    }
  }
});

function doseChart() {
  const { data, children } = chart.mock.calls[0][0].props;
  const parts = Children.toArray(children);
  const axis = parts.find(c => isValidElement(c) && c.type === XAxis) as ReactElement<{ type: string }>;
  expect(axis.props.type).toBe('number');
  const tooltip = parts.find(c => isValidElement(c) && c.type === Tooltip) as ReactElement<TooltipProps<number, string>>;
  const hover = (payload: Record<string, number>, key: string) =>
    tooltip.props.formatter!(payload[key], key, { payload, dataKey: key }, 0, []);
  const label = (day: number) => tooltip.props.labelFormatter!(day, []);
  return { data, hover, label };
}

it('shows the day 14 TMDD and linear jumps without displaying an early infusion ramp', () => {
  disclosure(createElement(TmddQssSinkSimulator), { dose_mg: 270 });
  const { data, hover, label } = doseChart();
  const step = data.filter(p => p.day === 14);
  expect(step).toHaveLength(2);
  expect(label(14)).toContain('Predose → postdose');
  expect(step[0].linearRef_ugMl).toBeCloseTo(60 * Math.exp(-14 / 18), 2);
  for (const point of step) {
    expect(hover(point, 'conc_ugMl')).toBe('0.27 → 60.27');
    expect(hover(point, 'linearRef_ugMl')).toBe('27.57 → 87.57');
  }
  const low = disclosure(createElement(TmddQssSinkSimulator), { dose_mg: 30 });
  expect(low.markup).toContain('below 0.005');
});

it.each([
  ['CYCLIC_4QW_Q8W', [0, 7, 14, 21, 56, 63, 70, 77]],
  ['CONTINUOUS_Q2W', [0, 14, 28, 42, 56, 70, 84, 98]],
] as const)('plots pre/post FcRn blockade with uninterrupted IgG for all doses of %s', (regimen, days) => {
  const { markup } = disclosure(createElement(FcrnIggQspSimulator), { regimen });
  const { data, hover } = doseChart();
  expect(data.filter((p, i) => p.day === data[i - 1]?.day).map(p => p.day)).toEqual(days);
  const occupancy = (x: number) => 100 * x / (4 + x);
  for (const day of days) {
    const [pre, post] = data.filter(p => p.day === day);
    const level = days.filter(d => d < day).reduce<number>((x, d) => x + 25 * 2 ** ((d - day) / 4.5), 0);
    expect(pre.fcrnOccupancyPct).toBeCloseTo(occupancy(level), 1);
    expect(post.fcrnOccupancyPct).toBeCloseTo(occupancy(level + 25), 1);
    expect(pre.iggRemainingPct).toBe(post.iggRemainingPct);
    expect(hover(pre, 'iggRemainingPct')).toEqual(post.iggRemainingPct);
    expect(hover(post, 'fcrnOccupancyPct')).toBe(`${pre.fcrnOccupancyPct} → ${post.fcrnOccupancyPct}`);
  }
  // A reduction is a positive magnitude, whereas the curve is percent remaining.
  const reduction = 100 - data.find(p => p.day === 56)!.iggRemainingPct;
  expect(markup).toContain(`>${reduction.toFixed(1)}%<`);
});

it('counts the selected MIC even when it has no bar', () => {
  const shown = disclosure(createElement(AntimicrobialPtaSimulator), { targetMic_mgL: 7 });
  expect(shown.formulas).toContain(String.raw`\ln\frac{P-L}{P-M}`);
  expect(shown.notes).toContain('zero for M ≥ H');
  expect(shown.example).toContain('MIC 7 mg/L');
  expect(shown.example).toContain('92.9%');
  expect(chart.mock.calls[1][0].props.data.map(p => p.mic_mgL)).toEqual([1, 2, 4, 8, 16, 32]);
});

it.each([12, 24])('sums absorption from every %i h dose before the finite 96 h sample', interval => {
  const { notes, example } = disclosure(createElement(CovalentToSimulator), { dosingInterval_hr: interval });
  const ke = Math.LN2 / 3;
  let c = 0;
  for (let age = interval; age <= 96; age += interval) {
    c += 72 * 1.1 / (1.1 - ke) * (Math.exp(-ke * age) - Math.exp(-1.1 * age));
  }
  expect(notes).toContain(`through hour ${120 - interval}`);
  expect(example).toContain(`${Number(c.toFixed(2))} nM`);
});

it('carries percentage-point units through the MBMA sliders and distinguishes a target tie from a win', () => {
  const settings = { dose: 50, ed50: 50, emax: 80, soc: 46, tpp: 8, tau: 4, nArm: 100 };
  const { markup, example } = disclosure(createElement(MbmaBenchmarkSimulator), settings);
  expect(markup).toContain('aria-valuetext="80 percentage points"');
  expect(markup).toContain('aria-valuetext="8 percentage points"');
  expect(markup).toContain('aria-valuetext="4 percentage points"');
  expect(markup).toContain('aria-valuetext="46 %"');
  // R(ED50) = 54%. Python NormalDist.cdf(8 / sqrt(2*54*46/100 + 4² + 3²)).
  expect(example).toContain('8.64 percentage points');
  expect(markup).toContain('82.3%');
  expect(markup).toContain('>50%<');
  expect(markup).toContain('>CONDITIONAL_GO<');
  const low = disclosure(createElement(MbmaBenchmarkSimulator), { dose: 10, ed50: 100, emax: 40, soc: 80 });
  expect(low.markup).toContain('&lt;0.05%');
});

it.each(['Q14D', 'Q21D', 'Q28D'])('uses the actual second dose and CTCAE v5 boundaries for %s', schedule => {
  const { notes, scope } = disclosure(createElement(FribergMyeloSimulator), { schedule });
  expect(notes).toContain(`days 0 and ${schedule.slice(1, -1)}.`);
  expect(notes).toContain('CTCAE v5.0');
  expect(notes).toContain('[0.5, 1.0)');
  expect(scope).toContain('median');
});

it.each([
  ['NAIVE_SPARSE_3PT', 3, 3.5], ['D_OPTIMAL_4PT', 4, 46.3], ['DENSE_REF_10PT', 10, 100],
] as const)('uses total information at equal N for the selected %s design', (designPreset, n, efficiency) => {
  const { example, markup } = disclosure(createElement(DOptimalFimSimulator), { designPreset });
  expect(example).toContain(`${n} samples each`);
  expect(markup).toContain(`>${efficiency}%<`);
  const { data } = chart.mock.calls[0][0].props;
  expect(data.map(p => p.nSamplesPerSubj)).toEqual([3, 4, 10]);
  expect(data.find(p => p.nSamplesPerSubj === n)?.dEfficiencyPct).toBe(efficiency);
});
