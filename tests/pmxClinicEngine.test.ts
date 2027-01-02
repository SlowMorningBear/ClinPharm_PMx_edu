import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ClinicComparison, ClinicLogReview } from '../web/src/components/ClinicReview';
import {
  computeRowNca,
  DIRTY_DATA_LABS,
  evaluateDirtyDataLab,
  NONMEM_CLINIC_CASES,
} from '../web/src/engine/pmxClinicEngine';

const outcomes = [
  // Action, changed rows (one entry per bulk insertion), observations, Cmax, observed AUC, half-life.
  ['RECONCILE_UNIT_QUERY', 3, 6, 780, 8614, 8.6],
  ['DROP_SUBJECT_OUTLIER', 7, 0, null, null, null],
  ['ADD_SITE_COVARIATE', 0, 6, 340, 3607.8, null],
  ['KEEP_DV_ZERO', 0, 8, 510, 4996.9, 7.5],
  ['FLAG_MDV1_OR_M3', 3, 5, 510, 4654.9, 7.5],
  ['IMPUTE_LLOQ_FULL', 3, 8, 510, 4984, null],
  ['DELETE_PREDOSE_ONLY', 1, 5, 760, 10628.4, 18],
  ['SUBTRACT_310_BASELINE', 6, 0, null, null, null],
  ['RECONSTRUCT_EX_ADDL', 1, 6, 760, 11698.4, 18],
  ['FIT_THREE_COMPARTMENT', 0, 6, 48500, 29151.5, 11.2],
  ['EXCLUDE_SINGLE_CONTAM_WITH_SENS', 1, 5, 1810, 22051.9, 11.2],
  ['CAP_AT_5000', 1, 6, 5000, 23621.6, 11.2],
  ['MODEL_ENTEROHEPATIC', 0, 6, 640, 7949.6, null],
  ['USE_NOMINAL_FOR_ALL', 2, 6, 640, 6482.4, 7.3],
  ['QUERY_SOURCE_TIMESTAMP', 1, 6, 640, 6554.6, 7.3],
  ['MAP_IV_TO_CMT2', 1, 6, 635, 5413.8, 6.4],
  ['SET_F1_EQUAL_1', 0, 6, 635, 5413.8, 6.4],
  ['SPLIT_SEPARATE_MODELS', 7, 0, null, null, null],
] as const;

