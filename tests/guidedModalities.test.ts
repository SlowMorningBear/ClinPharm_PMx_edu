import { readFileSync, readdirSync } from 'node:fs';
import { createElement, type FC } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CaseModuleSchema } from '../library/schema/schemas';
import { isSliderValue } from '../library/schema/sliderRanges';
import { matchesReading } from '../web/src/components/GuidedExercise';
import { SimulatorPresetProvider } from '../web/src/components/simulators/SimulatorPresetContext';
import {
  CnsBbbPetRoSimulator, CovalentToSimulator, FcrnIggQspSimulator, TgiOsJointSimulator, TmddQssSinkSimulator,
} from '../web/src/components/simulators/AdvancedSimulatorsPack';
import { ScRhuph20Simulator } from '../web/src/components/simulators/ScRhuph20Simulator';
import { AdcMultiAnalyteSimulator } from '../web/src/components/simulators/AdcMultiAnalyteSimulator';
import { SirnaPkPdSimulator } from '../web/src/components/simulators/SirnaPkPdSimulator';
import { CartCkSimulator } from '../web/src/components/simulators/CartCkSimulator';
import { CnsAriaScSimulator } from '../web/src/components/simulators/CnsAriaScSimulator';
import { AdaImpactSimulator } from '../web/src/components/simulators/AdaImpactSimulator';
import {
  simulateCnsBbbPetRo as brain, simulateTmddQssSink as sink, simulateTgiOsJoint as tgi,
  simulateCovalentTargetOccupancy as occupancy, simulateFcrnIggQsp as igg, evaluateScRhuph20Bridge as sc,
  simulateAdcMultiAnalyte as adc, simulateCnsAriaScBridge as aria, simulateCartCellularKinetics as cells,
  simulateSirnaPkPd as ldl, simulateAdaImpact as ada,
} from '../web/src/engine/pkpdEngine';

const cases = readdirSync('library/cases');
const components = {
  cns_bbb_pet_ro: CnsBbbPetRoSimulator, tmdd_qss_sink: TmddQssSinkSimulator,
  sc_rhuph20_ni_bridge: ScRhuph20Simulator, tgi_os_joint: TgiOsJointSimulator,
  covalent_to_turnover: CovalentToSimulator, fcrn_igg_qsp: FcrnIggQspSimulator,
  adc_multianalyte: AdcMultiAnalyteSimulator, cns_aria_sc_bridge: CnsAriaScSimulator,
  cart_cellular_kinetics: CartCkSimulator, sirna_pkpd_decouple: SirnaPkPdSimulator,
  ada_clearance_impact: AdaImpactSimulator,
} satisfies Record<string, FC>;

// The first value in each control list is the expected preset. Verify every
// target on the actual min-relative grid, then replay both exercises.
function lesson<P extends object, R>(
  id: string, engine: (input: P) => R, sliders: Record<string, number[]> = {}, labels: string[] = []
) {
  const file = cases.find(name => name.startsWith(id + '-'));
  const parsed = CaseModuleSchema.parse(JSON.parse(readFileSync('library/cases/' + file, 'utf8')));
  const { guidedExperimentsZh, simulatorType, simulatorPreset } = parsed.act3Quantitative;
  const component = components[simulatorType as keyof typeof components];
  expect(parsed.id).toBe(id);
  expect(guidedExperimentsZh).toHaveLength(2);
  const params = simulatorPreset!.params;
  const page = renderToStaticMarkup(createElement(SimulatorPresetProvider, { params, children: createElement(component) }));
  for (const label of labels) expect(page, id).toContain(label);
  const ranges = page.match(/<label\b[^>]*>.*?<\/label>/gs) ?? [];
  for (const [label, values] of Object.entries(sliders)) {
    const input = ranges.find(block => block.includes(label))?.match(/<input[^>]*type="range"[^>]*>/)?.[0];
    expect(input, id + ' ' + label).toBeDefined();
    const attr = (name: string) => Number(new RegExp(' ' + name + '="([^"]+)"').exec(input!)?.[1]);
    expect(attr('value'), label).toBe(values[0]);
    for (const v of values) {
      expect(isSliderValue(v, { min: attr('min'), max: attr('max'), step: attr('step') }), label).toBe(true);
    }
  }
  const run = (change: Partial<P> = {}) => engine({ ...params, ...change } as P);
  const verify = (first: number[], second: number[]) => {
    [first, second].forEach((readings, index) => {
      const task = guidedExperimentsZh[index].task!;
      expect(task.id).toBe(id + '-E' + (index + 1));
      expect(task.startZh).toMatch(/^载入本案参数/);
      expect(task.rubricZh.length).toBeGreaterThanOrEqual(2);
      expect(task.checks).toHaveLength(readings.length);
      task.checks.forEach((check, j) => {
        const name = task.id + ' ' + check.labelZh;
        expect(check.tolerance, name).toBeLessThanOrEqual(0.05);
        expect(matchesReading(String(readings[j]), check), name).toBe(true);
        expect(matchesReading(String(readings[j] + Math.max(0.001, check.tolerance * 3)), check), name).toBe(false);
      });
    });
  };
  return { run, verify, base: run() };
}

