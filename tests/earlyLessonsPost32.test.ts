import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { CaseModule } from '../library/schema/schemas';
import { simulateCnsAriaScBridge, simulateLaiFlipFlopTail } from '../web/src/engine/pkpdEngine';
import c07 from '../library/cases/C07-cns-mab-aria-sc-bridge.json';
import c21 from '../library/cases/C21-lai-antiretroviral-flipflop-tail.json';

function act(id: string) {
  const file = readdirSync('library/cases').find(name => name.startsWith(id + '-'));
  return (JSON.parse(readFileSync('library/cases/' + file, 'utf8')) as CaseModule).act3Quantitative;
}

function parameter(id: string, name: string) {
  const code = act(id).codeSnippets[0].code;
  const match = new RegExp('\\b' + name + '\\s*=\\s*([0-9.]+)').exec(code);
  if (!match) throw new Error(id + ' missing parameter ' + name);
  return Number(match[1]);
}

it('C07 compares equal time windows and uses the simulated peaks in the logistic example', () => {
  const { simulatorPreset, codeSnippets, formulas } = c07.act3Quantitative;
  const sc = { ...simulatorPreset.params, route: 'SC_QW', apoeGenotype: 'HOMOZYGOTE' } as const;
  const iv = { ...sc, route: 'IV_Q2W', dose_mg: 750 } as const;
  const ratio = 2 * sc.scBioavailability * sc.dose_mg / iv.dose_mg;
  expect(formulas[0].interpretationZh).toContain(ratio.toFixed(4));
  const peaks = [iv, sc].map(input => simulateCnsAriaScBridge(input).cmaxSs_ugMl);
  expect(codeSnippets[0].code).toContain('CMAX  = c(' + peaks.join(', ') + ')');
});

it('C08 and C45 distinguish parallel loss rates from protein turnover', () => {
  const plasma = parameter('C08', 'KPLASMA') + parameter('C08', 'KUP') * parameter('C08', 'F_HEPATIC');
  expect(24 * Math.LN2 / plasma).toBeCloseTo(9, 6);
  expect(Math.LN2 / (24 * parameter('C45', 'K_PDEG'))).toBeCloseTo(11, 5);
  const loss = parameter('C45', 'CL_BASE') / parameter('C45', 'V_CENT');
  const uptake = parameter('C45', 'K_UP');
  const ratio = (loss + uptake) / (4.5 * loss + uptake);
  expect(act('C45').formulas[0].interpretationZh).toContain(ratio.toFixed(3));
});

it('C20 retains the residual nonrenal route under complete CYP3A inhibition', () => {
  const remaining = 1 - 0.85;
  const result = act('C20').formulas[0].interpretationZh;
  expect(result).toContain((100 * 0.12 / remaining).toFixed(0) + '%');
  expect(result).toContain((1 / remaining).toFixed(2));
});

it('C21 distinguishes the two terminal-phase windows at the preset', () => {
  const { formulas, simulatorPreset } = c21.act3Quantitative;
  const input = simulatorPreset.params;
  const duration = (lower: number) => input.absorptionHalfLife_days * Math.log2(4 / lower);
  expect(simulateLaiFlipFlopTail(input).daysInResistanceTail).toBe(duration(0.5));
  for (const lower of [0.5, 1]) expect(formulas[0].interpretationZh).toContain(duration(lower) + ' 天');
});

it('C22 checks baseline AUC in mg day/mL at the boundary weight', () => {
  const cl = parameter('C22', 'CL_REF') * (parameter('C22', 'WT0') / 5) ** 0.75;
  const auc = 50 * parameter('C22', 'F_IM') / cl / 1000;
  expect(auc).toBeLessThan(12.8);
  expect(act('C22').formulas[0].interpretationZh).toContain(auc.toFixed(2));
});

it('C48 uses the stationary variance of independent daily inputs', () => {
  const retained = 2 ** (-24 / 155);
  const cv = 78 * Math.sqrt((1 - retained) / (1 + retained));
  expect(act('C48').formulas[0].interpretationZh).toContain(cv.toFixed(2) + '%');
});