describe('Clinic disposition and reference results', () => {
  it('reconciles the terminal phase in QC-03 and the finite infusion in QC-04', () => {
    const repeated = DIRTY_DATA_LABS.find(l => l.code === 'QC-03')!;
    expect(computeRowNca(repeated.rows, repeated.dose_mg, 24).tHalf_hr).toBe(repeated.expectedTHalf_hr);
    const infusion = DIRTY_DATA_LABS.find(l => l.code === 'QC-04')!;
    const clean = infusion.rows.filter(row => !row.isCorrupted && !row.evid);
    const k = Math.LN2 / infusion.expectedTHalf_hr;
    const infusionTime = 0.5;
    const end = infusion.dose_mg * 1000 * -Math.expm1(-k * infusionTime) / (infusionTime * infusion.expectedClOverF_Lhr);
    for (const row of clean) {
      const prediction = end * Math.exp(-k * (row.time_hr - infusionTime));
      expect(Math.abs(row.dv_ngMl / prediction - 1)).toBeLessThan(0.02);
    }
    const nca = computeRowNca(clean, infusion.dose_mg);
    expect(nca.firstTime_hr).toBe(1);
    expect(nca.clOverF_Lhr).toBe(5.17);
    expect(nca.clOverF_Lhr).toBeGreaterThan(infusion.expectedClOverF_Lhr);
  });

  it.each(outcomes)('%s has its own row and NCA effects', (id, changes, count, peak, auc, halfLife) => {
    const lab = DIRTY_DATA_LABS.find(l => l.fixOptions.some(option => option.id === id))!;
    const original = structuredClone(lab.rows);
    const ids = lab.rows.filter(r => r.isCorrupted).map(r => r.rowId);
    const reference = lab.fixOptions.find(o => o.isOptimal)!;
    const result = evaluateDirtyDataLab(lab, ids, id);
    expect(result.learner.changes).toHaveLength(changes);
    expect(result.repairedNca).toMatchObject({
      nObsUsed: count, cmax_ngMl: peak, aucFirstLast_ngHrMl: auc, tHalf_hr: halfLife,
    });
    if (!changes) {
      expect(result.learner.rows).toEqual(original);
      expect(result.learner.explanationZh).toContain('不变');
    }
    const correct = evaluateDirtyDataLab(lab, ids, reference.id);
    expect(result.standard).toEqual(correct.learner);
    expect(result.standardNca).toEqual(correct.repairedNca);
    expect(lab.rows).toEqual(original);
    const html = renderToStaticMarkup(createElement(ClinicComparison, { lab, raw: result.rawNca, evaluation: result }));
    for (const text of ['原始', '你的处置', '标准修复', '题内生成设定', result.learner.explanationZh]) {
      expect(html).toContain(text);
    }
    if (halfLife === null) expect(html).toContain('不可估');
    expect(html).not.toMatch(/null|NaN|Infinity/);
  });

  it('keeps omitted rows unchanged and does not silently exclude an unrelated flagged row', () => {
    const lab = DIRTY_DATA_LABS[0];
    const result = evaluateDirtyDataLab(lab, [2, 3, 3], 'RECONCILE_UNIT_QUERY');
    expect(result).toMatchObject({ hits: 1, falsePositives: 1, missed: 2, rowSelectionExact: false });
    expect(result.learner.rows[1]).toEqual(lab.rows[1]);
    expect(result.learner.rows[2]).toMatchObject({ dv_ngMl: 780, unitLabel: 'ng/mL' });
    expect(result.learner.rows[3]).toEqual(lab.rows[3]);
    expect(result.standard.rows[3].dv_ngMl).toBe(690);
    const invalid = evaluateDirtyDataLab(lab, [3, 4, 5], 'CAP_AT_5000');
    expect(invalid.fixOptimal).toBe(false);
    expect(invalid.learner.rows).toEqual(lab.rows);
  });

  it('reconstructs 13 earlier events and keeps the day 14 pre-dose observation before the dose', () => {
    const lab = DIRTY_DATA_LABS[2];
    const result = evaluateDirtyDataLab(lab, [1], 'RECONSTRUCT_EX_ADDL');
    const events = result.learner.rows.filter(r => r.evid === 1);
    expect(events.map(r => r.time_hr)).toEqual(Array.from({ length: 14 }, (_, i) => (i - 13) * 24));
    expect(events.every(r => r.mdv === 1 && !r.addl && !r.ii_hr)).toBe(true);
    expect(result.learner.rows.filter(r => r.time_hr === 0).map(r => r.evid)).toEqual([0, 1]);
    expect(new Set(result.learner.rows.map(r => r.rowId)).size).toBe(result.learner.rows.length);
    expect(result.repairedNca).toEqual(result.rawNca);
    expect(result.repairedNca.clOverF_Lhr).toBeCloseTo(200000 / 11698.4, 2);
    expect(evaluateDirtyDataLab(lab, [1], 'DELETE_PREDOSE_ONLY').repairedNca.clOverF_Lhr).toBeNull();
    expect(evaluateDirtyDataLab(lab, [1], 'SUBTRACT_310_BASELINE').learner.rows.at(-1)?.dv_ngMl).toBe(-5);
    expect(evaluateDirtyDataLab(lab, [2], 'RECONSTRUCT_EX_ADDL').learner.changes).toEqual([]);
  });

  it('changes the event compartment in QC-06 without inventing a new observed profile', () => {
    const result = evaluateDirtyDataLab(DIRTY_DATA_LABS[5], [1], 'MAP_IV_TO_CMT2');
    expect(result.learner.rows[0]).toMatchObject({ evid: 1, cmt: 2 });
    expect(result.learner.changes).toEqual(['行 1 · CMT 1 → 2']);
    expect(result.learner.explanationZh).toContain('不变');
    expect(result.repairedNca).toEqual(result.rawNca);
  });
});

