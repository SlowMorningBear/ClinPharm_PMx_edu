import katex from 'katex';
import type { CaseModule, Guidance, Playbook, Precedent, VerificationLedger } from './schema/schemas';

export interface LibrarySources {
  cases: CaseModule[];
  guidances: Guidance[];
  precedents: Precedent[];
  playbooks: Playbook[];
  ledger: VerificationLedger;
}

// Reserved example domains and non-public names can be rejected offline (RFC 2606).
// A syntactically valid link still says nothing about availability or evidentiary value.
function isSourceUrl(raw: string) {
  if (!URL.canParse(raw)) return false;
  const url = new URL(raw);
  const host = url.hostname.replace(/\.$/, '');
  return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password &&
    host.includes('.') && !/(^|\.)(invalid|test|localhost|example|example\.(com|net|org))$/.test(host);
}

export function validateLibraryStructure(
  { cases, guidances, precedents, playbooks, ledger }: LibrarySources,
  unavailableUrls: ReadonlySet<string> = new Set()
) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const entries = new Map(ledger.entries.map(entry => [entry.itemId, entry]));
  const currentIds = new Set<string>();
  const citationIds = new Set<string>();

  // Only match current records by ID. Historical batch and engine audits are separate.
  for (const [kind, items] of [
    ['CASE', cases], ['GUIDANCE', guidances], ['PRECEDENT', precedents], ['PLAYBOOK', playbooks],
  ] as const) {
    for (const item of items) {
      if (currentIds.has(item.id)) errors.push(`Duplicate library item ID ${item.id}`);
      currentIds.add(item.id);
      const entry = entries.get(item.id);
      // The CLI separately checks missing entries and release readiness unless --allow-draft.
      if (entry && entry.itemType !== kind) {
        errors.push(`${item.id} ledger itemType is ${entry.itemType}, expected ${kind}`);
      }
      if (entry && entry.status !== item.verificationStatus) {
        errors.push(`${item.id} ledger status is ${entry.status}, expected ${item.verificationStatus}`);
      }
      if (!('citations' in item)) continue;
      for (const { id, url } of item.citations) {
        if (citationIds.has(id)) errors.push(`${item.id} duplicate citation ID ${id}`);
        citationIds.add(id);
        if (!isSourceUrl(url)) {
          errors.push(`${item.id} citation ${id} has an invalid public source URL`);
        } else if (unavailableUrls.has(url)) {
          warnings.push(`${item.id} citation ${id} temporarily unavailable, retry pending`);
        }
      }
    }
  }
  const seen = new Set<string>();
  for (const { itemId } of ledger.entries) {
    if (currentIds.has(itemId) && seen.has(itemId)) errors.push(`${itemId} has multiple current ledger entries`);
    seen.add(itemId);
  }

  for (const c of cases) {
    if (c.act2Decision.options.filter(o => o.verdict === 'OPTIMAL').length !== 1) {
      errors.push(`Case ${c.id} must have exactly 1 OPTIMAL main option`);
    }
    c.act3Quantitative.formulas.forEach(({ latex }, index) => {
      try {
        if (!latex.trim()) throw new Error('empty expression');
        katex.renderToString(latex, { displayMode: true, throwOnError: true, strict: 'error', trust: false });
      } catch (error) {
        errors.push(`${c.id} formulas[${index}] invalid LaTeX (${String(error)})`);
      }
    });
  }
  return { errors, warnings };
}