it('C28 compares fixed capacities at the pre-input trough', () => {
  const { run, verify, base } = lesson('C28', sink, { 'IV Q2W': [60, 600], Vmax: [18, 32, 4] });
  const mid = run({ dose_mg: 600 });
  expect(mid.series.find(s => s.day === 14)!.conc_ugMl).toBeGreaterThan(mid.day14Trough_ugMl);
  verify([base.effectiveClAtTrough_Lday, mid.effectiveClAtTrough_Lday, mid.targetOccupancyAtTroughPct],
    [32, 4].map(vmax_mgDay => run({ dose_mg: 600, vmax_mgDay }).day14Trough_ugMl));
});

it('C39 separates background clearance from the saturable term', () => {
  const { run, verify, base } = lesson('C39', sink, { 'IV Q2W': [200, 600], Vmax: [28, 14, 8] });
  const low = run({ vmax_mgDay: 8 });
  verify([base.effectiveClAtTrough_Lday, run({ vmax_mgDay: 14 }).effectiveClAtTrough_Lday,
    run({ vmax_mgDay: 14, dose_mg: 600 }).day14Trough_ugMl],
    [0.35 * 0.68, low.day14Trough_ugMl, low.effectiveClAtTrough_Lday]);
});

it('C88 checks the low-concentration limit and percentage points', () => {
  const { run, verify } = lesson('C88', sink, { 'IV Q2W': [30, 80, 120, 360], Vmax: [24, 12, 26] });
  const [a, b] = [12, 26].map(vmax_mgDay => run({ dose_mg: 360, vmax_mgDay }).targetOccupancyAtTroughPct);
  expect([80, 120].map(dose_mg => run({ dose_mg }).day14Trough_ugMl)).toEqual([0, 0]);
  verify([run({ dose_mg: 120 }).effectiveClAtTrough_Lday, 0.22 + 24 / 2.5], [a, b, a - b]);
});

it('C92 allows higher concentration but lower occupancy', () => {
  const { run, verify, base } = lesson('C92', sink, { 'IV Q2W': [300, 40], Kss: [1.2, 2.4], Vmax: [14, 24] });
  const changed = run({ kss_ugMl: 2.4 });
  verify([base.day14Trough_ugMl, base.targetOccupancyAtTroughPct, run({ dose_mg: 40 }).effectiveClAtTrough_Lday],
    [changed.day14Trough_ugMl, changed.targetOccupancyAtTroughPct, run({ kss_ugMl: 2.4, vmax_mgDay: 24 }).targetOccupancyAtTroughPct]);
});

it('C43 holds the CSF ratio fixed', () => {
  const { run, verify, base } = lesson('C43', brain, { '血浆游离浓度': [60, 15], 'Kp,uu,brain': [0.45, 0.1] });
  const low = run({ unboundPlasmaConc_nM: 15 });
  verify([base.truePetRoPct, base.naiveCsfRoPct, run({ kpUuBrain: 0.1 }).truePetRoPct],
    [low.truePetRoPct, low.naiveCsfRoPct, low.naiveCsfRoPct - low.truePetRoPct]);
});

it('C46 distinguishes the exact inverse from reachable grid values', () => {
  const { run, verify } = lesson('C46', brain, { '血浆游离浓度': [40, 35, 15, 110, 115], 'Kp,uu,brain': [0.15, 0.25] });
  const at = (unboundPlasmaConc_nM: number) => run({ unboundPlasmaConc_nM, kpUuBrain: 0.25 });
  expect(at(110).inTherapeuticRoWindow).toBe(true);
  expect(at(115).inTherapeuticRoWindow).toBe(false);
  const x = (r: number) => 5 * r / ((1 - r) * 0.25);
  verify([0.85 / 0.25, at(35).truePetRoPct, at(35).naiveCsfRoPct, at(15).truePetRoPct],
    [x(0.6), x(0.85), at(115).truePetRoPct]);
});

