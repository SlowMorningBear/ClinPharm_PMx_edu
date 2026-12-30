import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildEvidenceIndex } from '../library/evidence';
import { questionRevision } from '../web/src/utils/assessment';
import pins from '../library/evidence/versions.json';
import { CaseModuleSchema, GuidanceSchema, PrecedentSchema } from '../library/schema/schemas';

function read<T>(folder: string, schema: { parse(value: unknown): T }) {
  return readdirSync(folder).filter(f => f.endsWith('.json')).map(f =>
    schema.parse(JSON.parse(readFileSync(folder + '/' + f, 'utf8'))));
}

const edition = {
  cases: read('library/cases', CaseModuleSchema),
  guidances: read('library/guidances', GuidanceSchema),
  precedents: read('library/precedents', PrecedentSchema),
};
const p50 = edition.precedents.find(p => p.id === 'P50-WIXELA-INHUB-OIP-BE')!;
const evidence = buildEvidenceIndex(edition, pins);

describe('Evidence dependencies across courses and sources', () => {
  it('separates C116 stage weighting, selection, multiplicity and simulation uncertainty', () => {
    const lesson = edition.cases.find(c => c.id === 'C116')!;
    const quant = lesson.act3Quantitative;
    expect(questionRevision(lesson.id)).toBe(2);
    expect(quant.formulas[0].variablesZh.join(' ')).toContain('条件均值');
    expect(quant.codeSnippets[0].purposeZh).toMatch(/Bonferroni.*蒙特卡洛标准误/);
    expect(quant.codeSnippets[0].code).toMatch(/max.col.*fixed_Bonferroni.*mcse_false.*partial_null/s);
    expect(JSON.stringify(lesson)).not.toMatch(/0\.0248|0\.0252|guarantee FWER|Alpha > 0\.06/);
  });

  it('makes the Hochhaus citation reachable via P50 from both courses', () => {
    const original = edition.cases.find(c => c.id === 'C68')!.citations.find(c => c.id === 'CIT-C68-2')!;
    expect(p50.citations).toContainEqual({ ...original, id: 'CIT-P50-4' });
    const ref = evidence.citations.find(c => c.id === 'CIT-P50-4')!;
    expect(ref).toMatchObject({ parent: p50.id, key: 'PMID 33768368' });
    for (const id of ['C68', 'C104']) {
      expect(evidence.index.find(c => c.id === id)?.dependencies).toContain(ref.parent);
    }
  });

  it('rejects a precedent borrowing a citation from a single course', () => {
    const prior = structuredClone(p50);
    prior.citations = prior.citations.filter(c => c.id !== 'CIT-P50-4');
    expect(() => buildEvidenceIndex({ cases: edition.cases, guidances: edition.guidances, precedents: [prior] }, pins))
      .toThrow(p50.id + ' missing linked citation for PMID 33768368');
  });

  it('rejects a PubMed link pointing to a different article', () => {
    const prior = structuredClone(p50);
    prior.citations.find(c => c.id === 'CIT-P50-4')!.url = 'https://pubmed.ncbi.nlm.nih.gov/37081302/';
    expect(() => buildEvidenceIndex({ ...edition, precedents: [prior] }, pins))
      .toThrow('CIT-P50-4 PMID 33768368 does not match PubMed URL');
  });

  it('indexes existing PubMed URLs even without an explicit identifier', () => {
    expect(evidence.citations.find(c => c.id === 'CIT-C01-3')?.key).toBe('PMID 28887049');
  });

  it.each([['C116', 'G24-ICH-E17-2018'], ['C118', 'G32-ICH-M10-2022']])(
    'rejects removal of the guideline named in %s', (id, guide) => {
      const lesson = structuredClone(edition.cases.find(c => c.id === id)!);
      expect(lesson.act4Resolution.relatedGuidanceIds).toContain(guide);
      lesson.act4Resolution.relatedGuidanceIds = lesson.act4Resolution.relatedGuidanceIds.filter(g => g !== guide);
      expect(() => buildEvidenceIndex({ ...edition, cases: [lesson] }, pins))
        .toThrow('missing linked source for ' + guide.slice(0, 3));
    });
});

describe('C38 historical guidance and teaching assumptions', () => {
  const lesson = edition.cases.find(c => c.id === 'C38')!;
  const guide = edition.guidances.find(g => g.id === 'G31-FDA-BIOSIMILAR-CP-2016')!;

  it('links both historical versions and identifies the shared 2016 source', () => {
    expect(lesson.act4Resolution.relatedGuidanceIds).toEqual(expect.arrayContaining([
      guide.id, 'G37-FDA-BIOSIMILAR-SCI-2015',
    ]));
    const source = guide.citations[0];
    expect(source).toMatchObject({
      identifier: 'FDA-2014-D-0234', year: 2016, url: 'https://www.fda.gov/media/88622/download',
    });
    expect(lesson.citations.find(c => c.id === 'CIT-C38-3')?.identifier).toBe(source.identifier);
    expect(source.note).toMatch(/III.D.*6–7.*IV.A–C.*9–10.*IV.D.*11.*IV.I.*13/);
    expect(guide.keyThresholds[0].threshold).toContain('起点');
    expect(guide.practicalPitfallsZh.join(' ')).toMatch(/三臂.*课堂方案.*主次顺序属于案例假设/);
  });

  it('offers the revised questions without conflating the labeled dose and measured content', () => {
    expect(questionRevision(lesson.id)).toBe(2);
    expect(lesson.act1Trigger.walkthroughZh).toContain('7 个百分点');
    expect(lesson.act2Decision.promptZh).toContain('美国 351(k)');
    const sampleSize = lesson.programDossier!.lifecycleIssues[0].miniDecision.options.find(o => o.verdict === 'OPTIMAL')!;
    expect(sampleSize.label).toMatch(/95.*评估.*90%/);
    expect(JSON.stringify(lesson)).not.toMatch(/万无一失|保障.*联合把握度|先天暴露劣势/);
  });

  it('distinguishes the power target from what the single-endpoint code estimates', () => {
    expect(lesson.act3Quantitative.codeSnippets[0].purposeZh).toMatch(/单一终点.*不能验证/);
    expect(lesson.programDossier.studyDesignBlueprint.cohortsAndSampleSizeZh).toMatch(/目标.*90%.*待验证/);
    expect(JSON.stringify(lesson)).not.toMatch(/FDA 明确禁止|FDA will refuse|审评的一贯铁律|联合把握度从/);
  });
});
