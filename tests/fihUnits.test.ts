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
