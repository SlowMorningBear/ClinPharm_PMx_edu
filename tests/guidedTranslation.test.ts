import { readdirSync, readFileSync } from 'node:fs';
import { createElement, type FC } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CaseModuleSchema } from '../library/schema/schemas';
import { isSliderValue } from '../library/schema/sliderRanges';
import { matchesReading } from '../web/src/components/GuidedExercise';
import { SimulatorPresetProvider } from '../web/src/components/simulators/SimulatorPresetContext';
import { FoodFormulationSimulator } from '../web/src/components/simulators/FoodFormulationSimulator';
import { OptimusErSimulator } from '../web/src/components/simulators/OptimusErSimulator';
import { MabRegimenBridgeSimulator } from '../web/src/components/simulators/MabRegimenBridgeSimulator';
import { LaiFlipFlopSimulator } from '../web/src/components/simulators/AdvancedSimulatorsPack';
import { McpModDoseFindingSimulator } from '../web/src/components/simulators/FrontierPmxSimulatorsPack';
import {
  FihSadMadEscalationSimulator, FihSafetyMistSimulator, FihStartingDoseSimulator, HumanPkPredictionSimulator,
} from '../web/src/components/simulators/FihFrontierSimulatorsPack';
import { presetSchemas } from '../library/schema/presetParameters';
import type { SimulatorType } from '../library/schema/schemas';
import {
  evaluateFihSafetyAndMist, evaluateFihStartingDose, evaluateFoodAndFormulationBridge,
  evaluateMcpModDoseFinding, simulateFihSadMadEscalation, simulateHumanPkPrediction,
  simulateLaiFlipFlopTail, simulateMabRegimenBridge, simulateOptimusTradeoff,
} from '../web/src/engine/pkpdEngine';

type Settings = Record<string, number | string | boolean>;
type Numbers = Record<string, number | null>;

