import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CaseModuleSchema, GuidanceSchema, PlaybookSchema, PrecedentSchema, VerificationLedgerSchema,
} from '../library/schema/schemas';
import { validateLibraryStructure, type LibrarySources } from '../library/validation';

function readItems<T>(dir: string, schema: { parse(value: unknown): T }) {
  return readdirSync(`library/${dir}`).filter(file => file.endsWith('.json')).map(file =>
    schema.parse(JSON.parse(readFileSync(`library/${dir}/${file}`, 'utf8'))));
}

const source: LibrarySources = {
  cases: readItems('cases', CaseModuleSchema),
  guidances: readItems('guidances', GuidanceSchema),
  precedents: readItems('precedents', PrecedentSchema),
  playbooks: readItems('playbooks', PlaybookSchema),
  ledger: VerificationLedgerSchema.parse(JSON.parse(readFileSync('library/verification/verification_ledger.json', 'utf8'))),
};

// Each mutation starts from fresh copies of the actual C01 source and its audit record.
function copyCase() {
  const lesson = structuredClone(source.cases.find(c => c.id === 'C01')!);
  const entry = structuredClone(source.ledger.entries.find(e => e.itemId === lesson.id)!);
  const library: LibrarySources = {
    cases: [lesson], guidances: [], precedents: [], playbooks: [],
    ledger: { ...source.ledger, entries: [entry] },
  };
  return { lesson, entry, library };
}

describe('Offline publication checks', () => {
  it('publishes one reference record per course item', () => {
    const materials = [...source.cases, ...source.guidances, ...source.precedents, ...source.playbooks];
    expect(source.ledger.entries.map(e => e.itemId).sort()).toEqual(materials.map(item => item.id).sort());
    expect(validateLibraryStructure(source)).toEqual({ errors: [], warnings: [] });
  });

  it('rejects a second OPTIMAL main answer', () => {
    const { lesson, library } = copyCase();
    lesson.act2Decision.options.find(o => o.verdict !== 'OPTIMAL')!.verdict = 'OPTIMAL';
    expect(validateLibraryStructure(library).errors).toEqual(['Case C01 must have exactly 1 OPTIMAL main option']);
  });

  it.each(['https://example.invalid/', 'https://foo.INVALID./', 'file:///tmp/paper.pdf', 'javascript:void(0)'])(
    'rejects a non-source link even when the URL parser accepts %s', url => {
      const { lesson, library } = copyCase();
      lesson.citations[0].url = url;
      expect(URL.canParse(url)).toBe(true);
      expect(validateLibraryStructure(library, new Set([url]))).toEqual({
        errors: ['C01 citation CIT-C01-1 has an invalid public source URL'], warnings: [],
      });
    }
  );

  it('reports temporary network failure as pending, independently of structural validity', () => {
    const { lesson, library } = copyCase();
    const snapshot = structuredClone(library);
    expect(validateLibraryStructure(library, new Set([lesson.citations[0].url]))).toEqual({
      errors: [], warnings: ['C01 citation CIT-C01-1 temporarily unavailable, retry pending'],
    });
    expect(library).toEqual(snapshot);
  });

  it.each([String.raw`\undefinedPmxCommand{x}`, '  '])('rejects an invalid KaTeX formula %s', latex => {
    const { lesson, library } = copyCase();
    lesson.act3Quantitative.formulas[0].latex = latex;
    expect(validateLibraryStructure(library).errors).toEqual([expect.stringContaining('C01 formulas[0] invalid LaTeX')]);
  });

  it('rejects a matching audit ID with a different item type', () => {
    const { entry, library } = copyCase();
    entry.itemType = 'GUIDANCE';
    expect(validateLibraryStructure(library).errors).toEqual(['C01 ledger itemType is GUIDANCE, expected CASE']);
  });

  it('rejects a matching audit ID with a different verification status', () => {
    const { entry, library } = copyCase();
    entry.status = 'DRAFT';
    expect(validateLibraryStructure(library).errors).toEqual(['C01 ledger status is DRAFT, expected VERIFIED']);
  });

  it('rejects ambiguous ledger and citation identifiers', () => {
    const { lesson, entry, library } = copyCase();
    library.ledger.entries.push({ ...entry });
    lesson.citations[1].id = lesson.citations[0].id;
    expect(validateLibraryStructure(library).errors).toEqual([
      'C01 duplicate citation ID CIT-C01-1', 'C01 has multiple current ledger entries',
    ]);
  });
});