it('C93 checks two equal-width intervals independently', () => {
  const { run, verify, base } = lesson('C93', brain, { '血浆游离浓度': [30, 75, 120] });
  const [a, b, c] = [30, 75, 120].map(unboundPlasmaConc_nM => run({ unboundPlasmaConc_nM }).truePetRoPct);
  verify([base.csfSurrogate_nM / base.trueBrainUnbound_nM, a, base.naiveCsfRoPct], [b, c, b - a, c - b]);
});

it('C15 lower bounds vs upper equivalence', () => {
  const { run, verify, base } = lesson('C15', sc, { 'SC rHuPH20': [1200, 720], F_sc: [0.72, 0.65, 0.55] });
  const near = run({ scDose_mg: 720, scBioavailability: 0.65 });
  expect(near.passesCoPrimaryNi).toBe(true);
  verify([720 * 0.65 / 480, near.cavgLower90, near.ctroughLower90],
    [base.cavgGmr, base.ctroughGmr, run({ scBioavailability: 0.55 }).cavgLower90]);
});

it('C38 proportional shift and uncertainty', () => {
  const { run, verify, base } = lesson('C38', sc, { F_sc: [1, 0.93], 'CV%': [38, 28, 40], '每组随机样本量': [140, 280] });
  const shifted = run({ scBioavailability: 0.93 });
  verify([base.cavgLower90, shifted.cavgLower90, shifted.cavgGmr ** 2 / shifted.cavgLower90],
    [run({ pkCvPct: 28 }).cavgLower90, run({ pkCvPct: 40 }).cavgLower90,
      run({ pkCvPct: 40, sampleSizePerArm: 280 }).cavgLower90]);
});

it('C91 failing one of two simulated endpoints', () => {
  const { run, verify } = lesson('C91', sc, { F_sc: [0.68, 0.84, 0.52, 0.56], 'CV%': [35, 45], 'SC rHuPH20': [600, 780] });
  const low = run({ scBioavailability: 0.52 });
  expect(low.passesCoPrimaryNi).toBe(false);
  const [a, b] = [600, 780].map(scDose_mg => run({ scDose_mg, scBioavailability: 0.56, pkCvPct: 45 }));
  verify([run({ scBioavailability: 0.84 }).cavgGmr, low.cavgGmr, low.cavgLower90, low.ctroughLower90],
    [a.cavgGmr, a.cavgLower90, b.cavgLower90, b.cavgGmr / a.cavgGmr]);
});

it('C25 compares early and minimum size with HR rounding', () => {
  const { run, verify, base } = lesson('C25', tgi, {
    '杀伤速率': [0.16, 0.08], '净生长速率': [0.03, 0.02], '耐药衰减': [0.08, 0.16],
  });
  const small = [0.03, 0.02].map(growthRateKg_perWeek => run({ growthRateKg_perWeek, killRateKd_perWeek: 0.08 }));
  const fast = run({ resistanceLambda_perWeek: 0.16 });
  expect(fast.predictedOsHr).toBe(base.predictedOsHr);
  verify(small.flatMap(r => [r.week8TsrPct, r.predictedOsHr]), [base.nadirChangePct, fast.nadirChangePct, fast.predictedOsHr]);
});

it('C30 keeps one-week arithmetic independent of continuous TGI', () => {
  const { run, verify } = lesson('C30', tgi, { '净生长速率': [0.035, 0.02, 0.07] });
  const fast = run({ growthRateKg_perWeek: 0.07 });
  verify([run({ growthRateKg_perWeek: 0.02 }).week8TsrPct, 100 * Math.expm1(0.02), 55 * Math.expm1(0.02)],
    [fast.week8TsrPct, fast.predictedOsHr, 100 * Math.expm1(0.07)]);
});

it('C118 changes just the comparator, then just lambda', () => {
  const { run, verify, base } = lesson('C118', tgi, { '对照组生长速率': [0.048, 0.06], '耐药衰减': [0.07, 0.15] });
  const comparator = run({ controlKg_perWeek: 0.06 });
  const fast = run({ resistanceLambda_perWeek: 0.15 });
  expect(comparator.week8TsrPct).toBe(base.week8TsrPct);
  verify([base.week8TsrPct, base.predictedOsHr, comparator.predictedOsHr],
    [fast.nadirChangePct, fast.predictedOsHr, fast.nadirChangePct - base.nadirChangePct]);
});