function readCards(type: SimulatorType, values: Settings): Numbers {
  switch (type) {
    case 'food_formulation_rba': {
      const p = presetSchemas[type].parse(values);
      const [, fasted, low, high] = evaluateFoodAndFormulationBridge(p).scenarios;
      return { fasted: fasted.aucRatio, low: low.aucRatio, high: high.aucRatio };
    }
    case 'optimus_er_tradeoff': {
      const p = presetSchemas[type].parse(values);
      const { selectedPoint: r, optimalDose_mg } = simulateOptimusTradeoff(p);
      return { auc: r.auc_ugHrMl, orr: r.orrPct, ae: r.grade3AePct, cui: r.utilityIndex,
        tablets: r.tabletsPerDay, grid: optimalDose_mg };
    }
    case 'fih_sad_mad_escalation': {
      const p = presetSchemas[type].parse(values);
      const r = simulateFihSadMadEscalation({
        startDose_mg: p.startDose, escalationScheme: p.scheme, powerBeta: p.beta,
        halfLife_hr: p.halfLife, dosingInterval_hr: p.tau, noaelAucCap_ugHrMl: p.cap,
      });
      return { rac: r.accumulationRatioRac, first: r.stoppingCohortIndex,
        highest: r.maxSafeCohortDose_mg, count: r.cohorts.filter(c => !c.breachesCap).length };
    }
    case 'fih_safety_margin_mist': {
      const p = presetSchemas[type].parse(values);
      const r = evaluateFihSafetyAndMist({
        hergIc50_uM: p.herg, humanCmaxTotal_uM: p.cmax, fuHuman: p.fuH, fuToxSpecies: p.fuA,
        metabolitePctHumanAuc: p.metPct, animalToHumanMetabRatio: p.metCov,
      });
      return { margin: r.hergSafetyMargin, peak: r.humanCmaxUnbound_uM, shift: r.unboundShiftFactor,
        flag: Number(r.mistTriggered), coverage: 100 * p.metCov };
    }
    case 'human_pk_ivive_allometry': {
      const p = presetSchemas[type].parse(values);
      const r = simulateHumanPkPrediction({
        ratCl_mLminKg: p.ratCl, dogCl_mLminKg: p.dogCl, cynoCl_mLminKg: p.cynoCl,
        fuHumanToCynoRatio: p.fuRatio, hepClint_uLmin1e6: p.hepClint, nonCypAoFraction: p.aoFrac,
      });
      return { b: r.allometricExponentB, simple: r.simpleAllometryCl_Lhr, roe: r.roeCorrectedCl_Lhr,
        cyno: r.cynoFuScaledCl_Lhr, naive: r.naiveIviveCl_Lhr, ao: r.aoAdjustedTrueCl_Lhr };
    }
    case 'mab_regimen_bridge': {
      const p = presetSchemas[type].parse(values);
      const r = simulateMabRegimenBridge(p);
      return { avg: r.ratioCavgPct, trough: r.ratioCtroughPct, max: r.ratioCmaxPct,
        refAvg: r.ref.cavgSs_ugMl, testAvg: r.test.cavgSs_ugMl, testTrough: r.test.ctroughSs_ugMl,
        end: r.series.at(-1)!.testConc_ugMl };
    }
    case 'mcp_mod_dose_finding': {
      const p = presetSchemas[type].parse(values);
      const r = evaluateMcpModDoseFinding({ ...p, ed50_mg: p.ed50 });
      return { contrast: r.maxMcpTStat, pair: r.maxPairwiseTStat, med: r.estimatedMed_mg,
        target: p.ed50 * p.targetDelta / (p.emaxEffect - p.targetDelta) };
    }
    case 'lai_flipflop_tail': {
      const p = presetSchemas[type].parse(values);
      const r = simulateLaiFlipFlopTail(p);
      return { apparent: r.apparentHalfLife_days, pre: r.preLastDose_ngMl, tail: r.daysInResistanceTail,
        lower: p.paIc90_ngMl / 2, upper: p.paIc90_ngMl * 4 };
    }
    case 'fih_starting_dose_translator': {
      const p = presetSchemas[type].parse(values);
      const r = evaluateFihStartingDose({
        modalityMode: p.modalityMode, toxSpecies: p.toxSpecies, noaelOrStd10_mgKg: p.noael,
        safetyFactor: p.sf, humanEc20_nM: p.ec20, humanVsToxAffinityRatio: p.affinityRatio,
        predHumanCl_Lhr: p.clLhr, v1_L: p.v1L, mw_Da: p.mwDa,
      });
      return { hed: r.hed_mg, mrsd: r.noaelMrsd_mg, s9: r.ichS9Dose_mg,
        mabel: r.mabelDose_mg, fold: r.noaelToMabelFold };
    }
    default: throw Error(type);
  }
}

const panels: Partial<Record<SimulatorType, FC>> = {
  food_formulation_rba: FoodFormulationSimulator, optimus_er_tradeoff: OptimusErSimulator,
  mab_regimen_bridge: MabRegimenBridgeSimulator, lai_flipflop_tail: LaiFlipFlopSimulator,
  mcp_mod_dose_finding: McpModDoseFindingSimulator, fih_sad_mad_escalation: FihSadMadEscalationSimulator,
  fih_safety_margin_mist: FihSafetyMistSimulator, fih_starting_dose_translator: FihStartingDoseSimulator,
  human_pk_ivive_allometry: HumanPkPredictionSimulator,
};
const labels: Record<string, string> = {
  tabletFrelVsFfp: '商业片有效相对暴露', lowFatFoodFactor: '低脂餐暴露倍数', highFatFoodFactor: '高脂餐暴露倍数',
  efficacyFloorRatio: '最低有效暴露', safetyCeilingRatio: '最高安全暴露',
  selectedDose_mg: '评估候选剂量', d50Abs_mg: 'D50,abs', ec50Eff_ugHrMl: 'EC50,eff', giToxSlopePer100mg: 'β_GI',
  startDose: 'Cohort 1 起始剂量', beta: '剂量比例幂指数', halfLife: '消除半衰期', cap: '红线 Cap',
  herg: '体外 hERG', cmax: '预测人治疗总 Cmax', fuH: '人血浆游离分数', fuA: '毒理动物游离分数',
  metPct: '人代谢物占总相关暴露', metCov: '毒理动物/人代谢物覆盖比',
  ratCl: '大鼠清除率', dogCl: '比格犬清除率', cynoCl: '食蟹猴清除率', fuRatio: '血浆游离分数比',
  hepClint: '人肝细胞', aoFrac: '醛氧化酶', clRef_Lday: '典型清除率', bodyWeight_kg: '患者体重',
  emaxEffect: '效应尺度', ed50: '设定 ED50', targetDelta: '临床相关阈值', residualSd: '终点残差标准差',
  nPerArm: '每剂量臂样本量', absorptionHalfLife_days: '储库慢释放半衰期', eliminationHalfLife_days: '真实系统消除',
  noael: '动物 NOAEL', sf: '安全系数 SF', ec20: '人源体外 MABEL EC20',
  affinityRatio: '亲和力敏化比', v1L: '中央室容积', clLhr: '预测人清除率', mwDa: '分子量 MW',
};
const buttons: Record<string, string> = {
  EMAX: '经典 Emax', DOG: '比格犬', TWO_FOLD_STANDARD: '剂量逐次加倍',
  MODIFIED_FIBONACCI: '改良斐波那契', ATD_THEN_BOIN: 'ATD → BOIN',
};
const files = readdirSync('library/cases');
function loadAct(id: string) {
  const file = files.find(name => name.startsWith(id + '-'));
  const lesson = CaseModuleSchema.parse(JSON.parse(readFileSync('library/cases/' + file, 'utf8')));
  return lesson.act3Quantitative;
}

