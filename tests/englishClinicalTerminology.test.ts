import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileEnglish } from '../scripts/validate_english';
import { GuidanceSchema, PlaybookSchema, PrecedentSchema, VerificationLedgerSchema } from '../library/schema/schemas';

const read = (file: string) => JSON.parse(readFileSync('library/' + file, 'utf8'));
const records = (name: string) => readdirSync('library/' + name)
  .filter(f => f.endsWith('.json')).sort().map(f => read(name + '/' + f));

// Match the source to its own rendering. Searching a whole lesson for a name
// can miss one bad sentence if another paragraph names the drug correctly.
function checkPair(zh: string, en: string): string[] {
  const problems: string[] = [];
  const terms: [RegExp, RegExp, string][] = [
    [/DeLLphi-301/, /\bDeLLphi-301\b/, 'DeLLphi-301'],
    [/NATALEE/i, /\bNATALEE\b/, 'NATALEE'],
    [/DEVOTE/, /\bDEVOTE\b/, 'DEVOTE'],
    [/谷浓/, /trough|\bC_?(?:min|τ|tr)|minimum/i, 'trough concentration'],
    [/酮康唑/, /\bketoconazole\b/i, 'ketoconazole'],
    [/利托那韦/, /\britonavir\b/i, 'ritonavir'],
    [/司美格鲁肽/, /\bsemaglutide\b/i, 'semaglutide'],
    [/瑞舒伐他汀/, /\brosuvastatin\b/i, 'rosuvastatin'],
    [/拉贝拉唑/, /\brabeprazole\b/i, 'rabeprazole'],
    [/索托雷塞/, /\bsotorasib\b/i, 'sotorasib'],
    [/托珠单抗/, /\btocilizumab\b/i, 'tocilizumab'],
    [/替尔泊肽/, /\btirzepatide\b/i, 'tirzepatide'],
    [/阿可替尼/, /\bacalabrutinib\b/i, 'acalabrutinib'],
    [/ravulizumab/i, /\bravulizumab\b/i, 'ravulizumab'],
  ];
  for (const [source, target, label] of terms) {
    if (source.test(zh) && !target.test(en)) problems.push(label);
  }
  if (/谷浓/.test(zh) && !/谷氨|谷胱甘肽/.test(zh) &&
      /\b(glutamine|glutathione|glutamate|glutin\w*|gluteal concentration|ginong?|gino|grain concentration)\b/i.test(en)) {
    problems.push('spurious analyte or literal translation of trough');
  }
  if (/游离载荷/.test(zh) && /\bfree load(?:s|ing)?\b/i.test(en)) problems.push('ADC payload');
  if (/交叉/.test(zh) && /\b(?:[234]|two|three|four)[- ]cycle (?:replicate )?crossover\b/i.test(en)) {
    problems.push('crossover periods');
  }
  // Retain the identifier even when the sentence structure or spacing changes.
  const source = zh.normalize('NFKC');
  const target = en.normalize('NFKC').toUpperCase();
  for (const pattern of [
    /PMID\s*[:#]?\s*(\d{7,8})/gi,
    /(?:BLA|NDA)\s*[#:]?\s*(\d{5,6})/gi,
    /ICH\s+([MQES]\d{1,2}[A-Z]?)\b/gi,
    /(?:FDA|EMA|PMDA|ICH|CDE|NMPA|CBER)\s*(?:[A-Z]\d{1,2}[A-Z]?)?[(\s]*(20[012]\d)/g,
    /\b([A-Z]{2,}-\d{3,4})\b/g,
    /(NCT\d{8})/gi,
    /(10\.\d{4,6}\/[a-z0-9._/()-]+)/gi,
  ]) {
    for (const [, id] of source.matchAll(pattern)) {
      const token = id.toUpperCase().replace(/[.)]+$/, '');
      const exactCode = /^(?:[A-Z]{2,}-|NCT)\d+$/.test(token);
      if (!target.includes(token)
        || (/^\d+$/.test(token) && !new RegExp('(?<![0-9])' + token + '(?![0-9])').test(target))
        || (exactCode && !new RegExp('\\b' + token + '\\b').test(target))) {
        problems.push('citation ' + token);
      }
    }
  }
  return problems;
}

function compare(source: unknown, target: unknown, path: string, problems: string[]) {
  if (source === target) return;
  if (typeof source === 'string' && typeof target === 'string') {
    for (const error of checkPair(source, target)) problems.push(path + ' · ' + error);
  } else if (source && target && typeof source === 'object' && typeof target === 'object') {
    for (const [key, value] of Object.entries(source)) {
      compare(value, (target as Record<string, unknown>)[key], path + '.' + key, problems);
    }
  } else {
    problems.push(path + ' · unexpected structural change');
  }
}

describe('clinical terminology and references in the English edition', () => {
  it('detects a wrong analyte even if the next clause uses the correct term', () => {
    expect(checkPair('首剂谷浓和稳态谷浓', 'First-dose glutamine and steady-state trough')).toHaveLength(1);
    expect(checkPair('谷浓与谷胱甘肽', 'Trough concentration and glutathione')).toEqual([]);
    expect(checkPair('游离载荷', 'Free loading')).toEqual(['ADC payload']);
    expect(checkPair('三周期交叉', 'A three-cycle crossover study')).toEqual(['crossover periods']);
    expect(checkPair('长效抗 C5 单抗 ravulizumab', 'Reslizumab')).toEqual(['ravulizumab']);
  });

  it('detects changed identifiers and partial numerical matches', () => {
    expect(checkPair('VTX-301 起始剂量', 'Initial dose of VTX-302')).toEqual(['citation VTX-301']);
    expect(checkPair('VTX-301', 'VTX-3014')).toEqual(['citation VTX-301']);
    expect(checkPair('NATALEE 试验', 'NATALE trial')).toEqual(['NATALEE']);
    expect(checkPair('PMID：29451320，ICH M12', 'PMID 294513201 and ICH M13'))
      .toEqual(['citation 29451320', 'citation M12']);
    expect(checkPair('BLA 761195，ICH M10', 'ICH M10 and BLA #761195')).toEqual([]);
  });

  it('checks each localized field across all cases and reference collections', () => {
    const problems: string[] = [];
    const check = (source: unknown, name: string) =>
      compare(source, compileEnglish(source, name), name, problems);
    for (const lesson of records('cases')) check(lesson, 'cases/' + lesson.id);
    check(records('guidances').map(r => GuidanceSchema.parse(r)), 'guidances');
    check(records('playbooks').map(r => PlaybookSchema.parse(r)), 'playbooks');
    check(records('precedents').map(r => PrecedentSchema.parse(r)), 'precedents');
    check(VerificationLedgerSchema.parse(read('verification/verification_ledger.json')), 'ledger');
    expect(problems).toEqual([]);
  }, 30000);
});

// Numerical examples in the study proposals are prose, outside the engine.
describe('case calculations in both languages', () => {
  function dossiers(id: string) {
    const file = readdirSync('library/cases').find(f => f.startsWith(id + '-'));
    const source = read('cases/' + file);
    return [source.programDossier, compileEnglish(source, 'cases/' + id).programDossier];
  }

  it('C25 separates the single-test event approximation from adjusted design power', () => {
    // Schoenfeld, equal allocation. Integrate the shifted normal over both tails.
    const shift = Math.abs(Math.log(0.75)) * Math.sqrt(435) / 2;
    const critical = 1.959964;
    const events = Math.ceil(4 * ((critical + 1.281552) / Math.log(0.75)) ** 2);
    let power = 0;
    for (let z = critical + 0.0005; z < 12; z += 0.001) {
      power += (Math.exp(-((z - shift) ** 2) / 2) + Math.exp(-((z + shift) ** 2) / 2))
        * 0.001 / Math.sqrt(2 * Math.PI);
    }
    for (const dossier of dossiers('C25')) {
      const prose = dossier.studyDesignBlueprint.cohortsAndSampleSizeZh;
      for (const value of ['435', '0.75', '0.05', (power * 100).toFixed(1) + '%', String(events), '90%']) {
        expect(prose).toContain(value);
      }
    }
  });

  it('C29 distinguishes payload equivalents and C83 separates the benchmark from the simulation', () => {
    const increase = 1000 * (0.05 / 100) * 100;
    for (const dossier of dossiers('C29')) {
      const text = dossier.lifecycleIssues[0].triggerContextZh;
      for (const value of ['1,000', '0.05%', increase + '%', 'DAR']) expect(text).toContain(value);
    }
    for (const dossier of dossiers('C83')) {
      const issue = dossier.lifecycleIssues[2];
      expect(issue.provenanceBasisZh).toContain('34%');
      expect(issue.provenanceBasisZh).toContain('2.3');
      expect(issue.quantitativeDesignSpecZh).toContain('2.2');
      expect(issue.quantitativeDesignSpecZh).not.toContain('ADC-free MMAE');
    }
  });

  it('distinguishes labeled NATALEE data and the US high-dose nusinersen revision', () => {
    for (const dossier of dossiers('C30')) {
      const source = dossier.lifecycleIssues[2].provenanceBasisZh;
      for (const value of ['NATALEE', '2,494', '>500 ms', (8 / 2494 * 100).toFixed(1) + '%']) {
        expect(source).toContain(value);
      }
    }
    for (const dossier of dossiers('C43')) {
      const source = dossier.lifecycleIssues[0].provenanceBasisZh;
      expect(source).toMatch(/2026 年 3 月|March 2026/);
      expect(source).toMatch(/DEVOTE.*50 mg.*28 mg/);
      expect(source).not.toContain('2024–2025');
    }
  });

  it('C96 uses the current total target as the denominator for occupancy', () => {
    const fractionFreeAtDay15 = (1 - 0.58) / 1.8;
    const occupancy = (100 * (1 - fractionFreeAtDay15)).toFixed(1);
    for (const dossier of dossiers('C96')) {
      const issue = dossier.lifecycleIssues[0];
      for (const value of ['58%', '42%', 'Free(t)/Total(t)', '0.42/1.8', occupancy + '%']) {
        expect(issue.triggerContextZh).toContain(value);
      }
      const example = issue.miniDecision.options[1].rationaleZh;
      expect(example).toContain('91%');
      expect(example).toContain(Math.round((1 - 0.91) * 2 * 100) + '%');
    }
  });

  it('C56 reports an exact binomial probability under the 25% reference rate', () => {
    const n = 25;
    const p = 0.25;
    const maxEvents = Math.floor(0.15 * n);
    let mass = (1 - p) ** n;
    let tail = mass;
    for (let k = 1; k <= maxEvents; k++) {
      mass *= ((n - k + 1) / k) * p / (1 - p);
      tail += mass;
    }
    for (const dossier of dossiers('C56')) {
      const plan = dossier.studyDesignBlueprint;
      expect(plan.cohortsAndSampleSizeZh).toContain((tail * 100).toFixed(2) + '%');
      expect(plan.objectiveZh).toContain('40%');
      expect(plan.goNoGoCriteriaZh).toContain('35%');
    }
  });

  it('C88 flags the no-sink peak above the case limit and checks AUC separately', () => {
    for (const dossier of dossiers('C88')) {
      const text = dossier.regulatoryPushbackQA[0].rebuttalStrategyZh.replaceAll('μ', 'µ');
      for (const value of [375, 720, 0.5 * 720]) expect(text).toContain(value + ' µg/mL');
      expect(text).toContain((375 / 720 * 100).toFixed(1) + '%');
      expect(text).toMatch(/超过|exceeds/);
      expect(text).toContain('AUC');
    }
  });
});
