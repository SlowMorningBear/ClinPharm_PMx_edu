import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CaseModule } from '../library/schema/schemas';
import ipsp from '../library/guidances/G42-fda-ipsp-pediatric-2020.json';
import { questionRevision } from '../web/src/utils/assessment';

function lesson(id: string): CaseModule {
  const file = readdirSync('library/cases').find(name => name.startsWith(id + '-'));
  return JSON.parse(readFileSync('library/cases/' + file, 'utf8'));
}

describe('Scope of regulatory claims in teaching feedback', () => {
  it('separates evidence for sensitivity from exclusion of the QT signal', () => {
    const c = lesson('C06');
    const issue = c.programDossier!.lifecycleIssues.find(i => i.issueId === 'C06-ISS-3')!;
    const answer = issue.miniDecision.options.find(o => o.verdict === 'OPTIMAL')!;
    expect(answer.rationaleZh).toMatch(/10 ms.*不能.*排除/);
    expect(c.act2Decision.options.find(o => o.verdict === 'OPTIMAL')?.summaryZh).toContain('判断是否需要');
    expect(questionRevision('C06')).toBeGreaterThan(2);
    expect(questionRevision('C06', issue.issueId)).toBeGreaterThan(1);
  });

  it('does not turn a TGI model parameter into a validated surrogate', () => {
    const c = lesson('C25');
    const option = c.act2Decision.options.find(o => o.summaryZh.includes('纵向 kg'))!;
    expect(option.verdict).toBe('HIGH_RISK');
    expect(option.regulatoryRiskZh).toMatch(/合理可能预测临床获益.*kg.*不足/);
    expect(c.act4Resolution.relatedGuidanceIds).toContain('G43-FDA-EXPEDITED-2014');
  });

  it('places FDA feedback between the initial and agreed plan', () => {
    const c = lesson('C53');
    expect(c.learningObjectivesZh.join('')).toMatch(/初始 iPSP.*60 天内提交/);
    expect(JSON.stringify(c)).not.toMatch(/60 (?:天|个日历日)(?:内)?(?:提交)? ?Agreed iPSP/);
    expect(ipsp.keyThresholds[0].threshold).toMatch(/60.*初始 iPSP.*90.*反馈.*90.*Agreed iPSP.*30/);
    expect(ipsp.keyThresholds[0].implicationZh).toContain('无 EOP2');
  });

  it('preserves the product-specific follow-up and duration qualifications', () => {
    const followUp = JSON.stringify(lesson('C44'));
    expect(followUp).toContain('建议最长 15 年');
    expect(followUp).not.toMatch(/15 年法定|法定期限锚定|15-Year LTFU Mandate/);
    const duration = JSON.stringify(lesson('C80'));
    expect(duration).toMatch(/表 1.*两周至六个月.*相应时长/);
    expect(duration).not.toMatch(/>1 个月.*(?:必须|即须).*3 个月/);
  });

  it('keeps simulated ranges and model scores separate from clinical validation', () => {
    const tier = lesson('C10').act3Quantitative.formulas[0];
    expect(tier.latex).toContain('InBand');
    expect(tier.interpretationZh).toContain('组中位数入窗不能保证全组达标');
    expect(lesson('C111').act3Quantitative.formulas[0].latex).toContain('t_{0.95');
    const c = lesson('C118');
    const design = c.programDossier!.studyDesignBlueprint!;
    expect(design.goNoGoCriteriaZh).toContain('两种剂量都不合适时停止扩展');
    expect(design.goNoGoCriteriaZh).not.toContain('目标 4.8');
    expect(JSON.stringify(c.act3Quantitative.formulas)).not.toContain('RSE 全部');
    expect(questionRevision('C118', 'C118-ISS-2')).toBe(2);
  });
});