function renderControls(type: SimulatorType, p: Settings, patch: Settings) {
  const params = { ...p, ...patch };
  const html = renderToStaticMarkup(createElement(SimulatorPresetProvider, {
    params, children: createElement(panels[type]!),
  }));
  const ranges = html.match(/<label\b.*?<\/label>/gs) ?? [];
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'tau' || typeof value === 'string') {
      const text = key === 'tau' ? 'MAD Q' + value + 'H' : buttons[String(value)];
      expect(html).toContain(text);
    } else {
      const input = ranges.find(block => block.includes(labels[key]))?.match(/<input[^>]+type="range"[^>]*>/)?.[0];
      expect(input, key).toBeDefined();
      const attr = (name: string) => Number(new RegExp(' ' + name + '="([^"]+)"').exec(input!)?.[1]);
      expect(attr('value'), key).toBe(value);
      expect(isSliderValue(Number(value), { min: attr('min'), max: attr('max'), step: attr('step') }), key).toBe(true);
    }
  }
  return html;
}

// Standalone hand calculations. These are deliberately separate from the static food and depot plots.
const area = (v: number[]) => v.slice(1).reduce((sum, x, i) => sum + (x + v[i]) / 2 * 2, 0);
const lowerLimit = (cv: number) => 0.96 * Math.exp(-1.717 * Math.sqrt(2 * Math.log1p(cv ** 2) / 24));
const gap = (value: number) => value - 0.8;
const released = (t80: number) => 100 * (1 - Math.exp(-Math.log(5) * 12 / t80));
function endpointGap(clRef_Lday: number) {
  const p = loadAct('C90').simulatorPreset!.params;
  const { testTrough, end } = readCards('mab_regimen_bridge', { ...p, clRef_Lday });
  return testTrough! - end!;
}

