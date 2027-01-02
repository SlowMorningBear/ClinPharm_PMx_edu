import { readdirSync, readFileSync } from 'node:fs';
import { createElement, type FC } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CaseModuleSchema, GuidedTaskSchema, type CaseModule } from '../library/schema/schemas';
import { presetSchemas as schemas } from '../library/schema/presetParameters';
import { SimulatorPresetProvider, type SimulatorPresetParams } from '../web/src/components/simulators/SimulatorPresetContext';
import { DdiCqtcLabSimulator } from '../web/src/components/simulators/DdiCqtcLabSimulator';
import { TceMabelSudSimulator } from '../web/src/components/simulators/TceMabelSudSimulator';
import { VaccinePersistenceSimulator } from '../web/src/components/simulators/FrontierPmxSimulatorsPack';
import * as models from '../web/src/engine/pkpdEngine';

const files = readdirSync('library/cases');
const ids = [
  'C49', 'C50', 'C52', 'C54', 'C06', 'C20', 'C31', 'C32', 'C12', 'C23', 'C33', 'C58',
  'C59', 'C62', 'C78', 'C19', 'C95', 'C04', 'C85', 'C55', 'C60', 'C64', 'C57', 'C67',
  'C13', 'C56', 'C61', 'C63', 'C66', 'C14', 'C68', 'C104', 'C10', 'C53', 'C01', 'C84',
];

// Read the live cards for tabs with defaults independent of the main lesson preset.
function panel(component: FC, params: SimulatorPresetParams) {
  const text = renderToStaticMarkup(createElement(SimulatorPresetProvider, {
    params, children: createElement(component),
  })).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return (pattern: RegExp) => {
    const match = text.match(pattern);
    expect(match, String(pattern)).not.toBeNull();
    return Number(match![1]);
  };
}

