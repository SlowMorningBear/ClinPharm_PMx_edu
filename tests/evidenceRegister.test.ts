import { readdirSync, readFileSync } from 'node:fs';
import { expect, describe, it } from 'vitest';
import { buildEvidenceIndex } from '../library/evidence';
import pins from '../library/evidence/versions.json';
import { CaseModuleSchema, GuidanceSchema, PrecedentSchema, IssueProvenanceSchema } from '../library/schema/schemas';

function read<T>(folder: string, schema: { parse(v: unknown): T }) {
  return readdirSync('library/' + folder).filter(f => f.endsWith('.json')).map(file =>
    schema.parse(JSON.parse(readFileSync('library/' + folder + '/' + file, 'utf8'))));
}

const edition = {
  cases: read('cases', CaseModuleSchema),
  guidances: read('guidances', GuidanceSchema),
  precedents: read('precedents', PrecedentSchema),
};
const { index, citations } = buildEvidenceIndex(edition, pins);
const rows = index.flatMap(c => c.items);

describe('Historical tags and current source dependencies', () => {
  it('accounts for each historical row without treating old labels as original quotations', () => {
    expect(new Set(rows.map(r => r.id)).size).toBe(rows.length);
    const old = rows.filter(r => r.historical);
    expect(old.filter(r => r.id.includes('-QA-'))).toHaveLength(180);
    expect(old.filter(r => r.id.includes('-ISS-'))).toHaveLength(233);
    expect(old.filter(r => r.kind === '假设推演').length).toBeGreaterThanOrEqual(5);
    expect(IssueProvenanceSchema.safeParse('VERIFIED_REAL_WORLD_EVENT').success).toBe(false);
    expect(IssueProvenanceSchema.safeParse('UNREVIEWED').success).toBe(false);
  });

  it.each([['C75', '29420838'], ['C78', '40074933'], ['C80', '38223529'], ['C94', '29298417'], ['C97', '34289755']])(
    'links the in-text PMID in %s to its own scoped citation', (id, pmid) => {
      const match = citations.find(c => c.parent === id && c.key === 'PMID ' + pmid);
      expect(match?.url).toBe('https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/');
      expect(edition.cases.find(c => c.id === id)?.citations.find(c => c.id === match?.id)?.note).toContain('摘要');
      expect(index.find(c => c.id === id)?.items.some(s => s.pmids.includes(pmid))).toBe(true);
    });

  it('requires in-text PMIDs to be reachable from that lesson even if they occur elsewhere', () => {
    const cases = structuredClone(edition.cases);
    const lesson = cases.find(c => c.id === 'C106')!;
    lesson.citations = lesson.citations.filter(c => c.identifier !== 'PMID 23887688');
    expect(() => buildEvidenceIndex({ ...edition, cases }, pins)).toThrow('C106 missing linked citation for PMID 23887688');
  });

  it('marks direct and transitive dependents without changing the status of unrelated materials', () => {
    const { cases, ...rest } = edition;
    const changed = structuredClone(rest);
    const guide = changed.guidances.find(g => g.id === 'G01-FDA-FIH-2005')!;
    guide.citations[0].title += ' revised';
    const next = buildEvidenceIndex({ cases, ...changed }, pins);
    const expected = index.filter(c => c.dependencies.includes(guide.id)).map(c => c.id);
    expect(expected.length).toBeGreaterThan(0);
    expect(expected.length).toBeLessThan(cases.length);
    expect(next.index.filter(c => c.changes.includes(guide.id)).map(c => c.id)).toEqual(expected);
    expect(next.index.flatMap(c => c.items)).toEqual(rows);
  });

  it('flags changed claims and unpinned sources without auto-approval', () => {
    const lesson = structuredClone(edition.cases[0]);
    lesson.programDossier.regulatoryPushbackQA[0].questionEn += ' revised';
    const next = buildEvidenceIndex({ ...edition, cases: [lesson, ...edition.cases.slice(1)] }, pins);
    expect(next.index[0].changes).toContain(lesson.id);
    expect(buildEvidenceIndex(edition, {}).index.every(c => c.changes.includes(c.id))).toBe(true);
  });
});