// Each row is one exercise. Patches are relative to the case preset, followed by ordered
// card names. Arithmetic entries are independent exercises or cross-checks in the instructions.
type Reading = [Settings, string] | number;
const plans: Record<string, [Reading[], Reading[]]> = {
  C69: [
    [[{}, 'hed mrsd mabel']],
    [[{affinityRatio: 1}, 'mabel'], [{affinityRatio: 10}, 'mabel'], [{affinityRatio: 10, sf: 50}, 'mrsd mabel']],
  ],
  C80: [
    [[{}, 'mabel hed'], [{affinityRatio: 1}, 'mabel hed']],
    [[{}, 'mrsd'], [{sf: 60}, 'mrsd mabel']],
  ],
  C81: [
    [[{}, 'hed s9'], [{toxSpecies: 'DOG', noael: 3}, 'hed s9']],
    [[{}, 'mabel s9'], [{affinityRatio: 4}, 'mabel s9']],
  ],
  C87: [
    [[{}, 'mabel mrsd'], [{sf: 60}, 'mrsd mabel']],
    [[{sf: 60, ec20: 1.7, affinityRatio: 8, v1L: 3}, 'mabel fold'], [{sf: 60, ec20: 0.5, affinityRatio: 8, v1L: 3}, 'mabel fold']],
  ],
  C89: [
    [[{}, 'mrsd mabel'], [{noael: 50}, 'mrsd mabel']],
    [[{}, 'mabel'], 3 * 1000, [{v1L: 3.5}, 'mabel'], [{v1L: 3.5, ec20: 0.8}, 'mabel']],
  ],
  C98: [
    [[{noael: 3, sf: 10, ec20: 15, affinityRatio: 1, clLhr: 5}, 'hed mrsd mabel']],
    [[{affinityRatio: 1}, 'mabel'], [{affinityRatio: 5}, 'mabel mrsd']],
  ],
  C100: [
    [[{noael: 2.5}, 'hed mrsd'], [{noael: 2.5, sf: 30}, 'mrsd'], 150 / 15],
    [[{affinityRatio: 1}, 'mabel'], [{affinityRatio: 5}, 'mabel hed']],
  ],
  C17: [
    [[{tabletFrelVsFfp: 1.35, lowFatFoodFactor: 2.4, highFatFoodFactor: 3.8, efficacyFloorRatio: 1.8, safetyCeilingRatio: 4.5}, 'fasted low high']],
    [[{tabletFrelVsFfp: 1.01, lowFatFoodFactor: 2.4, highFatFoodFactor: 3.8, efficacyFloorRatio: 1.8, safetyCeilingRatio: 4.5}, 'low high'], [{tabletFrelVsFfp: 2, lowFatFoodFactor: 2.4, highFatFoodFactor: 10, efficacyFloorRatio: 1.8, safetyCeilingRatio: 4.5}, 'fasted high']],
  ],
  C24: [
    [[0, 2, 4, 3, 0].indexOf(4) * 2, area([0, 8, 2, 0, 0]), area([0, 2, 4, 3, 0]), 100 * (1 - 4 / 8), 100 * (1 - 18 / 20)],
    [[0, 5.6, 2.8, 1.2, 0].indexOf(5.6) * 2, area([0, 5.6, 2.8, 1.2, 0]), 100 * (5.6 - 4) / (8 - 4)],
  ],
  C34: [
    [lowerLimit(0.2), lowerLimit(0.45)],
    [gap(0.96), gap(0.84), gap(0.79)],
  ],
  C48: [
    [[{}, 'low high'], [{highFatFoodFactor: 0.1}, 'high']],
    [80 * Math.sqrt(0.1 / 1.9), 1 / (1 - 0.9), 0.1 / (1 - 0.9)],
  ],
  C73: [
    [[{tabletFrelVsFfp: 1.15, lowFatFoodFactor: 2.6, highFatFoodFactor: 4.2, efficacyFloorRatio: 1.8, safetyCeilingRatio: 4.5}, 'fasted low high']],
    [[{tabletFrelVsFfp: 2.2, lowFatFoodFactor: 1.15, highFatFoodFactor: 1.3, efficacyFloorRatio: 1.8, safetyCeilingRatio: 4.5}, 'low high'], [{tabletFrelVsFfp: 1.7, lowFatFoodFactor: 1.15, highFatFoodFactor: 1.3, efficacyFloorRatio: 1.8, safetyCeilingRatio: 4.5}, 'fasted high']],
  ],
  C113: [
    [[{}, 'low high'], 0.72 - 0.70, [{highFatFoodFactor: 0.36}, 'high']],
    [[{tabletFrelVsFfp: 1.8}, 'fasted'], [{tabletFrelVsFfp: 2}, 'fasted low high']],
  ],
  C02: [
    [[{selectedDose_mg: 240}, 'auc orr'], [{selectedDose_mg: 480}, 'auc orr'], [{selectedDose_mg: 960}, 'auc orr']],
    [[{selectedDose_mg: 240}, 'orr'], [{selectedDose_mg: 240, ec50Eff_ugHrMl: 50}, 'orr auc'], [{selectedDose_mg: 180, ec50Eff_ugHrMl: 50}, 'orr'], [{selectedDose_mg: 480, ec50Eff_ugHrMl: 50}, 'orr']],
  ],
  C16: [
    [[{selectedDose_mg: 120}, 'orr ae cui'], [{selectedDose_mg: 160}, 'orr ae cui']],
    [[{selectedDose_mg: 80}, 'auc'], [{selectedDose_mg: 120}, 'auc'], [{selectedDose_mg: 160}, 'auc']],
  ],
  C27: [
    [[{selectedDose_mg: 400}, 'auc orr ae'], [{selectedDose_mg: 260}, 'auc orr ae']],
    [[{selectedDose_mg: 200}, 'auc'], [{selectedDose_mg: 400}, 'auc'], 60 * 1.7],
  ],
  C51: [
    [[{selectedDose_mg: 240}, 'auc orr'], [{selectedDose_mg: 600}, 'auc orr']],
    [[{selectedDose_mg: 600}, 'orr ae cui'], [{selectedDose_mg: 900}, 'orr ae cui']],
  ],
  C86: [
    [[{selectedDose_mg: 240}, 'orr tablets'], [{selectedDose_mg: 480}, 'orr tablets'], [{selectedDose_mg: 960}, 'orr tablets']],
    [[{}, 'grid'], [{d50Abs_mg: 80}, 'grid cui'], [{d50Abs_mg: 80, giToxSlopePer100mg: 0.35}, 'grid cui']],
  ],
  C74: [
    [[{}, 'rac first'], [{beta: 1.45, halfLife: 32, cap: 350}, 'rac first']],
    [[{beta: 1.45, halfLife: 32, cap: 350, startDose: 5}, 'first highest'], [{beta: 1.45, halfLife: 32, cap: 350, startDose: 5, scheme: 'MODIFIED_FIBONACCI'}, 'first highest']],
  ],
  C77: [
    [[{startDose: 10, scheme: 'TWO_FOLD_STANDARD'}, 'rac first'], 1.8 * 40 ** 1.35, 3.6 * 40 ** 1.35],
    [[{}, 'first highest'], [{scheme: 'TWO_FOLD_STANDARD'}, 'first highest']],
  ],
  C82: [
    [[{beta: 1.35, cap: 350, halfLife: 24}, 'first highest'], [{beta: 1, cap: 350, halfLife: 24}, 'first highest']],
    [[{beta: 1.35, cap: 350, halfLife: 24, scheme: 'MODIFIED_FIBONACCI'}, 'highest'], [{beta: 1.35, cap: 350, halfLife: 24, scheme: 'ATD_THEN_BOIN'}, 'highest'], [{beta: 1.35, cap: 350, halfLife: 24, scheme: 'ATD_THEN_BOIN', tau: 12}, 'rac highest']],
  ],
  C103: [
    [[{scheme: 'TWO_FOLD_STANDARD', startDose: 5, halfLife: 48, beta: 1.35}, 'count rac'], [{scheme: 'TWO_FOLD_STANDARD', startDose: 5, halfLife: 48, beta: 0.65}, 'count rac']],
    [[{halfLife: 48, tau: 12}, 'rac'], [{halfLife: 48, tau: 24}, 'rac'], [{halfLife: 48, tau: 168}, 'rac']],
  ],
  C72: [
    [[{herg: 8}, 'peak margin shift'], [{herg: 8, fuA: 0.2}, 'margin shift']],
    [[{herg: 8, cmax: 1.1}, 'peak margin flag'], [{herg: 8, cmax: 1.1, metPct: 16, metCov: 0.25}, 'flag margin']],
  ],
  C75: [
    [[{herg: 4.5, fuH: 0.1, fuA: 0.03}, 'peak margin shift'], 4.5 / 3],
    [[{herg: 4.5, fuH: 0.1, fuA: 0.03}, 'margin'], [{herg: 7.5, fuH: 0.1, fuA: 0.03}, 'margin'], [{herg: 7.5, fuH: 0.1, fuA: 0.03, cmax: 2.2}, 'margin']],
  ],
  C76: [
    [[{}, 'coverage flag'], [{metCov: 0.5}, 'coverage flag']],
    [[{metPct: 18, metCov: 0.65}, 'flag'], [{metPct: 8, metCov: 0.2}, 'flag'], [{metPct: 10, metCov: 0.2}, 'flag']],
  ],
  C114: [
    [[{}, 'coverage flag'], 52 + 29, 100 - 52 - 29],
    [200 * 0.25, [{}, 'flag'], 200 * 0.65, [{metCov: 0.65}, 'flag']],
  ],
  C70: [
    [[{ratCl: 14, cynoCl: 12, dogCl: 26, fuRatio: 0.5}, 'b simple roe cyno']],
    [[{fuRatio: 0.5}, 'cyno'], [{fuRatio: 2}, 'cyno'], [{fuRatio: 4}, 'cyno roe']],
  ],
  C71: [
    [[{aoFrac: 0}, 'naive ao'], [{aoFrac: 0.75}, 'ao']],
    [[{aoFrac: 0.75, hepClint: 5}, 'naive ao'], [{aoFrac: 0.75, hepClint: 50}, 'naive ao']],
  ],
  C79: [
    [[{ratCl: 75, cynoCl: 5.5, dogCl: 6, hepClint: 4, aoFrac: 0}, 'b simple cyno naive']],
    [[{hepClint: 4, cynoCl: 16, fuRatio: 1, aoFrac: 0}, 'naive cyno'], [{hepClint: 95, cynoCl: 16, fuRatio: 1, aoFrac: 0}, 'naive cyno']],
  ],
  C05: [
    [[{}, 'avg trough max']],
    [[{}, 'testTrough'], [{clRef_Lday: 0.35}, 'testTrough trough avg']],
  ],
  C22: [
    [[{}, 'refAvg testAvg avg trough']],
    [[{}, 'testAvg'], [{bodyWeight_kg: 75}, 'testAvg avg trough']],
  ],
  C36: [
    [[{}, 'avg trough max']],
    [[{}, 'testTrough'], [{clRef_Lday: 0.18}, 'testTrough trough avg']],
  ],
  C90: [
    [[{}, 'testTrough trough'], endpointGap(0.07)],
    [[{clRef_Lday: 0.14}, 'testTrough trough'], endpointGap(0.14)],
  ],
  C65: [
    [[{}, 'contrast pair med'], [{emaxEffect: 16, targetDelta: 11}, 'contrast pair med']],
    [[{trueShape: 'EMAX', ed50: 35}, 'med target'], [{trueShape: 'EMAX', ed50: 65}, 'med target']],
  ],
  C116: [
    [[{}, 'contrast pair med'], 55 * 5],
    [[{}, 'contrast'], [{residualSd: 34}, 'contrast'], [{residualSd: 34, nPerArm: 95}, 'contrast']],
  ],
  C21: [
    [[{}, 'apparent pre'], [{eliminationHalfLife_days: 10}, 'apparent pre'], [{absorptionHalfLife_days: 70}, 'apparent']],
    [[{}, 'lower upper tail'], [{absorptionHalfLife_days: 70}, 'tail']],
  ],
  C35: [
    [[{absorptionHalfLife_days: 3}, 'pre'], [{absorptionHalfLife_days: 14}, 'pre'], [{absorptionHalfLife_days: 42}, 'pre']],
    [released(6), released(10), released(16), released(20)],
  ],
};

