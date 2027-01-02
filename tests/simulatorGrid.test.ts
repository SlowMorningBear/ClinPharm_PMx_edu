import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { z } from 'zod';
import { presetSchemas } from '../library/schema/presetParameters';
import { SimulatorTypeSchema, type CaseModule, type SimulatorType } from '../library/schema/schemas';
import { sliderDomains } from '../library/schema/sliderDomains';
import type { SliderRange } from '../library/schema/sliderRanges';
import * as engine from '../web/src/engine/pkpdEngine';

type Inputs = { [K in SimulatorType]: z.output<typeof presetSchemas[K]> };
const percent = (n: number) => n >= 0 && n <= 100;

// Check before serialization, which would silently turn NaN and Infinity into null.
function inspect(value: unknown, path = 'result'): void {
  if (typeof value === 'number' && !Number.isFinite(value)) throw Error(path + ' = ' + value);
  if (Array.isArray(value)) {
    if (!value.length) throw Error(path + ' is empty');
    value.forEach((item, index) => inspect(item, path + '[' + index + ']'));
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) inspect(child, path + '.' + key);
  }
}

function check<T>(result: T, invariant: (r: T) => boolean) {
  inspect(result);
  expect(invariant(result), invariant.toString()).toBe(true);
}

// Explicit adapters for the packs that use shorter names in their published presets.
// Both tabs of the dual simulators are evaluated even for a preset opening on one tab.
const runs: { [K in SimulatorType]: (p: Inputs[K]) => void } = {
  tce_mabel_sud(p) {
    check(engine.simulateTceMabel(p), r => r.mabelDose_ug > 0 &&
      r.bindingCurve.every(x => percent(x.trimerIndexPct) && percent(x.roTumorPct) && percent(x.roCd3Pct)));
    check(engine.simulateTceStepUpDosing({
      halfLife_days: 5, targetDose_mg: 10, step1Dose_mg: 1, step2Dose_mg: 5, step2Day: 4, targetDay: 8, ...p,
    }), r => r.series.at(-1)?.concSud_nM === r.day21ConcSud_nM &&
      r.series.every(x => x.il6Direct_pgMl <= r.peakIl6Direct_pgMl && x.il6Sud_pgMl <= r.peakIl6Sud_pgMl));
  },
  optimus_er_tradeoff: p => check(engine.simulateOptimusTradeoff(p), r =>
    r.selectedPoint.dose_mg === p.selectedDose_mg && r.curve.some(x =>
      x.dose_mg === r.optimalDose_mg && x.utilityIndex === Math.max(...r.curve.map(y => y.utilityIndex)))),
  adc_multianalyte: p => check(engine.simulateAdcMultiAnalyte(p), r =>
    r.series.every(x => x.totalAb_ugMl >= x.adc_ugMl && x.adc_ugMl >= 0 && x.payload_ngMl >= 0)),
  rlt_dosimetry: p => check(engine.simulateRltDosimetry(p), r =>
    r.tHalfEff_hr <= Math.min(p.tHalfPhys_hr, r.tHalfBiolPatient_hr) &&
    r.exceedsEbrtKidneyLimit === (r.kidneyTotalDose_Gy > 23) && r.exceedsMarrowLimit === (r.redMarrowTotalDose_Gy > 2)),
  mab_regimen_bridge: p => check(engine.simulateMabRegimenBridge(p), r =>
    [r.ref, r.test].every(x => x.ctroughSs_ugMl >= 0 && x.ctroughSs_ugMl <= x.cavgSs_ugMl && x.cavgSs_ugMl <= x.cmaxSs_ugMl)),
  ddi_cqtc_lab(p) {
    check(engine.evaluateIchM12Ddi(p), r => r.r1SystemicTriggersEvaluation === (r.r1Systemic >= 1.02) &&
      r.r1GutTriggersEvaluation === (r.r1Gut >= 11) && r.objectAucr >= 1);
    check(engine.evaluateCqtcWaiver({
      intercept_ms: 0.8, seIntercept_ms: 1.1, covInterceptSlope: -0.0005, therapeuticCmax_ngMl: 600,
      hasNegativeS7bDoubleNegative: true, slope_msPerNgMl: 0.0045, seSlope_msPerNgMl: 0.0018,
      supratherapeuticMultiplier: 2, ...p,
    }), r => r.curve.every(x => x.lower90_ms <= x.meanDdQtc_ms && x.meanDdQtc_ms <= x.upper90_ms));
  },
  cns_aria_sc_bridge: p => check(engine.simulateCnsAriaScBridge(p), r =>
    r.cmaxSs_ugMl >= r.cavgSs_ugMl && r.peakToTroughRatio >= 1 && percent(r.ariaEProbabilityPct)),
  sirna_pkpd_decouple: p => check(engine.simulateSirnaPkPd(p), r =>
    r.day360LdlReductionPct === -r.series.at(-1)!.ldlChangePct && percent(r.timeAveragedLdlReductionPct)),
  cart_cellular_kinetics: p => check(engine.simulateCartCellularKinetics(p), r =>
    r.day90Persistence_copiesUg === r.series.at(-1)?.totalCarT_copiesUg && percent(r.severeCrsRiskPct)),
  pediatric_allometry: p => check(engine.simulatePediatricWeightTiers(p), r =>
    Math.abs(r.pediatricMatchRatePct - 100 * r.points.filter(x => x.withinAdultBand).length / r.points.length) <= 0.5),
  ada_clearance_impact: p => check(engine.simulateAdaImpact(p), r =>
    r.series.every(x => x.troughPos_ugMl <= x.troughNeg_ugMl && x.effectPosPct <= x.effectNegPct)),
  organ_impairment_label: p => check(engine.evaluateOrganImpairmentLabeling(p), r =>
    r.rows.every(x => x.recommendedDose_mg === 0 ? x.uspiAction === 'AVOID_OR_CONTRAINDICATE'
      : x.adjustedUnboundRatio >= p.efficacyFloorMultiplier && x.adjustedUnboundRatio <= p.safetyCeilingMultiplier)),
  protac_degrader_pkpd: p => check(engine.simulateProtacDegrader(p), r =>
    r.troughTargetDegradationPct <= r.maxTargetDegradationPct &&
    r.series.every(x => percent(x.targetRemainingPct) && percent(x.ternaryDrivePct))),
  alpha_tat_recoil: p => check(engine.simulateAlphaTatRecoil(p), r =>
    r.lateNephropathyAlert === (r.kidneyRbeDose_SvEq > 23) && r.organComparison[0].total_SvEq === r.kidneyRbeDose_SvEq),
  sc_rhuph20_ni_bridge: p => check(engine.evaluateScRhuph20Bridge(p), r =>
    r.passesCoPrimaryNi === r.metrics.every(x => x.lower90 >= 0.8) &&
    r.metrics.every(x => x.lower90 <= x.gmr && x.gmr <= x.upper90)),
  food_formulation_rba: p => check(engine.evaluateFoodAndFormulationBridge(p), r =>
    r.scenarios.every(x => x.withinWindow ===
      (x.aucRatio >= p.efficacyFloorRatio - 1e-12 && x.aucRatio <= p.safetyCeilingRatio + 1e-12))),
  antimicrobial_pta: p => check(engine.simulateAntimicrobialPta(p), r =>
    percent(r.typicalFtGtMicPct) && r.ptaCurve.every((x, i, a) => percent(x.ptaPct) && (!i || a[i-1].ptaPct >= x.ptaPct))),
  lai_flipflop_tail: p => check(engine.simulateLaiFlipFlopTail(p), r =>
    r.apparentHalfLife_days === Math.max(p.absorptionHalfLife_days, p.eliminationHalfLife_days) &&
    r.series.every(x => x.conc_ngMl >= 0)),
  tgi_os_joint: p => check(engine.simulateTgiOsJoint(p), r =>
    r.predictedOsHr > 0 && r.nadirChangePct <= Math.min(0, r.week8TsrPct + 0.05)),
  tmdd_qss_sink: p => check(engine.simulateTmddQssSink(p), r =>
    r.sinkDepleted === (r.targetOccupancyAtTroughPct < 85) &&
    r.series.every(x => x.conc_ugMl >= 0 && x.conc_ugMl <= x.linearRef_ugMl && percent(x.targetOccPct))),
  covalent_to_turnover: p => check(engine.simulateCovalentTargetOccupancy(p), r =>
    r.series.every(x => percent(x.targetOccupancyPct) && x.targetOccupancyPct <= r.peakOccupancyPct)),
  fcrn_igg_qsp: p => check(engine.simulateFcrnIggQsp(p), r =>
    r.nadirIggReductionPct >= r.timeAveragedReductionPct && r.series.every(x => percent(x.iggRemainingPct))),
  cns_bbb_pet_ro: p => check(engine.simulateCnsBbbPetRo(p), r =>
    r.inTherapeuticRoWindow === (r.truePetRoPct >= 60 && r.truePetRoPct <= 85) &&
    r.roCurve.every((x, i, a) => percent(x.trueBrainRoPct) && (!i || a[i-1].trueBrainRoPct <= x.trueBrainRoPct))),
  blq_m3_tvc_bias: p => check(engine.simulateBlqAndTvcBias(p), r =>
    r.m1DropHalfLife_hr >= r.m3LikelihoodHalfLife_hr && r.m3LikelihoodHalfLife_hr >= p.trueHalfLife_hr),
  mbma_benchmark_pos: p => check(engine.simulateMbmaBenchmarkPos({
    candidateDose_mg: p.dose, candidateEmaxPct: p.emax, candidateEd50_mg: p.ed50, socResponsePct: p.soc,
    tppMarginPct: p.tpp, betweenTrialTauPct: p.tau, phase3SampleSizePerArm: p.nArm,
  }), r => r.probBeatTppPct <= r.probBeatSocPct && r.goNoGoDecision ===
    (r.probBeatTppPct >= 60 ? 'STRONG_GO' : r.probBeatSocPct >= 70 ? 'CONDITIONAL_GO' : 'NO_GO')),
  friberg_myelosuppression: p => check(engine.simulateFribergMyelosuppression({
    dose_mg: p.dose, schedule: p.schedule, baselineAnc: 4.2, mtt_hr: p.mtt, feedbackGamma: p.gamma, drugSlope_perUgMl: p.slope,
  }), r => r.scheduleSafe === (r.grade4RiskPct <= 15 && r.nadirAnc >= 0.75) &&
    r.nadirAnc >= 0 && r.series.every(x => x.anc >= r.nadirAnc)),
  doptimal_fim_design: p => check(engine.evaluateDOptimalFimDesign({
    designPreset: p.designPreset, nSubjects: p.nSubj, propResidualCvPct: p.cv,
  }), r => r.identifiablePass === (Math.max(r.clRsePct, r.vRsePct, r.kaRsePct) < 20) && r.comparisonRows[2].dEfficiencyPct === 100),
  disease_prog_rtte: p => check(engine.simulateDiseaseProgAndRtte({
    mechanism: p.mech, naturalSlopePerYear: p.slope, drugEffectPct: p.effect,
    delayedStartSwitchMonth: 12, baselineAnnualEventRate: p.baseRate,
  }), r => r.series.every(x => x.activeScore <= x.delayedStartScore && x.delayedStartScore <= x.purePlaceboScore)),
  poppk_gof_diagnostics: p => check(engine.evaluatePopPkGofDiagnostics(p), r =>
    Math.abs(r.ofv - r.baseOfv - r.deltaOfvVsBase) < 0.11 && r.cwresVsTime.every(x => x.absIwres >= 0)),
  pbpk_tdi_autoinduction: p => check(engine.simulatePbpkTdiAutoInduction({
    inhibitorConc_uM: p.inhibitorConc, kinact_perHr: p.kinact, ki_uM: p.ki, emaxInduction: p.emaxInd,
    ec50Ind_uM: p.ec50Ind, cyp3a4HalfLife_hr: p.cypT12, victimFmCyp3a4: p.fm, victimFgBaseline: p.fg0,
  }), r => r.daysTo80PctRecovery >= 0 && r.series.find(x => x.day === 14)?.victimAucr === r.day14Aucr &&
    r.netRegime === (r.day14Aucr >= 5 ? 'STRONG_INHIBITION' : r.day14Aucr >= 2 ? 'MODERATE_INHIBITION' :
      r.day14Aucr <= 0.5 ? 'NET_INDUCTION' : 'NET_NEUTRAL')),
  joint_biomarker_survival: p => check(engine.simulateJointBiomarkerSurvival({
    baselineMProtein_gL: p.m0, drugKillRate_perMo: p.kill, resistanceRate_perMo: p.resRate,
    regrowthRate_perMo: p.regrow, hazardAlphaLink: p.alpha, landmarkMonth: p.lmMo,
  }), r => r.series.every((x, i, a) => percent(x.jointOsPct) && x.jointOsPct >= x.controlOsPct &&
    (!i || a[i-1].jointOsPct >= x.jointOsPct))),
  local_pbbm_ivpt: p => check(engine.simulateLocalPbbmIvptVbe({
    testViscosityRatio: p.visc, testSolubilityRatio: p.sol, stratumCorneumKp_cmHr: p.kp,
    ivptInterDonorCvPct: p.cv, nDonorsPerArm: p.donors,
  }), r => r.jmaxPass === (r.jmaxGmr >= 0.82 && r.jmaxGmr <= 1.22) &&
    r.aucCiPass === (r.aucCiLow >= 0.8 && r.aucCiHigh <= 1.25) && r.vbePass === (r.jmaxPass && r.aucCiPass)),
  mcp_mod_dose_finding: p => check(engine.evaluateMcpModDoseFinding({ ...p, ed50_mg: p.ed50 }), r =>
    r.reachesReference === (r.maxMcpTStat >= r.contrastReference) &&
    r.candidateStats.every(x => x.reachesReference === (x.tStat >= r.contrastReference)) &&
    r.estimatedMed_mg === (r.reachesReference ? r.doseCurve.find(x => x.modelAvgPred >= p.targetDelta)?.dose_mg ?? null : null)),
  neonatal_ontogeny_pbpk: p => check(engine.simulateNeonatalOntogeny({
    postmenstrualAge_wk: p.pmaWk, bodyWeight_kg: p.weightKg, fractionRenal: p.fRenal,
    proposedDose_mgKg: p.doseMgKg, dosingInterval_hr: p.intervalHr,
  }), r => r.withinTeachingWindow === (r.exposureRatioVsAdult >= 0.8 && r.exposureRatioVsAdult <= 1.25) &&
    r.trueOntogenyCl_Lhr <= r.naiveAllometryCl_Lhr),
  vaccine_immune_persistence: p => check(engine.simulateVaccinePersistence({
    peakTiterRatioVsConv: p.peakTiter, llpcFraction: p.llpcFrac, slpcHalfLife_days: p.slpcT12,
    llpcHalfLife_days: p.llpcT12, variantFoldDrop: p.variantDrop, boosterMonth: p.boosterMonth,
  }), r => r.monthsAbove50PctInfection === r.series.filter(x => x.veInfectionPct >= 50).length &&
    r.veInfectionMonth12Pct === r.series.find(x => x.month === 12)?.veInfectionPct),
  pulmonary_oip_pbbm: p => check(engine.simulatePulmonaryOipPbbm({
    mmad_um: p.mmad, pifr_Lmin: p.pifr, dissolutionRate_perHr: p.kDiss,
    mccRate_perHr: p.kMcc, oralBioavailabilityPct: p.oralF, charcoalBlock: p.charcoalBlock,
  }), r => Math.abs(r.swallowedPct + r.centralDepositPct + r.peripheralDepositPct - 92) < 0.15 &&
    r.pkSeries.every(x => x.unblockedConc_pgML >= x.blockedConc_pgML && x.blockedConc_pgML >= 0)),
  fih_starting_dose_translator: p => check(engine.evaluateFihStartingDose({
    modalityMode: p.modalityMode, toxSpecies: p.toxSpecies, noaelOrStd10_mgKg: p.noael, safetyFactor: p.sf,
    humanEc20_nM: p.ec20, humanVsToxAffinityRatio: p.affinityRatio, predHumanCl_Lhr: p.clLhr, v1_L: p.v1L, mw_Da: p.mwDa,
  }), r => r.recommendedStartDose_mg > 0 && Math.abs(r.mabelDose_mg * 1e6 /
      (p.ec20 * p.mwDa * (p.modalityMode === 'HIGH_RISK_BIOLOGIC' ? p.v1L ?? 3 : p.clLhr * 24)) - 1) < 0.0000051),
  human_pk_ivive_allometry: p => check(engine.simulateHumanPkPrediction({
    ratCl_mLminKg: p.ratCl, dogCl_mLminKg: p.dogCl, cynoCl_mLminKg: p.cynoCl,
    fuHumanToCynoRatio: p.fuRatio, hepClint_uLmin1e6: p.hepClint, nonCypAoFraction: p.aoFrac,
  }), r => r.comparison.every(x => x.cl_Lhr > 0) && r.aoAdjustedTrueCl_Lhr >= r.naiveIviveCl_Lhr),
  fih_sad_mad_escalation: p => check(engine.simulateFihSadMadEscalation({
    startDose_mg: p.startDose, escalationScheme: p.scheme, powerBeta: p.beta,
    halfLife_hr: p.halfLife, dosingInterval_hr: p.tau, noaelAucCap_ugHrMl: p.cap,
  }), r => r.cohorts.every(x => x.breachesCap === (x.madAucSs > p.cap)) &&
    r.maxSafeCohortDose_mg === (r.cohorts.filter(x => !x.breachesCap).at(-1)?.dose_mg ?? null)),
  fih_safety_margin_mist: p => check(engine.evaluateFihSafetyAndMist({
    hergIc50_uM: p.herg, humanCmaxTotal_uM: p.cmax, fuHuman: p.fuH,
    fuToxSpecies: p.fuA, metabolitePctHumanAuc: p.metPct, animalToHumanMetabRatio: p.metCov,
  }), r => r.passesRedfern30x === (r.hergSafetyMargin >= 30) && r.mistTriggered === (p.metPct >= 10 && p.metCov < 0.5)),
};

