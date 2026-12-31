import { describe, expect, it } from 'vitest';
import {
  evaluateFoodAndFormulationBridge, evaluateScRhuph20Bridge, simulateAntimicrobialPta,
  simulateBlqAndTvcBias, simulateCnsBbbPetRo, simulateCovalentTargetOccupancy, simulateFcrnIggQsp,
  simulateLaiFlipFlopTail, simulateTgiOsJoint, simulateTmddQssSink,
} from '../web/src/engine/pkpd/bridgingSpecialtyPkpd';

describe('Bridging and specialty models, analytical limits and independent checks', () => {
  it('keeps the Cavg lower bound on the correct side of 0.80 when trough passes', () => {
    const run = (scBioavailability: number) => evaluateScRhuph20Bridge({
      scDose_mg: 480, scBioavailability, ivRefDose_mg: 480, sampleSizePerArm: 200, pkCvPct: 0,
    });
    const below = run(0.79996);
    expect(below.ctroughLower90).toBeGreaterThan(0.8);
    expect(below.cavgLower90).toBeLessThan(0.8);
    expect(below.metrics[0].lower90).toEqual(below.cavgLower90);
    expect(below.passesCoPrimaryNi).toBe(false);
    expect(run(0.8).passesCoPrimaryNi).toBe(true);
  });

  it('accepts decimal endpoint equality and tests the two meals separately from the reference', () => {
    const input = { tabletFrelVsFfp: 1.5, lowFatFoodFactor: 2.2, highFatFoodFactor: 1.2,
      efficacyFloorRatio: 1.8, safetyCeilingRatio: 3.3 };
    const out = evaluateFoodAndFormulationBridge(input);
    expect(out.scenarios.map(x => x.status)).toEqual(['BELOW', 'BELOW', 'WITHIN', 'WITHIN']);
    expect(out.recommendedLabelStrategy).toEqual('TAKE_WITH_MEAL');
    expect(evaluateFoodAndFormulationBridge({ ...input, lowFatFoodFactor: 2.20001 })
      .recommendedLabelStrategy).toEqual('MEAL_DEPENDENT');
    expect(evaluateFoodAndFormulationBridge({ ...input, safetyCeilingRatio: 1 })
      .recommendedLabelStrategy).toEqual('INVALID_WINDOW');
  });

  const infusion = { dose_g: 2, interval_hr: 8, infusionDuration_hr: 0.5, clcr_mLMin: 140, fu: 0.85,
    targetFtGtMicPct: 70, targetMic_mgL: 8 };
  it('matches repeated infusion propagation and a dense independent count of time above MIC', () => {
    const k = (1.2 + 0.085 * 140) / 22;
    const plateau = 2000 * 0.85 / (0.5 * 22 * k);
    const step = (start: number, input: number, t: number) => input + (start - input) * Math.exp(-k * t);
    let c = 0;
    for (let i = 0; i < 30; i++) c = step(step(c, plateau, 0.5), 0, 7.5);
    const out = simulateAntimicrobialPta(infusion);
    expect(out.concSeries.find(p => p.hour === 0.5)!.freeConc_mgL).toBeCloseTo(step(c, plateau, 0.5), 2);
    let hits = 0;
    for (let i = 0; i < 80000; i++) {
      const level = i < 5000 ? plateau : 0;
      c = step(c, level, 0.00005);
      if (c > 8) hits++;
      c = step(c, level, 0.00005);
    }
    expect(Math.abs(out.typicalFtGtMicPct - hits / 800)).toBeLessThan(0.051);
  });

  it('separates the C19 Q8H exercise from the Q6H target sensitivity analysis', () => {
    const run = (interval_hr: number, infusionDuration_hr: number, targetFtGtMicPct: number) =>
      simulateAntimicrobialPta({ ...infusion, clcr_mLMin: 160, interval_hr, infusionDuration_hr, targetFtGtMicPct });
    expect(run(8, 0.5, 60)).toMatchObject({ typicalFtGtMicPct: 44.8, ptaAtTargetMicPct: 15.2 });
    expect(run(8, 3, 60)).toMatchObject({ typicalFtGtMicPct: 60.2, ptaAtTargetMicPct: 50.5 });
    expect(run(6, 3, 60).ptaAtTargetMicPct).toBeCloseTo(100 * 94 / 99, 1);
    expect(run(6, 3, 75).ptaAtTargetMicPct).toBeCloseTo(100 * 67 / 99, 1);
  });

  it('does not count time exactly at MIC and allows a breakpoint grid with no hits', () => {
    const targetMic_mgL = 1700 / (8 * (1.2 + 0.085 * 140));
    const flat = { ...infusion, infusionDuration_hr: 8, targetMic_mgL };
    expect(simulateAntimicrobialPta(flat).typicalFtGtMicPct).toEqual(0);
    expect(simulateAntimicrobialPta({ ...flat, targetMic_mgL: targetMic_mgL - 0.001 }).typicalFtGtMicPct).toEqual(100);
    expect(simulateAntimicrobialPta({ ...flat, fu: 0 }).maxBreakpointMic_mgL).toBe(0);
  });

  it('recovers the Bateman limit at equal and nearly equal rates immediately before injection two', () => {
    for (const absorptionHalfLife_days of [56, 56.00000001, 55.99999999]) {
      const res = simulateLaiFlipFlopTail({ dose_mg: 12, absorptionHalfLife_days, eliminationHalfLife_days: 56,
        nDosesBeforeStop: 2, paIc90_ngMl: 166 });
      expect(res.preLastDose_ngMl).toBeCloseTo(500 * Math.LN2, 1);
    }
  });

  it('recovers exponential growth with constant kill and a nadir between chart samples', () => {
    const input = { baselineTumor_mm: 60, growthRateKg_perWeek: 0.04, killRateKd_perWeek: 0.12,
      resistanceLambda_perWeek: 0, controlKg_perWeek: 0.05 };
    const exp = simulateTgiOsJoint(input);
    expect(exp.nadirChangePct).toBeCloseTo(100 * Math.expm1(-0.08 * 36), 1);
    expect(exp.week8TsrPct).toBeCloseTo(100 * Math.expm1(-0.08 * 8), 1);
    const value = simulateTgiOsJoint({ ...input, resistanceLambda_perWeek: Math.log(3) / 5 });
    expect(value.nadirChangePct).toBeCloseTo(100 * Math.expm1(0.2 - 0.4 / Math.log(3)), 1);
    expect(value.nadirChangePct).toBeLessThan(100 * (Math.min(...value.series.map(x => x.treatment_mm)) / 60 - 1));
  });

  it('recovers the implicit nonlinear decay time for pure saturable elimination', () => {
    const res = simulateTmddQssSink({ dose_mg: 45, clLinear_Lday: 0, vmax_mgDay: 3, kss_ugMl: 0.1 });
    const trough = res.day14Trough_ugMl;
    // Integrated dC/dt = -Vmax C / [V (Kss + C)] at t = 14 d.
    expect(Math.abs(10 - trough + 0.1 * Math.log(10 / trough) - 14 * 3 / 4.5)).toBeLessThan(0.006);
    expect(res.series.find(x => x.day === 14)!.conc_ugMl).toBeCloseTo(10 + trough, 2);
  });

  it.each([12, 24])('uses the same 96 h pre-dose time for concentration and occupancy, q%ih', interval => {
    const res = simulateCovalentTargetOccupancy({ dose_mg: 160, dosingInterval_hr: interval, plasmaHalfLife_hr: 3,
      targetResynthHalfLife_hr: 24, kinactOverKi_perHrNm: 0.012 });
    const k = Math.LN2 / 3;
    let sum = 0;
    for (let age = interval; age <= 96; age += interval) {
      sum += 72 * 1.1 / (1.1 - k) * (Math.exp(-k * age) - Math.exp(-1.1 * age));
    }
    expect(res.plasmaTrough_nM).toBeCloseTo(sum, 2);
    expect(res.steadyStateTroughOccupancyPct).toBeCloseTo(res.series.find(x => x.hour === 96)!.targetOccupancyPct, 1);
  });

  it('keeps the 96 h pre-dose chart and card on the same side of 80%', () => {
    const r = simulateCovalentTargetOccupancy({ dose_mg: 15, dosingInterval_hr: 24, plasmaHalfLife_hr: 8.5,
      targetResynthHalfLife_hr: 66, kinactOverKi_perHrNm: 0.015 });
    expect(r.steadyStateTroughOccupancyPct).toBe(79.96);
    expect(r.series.find(p => p.hour === 96)).toMatchObject({
      freeConc_nM: r.plasmaTrough_nM, targetOccupancyPct: r.steadyStateTroughOccupancyPct,
    });
  });

  it('keeps IgG at equilibrium for unit boost and allows values below 15% in extreme scenarios', () => {
    const run = (maxCatabolismBoost: number) => simulateFcrnIggQsp({
      regimen: 'CONTINUOUS_Q2W', dose_mgKg: 20, maxCatabolismBoost,
    });
    expect(run(1)).toMatchObject({ nadirIggReductionPct: 0, day56IggReductionPct: 0, timeAveragedReductionPct: 0 });
    const high = run(12);
    expect(high.nadirIggReductionPct).toBeGreaterThan(85);
    expect(high.timeAveragedReductionPct).toBeLessThan(high.nadirIggReductionPct);
  });

  it('does not round brain occupancy into the window at either boundary', () => {
    const run = (pct: number) => simulateCnsBbbPetRo({ kpUuBrain: 1, csfToPlasmaRatio: 0.5,
      receptorKi_nM: 100 - pct, unboundPlasmaConc_nM: pct });
    for (const pct of [60, 85]) expect(run(pct).inTherapeuticRoWindow).toBe(true);
    for (const pct of [59.99, 85.01]) {
      expect(run(pct).inTherapeuticRoWindow).toBe(false);
      expect(run(pct).truePetRoPct).toEqual(pct);
    }
  });

  it('gives no BLQ bias at zero censoring and no naive gradient at zero confounding', () => {
    expect(simulateBlqAndTvcBias({ blqFractionPct: 0, trueHalfLife_hr: 18, cachexiaClConfoundingStrength: 0 }))
      .toMatchObject({ m1DropHalfLife_hr: 18, m1BiasPct: 0, m3LikelihoodHalfLife_hr: 18, naiveQ4VsQ1OsHr: 1 });
  });
});
