import { readdirSync, readFileSync } from 'node:fs';
import katex from 'katex';
import { expect, it } from 'vitest';
import { CaseModuleSchema } from '../library/schema/schemas';

const paths = readdirSync('library/cases');
function lesson(n: number) {
  const path = paths.find(f => f.startsWith('C' + String(n).padStart(2, '0') + '-'));
  return CaseModuleSchema.parse(JSON.parse(readFileSync('library/cases/' + path, 'utf8')));
}

it('typesets every published formula across the 118 lessons', () => {
  for (let i = 1; i <= 118; i++) {
    for (const formula of lesson(i).act3Quantitative.formulas) {
      expect(katex.renderToString(formula.latex, { throwOnError: true, strict: 'ignore' })).toContain('katex');
    }
  }
});

it('distinguishes first-interval exposure from total single-dose exposure in C74', () => {
  const c = lesson(74).act3Quantitative;
  expect(c.codeSnippets[0].code).toContain('proj_auc = sd_auc * tdi_buf');
  expect(c.formulas[1].interpretationZh).toContain('不能用单个蓄积比');
});

it('distinguishes a classroom coverage cutoff from MIST and species-specific ICH S9 comparisons', () => {
  expect(lesson(76).act4Resolution.fdaNegotiationDynamicsZh).toMatch(/超过 10%.*0.5 倍不构成/);
  const s9 = lesson(81).act4Resolution.executiveSummaryZh;
  for (const [mgkg, km, divisor] of [[60, 6, 10], [3, 20, 6]]) {
    expect(s9).toContain((mgkg * km / 37 * 60 / divisor).toFixed(2) + ' mg');
  }
});

it('uses mutually exclusive masked and unmasked populations, with no double counting', () => {
  const leakage = 0.05;
  const corrected = 0.02 * 3 * 155 / (leakage + (1 - leakage) / 100);
  expect(lesson(84).act4Resolution.executiveSummaryZh).toContain(corrected.toFixed(1) + ' µg');
});

it('preserves the occupancy discrepancy in C87 and the suppression discrepancy in C92', () => {
  const occupancy = 100 * 0.35 / (0.35 + 0.12 * 3);
  const freeDrugNm = 2.8 * 1000 / 150;
  const suppression = 100 * (1 - 85 / (1 + freeDrugNm / 0.03));
  for (const [n, percentage] of [[87, occupancy], [92, suppression]]) {
    const c = lesson(n);
    expect(c.act4Resolution.executiveSummaryZh).toContain(percentage.toFixed(1) + '%');
    expect(c.act5Playbook.workplaceTemplate.contentEn).toContain(percentage.toFixed(1) + '%');
  }
});
