import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { questionRevision } from '../web/src/utils/assessment';
import c16 from '../library/cases/C16-odac-pi3k-mobocertinib-dose-crisis.json';
import p16 from '../library/precedents/P16-pi3k-odac-mobocertinib.json';

function guidance(id: string) {
  const folder = 'library/guidances/';
  const name = readdirSync(folder).find(n => n.startsWith(id + '-'));
  if (!name) throw new Error(id);
  return JSON.parse(readFileSync(folder + name, 'utf8'));
}

it('distinguishes the PI3K discussion, the first-line PFS comparison and the withdrawn indication', () => {
  for (const lesson of [c16, p16]) {
    const urls = lesson.citations.map(c => c.url);
    expect(urls).toContain('https://www.fda.gov/media/157760/download');
    expect(urls).toContain('https://pubmed.ncbi.nlm.nih.gov/39879577/');
    expect(urls.some(u => u.endsWith('withdrawn-cancer-accelerated-approvals'))).toBe(true);
  }
  const text = c16.act4Resolution.fdaNegotiationDynamicsZh;
  const [median, hazard] = p16.keyQuantitativeFacts;
  expect(median.parameter).toContain('PFS');
  expect(median.value).toBe('9.6 个月与 9.6 个月');
  expect(hazard.parameter).toContain('PFS');
  expect(hazard.value).toBe('1.04（95% CI 0.77–1.39）');
  expect(text).toContain('PFS 均为 9.6 个月');
  expect(text).toContain(hazard.value);
  expect(text).toContain('未证实优效');
});

it('keeps exposure screens separate from evidence of toxicology coverage and clinical extrapolation', () => {
  const [mist] = guidance('G22').keyThresholds;
  expect(mist.threshold).toContain('总药物相关暴露超过 10%');
  expect(mist.implicationZh).toContain('至少一个相关毒理物种');
  expect(guidance('G15').keyThresholds[0].implicationZh).toContain('C10 的模拟参照');
  expect(guidance('G51').keyThresholds[0].implicationZh).toContain('表 2');
});

it('uses the same M10 ISR rule on both cards and distinguishes the two RSABE sources', () => {
  for (const [id, index] of [['G32', 1], ['G44', 0]] as const) {
    const rule = guidance(id).keyThresholds[index].threshold;
    for (const term of ['二者均值', '±20%', '±30%', '至少', '2/3']) expect(rule, id).toContain(term);
  }
  const rsabe = guidance('G33');
  expect(rsabe.keyThresholds[0].threshold).toContain('s_WR ≥ 0.294');
  expect(rsabe.citations.map((c: {year: number}) => c.year)).toEqual([2026, 2011]);
  expect(guidance('G38').keyThresholds[0].implicationZh).toContain('√99');
  expect(guidance('G39').keyThresholds[2].threshold).toContain('最长 15 年');
});

it('only advances affected main and follow-up decisions, including numerical feedback', () => {
  for (const c of ['C07', 'C17', 'C22']) expect(questionRevision(c)).toBe(2);
  for (const c of ['C54', 'C73', 'C76', 'C91', 'C114']) expect(questionRevision(c)).toBe(3);
  for (const q of ['C01-ISS-3', 'C01-ISS-4', 'C06-ISS-2', 'C17-ISS-1', 'C17-ISS-3',
    'C22-ISS-01', 'C54-ISS-1', 'C54-ISS-3',
    'C73-ISS-1', 'C73-ISS-3', 'C73-ISS-4', 'C91-ISS-1', 'C115-ISS-3']) {
    expect(questionRevision(q.split('-')[0], q), q).toBe(2);
  }
  expect(questionRevision('C01')).toBe(1);
  expect(questionRevision('C73', 'C73-ISS-2')).toBe(1);
  expect(questionRevision('C06', 'C06-ISS-3')).toBe(2);
});

it('separates C17 point estimates from individual coverage across the lesson and memo', () => {
  const folder = 'library/cases/';
  const name = readdirSync(folder).find(n => n.startsWith('C17-'));
  const c = JSON.parse(readFileSync(folder + name, 'utf8'));
  const answer = c.act2Decision.options.find((o: { verdict: string }) => o.verdict === 'OPTIMAL');
  for (const meal of [2.4, 3.8]) {
    expect(answer.scientificCritiqueZh).toContain((300 / 400 * 1.35 * meal).toFixed(2));
  }
  expect(JSON.stringify(c.act5Playbook)).toContain('Individual coverage remains unknown');
  expect(guidance('G21').effectiveDate).toBe('2026-05');
  expect(JSON.stringify(c)).not.toMatch(/June 2022 Food|2022 食物效应|100% 落窗/);
});
