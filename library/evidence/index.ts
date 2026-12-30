import { createHash } from 'node:crypto';
import type { CaseModule, Citation, Guidance, Precedent } from '../schema/schemas';
import historical from './historical.json';

type Edition = { cases: CaseModule[]; guidances: Guidance[]; precedents: Precedent[] };
type TextKind = '教学改写' | '假设推演';
type Statement = { id: string; kind: TextKind; historical: boolean; pmids: string[] };
export type SourcePins = Record<string, string>;
export const revision = (item: unknown) => createHash('sha256').update(JSON.stringify(item)).digest('hex');

function pmidsIn(body: object) {
  return Array.from(new Set(Array.from(JSON.stringify(body).matchAll(/PMID[\s:：]*(\d{1,9})(?!\d)/gi), m => m[1])));
}

function citationKey(c: Citation) {
  const url = new URL(c.url);
  const pmid = url.hostname === 'pubmed.ncbi.nlm.nih.gov' && url.pathname.match(/^\/(\d+)\/?$/)?.[1];
  const key = pmid ? 'PMID ' + pmid : undefined;
  if (c.identifier && /^PMID/i.test(c.identifier) && c.identifier !== key) {
    throw new Error(c.id + ' ' + c.identifier + ' does not match PubMed URL ' + c.url);
  }
  return c.identifier ?? key ?? c.id;
}

function statements(lesson: CaseModule): Statement[] {
  const d = lesson.programDossier;
  const old = new Set((historical.historical as Record<string, string[]>)[lesson.id]);
  function describe(id: string, item: { provenanceTag: string }): Statement {
    return {
      id, kind: item.provenanceTag === 'TEACHING_ADAPTATION' ? '教学改写' : '假设推演',
      historical: old.has(id), pmids: pmidsIn(item),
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
    id: c.id, parent: item.id, url: c.url, key: citationKey(c),
  })));
  function checkPmids({ citations: _, ...body }: CaseModule | Guidance | Precedent, dependencies: string[]) {
    const available = new Set(citations.filter(c => dependencies.includes(c.parent)).map(c => c.key));
    for (const pmid of pmidsIn(body)) {
      if (!available.has('PMID ' + pmid)) throw new Error(body.id + ' missing linked citation for PMID ' + pmid);
    }
  }

  // A precedent must be traceable even outside a lesson that happens to cite the same paper.
  for (const guide of edition.guidances) checkPmids(guide, [guide.id]);
  for (const prior of edition.precedents) checkPmids(prior, [prior.id, ...prior.relatedGuidanceIds]);

  const index = edition.cases.map(lesson => {
    const { relatedGuidanceIds, relatedPrecedentIds } = lesson.act4Resolution;
    const dependencies = Array.from(new Set([lesson.id, ...relatedGuidanceIds, ...relatedPrecedentIds,
      ...relatedPrecedentIds.flatMap(id => precedents.get(id)?.relatedGuidanceIds ?? []),
    ]));
    checkPmids(lesson, dependencies);
    for (const issue of lesson.programDossier.lifecycleIssues) {
      for (const [code] of issue.referenceAnchor.matchAll(/\b[GP]\d{2}\b/g)) {
        if (!dependencies.some(id => id.startsWith(code + '-'))) {
          throw new Error(issue.issueId + ' missing linked source for ' + code);
        }
      }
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
