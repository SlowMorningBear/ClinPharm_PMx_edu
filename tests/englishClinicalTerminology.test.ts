import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { simulateProtacDegrader } from '../web/src/engine/pkpd/biologicsSpecialPop';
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

  it('shows the same English titles on case pages and in Chinese subtitles', () => {
    for (const lesson of records('cases')) {
      const { strings } = read('english/cases/' + lesson.id + '.json');
      expect(strings.titleZh, lesson.id).toBe(lesson.titleEn);
      for (const [i, issue] of lesson.programDossier.lifecycleIssues.entries()) {
        expect(strings[`programDossier.lifecycleIssues.${i}.titleZh`], issue.issueId).toBe(issue.titleEn);
      }
    }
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

  it('C13 uses the simulator peak and separates food effects by formulation', () => {
    const source = read('cases/' + readdirSync('library/cases').find(f => f.startsWith('C13-')));
    const preset = source.act3Quantitative.simulatorPreset.params;
    const result = simulateProtacDegrader(preset);
    expect(result.hookPeakConc_nM).toBe(Math.sqrt(preset.kdTarget_nM * preset.kdE3_nM));
    expect(simulateProtacDegrader({ ...preset, cooperativityAlpha: 1 }).troughTargetDegradationPct).toBeLessThan(result.troughTargetDegradationPct);
    for (const { lifecycleIssues: issues } of dossiers('C13')) {
      const rationale = issues[0].miniDecision.options[0].rationaleZh;
      expect(rationale).toContain(result.hookPeakConc_nM + ' nM');
      expect(rationale).toMatch(/饱和|saturat/i);
      expect(rationale).not.toMatch(/18–50|CRBN[ ]*[/÷][ ]*α/);
      for (const term of ['4.2', String(preset.foodMultiplier), 'SDD', 'ASD']) {
        expect(issues[1].triggerContextZh).toContain(term);
      }
    }
  });

  it('C76 separates renal transporter screening ratios from CYP inhibition', () => {
    for (const { lifecycleIssues: issues } of dossiers('C76')) {
      const spec = issues[1].quantitativeDesignSpecZh;
      expect(spec).toMatch(/Cmax,u\/Ki,u[^。]*?0\.02/);
      expect(spec).toContain('Cmax,u/IC50,u');
      expect(spec).toMatch(/OAT1\/3.{1,10}OCT2.{1,18}0\.1|0\.1 for OAT1\/3 and OCT2/);
      expect(spec).toMatch(/MATE1\/MATE2-K.{1,6}0\.02|0\.02 for MATE1\/MATE2-K/);
    }
  });

  it('C76 flags the inconsistency between partial and steady-state M4 fractions', () => {
    // The full denominator cannot be smaller than the first 48 hours of total AUC.
    const upperBound = 6.5 / 0.46;
    expect(upperBound).toBeLessThan(16.5);
    for (const { lifecycleIssues: issues } of dossiers('C76')) {
      const spec = issues[3].quantitativeDesignSpecZh;
      for (const term of ['46%', '6.5%', upperBound.toFixed(1) + '%', '16.5%']) expect(spec).toContain(term);
      expect(spec).toMatch(/无法解释|does not explain/);
    }
  });

  it('C104 reports both safety factors for the suggested ocular starting doses', () => {
    for (const { lifecycleIssues: issues } of dossiers('C104')) {
      const proposal = issues[2].miniDecision.options[1].label;
      for (const dose of [0.4, 0.5]) {
        expect(proposal).toContain(String(dose));
        expect(proposal.split('0.5')[1]).toContain(String(4 / dose));
      }
    }
  });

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

describe('bilingual source summaries and quantitative claims', () => {
  const zh = records('precedents').map(item => PrecedentSchema.parse(item));
  const en = compileEnglish(zh, 'precedents');
  const pair = (id: string) => [zh, en].map(list => list.find(p => p.id.startsWith(id + '-'))!);

  it('localizes the indication and regimen on every card and keeps dose quantities paired', () => {
    // Keep multiplicity. A second product may use the same strength at a different interval.
    const quantities = (s: string) => s.replace(/(?<=\d),(?=\d{3}\b)/g, '').normalize('NFKC')
      .match(/(?:[<>≥≤±]?[0-9]+(?:\.[0-9]+)?(?:–[0-9]+(?:\.[0-9]+)?)?\s*(?:mg|μg|kg|g|mL|GBq|mCi|vg|ng)\b)/gu)
      ?.map(x => x.replaceAll(' ', '')).sort() ?? [];
    expect(zh).toHaveLength(58);
    for (const [i, source] of zh.entries()) {
      expect(en[i].id).toBe(source.id);
      for (const field of ['indication', 'approvedRegimen'] as const) {
        expect(source[field], source.id).toMatch(/\p{Script=Han}/u);
        expect(en[i][field], source.id).not.toMatch(/\p{Script=Han}/u);
        expect(quantities(source[field]), source.id).toEqual(quantities(en[i][field]));
      }
    }
  });

  it('keeps the two injection windows and the direction of the CYP3A interaction distinct', () => {
    const [cn, us] = pair('P21');
    expect(cn.regulatoryResolutionZh).toMatch(/Cabenuva.*7 天.*Sunlenca.*26 周.*±2 周.*28 周/);
    expect(us.regulatoryResolutionZh).toMatch(/Cabenuva.*±7 days.*Sunlenca.*26 weeks.*±2 weeks.*28 weeks/);
    expect(cn.fdaChallengeZh).toMatch(/诱导剂.*9 个月.*底物暴露可能升高/);
    expect(us.fdaChallengeZh).toMatch(/inducers.*substrates.*9 months.*increase/);
  });

  it('distinguishes the 2022 mavacamten initiation advice from interruption and discontinuation', () => {
    const [cn, us] = pair('P37').map(p => p.keyQuantitativeFacts[2].value);
    expect(cn).toMatch(/<55%.*不建议.*<50%.*暂停.*2.5 mg.*两次.*永久停药/);
    expect(us).toMatch(/not recommended.*<55%.*Interrupt.*<50%.*permanently.*twice.*2.5 mg/);
  });

  it('uses the exact M10 fraction of pairs with the pair mean as denominator', () => {
    for (const p of pair('P42')) {
      const value = p.keyQuantitativeFacts[0].value;
      for (const term of ['10%', '1,000', '5%', '2/3', '±20%', '±30%']) expect(value).toContain(term);
      expect(value).toMatch(/均值|mean/);
      expect(p.approvedRegimen + value).not.toContain('67%');
    }
  });

  it('keeps the week 28 VALOR analysis populations and uncertainty identifiable', () => {
    for (const p of pair('P35')) {
      const [, primary, biomarker] = p.clinicalPharmacologyHighlightsZh;
      expect(primary).toMatch(/mITT.*ALSFRS-R.*1\.2.*−3\.2.*5\.5/);
      expect(biomarker).toMatch(/ITT.*0\.45.*1\.12.*0\.40.*mITT.*0\.33/);
    }
  });

  it('identifies shared source documents and separates program information from guidance', () => {
    const cards = records('guidances').map(item => GuidanceSchema.parse(item));
    for (const edition of [cards, compileEnglish(cards, 'guidances')]) {
      const [first, second, center] = ['G23', 'G47', 'G46'].map(k => edition.find(item => item.id.startsWith(k + '-'))!);
      expect(first.citations[0].url).toBe(second.citations[0].url);
      expect(first.effectiveDate).toBe(second.effectiveDate);
      expect(second.summaryZh).toMatch(/G23.*G47/);
      expect(center.status).toBe('Program overview');
      expect(center.citations[0].url).toContain('/about-fda/');
    }
  });

  it('keeps bilingual team examples consistent with the study limitations', () => {
    const source = records('playbooks').map(item => PlaybookSchema.parse(item));
    const translated = compileEnglish(source, 'playbooks');
    for (const [i, team] of source.entries()) {
      for (const [j, scenario] of team.commonFrictionPoints.entries()) {
        const english = translated[i].commonFrictionPoints[j].examplePhraseEn;
        expect(scenario.examplePhraseEn).toMatch(/\p{Script=Han}/u);
        expect(english).not.toMatch(/\p{Script=Han}|100% usable|slope is flat/iu);
      }
    }
    for (const teams of [source, translated]) {
      expect(teams.find(t => t.id.startsWith('PB06-'))!.commonFrictionPoints[0].examplePhraseEn)
        .toMatch(/未达到统计学显著性|not statistically significant/);
    }
  });
});