describe('NCA observation requirements', () => {
  const profile = (values: number[]) => values.map((dv_ngMl, time_hr) => ({
    ...DIRTY_DATA_LABS[0].rows[1], rowId: time_hr + 1, time_hr, dv_ngMl,
  }));
  it.each([[], [3], [4, 2, 1], [10, 2, 2, 2], [10, 2, 3, 4], [5, 3, 2, -1], [5, 3, 2, NaN]].map(values => ({ values })))(
    'withholds half-life and clearance for $values', ({ values }) => {
      const nca = computeRowNca(profile(values), 1);
      expect(nca.tHalf_hr).toBeNull();
      expect(nca.clOverF_Lhr).toBeNull();
      expect(nca.noteZh).toContain('不可估');
    }
  );
  it('uses a complete steady-state interval without an extrapolated tail', () => {
    const result = computeRowNca(profile([4, 4, 4, 4]), 1, 3);
    expect(result.tHalf_hr).toBeNull();
    expect(result.clOverF_Lhr).toBeCloseTo(1000 / 12, 2);
    expect(computeRowNca(profile([4, 4, 4]), 1, 3).clOverF_Lhr).toBeNull();
  });

  it('recovers a known exponential and rejects duplicate times', () => {
    const rows = profile([8, 4, 2, 1]);
    const nca = computeRowNca(rows, 1);
    expect(nca.tHalf_hr).toBe(1);
    expect(nca.aucFirstLast_ngHrMl).toBeCloseTo(7 / Math.LN2, 1);
    expect(nca.clOverF_Lhr).toBeCloseTo(1000 * Math.LN2 / 8, 2);
    rows[3].time_hr = 2;
    expect(computeRowNca(rows, 1).tHalf_hr).toBeNull();
  });
});

describe('Simulated log review', () => {
  it.each(NONMEM_CLINIC_CASES)('$code distinguishes a chosen snippet from the reference and supports rechecking', lesson => {
    const reference = lesson.options.find(o => o.isOptimal)!;
    expect(lesson.evidenceZh.length).toBeGreaterThan(25);
    expect(lesson.alternativeZh.length).toBeGreaterThan(25);
    expect(lesson.recheckZh.length).toBeGreaterThan(25);
    for (const choice of lesson.options) {
      const html = renderToStaticMarkup(createElement(ClinicLogReview, { lesson, choice }));
      expect(html).toContain('没有运行 NONMEM');
      expect(html).toContain(lesson.alternativeZh);
      expect(html).toContain(lesson.recheckZh);
      expect(html.match(/<code>/g)).toHaveLength(choice === reference ? 1 : 2);
      expect(html.includes('供辨错')).toBe(!choice.isOptimal);
    }
  });
});

describe('PMx Hands-On Dirty-Data QC & NONMEM .lst Clinic Engine', () => {
  it('scores identification and disposition independently of the teaching parameter values', () => {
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

    // Mixed units leave an increasing terminal regression in QC-01.
    const unitLab = DIRTY_DATA_LABS[0];
    const unitEval = evaluateDirtyDataLab(unitLab, [3, 4, 5], 'RECONCILE_UNIT_QUERY');
    expect(unitEval.rawNca.clOverF_Lhr).toBeNull();
    expect(unitEval.rawNca.tHalf_hr).toBeNull();
    expect(unitEval.rawNca.noteZh).toContain('没有有效负值');
    expect(unitEval.repairedNca.clOverF_Lhr).toBe(9.83);
    expect(unitEval.repairedNca.clOverF_Lhr).not.toBe(unitLab.expectedClOverF_Lhr);

    // Specifically verify IV arm contamination (QC-04) drops spurious Cmax 48500 -> 1810
    const ivLab = DIRTY_DATA_LABS[3];
    const ivEval = evaluateDirtyDataLab(ivLab, [2], 'EXCLUDE_SINGLE_CONTAM_WITH_SENS');
    expect(ivEval.rawNca.cmax_ngMl).toBe(48500);
    expect(ivEval.repairedNca.cmax_ngMl).toBe(1810);
  });

  it('provides one reference option in each of the six illustrative log exercises', () => {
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