it('C26 holds nominal daily input constant for the interval contrast', () => {
  const { run, verify, base } = lesson('C26', occupancy,
    { '口服剂量': [160, 80], '给药间隔': [24, 12], '再合成半衰期': [36, 18] });
  const [a, b] = [24, 12].map(t => run({ dose_mg: 160 * t / 24, dosingInterval_hr: t, targetResynthHalfLife_hr: 18 }));
  verify([base.plasmaTrough_nM, base.steadyStateTroughOccupancyPct, base.peakOccupancyPct - base.steadyStateTroughOccupancyPct],
    [a.steadyStateTroughOccupancyPct, b.steadyStateTroughOccupancyPct, b.peakOccupancyPct]);
});

it('C41 independent saturation and margin arithmetic', () => {
  const { verify, base } = lesson('C41', occupancy, { '口服剂量': [60] }, ['峰值占有率']);
  const increment = (k: number) => 100 * (12 / (k + 12) - 6 / (k + 6));
  verify([increment(1), increment(12)], [base.peakOccupancyPct, 15 / 3, 15 / 6]);
});

it('C47 finite-window model and independent recurrence', () => {
  const { run, verify, base } = lesson('C47', occupancy, { '血浆半衰期': [36, 12] });
  const fast = run({ plasmaHalfLife_hr: 12 });
  const x = 10 * (1 - 0.6);
  verify([base.plasmaTrough_nM, base.steadyStateTroughOccupancyPct, fast.plasmaTrough_nM, fast.steadyStateTroughOccupancyPct],
    [x, 6 + x / 2, x / 2 / (1 - 0.6)]);
});

it('C96 distinguishes residual fraction and occupancy spread', () => {
  const { run, verify, base } = lesson('C96', occupancy,
    { '口服剂量': [120, 60], '给药间隔': [24, 12], '再合成半衰期': [30, 12] });
  const [a, b] = [24, 12].map(t => run({ dose_mg: 120 * t / 24, dosingInterval_hr: t, targetResynthHalfLife_hr: 12 }));
  const spread = (r: typeof base) => r.peakOccupancyPct - r.steadyStateTroughOccupancyPct;
  verify([100 * 2 ** (-24 / 2.5), base.plasmaTrough_nM, base.steadyStateTroughOccupancyPct],
    [spread(a), spread(b), b.steadyStateTroughOccupancyPct]);
});

it('C11 compares matched groups and a detection-only change', () => {
  const { run, verify, base } = lesson('C11', ada, {
    '清除率加速倍数': [3.5, 1.3], '耐受性上限': [5, 50],
  }, ['具备中和活性']);
  const [a, b] = [5, 50].map(assayDrugTolerance_ugMl => run({ assayDrugTolerance_ugMl, adaClMultiplier: 1.3, isNeutralizing: false }));
  expect(a.falseNegativeRiskAtWeek12).not.toBe(b.falseNegativeRiskAtWeek12);
  const { week12BiomarkerRedPct: early, week52BiomarkerRedPct: late } = base;
  verify([early, late, early - late], [a.week52TroughAdaPos_ugMl, a.week52BiomarkerRedPct, b.week52BiomarkerRedPct]);
});

it('C45 holds clearance fixed to isolate neutralization', () => {
  const { run, verify, base } = lesson('C45', ada, { '清除率加速倍数': [4.5, 2, 1.2] }, ['具备中和活性']);
  const light = run({ isNeutralizing: false, adaClMultiplier: 1.2 });
  verify([base.week52TroughAdaPos_ugMl, base.week52BiomarkerRedPct, run({ adaClMultiplier: 2 }).week52TroughAdaPos_ugMl],
    [run({ isNeutralizing: false }).week52BiomarkerRedPct, light.week52TroughAdaPos_ugMl, light.week52BiomarkerRedPct]);
});

it('C115 signed tolerance margins use the negative comparator', () => {
  const { run, verify, base } = lesson('C115', ada, { '耐受性上限': [8, 50] }, ['具备中和活性']);
  const no = run({ isNeutralizing: false });
  const x = base.week12TroughAdaNeg_ugMl;
  expect(no.week52TroughAdaPos_ugMl).toBe(base.week52TroughAdaPos_ugMl);
  expect(run({ assayDrugTolerance_ugMl: 50 }).falseNegativeRiskAtWeek12).toBe(false);
  verify([base.week52TroughAdaPos_ugMl, base.week52BiomarkerRedPct, no.week52BiomarkerRedPct], [x, 8 - x, 50 - x]);
});

