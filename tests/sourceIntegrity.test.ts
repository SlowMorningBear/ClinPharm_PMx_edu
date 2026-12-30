import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  CaseModuleSchema, GuidanceSchema, PrecedentSchema, VerificationLedgerSchema,
} from '../library/schema/schemas';
import { GuidanceSources } from '../web/src/pages/KnowledgeVaultView';

// Use source JSON so stale generated Vite chunks cannot mask a regression.
function load<T>(dir: string, schema: { parse: (value: unknown) => T }): T[] {
  const root = `library/${dir}`;
  return readdirSync(root).filter((name) => name.endsWith('.json')).map((name) =>
    schema.parse(JSON.parse(readFileSync(`${root}/${name}`, 'utf8')))
  );
}

const cases = load('cases', CaseModuleSchema);
const guides = load('guidances', GuidanceSchema);
const citations = [...cases, ...guides, ...load('precedents', PrecedentSchema)].flatMap((item) => item.citations);
const [ledger] = load('verification', VerificationLedgerSchema);
const lookup = (id: string) => citations.find((item) => item.id === id)!;

describe('Source corrections and teaching scenarios', () => {
  // Offline checks against NCBI ESummary for the metadata discrepancies in review 04.
  it.each([
    ['39506370', 'Fjording MS', 'Cross-validation of pharmacokinetic assays post-ICH M10 is not a pass/fail criterion.', 2025, '17(1):1-5'],
    ['40021612', 'Gu M', 'From Guidelines to Implementation: A Case Study on Applying ICH M10 for Bioanalytical Assay Cross-Validation.', 2025, '27(2):54'],
    ['37081302', 'Drescher SK', 'Central and peripheral lung deposition', 2023, '40(5):1177-1191'],
    ['16554445', 'Tang H', 'vertical allometry', 2006, '46(4):398-400'],
    ['37876968', 'Chen C', 'From bench to bedside, 2-in-1 design', 2023, '13:1251672'],
    ['38771997', 'Sankar K', 'Pragmaticism in Cancer Clinical Trials.', 2024, '44(3):e100040'],
    ['23075026', 'Di L', 'central nervous system drug discovery. Miniperspective.', 2013, '56(1):2-12'],
    ['33811106', 'Eng H', 'Cytochrome P450 3A', 2021, '49(6):442-450'],
  ] as const)('keeps all references to PMID %s consistent', (pmid, firstAuthor, title, year, pages) => {
    const records = citations.filter((c) => c.url === `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`);
    expect(records.length).toBeGreaterThan(0);
    for (const record of records) {
      expect(record.title.startsWith(firstAuthor)).toBe(true);
      expect(record.title).toContain(title);
      expect(record.title).toContain(pages);
      expect(record.year).toBe(year);
    }
  });

  it('keeps affected references and the date resolution traceable', () => {
    for (const id of ['CIT-C68-1', 'CIT-C104-2', 'CIT-P50-3']) {
      expect(lookup(id).identifier).toBe('PMID 37081302');
    }
    expect(lookup('CIT-C78-2').note).toContain('10.1124/dmd.121.000356');
    const log = ledger.entries.find((e) => e.itemId === 'C115')!;
    expect(log.checksPerformed.join(' ')).not.toContain('100% match');
    expect(log.correctionsMade.join(' ')).toContain('40021612');
    expect(ledger.policySummary).toContain('待专业复核');
  });

  it('distinguishes the historical FDA document from the 2016 guidance in both views', () => {
    for (const [scientific, clinical] of [['CIT-G37-1', 'CIT-G37-2'], ['CIT-C38-1', 'CIT-C38-3']]) {
      expect(lookup(scientific)).toMatchObject({
        url: 'https://www.fda.gov/media/82647/download', year: 2015, identifier: 'FDA-2011-D-0605',
      });
      expect(lookup(clinical).url).toContain('/clinical-pharmacology-data-support-demonstration-');
      expect(lookup(clinical).year).toBe(2016);
    }
  });

  it('lists EMA Rev. 1 separately from commentary and journal sources', () => {
    const guide = guides.find((g) => g.id === 'G55-EMA-FIH-2017')!;
    const [primary, commentary] = guide.citations;
    expect(primary.sourceType).toBe('EMA_GUIDELINE');
    expect(new URL(primary.url).hostname).toBe('www.ema.europa.eu');
    expect(primary.note).toContain('8.2.6');
    expect(commentary.sourceType).toBe('PEER_REVIEWED');
    const markup = renderToStaticMarkup(createElement(GuidanceSources, { citations: guide.citations }));
    expect(markup).toContain('EMA 指南原文');
    expect(markup).toContain('解读文献');
    for (const source of guide.citations) expect(markup).toContain(source.url);
  });

  it('identifies all C01 regulatory questions as teaching scenarios', () => {
    const item = cases.find((c) => c.id === 'C01')!;
    expect(item.scenarioDisclaimerZh).toContain('虚构');
    for (const qa of item.programDossier.regulatoryPushbackQA) {
      expect(qa.provenanceTag).toBe('HIGH_PROBABILITY_DERIVED_SCENARIO');
    }
  });
});