it.each(Object.entries(plans))('%s replays both exercises on reachable controls and checks the answer key', (id, exercises) => {
  const act = loadAct(id);
  const p = act.simulatorPreset!.params;
  const type = act.simulatorType;
  expect(act.guidedExperimentsZh).toHaveLength(2);
  renderControls(type, p, {});
  if (id === 'C34') {
    for (const tabletFrelVsFfp of [0.96, 0.84, 0.79]) {
      const patch = { tabletFrelVsFfp };
      renderControls(type, p, patch);
      expect(readCards(type, { ...p, ...patch }).fasted).toBe(tabletFrelVsFfp);
    }
  }
  exercises.forEach((steps, index) => {
    const task = act.guidedExperimentsZh[index].task!;
    expect(task.id).toBe(id + '-E' + (index + 1));
    expect(task.startZh).toMatch(/^载入本案参数/);
    expect(task.rubricZh.length).toBeGreaterThanOrEqual(2);
    const readings = steps.flatMap(step => {
      if (typeof step === 'number') return [step];
      const [patch, names] = step;
      const html = renderControls(type, p, patch);
      const cards = readCards(type, { ...p, ...patch });
      return names.split(' ').map(name => {
        const reading = cards[name];
        expect(Number.isFinite(reading), name).toBe(true);
        // Check the visible result, including text-only threshold cards. Hand calculations
        // (e.g. the Emax inverse and unit conversions) have no matching numerical card.
        if (name === 'flag') expect(html).toContain(reading ? '触发复核' : '未触发');
        else if (!['coverage', 'lower', 'target'].includes(name)) {
          expect(html.includes(String(Number(reading!.toPrecision(12)))), name + ' = ' + reading).toBe(true);
        }
        return reading;
      });
    });
    expect(task.checks).toHaveLength(readings.length);
    task.checks.forEach((check, j) => {
      expect(check.tolerance).toBeLessThanOrEqual(0.05);
      expect(matchesReading(String(readings[j]), check), check.labelZh).toBe(true);
      expect(matchesReading(String(readings[j]! + Math.max(0.001, 3 * check.tolerance)), check), check.labelZh).toBe(false);
    });
  });
});