it('C07 route buttons change both dose and interval', () => {
  const { run, verify, base } = lesson('C07', aria, { '绝对生物利用度': [0.52, 0.42, 0.65] }, ['载入静脉给药预设（750 mg，每 2 周）']);
  const iv = run({ route: 'IV_Q2W', dose_mg: 750 });
  const [a, b] = [0.42, 0.65].map(scBioavailability => run({ scBioavailability }).cavgSs_ugMl);
  verify([base.cavgSs_ugMl, base.cmaxSs_ugMl, iv.cavgSs_ugMl, iv.cmaxSs_ugMl], [a, b, b / a]);
});

it('C94 starts from the actual 500 mg preset', () => {
  const { run, verify, base } = lesson('C94', aria,
    { 'IV 单次剂量': [500], '典型清除率': [0.65, 0.37, 0.55] }, ['载入皮下注射笔预设（720 mg，每周）']);
  const other = run({ route: 'SC_QW', dose_mg: 720 });
  verify([base.cmaxSs_ugMl, base.cavgSs_ugMl, other.cmaxSs_ugMl, other.cavgSs_ugMl],
    [0.37, 0.55, 0.65].map(cl_Lday => run({ cl_Lday }).cavgSs_ugMl));
});

it('C03 distinguishes different analytes and clearance multipliers', () => {
  const { run, verify, base } = lesson('C03', adc,
    { 'DDI 载荷': [1.5, 1.2, 2], '载荷清除': [1, 0.7] }, ['游离载荷的 Cmax', 'C3 AUC']);
  const [a, b] = [1.2, 2].map(ddiAucFactor => run({ ddiAucFactor }));
  const c = run({ renalFactor: 0.7 });
  expect(a.adcCmax_ugMl).toBe(b.adcCmax_ugMl);
  verify([a.payloadAucCycle3_ngDayMl, b.payloadAucCycle3_ngDayMl, b.adcCmax_ugMl],
    [base.payloadAucCycle3_ngDayMl, c.payloadAucCycle3_ngDayMl, c.ildAnyGradePct]);
});

it('C18 scaling preserves a relative contrast', () => {
  const { run, verify, base } = lesson('C18', adc, { 'DDI 载荷': [1.8, 1] });
  const reference = run({ ddiAucFactor: 1 }).payloadAucCycle3_ngDayMl;
  const [a, b] = [100, 180].map(x => 0.8 * x);
  verify([base.payloadAucCycle3_ngDayMl, reference, base.payloadAucCycle3_ngDayMl / reference], [a, b, b / a]);
});

it('C29 separates summary contrasts from within-sample agreement', () => {
  const { run, verify, base } = lesson('C29', adc, { 'DDI 载荷': [1, 1.5] });
  const next = run({ ddiAucFactor: 1.5 });
  expect(base.adcCmax_ugMl).toBe(next.adcCmax_ugMl);
  verify([base.adcCmax_ugMl, base.payloadCmax_ngMl, next.payloadCmax_ngMl],
    [144.39 - 142.86, 100 * (3.558 / 2.909 - 1)]);
});

it('C83 compares peak and integrated exposure separately', () => {
  const { run, verify, base } = lesson('C83', adc, { 'DDI 载荷': [1, 1.5], '载荷清除': [1, 0.75] });
  const peak = base.payloadCmax_ngMl;
  const auc = base.payloadAucCycle3_ngDayMl;
  verify([peak, auc, 0.522 / peak, 3.13 / auc], [run({ ddiAucFactor: 1.5 }).payloadAucCycle3_ngDayMl,
    run({ ddiAucFactor: 1.5, renalFactor: 0.75 }).payloadAucCycle3_ngDayMl, 1.5 / 0.75]);
});

it('C08 checks the nonzero exponential tail independently', () => {
  const { run, verify, base } = lesson('C08', ldl, { '相对摄取倍数': [1, 0.65] }, ['增加第 90 天的负荷剂量']);
  const low = run({ hepaticUptakeFactor: 0.65 });
  verify([base.plasmaCmax_ngMl, base.plasmaCmax_ngMl * 2 ** (-48 / 9), base.day180LdlReductionPct],
    [run({ includeMonth3Booster: false }).day180LdlReductionPct, low.day180LdlReductionPct, low.timeAveragedLdlReductionPct]);
});

