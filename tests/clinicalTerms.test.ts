import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { CaseModule } from '../library/schema/schemas';
import { compileEnglish } from '../scripts/validate_english';
import { visibleOptionLabel } from '../web/src/utils/assessment';

const cases = readdirSync('library/cases').filter(file => file.endsWith('.json')).map(file => {
  const zh: CaseModule = JSON.parse(readFileSync('library/cases/' + file, 'utf8'));
  return { zh, en: compileEnglish(zh, 'cases/' + zh.id) };
});
const lesson = (id: string) => cases.find(({ zh }) => zh.id === id)!;

it('distinguishes drug interference in a total target assay from resistance to treatment', () => {
  const { zh, en } = lesson('C92');
  const text = (c: CaseModule) => c.programDossier.lifecycleIssues[0].crossFunctionalAlignmentZh;
  expect(text(zh)).toMatch(/药物耐受性/);
  expect(text(zh)).toContain('干扰');
  expect(text(en)).toMatch(/drug[- ]toleran/i);
  expect(text(en)).toMatch(/interference/i);
  for (const c of [zh, en]) {
    expect(c.act2Decision.stakeholders[1].blindSpotZh + text(c) + c.programDossier.studyDesignBlueprint.objectiveZh)
      .not.toMatch(/耐药|drug resistance|resistance method/i);
  }
});

it('distinguishes organ impairment from injury and clearance variation from genotype', () => {
  const issue = (id: string, i: number) => lesson(id).en.programDossier.lifecycleIssues[i];
  expect(issue('C08', 2).modelingLeverage.clinicalBurdenSavedZh).toMatch(/organ impairment/i);
  expect(issue('C44', 0).miniDecision.options[2].rationaleZh).toMatch(/liver injury|hepatotoxic/i);
  expect(lesson('C18').en.act1Trigger.walkthroughZh).toContain('SN-38');
  expect(issue('C18', 0).modelingLeverage.questionAnsweredZh).toMatch(/UGT1A1.*poor metabolizer/i);
  expect(issue('C70', 3).triggerContextZh).toMatch(/CYP2C9\*3\/\*3.*poor metabolizer/i);
  // Exposure percentiles and a mixture class alone cannot establish a CPIC phenotype.
  expect(issue('C108', 2).triggerContextZh).not.toMatch(/(?:fast|(?:ultra)?rapid) metabolizer/i);
  expect(lesson('C20').en.act2Decision.stakeholders[1].blindSpotZh).not.toMatch(/100% pure simulation/i);
  for (const { en } of cases) {
    const prose = JSON.stringify(en.programDossier);
    expect(prose, en.id).not.toMatch(/\bintermediate (?:inhibitor|inducer)|\b(?:weak|slow|fast)[- ]metabolizer/i);
    expect(prose, en.id).not.toMatch(/\b(?:TQT|PBPK|DDI) (?:study )?exempt/i);
  }
});

it('checks English answer length both by field and as displayed together', () => {
  type Choice = CaseModule['act2Decision']['options'][number];
  const label = (o: Choice) => visibleOptionLabel(o.label);
  const summary = (o: Choice) => o.summaryZh;
  const combined = (o: Choice) => label(o) + summary(o);
  for (const field of [label, summary, combined]) {
    let optimal = 0, others = 0, longest = 0, shortest = 0;
    for (const { en } of cases) {
      const options = en.act2Decision.options;
      const size = (o: Choice) => Array.from(field(o)).length;
      const best = size(options.find(o => o.verdict === 'OPTIMAL')!);
      const rest = options.filter(o => o.verdict !== 'OPTIMAL').map(size);
      optimal += best;
      others += rest.reduce((a, b) => a + b) / rest.length;
      if (best > Math.max(...rest)) longest++;
      if (best < Math.min(...rest)) shortest++;
    }
    // Bank-wide review thresholds. Equalizing individual pairs can erase clinical qualifications.
    expect(Math.abs(optimal / others - 1), field.name).toBeLessThan(field === combined ? 0.05 : 0.10);
    expect(Math.max(longest, shortest) / cases.length, field.name).toBeLessThanOrEqual(0.35);
  }
});
