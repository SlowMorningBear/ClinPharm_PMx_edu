import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { projectEnglish } from '../library/englishContent';
import type { CaseModule } from '../library/schema/schemas';
import { compileEnglish, verifyEnglish } from '../scripts/validate_english';
import { CURRICULUM_TRACKS } from '../web/src/data/curriculumTracks';
import { tracks } from '../web/src/i18n/tracks';
import { visibleOptionLabel } from '../web/src/utils/assessment';

it('uses the same English track title in both catalogs', () => {
  for (const track of CURRICULUM_TRACKS) {
    const en = tracks[track.id];
    expect(en.titleZh, track.id).toBe(track.titleEn);
    expect(Object.values(en).join(' '), track.id).not.toMatch(/\p{Script=Han}/u);
    for (const text of [track.titleZh, track.shortTitleZh, track.descriptionZh]) {
      expect(text, track.id).toMatch(/\p{Script=Han}/u);
    }
  }
});

it('links both course guides to the tracks shown on the home page', () => {
  for (const suffix of ['', '.zh-CN']) {
    const guide = readFileSync(`docs/teaching/curriculum${suffix}.md`, 'utf8');
    const rows = guide.split('\n').filter(row => row.includes('#/catalog?track='));
    expect(rows).toHaveLength(CURRICULUM_TRACKS.length);
    for (const [i, track] of CURRICULUM_TRACKS.entries()) {
      const title = suffix ? track.shortTitleZh : tracks[track.id].shortTitleZh;
      expect(rows[i]).toContain(`[${title.replace(/^(Track|专题) /, '')}](`);
      expect(rows[i]).toContain(`#/catalog?track=${track.id}) | ${track.caseIds.length} |`);
    }
  }
});

// Numbers inside teaching prose do not share the typed simulator parameters.
// Check explicit amounts in the source, allowing English to group doses
// ("10 mg 与 30 mg" → "10 and 30 mg") or normalize the micro sign.
function quantities(text: string, groupAmounts = false): Set<string> {
  const normalized = text.replaceAll('μ', 'µ').replace(/(?<=\d),(?=\d{3}(?!\d))/g, '');
  const unit = /(?<![a-zA-Zµ])(?:[µmnp]g(?:\/(?:kg|mL|L|h))?|[nµp]M|mL\/min|L\/h)(?![a-zA-Z])/g;
  const result = new Set<string>();
  for (const { 0: symbol, index } of normalized.matchAll(unit)) {
    result.add(symbol);
    let prefix = normalized.slice(0, index).trimEnd();
    while (prefix) {
      const amount = prefix.match(/(\d+(?:\.\d+)?)$/);
      if (!amount) break;
      result.add(Number(amount[0]) + ' ' + symbol);
      if (!groupAmounts) break;
      prefix = prefix.slice(0, amount.index).trimEnd();
      const join = prefix.match(/(?:and|or|to|vs\.?|versus|[→–,/-])$/);
      if (!join) break;
      prefix = prefix.slice(0, join.index).trimEnd();
    }
  }
  return result;
}

function checkProse(zh: unknown, en: unknown, path: string, problems: string[]) {
  if (zh === en) return;
  if (typeof zh === 'string' && typeof en === 'string') {
    const translated = quantities(en, true);
    for (const value of quantities(zh)) {
      if (!translated.has(value)) problems.push(path + ' missing ' + value);
    }
    if (/双剂量/.test(zh) && /\bdouble[- ]dos(?:e|es|ing)\b/i.test(en)) {
      problems.push(path + ' check comparison of two doses vs doubling a dose');
    }
    if (/耐药/.test(zh) && /\bADA (?:assay )?resistance\b|\bdrug resistance ADA\b/i.test(en)) {
      problems.push(path + ' check drug tolerance of the ADA assay');
    }
  } else if (zh && typeof zh === 'object' && en && typeof en === 'object') {
    for (const [key, child] of Object.entries(zh)) {
      checkProse(child, (en as Record<string, unknown>)[key], path + '.' + key, problems);
    }
  }
}

describe('bilingual teaching content', () => {
  it('distinguishes grouped doses, wrong units and detached concentrations', () => {
    const issues: string[] = [];
    checkProse('10 mg 和 30 mg，1,200 μg/mL', '10 and 30 mg, 1200 µg/mL', 'valid', issues);
    checkProse('给药 9 µg', 'Give 9 mg', 'units', issues);
    checkProse('谷浓度 6.8 µg/mL', 'Trough 6.8. µg/mL', 'value', issues);
    expect(issues).toEqual(['units missing µg', 'units missing 9 µg', 'value missing 6.8 µg/mL']);
  });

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
    const issues: string[] = [];
    for (const name of cases) {
      const raw: CaseModule = JSON.parse(readFileSync('library/cases/' + name, 'utf8'));
      const en = compileEnglish(raw, 'cases/' + raw.id);
      checkProse(raw, en, raw.id, issues);
      expect(raw.act1Trigger.urgencyTag, raw.id).toMatch(/\p{Script=Han}/u);
      expect(en.act1Trigger.urgencyTag, raw.id).toMatch(/[a-z]/i);
      expect(en.titleZh, raw.id).toBe(raw.titleEn);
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
    expect(issues).toEqual([]);
    expect([cases.length, questions, readings, simulators.size]).toEqual([118, 590, 810, 40]);
  }, 30000);
});