it('C44 keeps the dimensionless arithmetic separate from the LDL proxy', () => {
  const { verify, base } = lesson('C44', ldl, {}, ['第 180 天 LDL-C', '第 360 天 LDL-C']);
  const [x, y] = [3, 9].map(t => 100 * t / (1 + t));
  verify([base.day180LdlReductionPct, base.day360LdlReductionPct, base.day180LdlReductionPct - base.day360LdlReductionPct],
    [x, y, y - x, y / x]);
});

it('C99 the maintenance interval still matters without the extra event', () => {
  const { run, verify, base } = lesson('C99', ldl, { '维持给药间隔': [180, 360], '相对摄取倍数': [1.1, 0.65] }, ['增加第 90 天的负荷剂量']);
  const later = run({ maintenanceInterval_days: 360 });
  const low = run({ hepaticUptakeFactor: 0.65 });
  const extra = run({ includeMonth3Booster: true });
  expect(extra.plasmaCmax_ngMl).toBe(low.plasmaCmax_ngMl);
  verify([base.day180LdlReductionPct, base.day360LdlReductionPct, later.day180LdlReductionPct, later.day360LdlReductionPct],
    [low.day180LdlReductionPct, low.timeAveragedLdlReductionPct, extra.day180LdlReductionPct, extra.plasmaCmax_ngMl]);
});

it('C37 the two schedules rank differently for maximum and day 56', () => {
  const { run, verify, base } = lesson('C37', igg, { '加速倍数': [3.5] }, ['每 8 周一个周期，前 4 周每周给药一次', '持续每 2 周给药一次']);
  const steady = run({ regimen: 'CONTINUOUS_Q2W' });
  verify([base.nadirIggReductionPct, base.day56IggReductionPct, steady.nadirIggReductionPct, steady.day56IggReductionPct],
    [base.timeAveragedReductionPct, 100 / 2, 100 / 4]);
});

it('C40 does not treat an IgG output as substrate change', () => {
  const { run, verify, base } = lesson('C40', igg, { '加速倍数': [3.8] }, ['每 8 周一个周期，前 4 周每周给药一次', '持续每 2 周给药一次']);
  const cyclic = run({ regimen: 'CYCLIC_4QW_Q8W' });
  verify([base.day56IggReductionPct, 100 / 2.5, 100 * (1 - 1 / 2.5)],
    [base.timeAveragedReductionPct, cyclic.timeAveragedReductionPct, cyclic.day56IggReductionPct]);
});

it('C09 separates the toy power function and paired summary arithmetic', () => {
  const { base, verify } = lesson('C09', cells, { '基线肿瘤抗原负荷': [2] }, ['扩增峰 Cmax', 'Tmax D', '模型 CR 缓解概率']);
  const risk = base.severeCrsRiskPct;
  const cr = base.crProbabilityPct;
  verify([base.cmax_copiesUg, base.tmax_days, 5 ** 0.2], [risk, cr, risk - 54, cr - 92.6]);
});

it('C42 checks the reference denominator and 28-day average', () => {
  const { base, verify } = lesson('C42', cells, { '基线肿瘤抗原负荷': [0.5] }, ['首月暴露 AUC0-28d']);
  verify([base.cmax_copiesUg, base.cmax_copiesUg / 49425, 74 - base.severeCrsRiskPct],
    [base.auc0to28d_copiesDayUg, base.auc0to28d_copiesDayUg / 28, 100 - base.crProbabilityPct]);
});

it('C101 counts omitted endpoints rather than relabeling model outputs', () => {
  const { base, verify } = lesson('C101', cells, {}, ['扩增峰 Cmax', '模型重度 CRS 风险', 'copies/µg']);
  const reported = Object.keys(base).filter(k => /^tma(?!x)|transgene|antibodyTiter/i.test(k));
  verify([base.tmax_days, base.severeCrsRiskPct, reported.length], [100 * 12 / 80, 100 * 8 / 80, 100 * (12 - 8) / 80]);
});

it('C102 uses the separate summary and the correct complement', () => {
  const { base, verify } = lesson('C102', cells, { '基线肿瘤抗原负荷': [1.6] }, ['模型重度 CRS 风险']);
  verify([base.cmax_copiesUg, base.cmax_copiesUg / 36257, 54.1 - base.severeCrsRiskPct],
    [base.auc0to28d_copiesDayUg / 28, base.crProbabilityPct, 100 * (1 - base.crProbabilityPct / 100)]);
});
