import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CaseModuleSchema } from '../library/schema/schemas';

function lesson(id: string) {
  const file = readdirSync('library/cases').find(name => name.startsWith(id + '-'));
  return CaseModuleSchema.parse(JSON.parse(readFileSync('library/cases/' + file, 'utf8')));
}

it('C73 uses the same dissolved mass and distinguishes the final doubling from the four-point fit', () => {
  const c = lesson('C73');
  const auc = [185, 270, 385, 470];
  const slope = auc.reduce((sum, value, i) => sum + (i - 1.5) * Math.log2(value), 0) / 5;
  expect(c.act1Trigger.bodyEn).toContain('Do = ' + 400 / (4 * 250 / 1000) + ' at 400 mg');
  expect(c.act1Trigger.bodyEn).toContain(slope.toFixed(3));
  expect(c.act2Decision.options[1].regulatoryRiskZh).toContain(Math.log2(470 / 385).toFixed(3));
  expect(c.act2Decision.options[3].regulatoryRiskZh)
    .toContain([2.5, 3.5].map(f => (470 * f).toLocaleString('en-US')).join('–'));
});

it('C76 compares active equivalents separately from drug-related material', () => {
  const c = lesson('C76');
  const m4 = 1090 * 0.10 * 0.60;
  expect(c.act2Decision.options[1].scientificCritiqueZh)
    .toContain((100 * m4 / (4200 * 0.04 + m4)).toFixed(1) + '%');
  expect(c.act2Decision.promptZh).not.toContain('人独有');
});

it('C91 steady-state trough agrees with superposition of single SC doses', () => {
  const s = lesson('C91').act3Quantitative.codeSnippets[0];
  const ka = 0.25, ke = 0.22 / 5.8;
  for (const f of [0.52, 0.84]) {
    let trough = 0;
    for (let t = 28; t <= 28 * 50; t += 28) {
      trough += f * 300 / 5.8 * ka / (ka - ke) * (Math.exp(-ke * t) - Math.exp(-ka * t));
    }
    expect(s.purposeZh).toContain(trough.toFixed(1));
  }
  expect(s.code).toContain('1 / expm1(k_el * tau_days) - 1 / expm1(ka * tau_days)');
});

it('C107 reports both CI decisions and permits an inconclusive result when bounds overlap', () => {
  const code = lesson('C107').act3Quantitative.codeSnippets[0].code;
  expect(code).toContain('compare_window(ci90, strict_win)');
  expect(code).toContain('compare_window(ci90, hummel_win)');
  expect(code).toContain('INCONCLUSIVE');
  expect(code).not.toContain('if (beta_hat > 1)');
});

it('C113 distinguishes the script absorption ratios from the meal observations', () => {
  const script = lesson('C113').act3Quantitative.codeSnippets[0];
  function fa(inhibition: number, viscosity: number) {
    const permeability = (0.22 + 0.85 / (1 + inhibition)) * 1e-4 / viscosity;
    return -Math.expm1(-2 * permeability * 3.3 * 3600 / 1.75);
  }
  const baseline = fa(0, 1);
  expect(script.purposeZh).toContain(baseline.toFixed(3));
  for (const ratio of [fa(0.65, 1.15), fa(1.8, 1.55), fa(18, 1.05)]) {
    expect(script.purposeZh).toContain((ratio / baseline).toFixed(2));
  }
});

it('C115 converts the modeled hydrolysis bias to an ISR difference using the paired mean', () => {
  const variables = lesson('C115').act3Quantitative.formulas[1].variablesZh.join(' ');
  const fraction = 6 * (1 - Math.exp(-0.025 * 2));
  for (const value of [fraction, fraction / (1 + fraction / 2)]) {
    expect(variables).toContain((100 * value).toFixed(1) + '%');
  }
});

it('C118 samples before cycle 2 and does not assume cycle 4 is at steady state', () => {
  const f = lesson('C118').act3Quantitative.formulas[1];
  for (const cycle of [2, 4]) {
    expect(f.latex).toContain('C' + cycle + 'D1 Pre-dose');
    expect(f.interpretationZh).toContain('第 ' + (cycle - 1) * 21 + ' 天');
  }
  expect(f.latex).not.toMatch(/SS Trough|C1D21/);
});