const acts = readdirSync('library/cases').filter(f => f.endsWith('.json')).sort().map(f =>
  (JSON.parse(readFileSync('library/cases/' + f, 'utf8')) as CaseModule).act3Quantitative);

type Params = Record<string, string | number | boolean>;
function combinations(fields: Record<string, Params[string][]>): Params[] {
  return Object.entries(fields).reduce<Params[]>((rows, [key, values]) =>
    rows.flatMap(row => values.map(v => ({ ...row, [key]: v }))), [{}]);
}

// Legal interior cases where fixed decimal rounding put a value on the wrong
// side of a comparison. Use the same invariants as at the corners.
const boundary: Partial<Inputs> = {
  mbma_benchmark_pos: { dose: 50, emax: 66, ed50: 34, soc: 48, tpp: 5, tau: 3, nArm: 150 },
  friberg_myelosuppression: { dose: 250, schedule: 'Q14D', mtt: 90, gamma: 0.18, slope: 0.22 },
  pbpk_tdi_autoinduction: { inhibitorConc: 1.45, kinact: 2.35, ki: 3.6, emaxInd: 0.5, ec50Ind: 0.7, cypT12: 24, fm: 0.4, fg0: 0.8 },
  local_pbbm_ivpt: { visc: 0.95, sol: 1.24, kp: 0.003, cv: 39, donors: 14 },
  mcp_mod_dose_finding: { trueShape: 'SIGMOID_EMAX', emaxEffect: 30, ed50: 125, nPerArm: 100, residualSd: 33, targetDelta: 16 },
  neonatal_ontogeny_pbpk: { pmaWk: 73, weightKg: 11.5, fRenal: 0.65, doseMgKg: 25, intervalHr: 8 },
  vaccine_immune_persistence: { peakTiter: 3.2, llpcFrac: 0.28, slpcT12: 30, llpcT12: 525, variantDrop: 3, boosterMonth: 12 },
  fih_sad_mad_escalation: { startDose: 34, scheme: 'MODIFIED_FIBONACCI', beta: 0.91, halfLife: 50, tau: 168, cap: 290 },
};