// Each pair follows the two prompts, including paper calculations that use rounded card values.
// Validate every changed input through the same grid and enum rules as the original preset.
function replay({ id, act3Quantitative: act }: CaseModule): [number[], number[]] {
  const params = act.simulatorPreset!.params;
  function scenario<P>(schema: { parse(input: unknown): P }) {
    return (changes: Partial<P> = {}) => schema.parse({ ...params, ...changes });
  }

  switch (id) {
    case 'C49': case 'C50': case 'C52': case 'C54': {
      const input = scenario(schemas.blq_m3_tvc_bias);
      const run = models.simulateBlqAndTvcBias;
      const a = run(input());
      if (id === 'C49') {
        const b = run(input({ blqFractionPct: 5 }));
        const f = input().blqFractionPct / 100;
        return [[a.m1DropHalfLife_hr, a.m3LikelihoodHalfLife_hr, 100 * f * (0.95 + 0.85 * f)],
          [a.m1DropHalfLife_hr - a.m3LikelihoodHalfLife_hr, b.m1DropHalfLife_hr - b.m3LikelihoodHalfLife_hr, b.m1BiasPct]];
      }
      if (id === 'C50') {
        const zero = run(input({ cachexiaClConfoundingStrength: 0 }));
        const more = run(input({ blqFractionPct: 35 }));
        return [[a.naiveQ4VsQ1OsHr, a.adjustedQ4VsQ1OsHr, zero.naiveQ4VsQ1OsHr],
          [a.m1DropHalfLife_hr, more.m1DropHalfLife_hr, more.naiveQ4VsQ1OsHr]];
      }
      if (id === 'C52') {
        const truth = input().trueHalfLife_hr;
        const b = run(input({ blqFractionPct: 10 }));
        const c = run(input({ blqFractionPct: 10, cachexiaClConfoundingStrength: 0.25 }));
        return [[Math.abs(a.m1DropHalfLife_hr - truth), Math.abs(a.m3LikelihoodHalfLife_hr - truth)],
          [b.m1BiasPct, b.naiveQ4VsQ1OsHr, c.naiveQ4VsQ1OsHr]];
      }
      const b = run(input({ blqFractionPct: 15 }));
      return [[a.m1DropHalfLife_hr, b.m1DropHalfLife_hr, b.m3LikelihoodHalfLife_hr],
        [a.m1BiasPct, 120 * 0.8 / (100 * 0.8), 120 * 0.8 / 100]];
    }
    case 'C06': case 'C20': case 'C31': case 'C32': {
      const input = scenario(schemas.ddi_cqtc_lab);
      const a = models.evaluateIchM12Ddi(input());
      const qt = (multiple: number, negative = true) => {
        const read = panel(DdiCqtcLabSimulator, input({
          tab: 'cqtc', supratherapeuticMultiplier: multiple, hasNegativeS7bDoubleNegative: negative,
        }));
        return { upper: read(/HCES \([.\d]+×\) 90% 上限 ([.\d]+) ms/), mean: read(/HCES \([.\d]+×\) 均值 ([.\d]+) ms/) };
      };
      if (id === 'C06') {
        const b = models.evaluateIchM12Ddi(input({ imaxU_uM: 0.04 }));
        return [[a.objectAucr, a.r1Gut, b.r1Systemic], [qt(2).upper, qt(2.1).upper, qt(2.1, false).upper]];
      }
      if (id === 'C20') {
        const b = models.evaluateIchM12Ddi(input({ fmCyp3a4: 0.50 }));
        return [[1 - input().fmCyp3a4 * input().inhibitorEfficiency, a.objectAucr, b.objectAucr],
          [qt(2).upper, qt(3).mean, qt(3).upper]];
      }
      if (id === 'C31') {
        const b = models.evaluateIchM12Ddi(input({ inhibitorEfficiency: 0.50 }));
        return [[a.objectAucr, b.objectAucr, b.r1Systemic], [0.8 / 0.5, a.objectAucr * 0.8 / 0.5, a.objectAucr]];
      }
      const b = models.evaluateIchM12Ddi(input({ imaxU_uM: 0.01 }));
      const group2 = a.objectAucr * 2;
      return [[a.r1Systemic, b.r1Systemic, b.r1Gut], [group2, group2 / 2, group2 / 1]];
    }
    case 'C12': case 'C23': case 'C33': {
      const input = scenario(schemas.organ_impairment_label);
      const row = (name: string, p = input()) =>
        models.evaluateOrganImpairmentLabeling(p).rows.find(r => r.group.startsWith(name))!;
      if (id === 'C12') {
        const base = row('Severe HI');
        const high = input({ feRenal: 0.75 });
        return [[base.totalAucRatio, base.unboundAucRatio, row('Severe HI', input({ fuImpaired: 0.05 })).unboundAucRatio],
          [Math.max(base.unboundAucRatio, row('Severe RI').unboundAucRatio),
            row('Severe RI', high).unboundAucRatio, row('Severe HI', high).unboundAucRatio]];
      }
      if (id === 'C23') {
        const fe = input().feRenal;
        const base = row('Severe RI');
        const changed = input({ fuImpaired: 0.04 });
        return [[row('Moderate RI').unboundAucRatio, row('Moderate HI').unboundAucRatio, 1 / (fe * 0.45 + (1 - fe) * 0.5)],
          [base.totalAucRatio, base.unboundAucRatio, row('Severe RI', changed).unboundAucRatio, row('Severe HI', changed).unboundAucRatio]];
      }
      const low = input({ feRenal: 0.05 });
      const high = row('Moderate RI', input({ feRenal: 0.90 }));
      return [['Reference', 'Mild RI', 'Moderate RI'].map(group => row(group, low).totalAucRatio),
        [row('Moderate RI', low).unboundAucRatio, high.totalAucRatio, high.unboundAucRatio]];
    }
    case 'C58': case 'C59': {
      const input = scenario(schemas.disease_prog_rtte);
      const run = (p = input()) => models.simulateDiseaseProgAndRtte({
        mechanism: p.mech, naturalSlopePerYear: p.slope, drugEffectPct: p.effect,
        delayedStartSwitchMonth: 12, baselineAnnualEventRate: p.baseRate,
      });
      const a = run();
      if (id === 'C58') {
        const offset = run(input({ mech: 'SYMPTOMATIC_OFFSET' }));
        const weak = run(input({ effect: 15 }));
        expect(weak.meetsExerciseCutoff).toBe(false);
        return [[a.month12Delta, offset.month12Delta, offset.month24DelayedStartDelta],
          [a.month24DelayedStartDelta, weak.month12Delta, weak.month24DelayedStartDelta]];
      }
      const b = run(input({ effect: 40 }));
      return [[a.rtteHazardRatio, a.activeAnnualEventRate, run(input({ baseRate: 15 })).activeAnnualEventRate],
        [b.rtteHazardRatio, b.activeAnnualEventRate, b.activeAnnualEventRate / 2]];
    }
    case 'C62': case 'C78': {
      const input = scenario(schemas.pbpk_tdi_autoinduction);
      const run = (p = input()) => models.simulatePbpkTdiAutoInduction({
        inhibitorConc_uM: p.inhibitorConc, kinact_perHr: p.kinact, ki_uM: p.ki, emaxInduction: p.emaxInd,
        ec50Ind_uM: p.ec50Ind, cyp3a4HalfLife_hr: p.cypT12, victimFmCyp3a4: p.fm, victimFgBaseline: p.fg0,
      });
      const a = run();
      const mixed = run(input({ emaxInd: 6 }));
      if (id === 'C62') {
        const slow = run(input({ cypT12: 72 }));
        return [[a.washoutDay3Aucr, slow.washoutDay3Aucr, slow.daysTo80PctRecovery],
          [a.day14Aucr, mixed.day14ActiveHepaticCypPct, mixed.day14ActiveGutCypPct, mixed.day14Aucr]];
      }
      const secondPreset = run(input({ inhibitorConc: 1.2, kinact: 0, emaxInd: 8, ec50Ind: 1 }));
      return [[a.day14Aucr, mixed.day14Aucr, mixed.washoutDay3Aucr],
        [a.washoutDay3Aucr, secondPreset.day14Aucr, secondPreset.washoutDay3Aucr]];
    }
    case 'C19': case 'C95': {
      const input = scenario(schemas.antimicrobial_pta);
      const a = models.simulateAntimicrobialPta(input());
      const rate = (targetFtGtMicPct: number) => models.simulateAntimicrobialPta(input({ targetFtGtMicPct })).ptaAtTargetMicPct;
      const p = a.ptaAtTargetMicPct;
      return id === 'C19'
        ? [[a.typicalFtGtMicPct, p, Math.round(p * 99 / 100)], [rate(80), rate(70), a.typicalFtGtMicPct]]
        : [[a.typicalFtGtMicPct, p, input().interval_hr * (1 - a.typicalFtGtMicPct / 100)], [p, rate(100), p - rate(100)]];
    }
    case 'C04': case 'C85': {
      const input = scenario(schemas.rlt_dosimetry);
      const run = models.simulateRltDosimetry;
      const a = run(input());
      const b = run(input({ clcr_mLMin: 25 }));
      if (id === 'C04') {
        const physical = input().tHalfPhys_hr;
        const effective = 1 / (1 / physical + 1 / a.tHalfBiolPatient_hr);
        expect(Math.abs(effective - a.tHalfEff_hr)).toBeLessThan(0.051);
        return [[a.tHalfBiolPatient_hr, physical, a.tHalfEff_hr], [a.kidneyTotalDose_Gy, b.kidneyTotalDose_Gy, b.redMarrowTotalDose_Gy]];
      }
      const c = run(input({ tHalfBiolNormal_hr: 84 }));
      const moderate = run(input({ clcr_mLMin: 45 })).kidneyTotalDose_Gy;
      return [[a.tHalfEff_hr, c.tHalfEff_hr, c.kidneyTotalDose_Gy], [moderate, b.kidneyTotalDose_Gy, b.kidneyTotalDose_Gy - moderate]];
    }
    case 'C55': case 'C60': {
      const input = scenario(schemas.mbma_benchmark_pos);
      const run = (p = input()) => models.simulateMbmaBenchmarkPos({
        candidateDose_mg: p.dose, candidateEmaxPct: p.emax, candidateEd50_mg: p.ed50,
        socResponsePct: p.soc, tppMarginPct: p.tpp, betweenTrialTauPct: p.tau, phase3SampleSizePerArm: p.nArm,
      });
      const a = run();
      if (id === 'C55') {
        const b = run(input({ dose: 150 }));
        return [[input().soc + input().tpp, a.probBeatTppPct, run(input({ tau: 10 })).probBeatTppPct],
          [a.deltaVsSocPct, b.deltaVsSocPct, b.deltaVsSocPct - input().tpp, b.probBeatTppPct]];
      }
      const [small, large] = [120, 240].map(nArm => run(input({ nArm })).probBeatTppPct);
      return [[a.deltaVsSocPct, a.probBeatTppPct, run(input({ tau: 1 })).probBeatTppPct],
        [small, large, large - small, Math.hypot(input().tau, 3)]];
    }
    case 'C64': {
      const input = scenario(schemas.local_pbbm_ivpt);
      const run = (p = input()) => models.simulateLocalPbbmIvptVbe({
        testViscosityRatio: p.visc, testSolubilityRatio: p.sol, stratumCorneumKp_cmHr: p.kp,
        ivptInterDonorCvPct: p.cv, nDonorsPerArm: p.donors,
      });
      const changed = run(input({ visc: 1.05 }));
      const widths = [25, 50].map(cv => {
        const r = run(input({ cv }));
        expect(r.jmaxGmr).toBe(run().jmaxGmr);
        return r.aucCiHigh - r.aucCiLow;
      });
      return [[run().aucDermisGmr, changed.aucDermisGmr, changed.aucCiLow, changed.aucCiHigh], [...widths, run().jmaxGmr]];
    }
    case 'C57': {
      const input = scenario(schemas.doptimal_fim_design);
      const run = (p = input()) => models.evaluateDOptimalFimDesign({
        designPreset: p.designPreset, nSubjects: p.nSubj, propResidualCvPct: p.cv,
      });
      const a = run();
      const b = run(input({ designPreset: 'D_OPTIMAL_4PT' }));
      const c = run(input({ nSubj: 60 }));
      return [[a.kaRsePct, a.dEfficiencyPct, b.kaRsePct, b.dEfficiencyPct], [c.kaRsePct, c.clRsePct, c.dEfficiencyPct]];
    }
    case 'C67': {
      const read = panel(VaccinePersistenceSimulator, params);
      const infection = read(/M12 防感染保护力 ([.\d]+)%/);
      const severe = read(/M12 防重症保护力 ([.\d]+)%/);
      const count = read(/VE≥50% 观测点数 (\d+) \//);
      const points = 24 + 1;
      return [[infection, severe, severe - infection], [read(/M6 防感染保护力 ([.\d]+)%/), points, points - count]];
    }
    case 'C13': {
      const a = models.simulateProtacDegrader(schemas.protac_degrader_pkpd.parse(params));
      return [[a.cmax_nM, a.hookPeakConc_nM, a.cmax_nM / a.hookPeakConc_nM],
        [a.maxTargetDegradationPct - a.troughTargetDegradationPct, 100 - a.troughTargetDegradationPct]];
    }
    case 'C56': {
      const input = scenario(schemas.friberg_myelosuppression);
      const run = (p = input()) => models.simulateFribergMyelosuppression({
        dose_mg: p.dose, schedule: p.schedule, baselineAnc: 4.2,
        mtt_hr: p.mtt, feedbackGamma: p.gamma, drugSlope_perUgMl: p.slope,
      });
      const a = run();
      const b = run(input({ schedule: 'Q21D' }));
      const c = run(input({ mtt: 140, gamma: 0.10 }));
      return [[a.nadirAnc, a.timeToNadir_days, b.nadirAnc, b.timeToNadir_days],
        [run(input({ mtt: 140 })).nadirAnc, c.nadirAnc, c.grade4RiskPct]];
    }
    case 'C61': {
      const input = scenario(schemas.poppk_gof_diagnostics);
      const a = models.evaluatePopPkGofDiagnostics(input());
      const b = models.evaluatePopPkGofDiagnostics(input({
        structuralModel: 'TWO_CMT', residualModel: 'PROPORTIONAL_COMBINED',
        absorptionModel: 'ALAG_TRANSIT', subpopModel: 'MIXTURE_PM',
      }));
      const row = (start: string) => a.ffemForestRows.find(r => r.covariate.startsWith(start))!;
      const mild = row('Mild Renal');
      const weight = row('Body Weight 50');
      return [[a.iwresFunnelRatio, b.iwresFunnelRatio, b.cwresSmileBias, b.ofv - a.ofv],
        [parseFloat(mild.pValue), mild.ciHigh, weight.ciLow, weight.ciHigh]];
    }
    case 'C63': {
      const input = scenario(schemas.joint_biomarker_survival);
      const run = (p = input()) => models.simulateJointBiomarkerSurvival({
        baselineMProtein_gL: p.m0, drugKillRate_perMo: p.kill, resistanceRate_perMo: p.resRate,
        regrowthRate_perMo: p.regrow, hazardAlphaLink: p.alpha, landmarkMonth: p.lmMo,
      });
      const a = run();
      const b = run(input({ resRate: 0.15 }));
      return [[a.jointUnbiasedHr, a.naiveImmortalBiasHr, run(input({ lmMo: 2 })).naiveImmortalBiasHr],
        [a.nadirMProtein_gL, b.nadirMProtein_gL, a.month24OsPct - b.month24OsPct, b.jointUnbiasedHr]];
    }
    case 'C66': {
      const input = scenario(schemas.neonatal_ontogeny_pbpk);
      const run = (p = input()) => models.simulateNeonatalOntogeny({
        postmenstrualAge_wk: p.pmaWk, bodyWeight_kg: p.weightKg, fractionRenal: p.fRenal,
        proposedDose_mgKg: p.doseMgKg, dosingInterval_hr: p.intervalHr,
      });
      const a = run();
      return [[a.combinedMaturationPct, 100 / a.combinedMaturationPct, a.exposureRatioVsAdult],
        [0.95, 0.05].map(fRenal => run(input({ fRenal })).combinedMaturationPct)];
    }
    case 'C14': {
      const input = scenario(schemas.alpha_tat_recoil);
      const a = models.simulateAlphaTatRecoil(input());
      const b = models.simulateAlphaTatRecoil(input({ rbeFactor: 1 }));
      const c = models.simulateAlphaTatRecoil(input({ recoilKidneyRedistPct: 0 }));
      return [[a.kidneyPhysicalDose_Gy, a.kidneyRbeDose_SvEq, b.kidneyRbeDose_SvEq],
        [a.kidneyRbeDose_SvEq - c.kidneyRbeDose_SvEq, a.salivaryRbeDose_SvEq - c.salivaryRbeDose_SvEq]];
    }
    case 'C68': case 'C104': {
      const input = scenario(schemas.pulmonary_oip_pbbm);
      const run = (p = input()) => models.simulatePulmonaryOipPbbm({
        mmad_um: p.mmad, pifr_Lmin: p.pifr, dissolutionRate_perHr: p.kDiss, mccRate_perHr: p.kMcc,
        oralBioavailabilityPct: p.oralF, charcoalBlock: p.charcoalBlock,
      });
      const a = run();
      const total = run(input({ charcoalBlock: false })).auc24_pgHrML;
      const difference = total - a.auc24_pgHrML;
      const fraction = difference / total * 100;
      if (id === 'C68') {
        const [slow, fast] = [0.15, 2].map(kDiss => run(input({ kDiss })).lungBioavailablePct);
        return [[a.auc24_pgHrML, total, fraction], [slow, fast, fast - slow]];
      }
      const b = run(input({ pifr: 30 }));
      return [[total, difference, fraction],
        [a.centralDepositPct + a.peripheralDepositPct, b.centralDepositPct + b.peripheralDepositPct, b.cpRatio]];
    }
    case 'C10': case 'C53': {
      const input = scenario(schemas.pediatric_allometry);
      const a = models.simulatePediatricWeightTiers(input());
      const b = models.simulatePediatricWeightTiers(input({ allometricExponent: 1 }));
      const at = (kg: number) => a.points.find(p => p.weight_kg === kg)!.cavgSs_ugMl;
      const count = (set: typeof a) => set.points.filter(p => p.withinAdultBand).length;
      if (id === 'C10') {
        expect(b.points.filter(p => !p.withinAdultBand).map(p => p.weight_kg)).toEqual([15, 20]);
        return [[a.adultRefCavg_ugMl, a.points[0].adultP5_ugMl, a.points[0].adultP95_ugMl, count(a)],
          [at(29), at(30), b.pediatricMatchRatePct]];
      }
      return [[at(45), at(55), (55 / 45) ** input().allometricExponent],
        [a.pediatricMatchRatePct, b.pediatricMatchRatePct, count(a) - count(b)]];
    }
    case 'C01': case 'C84': {
      const input = scenario(schemas.tce_mabel_sud);
      const a = models.simulateTceMabel(input());
      const ratio = a.noaelMrsd_ug / a.mabelDose_ug;
      const read = panel(TceMabelSudSimulator, input({ tab: 'sud' }));
      if (id === 'C01') {
        const first = read(/直接全剂量 IL-6 峰值 ([.\d]+) pg/);
        const second = read(/Step-Up 后 IL-6 峰值 ([.\d]+) pg/);
        return [[ratio, ratio - 200], [first - second, (first - second) / first * 100]];
      }
      const value = read(/Day 21 [^\d]+ ([.\d]+) nM/);
      const reference = read(/对照组 ([.\d]+) nM/);
      return [[ratio, ratio - 1], [value, reference, value - reference]];
    }
    default: throw new Error('No replay for ' + id);
  }
}

it.each(ids)('%s has two quantitative tasks reproducible from source data', id => {
  const path = files.find(file => file.startsWith(id + '-'))!;
  const lesson = CaseModuleSchema.parse(JSON.parse(readFileSync('library/cases/' + path, 'utf8')));
  const { guidedExperimentsZh } = lesson.act3Quantitative;
  expect(guidedExperimentsZh).toHaveLength(2);
  const readings = replay(lesson);
  guidedExperimentsZh.forEach(({ task: raw }, i) => {
    const task = GuidedTaskSchema.parse(raw);
    expect(task.id).toBe(id + '-E' + (i + 1));
    expect(task.startZh).toMatch(/^载入本案参数/);
    expect(task.rubricZh.length).toBeGreaterThanOrEqual(2);
    expect(task.checks).toHaveLength(readings[i].length);
    task.checks.forEach(({ labelZh, value, tolerance }, j) => {
      expect(tolerance).toBeLessThanOrEqual(0.1);
      expect(Math.abs(readings[i][j] - value), task.id + ' ' + labelZh).toBeLessThanOrEqual(tolerance + 1e-9);
    });
  });
});
