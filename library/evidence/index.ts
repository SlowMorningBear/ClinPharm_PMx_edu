import { createHash } from 'node:crypto';
import type { CaseModule, Guidance, Precedent } from '../schema/schemas';
import historical from './historical.json';

type Edition = { cases: CaseModule[]; guidances: Guidance[]; precedents: Precedent[] };
type TextKind = '教学改写' | '假设推演';
type Statement = { id: string; kind: TextKind; historical: boolean; pmids: string[] };
export type SourcePins = Record<string, string>;
export const revision = (item: unknown) => createHash('sha256').update(JSON.stringify(item)).digest('hex');

function statements(lesson: CaseModule): Statement[] {
  const d = lesson.programDossier;
  const old = new Set((historical.historical as Record<string, string[]>)[lesson.id]);
  function describe(id: string, item: { provenanceTag: string }): Statement {
    const pmids = Array.from(JSON.stringify(item).matchAll(/PMID[\s:：]*(\d{6,9})/gi), m => m[1]);
    return {
      id, kind: item.provenanceTag === 'TEACHING_ADAPTATION' ? '教学改写' : '假设推演',
      historical: old.has(id), pmids: Array.from(new Set(pmids)),
    };
  }
  return [
    ...d.lifecycleIssues.map(s => describe(s.issueId, s)),
    ...d.regulatoryPushbackQA.map((s, i) => describe(lesson.id + '-QA-' + (i + 1), s)),
    ...d.middStrategyMatrix.map((s, i) => describe(lesson.id + '-MIDD-' + (i + 1), s)),
    describe(lesson.id + '-DESIGN', d.studyDesignBlueprint),
  ];
}

// Digests record a comparison point, never an approval. Pinning a new version
// explicitly still leaves the statements in the teaching or hypothetical class.
export function sourceVersions({ cases, guidances, precedents }: Edition): SourcePins {
  return Object.fromEntries([...guidances, ...precedents, ...cases].map(item => [item.id, revision(item)]));
}

export function buildEvidenceIndex(edition: Edition, pins: SourcePins) {
  const versions = sourceVersions(edition);
  const precedents = new Map(edition.precedents.map(p => [p.id, p]));
  const references = [...edition.guidances, ...edition.precedents, ...edition.cases];
  const citations = references.flatMap(item => item.citations.map(c => ({
    id: c.id, parent: item.id, url: c.url, key: c.identifier ?? c.id,
  })));
  const index = edition.cases.map(lesson => {
    const { relatedGuidanceIds, relatedPrecedentIds } = lesson.act4Resolution;
    const dependencies = Array.from(new Set([lesson.id, ...relatedGuidanceIds, ...relatedPrecedentIds,
      ...relatedPrecedentIds.flatMap(id => precedents.get(id)?.relatedGuidanceIds ?? []),
    ]));
    const { citations: ownCitations, ...body } = lesson;
    const inText = new Set(Array.from(JSON.stringify(body).matchAll(/PMID[\s:：]*(\d{6,9})/gi), m => m[1]));
    const available = new Set(citations.filter(c => dependencies.includes(c.parent)).map(c => c.key));
    for (const pmid of inText) {
      if (!available.has('PMID ' + pmid)) throw new Error(lesson.id + ' missing linked citation for PMID ' + pmid);
    }
    const changes = dependencies.filter(key => !pins[key] || pins[key] !== versions[key]);
    return { id: lesson.id, dependencies, changes, items: statements(lesson) };
  });
  const current = new Set(index.flatMap(c => c.items.map(x => x.id)));
  const missing = Object.values(historical.historical).flat().filter(id => !current.has(id));
  if (missing.length) throw new Error('Add an explicit disposition for missing historical IDs: ' + missing.join(', '));
  return { baseline: historical.baseline, index, versions, citations };
}

export type EvidenceIndex = ReturnType<typeof buildEvidenceIndex>;
