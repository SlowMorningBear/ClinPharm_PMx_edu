import { describe, expect, it } from 'vitest';
import { evaluateFihStartingDose, type FihStartingDoseInput } from '../web/src/engine/pkpd/frontierAndFih';

const inputs: FihStartingDoseInput = {
  modalityMode: 'HIGH_RISK_BIOLOGIC', toxSpecies: 'CYNO', noaelOrStd10_mgKg: 10, safetyFactor: 10,
  humanEc20_nM: 1, humanVsToxAffinityRatio: 1, predHumanCl_Lhr: 1, mw_Da: 1000,
};

describe('Dimensions of the FIH teaching proxy', () => {
  it('converts 1 nM of 1 kDa to 1 µg/L and 24 L to 24 µg', () => {
    const result = evaluateFihStartingDose(inputs);
    expect(result.mabelDose_mg).toBeCloseTo(0.024, 10);
    expect(result.bars.find(x => x.method.startsWith('MABEL'))?.dose_mg).toBe(result.mabelDose_mg);
  });

  it('keeps the sub-microgram range and the ratio without a display floor', () => {
    const x = { ...inputs, humanEc20_nM: 0.05, humanVsToxAffinityRatio: 25, predHumanCl_Lhr: 0.01, mw_Da: 300 };
    const a = evaluateFihStartingDose(x);
    const b = evaluateFihStartingDose({ ...x, predHumanCl_Lhr: 0.02 });
    // 0.002 nmol/L × 0.24 L × 300 ng/nmol = 0.144 ng
    expect(a.mabelDose_mg).toBeCloseTo(1.44e-7, 14);
    expect(a.recommendedStartDose_mg).toBe(a.mabelDose_mg);
    expect(b.mabelDose_mg / a.mabelDose_mg).toBeCloseTo(2, 8);
    // Both ratios are shown to six significant figures.
    expect(Math.abs(a.noaelToMabelFold / b.noaelToMabelFold - 2)).toBeLessThan(1e-5);
  });

  it('compares in consistent units before rounding and never prescribes a starting dose', () => {
    const result = evaluateFihStartingDose({ ...inputs, mw_Da: 150000, humanEc20_nM: 10 });
    expect(result.mabelDose_mg).toBe(36);
    expect(result.governingRule).toBe('FDA_2005_NOAEL_MRSD');
    expect(result.verdictZh).not.toMatch(/须以|起步！/);
  });
});

import { simulateNeonatalOntogeny, simulateVaccinePersistence } from '../web/src/engine/pkpd/frontierAndFih';

describe('Interpreting a model readout', () => {
  const infant = { postmenstrualAge_wk: 38, bodyWeight_kg: 3, fractionRenal: 0.8,
    proposedDose_mgKg: 10, dosingInterval_hr: 8 };
  it.each([0.76, 0.7999, 0.8001, 1, 1.2499, 1.2501, 1.34])('uses the unrounded ratio %s', ratio => {
    const x = simulateNeonatalOntogeny(infant);
    const ref = x.adultTargetAuc24_mgHrL;
    // Derive the unrounded clearance directly from the specified maturation equations.
    const renal = 1 / (1 + (47.7 / 38) ** 3.4);
    const hepatic = 0.08 + 0.92 / (1 + (20.5 / 14) ** 2.6);
    const clearance = 6 * (3 / 70) ** 0.75 * (0.8 * renal + 0.2 * hepatic);
    const out = simulateNeonatalOntogeny({ ...infant, proposedDose_mgKg: ref * ratio * clearance / 9 });
    expect(out.withinTeachingWindow).toBe(ratio >= 0.8 && ratio <= 1.25);
    expect(out.safetyVerdictZh).toContain(out.withinTeachingWindow ? '位于' : ratio < 0.8 ? '低于' : '高于');
  });
  it('does not infer vaccination schedules from the persistence curve', () => {
    const result = simulateVaccinePersistence({ peakTiterRatioVsConv: 3.2, llpcFraction: 0.15, slpcHalfLife_days: 55,
      llpcHalfLife_days: 730, variantFoldDrop: 3.5, boosterMonth: 0 });
    expect(result.boosterVerdictZh).toContain('无法据此确定接种时间');
  });
});