function exercise<K extends SimulatorType>(type: K) {
  const schema = presetSchemas[type];
  const preset = acts.find(a => a.simulatorType === type)!.simulatorPreset!.params;
  const sliders = Object.entries(sliderDomains[type] as Record<string, SliderRange>);
  const corners = combinations(Object.fromEntries(sliders.map(([key, { min, max }]) => [key, [min, max]])));
  const center = Object.fromEntries(sliders.map(([key, { min, max, step }]) =>
    [key, Number((min + step * Math.round((max - min) / (2 * step))).toFixed(9))]));
  const modes: Record<string, Params[string][]> = {};
  if (type === 'fih_sad_mad_escalation') modes.tau = [12, 24, 168];
  if (type === 'neonatal_ontogeny_pbpk') modes.intervalHr = [6, 8, 12, 24];
  if (type === 'vaccine_immune_persistence') modes.boosterMonth = [0, 6, 9, 12, 18];
  for (const [key, field] of Object.entries(schema.shape)) {
    const f = field instanceof z.ZodOptional ? field.unwrap() : field;
    if (f instanceof z.ZodBoolean) modes[key] = [false, true];
    if (f instanceof z.ZodEnum) modes[key] = f.options;
    if (f instanceof z.ZodNumber || typeof preset[key] === 'number') {
      for (const invalid of [NaN, Infinity, -Infinity]) {
        expect(schema.safeParse({ ...preset, [key]: invalid }).success, key).toBe(false);
      }
    }
  }

  const rows = new Set<string>();
  const extra = boundary[type];
  if (extra) corners.push(extra);
  for (const variation of [...corners, ...combinations(modes).map(mode => ({ ...center, ...mode }))]) {
    const parsed = schema.safeParse({ ...preset, ...variation });
    if (!parsed.success) {
      // Only these two coupled ranges can make a corner unreachable.
      expect((type === 'food_formulation_rba' && variation.efficacyFloorRatio > variation.safetyCeilingRatio) ||
        (type === 'tce_mabel_sud' && Number(variation.targetDay) < Number(variation.step2Day) + 2)).toBe(true);
      continue;
    }
    const label = JSON.stringify(parsed.data);
    if (rows.has(label)) continue;
    rows.add(label);
    try {
      runs[type](parsed.data as Inputs[K]);
    } catch (error) {
      throw Error(label, { cause: error });
    }
  }
  if (type === 'poppk_gof_diagnostics') expect(rows.size).toBe(16);
  expect(rows.size).toBeGreaterThan(0);
  return rows.size;
}

let total = 0;
it.each(SimulatorTypeSchema.options)('checks reachable corners and discrete modes for %s', type => {
  total += exercise(type);
}, 20000);
afterAll(() => console.info('Distinct simulator scenarios:', total));

it('rejects zero denominators in presets and in direct engine calls', () => {
  const base = (type: SimulatorType) => acts.find(a => a.simulatorType === type)!.simulatorPreset!.params;
  const tumor = { ...presetSchemas.tgi_os_joint.parse(base('tgi_os_joint')), baselineTumor_mm: 0 };
  const dose = { ...presetSchemas.organ_impairment_label.parse(base('organ_impairment_label')), standardDose_mg: 0 };
  expect(presetSchemas.tgi_os_joint.safeParse(tumor).success).toBe(false);
  expect(presetSchemas.organ_impairment_label.safeParse(dose).success).toBe(false);
  expect(() => engine.simulateTgiOsJoint(tumor)).toThrow(RangeError);
  expect(() => engine.evaluateOrganImpairmentLabeling(dose)).toThrow(RangeError);
});
