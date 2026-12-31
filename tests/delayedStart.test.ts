import { readFileSync, readdirSync } from 'node:fs';
import { compileEnglish } from '../scripts/validate_english';
import { expect, it } from 'vitest';
import { simulateDiseaseProgAndRtte } from '../web/src/engine/pkpd/pmxMastery';
import { questionRevision } from '../web/src/utils/assessment';
import { sliderDomains } from '../library/schema/sliderDomains';

function read(dir: string, prefix: string) {
  const file = readdirSync(dir).find(name => name.startsWith(prefix + '-'))!;
  return JSON.parse(readFileSync(dir + '/' + file, 'utf8'));
}

function englishRegimen(prefix: string): string {
  const dir = 'library/precedents';
  const records = readdirSync(dir).filter(file => file.endsWith('.json')).sort()
    .map(file => JSON.parse(readFileSync(dir + '/' + file, 'utf8')));
  return compileEnglish(records, 'precedents').find(p => p.id.startsWith(prefix + '-')).approvedRegimen;
}

const run = (delay: number, effect = 30, rate = 12, slope = 1.6) => simulateDiseaseProgAndRtte({
  mechanism: 'DISEASE_MODIFYING_SLOPE', naturalSlopePerYear: slope, drugEffectPct: effect,
  delayedStartSwitchMonth: delay, baselineAnnualEventRate: rate,
});

it('C58 distinguishes time on a linear reference trajectory from a clinical delay', () => {
  const lesson = read('library/cases', 'C58');
  const q = lesson.act3Quantitative;
  const { slope, effect } = q.simulatorPreset.params;
  const text = q.formulas[1].variablesZh.join(' ');
  for (const [delay, delta, months] of [[12, .48, 3.6], [18, .72, 5.4]]) {
    const out = run(delay, effect, 12, slope);
    expect(out.month24DelayedStartDelta).toBe(delta);
    expect(12 * delta / slope).toBeCloseTo(months, 10);
    expect(text).toContain(delta + ' 分，等效 ' + months + ' 个月');
  }
  expect(q.formulas[1].interpretationZh).toContain('线性自然病程');
  expect(lesson.act5Playbook.talkingPoints[2].whatToSayEn).toContain('0.48-point difference corresponds to 3.6 months');
  expect(questionRevision('C58')).toBe(2);
  expect(questionRevision('C58', 'C58-ISS-1')).toBe(3);
  expect(questionRevision('C58', 'C58-ISS-2')).toBe(1);
});

it('C58/C59 reconstruct the reported annual rate from the HR for every UI setting', () => {
  const { effect, baseRate } = sliderDomains.disease_prog_rtte;
  for (let p = effect.min; p <= effect.max; p += effect.step) {
    for (let n = baseRate.min; n <= baseRate.max; n += baseRate.step) {
      const result = run(12, p, n);
      expect(result.rtteHazardRatio).toBeCloseTo(1 - 1.45 * p / 100, 12);
      expect(Math.abs(n * result.rtteHazardRatio - result.activeAnnualEventRate)).toBeLessThan(.005000001);
    }
  }
  expect(run(12)).toMatchObject({ rtteHazardRatio: .565, activeAnnualEventRate: 6.78 });
  expect(run(12, 15, 6)).toMatchObject({ rtteHazardRatio: .7825, activeAnnualEventRate: 4.7 });
});

it('P44 keeps the PET study switch criteria separate from imaging clearance', () => {
  const prior = read('library/precedents', 'P44');
  const regimen = englishRegimen('P44');
  expect(regimen).toContain('July 2024');
  expect(regimen).toContain('Consider stopping');
  expect(prior.approvedRegimen).toContain('2024 年 7 月');
  expect(prior.approvedRegimen).toContain('可考虑停药');
  const cut = prior.keyQuantitativeFacts[0].value;
  expect(cut).toContain('单次 <11 CL');
  expect(cut).toContain('连续两次均为 11 至 <25 CL');
  expect(cut).not.toContain('24.1');
  expect(prior.regulatoryResolutionZh).toContain('76 周');
  expect(prior.citations[0].url).toMatch(/2024\/761248s000lbl\.pdf$/);
});

it('keeps the exact month-12 separation after the switch on all 231 slope settings', () => {
  for (let tenths = 8; tenths <= 28; tenths++) {
    for (let effect = 10; effect <= 60; effect += 5) {
      const out = run(12, effect, 12, tenths / 10);
      const expected = tenths * effect / 1000;
      expect(out.month12Delta).toBe(expected);
      expect(out.month24DelayedStartDelta).toBe(expected);
      expect(out.meetsExerciseCutoff).toBe(expected >= 0.25);
    }
  }
});

it('P44 identifies the changed titration by edition', () => {
  const prior = read('library/precedents', 'P44');
  expect(prior.approvedRegimen).toMatch(/2025 年 7 月.*350 mg、700 mg、1,050 mg.*1,400 mg.*2024 年 7 月/);
  expect(englishRegimen('P44')).toMatch(/July 2025.*350 mg, 700 mg, 1,050 mg.*1,400 mg.*July 2024/);
  expect(prior.citations[1].url).toMatch(/2025\/761248s004lbl\.pdf$/);
});

it('P43 and C59 distinguish simulated targets, observed label information and teaching assumptions', () => {
  const prior = read('library/precedents', 'P43');
  const lesson = read('library/cases', 'C59');
  expect(prior.keyQuantitativeFacts[0]).toMatchObject({ value: '≥45 µg/mL' });
  expect(prior.keyQuantitativeFacts[0].context).toContain('至少 50%');
  expect(prior.keyQuantitativeFacts[2].value).toBe('51.2 / 46.9 / 38.5 µg/mL');
  expect(prior.citations[1].url).toMatch(/2018\/761083s002s004lbl\.pdf$/);
  expect(prior.citations[2].identifier).toBe('PMID 29214439');
  expect(lesson.act3Quantitative.formulas[0].title).toContain('条件似然');
  expect(lesson.programDossier.lifecycleIssues[2].quantitativeDesignSpecZh).toContain('不应用 aPTT');
  expect(questionRevision('C59')).toBe(3);
  for (let i = 1; i <= 4; i++) expect(questionRevision('C59', 'C59-ISS-' + i)).toBe(2);
  expect(questionRevision('C31')).toBe(2);
  expect(questionRevision('C33')).toBe(3);
  expect(questionRevision('C33', 'C33-ISS-1')).toBe(1);
});