it('independently checks scale, exposure and fixed-interval units for the nine simulator families', () => {
  expect(Object.keys(plans)).toHaveLength(37);
  for (const id of Object.keys(plans)) {
    const { simulatorType: type, simulatorPreset } = loadAct(id);
    const p = simulatorPreset!.params;
    const n = (k: string) => Number(p[k]);
    const c = readCards(type, p);
    if (type === 'fih_starting_dose_translator') {
      // nM -> mol/L -> g/L -> mg/L, then use central volume or volume cleared in a day.
      const mgL = n('ec20') * 1e-9 * n('mwDa') * 1000;
      expect(c.mabel).toBeCloseTo(mgL * (p.modalityMode === 'HIGH_RISK_BIOLOGIC' ? n('v1L') : n('clLhr') * 24), 6);
      const km = p.toxSpecies === 'RAT' ? 6 : 12;
      expect(c.mrsd).toBeCloseTo(n('noael') * km / 37 * 60 / n('sf'), 3);
    } else if (type === 'food_formulation_rba') {
      expect(c.high! / c.fasted!).toBeCloseTo(n('highFatFoodFactor'), 8);
    } else if (type === 'optimus_er_tradeoff') {
      const exposure = n('aucMax_ugHrMl') / (1 + n('d50Abs_mg') / n('selectedDose_mg'));
      expect(c.auc).toBeCloseTo(exposure, 2);
      expect(c.orr).toBeCloseTo(n('emaxOrrPct') / (1 + (n('ec50Eff_ugHrMl') / exposure) ** 1.5), 1);
    } else if (type === 'fih_sad_mad_escalation') {
      expect(c.rac).toBeCloseTo(1 / (1 - 2 ** (-n('tau') / n('halfLife'))), 2);
    } else if (type === 'fih_safety_margin_mist') {
      expect(c.margin).toBeCloseTo(n('herg') / (n('cmax') * n('fuH')), 1);
      expect(c.shift).toBeCloseTo(n('fuH') / n('fuA'), 2);
    } else if (type === 'human_pk_ivive_allometry') {
      const intrinsic = n('hepClint') * 216000 * 60 / 1e6;
      expect(c.naive).toBeCloseTo(1 / (1 / 90 + 1 / (0.15 * intrinsic)), 2);
    } else if (type === 'mab_regimen_bridge') {
      const rate = n('testDose_mg') / n('testInterval_days');
      expect(c.avg).toBeCloseTo(100 * rate / (n('refDose_mg') / n('refInterval_days')), 1);
    } else if (type === 'mcp_mod_dose_finding') {
      const next = readCards(type, { ...p, residualSd: 34 });
      expect(next.contrast! * 34 / n('residualSd')).toBeCloseTo(c.contrast!, 1);
    } else if (type === 'lai_flipflop_tail') {
      const ka = Math.LN2 / n('absorptionHalfLife_days'), ke = Math.LN2 / n('eliminationHalfLife_days');
      const history = Array.from({ length: n('nDosesBeforeStop') - 1 }, (_, i) => 56 * (i + 1));
      const total = history.reduce((sum, t) => sum + Math.exp(-ka * t) - Math.exp(-ke * t), 0);
      expect(c.pre).toBeCloseTo(n('dose_mg') * 1000 / 12 * ka / (ke - ka) * total, 1);
    }
  }
});
