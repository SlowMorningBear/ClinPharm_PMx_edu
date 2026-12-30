import { describe, expect, it } from 'vitest';
import raw80 from '../library/cases/C80-fih-tox-species-selection-fialuridine.json';
import raw97 from '../library/cases/C97-fih-oral-peptide-glp1-titration-snac.json';
import { CaseModuleSchema, type CaseModule } from '../library/schema/schemas';

const lessons = [raw80, raw97].map(raw => CaseModuleSchema.parse(raw));
const [c80, c97] = lessons;
function issue(lesson: CaseModule, number: number) {
  return lesson.programDossier.lifecycleIssues.find(i => i.issueId === `${lesson.id}-ISS-${number}`)!;
}

// Offline regression fixtures from the PubMed records. These check attribution and
// the stated limits of the abstracts, not the validity of the fictional products.
describe('Attribution of study results in C80 and C97', () => {
  it.each([
    [c80, 'CIT-C80-6', '38223529', 'Aslamkhan AG', 2024, '13(1):tfad120', '10.1093/toxres/tfad120', 'Conclusion'],
    [c97, 'CIT-C97-5', '34289755', 'Hauge C', 2021, '17(9):1139-1148', '10.1080/17425255.2021.1955856', 'Results'],
  ] as const)('links $1 with a scoped PubMed summary', (lesson, id, pmid, author, year, pages, doi, section) => {
    const sources = lesson.citations.filter(c => c.identifier === 'PMID ' + pmid);
    expect(sources).toHaveLength(1);
    const [source] = sources;
    expect(source).toMatchObject({
      id, sourceType: 'PEER_REVIEWED', year, url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
    });
    expect(source.title.startsWith(author)).toBe(true);
    expect(source.title).toContain(pages);
    expect(source.note).toContain('摘要');
    expect(source.note).toContain(section);
    expect(source.note).toContain(doi);
    for (const match of JSON.stringify(lesson).matchAll(/PMID (\d+)/g)) {
      expect(lesson.citations.some(c => c.identifier === match[0]), match[0]).toBe(true);
    }
  });

  it('separates Xu’s acute findings from two unsuccessful replications and a molecular signal', () => {
    const item = issue(c80, 2);
    expect(item.referenceAnchor).toContain('24736310');
    expect(item.referenceAnchor).toContain('38223529');
    const resolution = c80.act4Resolution.stepByStepStrategyZh.map(s => s.detailZh).join(' ');
    for (const text of [item.provenanceBasisZh, resolution]) {
      expect(text).toMatch(/Xu.*急性肝损伤/);
      expect(text).toMatch(/Aslamkhan.*两项独立研究.*未复现明显急性肝毒性/);
      expect(text).toMatch(/线粒体毒性.*分子标志物/);
    }
    const chosen = item.miniDecision.options.find(o => o.verdict === 'OPTIMAL')!;
    expect(chosen.id).toBe('OPT_A');
    expect(chosen.rationaleZh).toMatch(/未复现.*mtDNA.*优化/);
    expect(c80.act5Playbook.workplaceTemplate.contentEn).toMatch(/did not reproduce marked acute liver toxicity/);
    expect(JSON.stringify(c80)).not.toMatch(/确证复现|精准预警 FIAU|坐实 NUC-800 真实人体|LIVER FAILURE CLIFF|ALT Normal!/);
  });

  it('keeps the total T4, excipient-only and extra placebo tablet comparisons distinct', () => {
    const item = issue(c97, 3);
    expect(item.referenceAnchor).toContain('34289755');
    const resolution = c97.act4Resolution.stepByStepStrategyZh.map(s => s.detailZh).join(' ');
    for (const text of [item.provenanceBasisZh, resolution]) {
      expect(text).toMatch(/口服司美格鲁肽.*左甲状腺素单用.*总 T4 暴露增加 33%/);
      expect(text).toMatch(/SNAC 单独合用时未见总 T4 暴露增加/);
    }
    const chosen = item.miniDecision.options.find(o => o.verdict === 'OPTIMAL')!;
    expect(chosen.id).toBe('OPT_A');
    expect(chosen.rationaleZh).toContain('经基线校正的峰浓度未变');
    expect(chosen.rationaleZh).toMatch(/司美格鲁肽自身.*五片安慰剂.*下降 34%/);
    expect(issue(c97, 2).provenanceBasisZh).toContain('未提供本题两片与一片的直接生物等效性比较');
    expect(JSON.stringify(c97)).not.toMatch(/左甲状腺素 AUC \+33%|稳态左甲状腺素|双重 DDI 机制的真实 FDA|检验 SNAC 促渗 \+ 胃排空双效应/);
  });
});
