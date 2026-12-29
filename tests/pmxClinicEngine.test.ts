import { describe, expect, it } from 'vitest';
import {
  DIRTY_DATA_LABS,
  evaluateDirtyDataLab,
  NONMEM_CLINIC_CASES,
} from '../web/src/engine/pmxClinicEngine';

describe('PMx Hands-On Dirty-Data QC & NONMEM .lst Clinic Engine', () => {
  it('provides 6 NM-TRAN dirty-data labs where exact row fixes restore true CL/F & t1/2', () => {
    expect(DIRTY_DATA_LABS).toHaveLength(6);
    for (const lab of DIRTY_DATA_LABS) {
      const corruptedIds = lab.rows.filter((r) => r.isCorrupted).map((r) => r.rowId);
      expect(corruptedIds.length).toBeGreaterThanOrEqual(1);
      const optimalFix = lab.fixOptions.find((o) => o.isOptimal)!;
      expect(optimalFix).toBeDefined();

      const res = evaluateDirtyDataLab(lab, corruptedIds, optimalFix.id);
      expect(res.rowSelectionExact).toBe(true);
      expect(res.fixOptimal).toBe(true);
      expect(res.score).toBe(100);
      expect(Number.isFinite(res.repairedNca.clOverF_Lhr)).toBe(true);
      expect(Number.isFinite(res.repairedNca.tHalf_hr)).toBe(true);
    }

    // Specifically verify Unit Mix-Up (QC-01) reduces absurd raw CL/F to ~10-12 L/hr
    const unitLab = DIRTY_DATA_LABS[0];
    const unitEval = evaluateDirtyDataLab(unitLab, [3, 4, 5], 'RECONCILE_UNIT_QUERY');
    expect(unitEval.rawNca.clOverF_Lhr).toBeGreaterThan(unitEval.repairedNca.clOverF_Lhr * 1.4);
    expect(unitEval.repairedNca.clOverF_Lhr).toBeGreaterThan(8);
    expect(unitEval.repairedNca.clOverF_Lhr).toBeLessThan(15);

    // Specifically verify IV arm contamination (QC-04) drops spurious Cmax 48500 -> 1810
    const ivLab = DIRTY_DATA_LABS[3];
    const ivEval = evaluateDirtyDataLab(ivLab, [2], 'EXCLUDE_SINGLE_CONTAM_WITH_SENS');
    expect(ivEval.rawNca.cmax_ngMl).toBe(48500);
    expect(ivEval.repairedNca.cmax_ngMl).toBe(1810);
  });

  it('provides 6 NONMEM .lst troubleshooting cases each with 1 optimal fix achieving clean $COV & low kappa', () => {
    expect(NONMEM_CLINIC_CASES).toHaveLength(6);
    for (const c of NONMEM_CLINIC_CASES) {
      const optimal = c.options.filter((o) => o.isOptimal);
      expect(optimal).toHaveLength(1);
      expect(optimal[0].covStepStatus).toBe('SUCCESSFUL');
      expect(optimal[0].resultingKappa).toBeLessThan(100);
    }
  });

  it('enforces zero position bias across both Dirty-Data and NONMEM Clinic optimal options (2/2/2 each)', () => {
    const dirtyPos = [0, 0, 0];
    for (const lab of DIRTY_DATA_LABS) {
      dirtyPos[lab.fixOptions.findIndex((o) => o.isOptimal)]++;
    }
    expect(dirtyPos).toEqual([2, 2, 2]);

    const nmPos = [0, 0, 0];
    for (const c of NONMEM_CLINIC_CASES) {
      nmPos[c.options.findIndex((o) => o.isOptimal)]++;
    }
    expect(nmPos).toEqual([2, 2, 2]);
  });
});
