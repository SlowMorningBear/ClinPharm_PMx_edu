import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { projectEnglish } from '../library/englishContent';
import type { CaseModule } from '../library/schema/schemas';
import { compileEnglish, verifyEnglish } from '../scripts/validate_english';
import { visibleOptionLabel } from '../web/src/utils/assessment';

describe('bilingual teaching content', () => {
  it('rejects stale, missing, empty, untranslated and non-text overrides', () => {
    const source = { input: [{ id: 'A', label: '原文' }], value: 10 };
    const strings = { 'input.0.label': 'Original text' };
    const sourceHash = createHash('sha256').update('[["input.0.label","原文"]]').digest('hex');
    const verify = (values: Record<string, string>, hash = sourceHash) =>
      verifyEnglish(source, { strings: values, sourceHash: hash }, 'test lesson');
    expect(verify(strings).input[0].label).toBe('Original text');
    expect(() => verify(strings, 'stale')).toThrow(/stale/);
    expect(() => verify({})).toThrow(/incomplete/);
    expect(() => verify({ 'input.0.label': '  ' })).toThrow(/incomplete/);
    expect(() => verify({ 'input.0.label': '原文' })).toThrow(/incomplete/);
    expect(() => verify({ ...strings, 'input.0.id': 'B' })).toThrow(/unexpected/);
    expect(() => verify({ ...strings, value: '12' })).toThrow(/unexpected/);
    expect(source.input[0].label).toBe('原文');
  });

  it('shares immutable parameter sets even when a parent title changes', () => {
    const params = { cl: 2, weight: 70 };
    const preset = { params, labelZh: '预设' };
    const en = projectEnglish(preset, { labelZh: 'Preset' });
    expect(en.params).toBe(params);
    expect(en.labelZh).toBe('Preset');
    expect(preset.labelZh).toBe('预设');
  });

  it('keeps question identities, grading, code and numeric checks in all 118 cases', () => {
    const cases = readdirSync('library/cases').filter(name => name.endsWith('.json'));
    let questions = 0;
    let readings = 0;
    const simulators = new Set<string>();
    for (const name of cases) {
      const raw: CaseModule = JSON.parse(readFileSync('library/cases/' + name, 'utf8'));
      const en = compileEnglish(raw, 'cases/' + raw.id);
      const serialized = JSON.stringify(en);
      expect(/[\u3400-\u9fff]|Pending translation\./u.test(serialized), raw.id).toBe(false);
      const decisions = (c: CaseModule) => [c.act2Decision, ...c.programDossier.lifecycleIssues.map(q => q.miniDecision)];
      const keys = (c: CaseModule) => decisions(c).map(q => q.options.map(o => [o.id, o.verdict]));
      expect(keys(en)).toEqual(keys(raw));
      for (const q of decisions(en)) {
        questions++;
        const labels = q.options.map(o => visibleOptionLabel(o.label));
        expect(new Set(labels).size, raw.id + ' / ' + q.promptZh).toBe(q === en.act2Decision ? 4 : 3);
        expect(labels.every(label => label.length > 2 && !/\b(?:optimal solution|correct answer)\b/i.test(label)), raw.id).toBe(true);
      }
      const lesson = en.act3Quantitative;
      simulators.add(lesson.simulatorType);
      expect(lesson.codeSnippets.map(s => s.code)).toEqual(raw.act3Quantitative.codeSnippets.map(s => s.code));
      const answers = (c: CaseModule) => c.act3Quantitative.guidedExperimentsZh.flatMap(e =>
        e.task.checks.map(r => [e.task.id, r.value, r.tolerance]));
      expect(answers(en)).toEqual(answers(raw));
      readings += answers(en).length;
    }
    expect([cases.length, questions, readings, simulators.size]).toEqual([118, 590, 810, 40]);
  }, 30000);
});
