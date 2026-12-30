import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CaseModuleSchema } from '../library/schema/schemas';

const files = readdirSync('library/cases');
function lesson(id: string) {
  const file = files.find(f => f.startsWith(id + '-'));
  return CaseModuleSchema.parse(JSON.parse(readFileSync('library/cases/' + file, 'utf8')));
}

it('distinguishes TCE activity and a sensitivity scenario from a human safety limit', () => {
  const explanation = lesson('C01').act3Quantitative.formulas[0].interpretationZh;
  for (const pM of [10, 20]) {
    expect(explanation).toContain(pM + ' pM');
    expect(explanation).toContain(pM / 1000 * 150 * 3 + ' µg');
  }
  expect(explanation).toContain('无法保证');
});

it('preserves the two DXd AUC comparisons and their different confidence intervals', () => {
  const result = lesson('C03').act4Resolution.fdaNegotiationDynamicsZh;
  expect(result).toMatch(/1\.22（利托那韦，90% CI 1\.08–1\.37/);
  expect(result).toMatch(/1\.18（伊曲康唑，1\.11–1\.25/);
});

it('checks CYP3A recovery in the limiting case of no residual inhibitor', () => {
  const design = lesson('C20').programDossier.lifecycleIssues[1].quantitativeDesignSpecZh;
  const recovery = [24, 48, 72, 120].map(t => Math.round(100 * (1 - Math.exp(-0.0193 * t))) + '%');
  expect(design).toContain(recovery.join('、'));
});

it('applies the change in fu to the remaining fraction of pregnancy exposure', () => {
  const scenario = lesson('C23').programDossier.lifecycleIssues[0];
  const decline = Math.round(100 * (1 - (1 - 0.58) * 0.11 / 0.08));
  expect(scenario.miniDecision.promptZh).toContain('下降约 ' + decline + '%');
  expect(scenario.miniDecision.promptZh).not.toContain('实测');
});

it('checks both SHP dose-specific AUC ratios against 400 mg monotherapy', () => {
  const comparison = lesson('C27').act4Resolution.stepByStepStrategyZh[0].detailZh;
  for (const [dose, multiplier] of [[300, 1.35], [250, 1.7]]) {
    expect(comparison).toContain('≈' + (dose * multiplier / 400).toFixed(2));
  }
});

it('derives BCRP screening from molar gut concentration in a quarter litre', () => {
  const profile = lesson('C32').act1Trigger.assetProfile.map(row => row.value).join(' ');
  const dose = Number(profile.match(/(\d+) mg QD/)?.[1]);
  const mw = Number(profile.match(/MW (\d+) g\/mol/)?.[1]);
  const ic50 = Number(profile.match(/BCRP IC50 = ([\d.]+) µM/)?.[1]);
  const ratio = dose * 1000 / mw / 0.25 / ic50;
  expect(profile).toContain('Igut/IC50 = ' + Math.round(ratio));
  expect(ratio).toBeCloseTo(48, 1);
});

it('keeps PET inference, BLQ likelihood and sampling precision conditional', () => {
  expect(lesson('C46').act3Quantitative.formulas[0].interpretationZh).toContain('不能直接测得 Kp,uu');
  expect(lesson('C49').act3Quantitative.formulas[0].interpretationZh).toContain('M3 不保证无偏');
  expect(lesson('C57').act3Quantitative.formulas[1].interpretationZh).toContain('不能直接判为结构不可识别');
});

it('checks the RTTE constant-concentration example independently of population simulation', () => {
  const example = lesson('C59').act5Playbook.workplaceTemplate.contentEn;
  const residual = 1 - 0.92 * 35 / (1.5 + 35);
  expect(example).toContain(residual.toFixed(3));
  expect(example).toContain((15.2 * residual).toFixed(2) + ' expected bleeds/year');
});

it('reconciles the Q2W accumulation metrics and the Q4W peak with the C106 IV model', () => {
  const c106 = lesson('C106');
  const p = c106.act3Quantitative.simulatorPreset!.params;
  const k10 = Number(p.clRef_Lday) / Number(p.v1Ref_L);
  const k12 = Number(p.q_Lday) / Number(p.v1Ref_L);
  const k21 = Number(p.q_Lday) / Number(p.v2Ref_L);
  const total = k10 + k12 + k21;
  const alpha = (total + Math.sqrt(total ** 2 - 4 * k10 * k21)) / 2;
  const beta = k10 * k21 / alpha;
  const w = (alpha - k21) / (alpha - beta);
  const at = (days: number) => w * Math.exp(-alpha * days) + (1 - w) * Math.exp(-beta * days);
  const peakRatio = (tau: number) => Array.from({ length: 150 }, (_, n) => at(n * tau)).reduce((a, b) => a + b);
  const intervalArea = w * -Math.expm1(-alpha * 14) / alpha + (1 - w) * -Math.expm1(-beta * 14) / beta;
  const r = 1 / (k10 * intervalArea);
  const detail = c106.act4Resolution.stepByStepStrategyZh[0].detailZh;
  for (const value of [peakRatio(14), r, (peakRatio(14) - 1) / at(14), Math.LN2 * 14 / Math.log(r / (r - 1))]) {
    expect(detail).toContain(value.toFixed(2));
  }
  const peak = Number(p.testDose_mg) / Number(p.v1Ref_L) * peakRatio(28);
  expect(peak).toBeGreaterThan(150);
  expect(c106.act4Resolution.executiveSummaryZh).toContain(peak.toFixed(1));
  expect(c106.programDossier.studyDesignBlueprint.designSummaryZh).toContain('仅作模拟参照');
});

it('compares both prespecified log-dose windows with the C107 slope interval', () => {
  const explanation = lesson('C107').act3Quantitative.formulas[1].interpretationZh;
  for (const ratio of [0.8, 1.25, 0.5, 2]) {
    expect(explanation).toContain((1 + Math.log(ratio) / Math.log(8)).toFixed(3));
  }
});

it('checks the C111 planning variance separately from the reported confidence interval', () => {
  const explanation = lesson('C111').act3Quantitative.formulas[0].interpretationZh;
  const margin = 1.812461 * Math.sqrt(2 * Math.log1p(0.34 ** 2) / 12);
  const bounds = [-margin, margin].map(d => (1.08 * Math.exp(d)).toFixed(2));
  expect(explanation).toContain(bounds.join('–'));
  expect(explanation).toContain('0.78–1.49');
});

it('distinguishes C114 excreta recovery from plasma profiling and estimated recovery', () => {
  const c114 = lesson('C114');
  const formula = c114.act3Quantitative.formulas[1];
  for (const d of [10, 35]) {
    const rec = 95.5 * (1 - 0.56 * 2 ** (-24 * d / 28) - 0.44 * 2 ** (-24 * d / 148));
    expect(formula.interpretationZh).toContain(rec.toFixed(1) + '%');
  }
  expect(c114.learningObjectivesZh[0]).toContain('排泄物回收的放射性');
  expect(c114.act3Quantitative.codeSnippets[0].code).toContain('daily_rec[d-1:d+1]');
  expect(c114.programDossier.regulatoryPushbackQA[0].rebuttalStrategyZh)
    .toContain((75.1 + 2 * (1.6 + 0.9 + 0.4 + 0.18)).toFixed(2));
});
