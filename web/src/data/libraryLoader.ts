/// <reference types="vite/client" />
import type {
  CaseModule,
  Guidance,
  Playbook,
  Precedent,
  VerificationLedger,
} from '@library/schema/schemas';

export interface VaultDataBundle {
  guidances: Guidance[];
  precedents: Precedent[];
  playbooks: Playbook[];
  ledger: VerificationLedger;
}

const caseModules = import.meta.glob('./cases/*.json') as Record<
  string,
  () => Promise<{ default: CaseModule }>
>;

const caseCache = new Map<string, CaseModule>();
let guidancesCache: Guidance[] | null = null;
let precedentsCache: Precedent[] | null = null;
let playbooksCache: Playbook[] | null = null;
let ledgerCache: VerificationLedger | null = null;

export async function loadCaseById(caseId: string): Promise<CaseModule> {
  const cached = caseCache.get(caseId);
  if (cached) return cached;

  const key = `./cases/${caseId}.json`;
  const loader = caseModules[key];
  if (!loader) {
    throw new Error(`Case chunk not found for ${caseId}`);
  }
  const mod = await loader();
  const data = mod.default;
  if (data.id !== caseId) throw new Error('Case resource does not match the requested ID');
  caseCache.set(data.id, data);
  return data;
}

export async function loadGuidances(): Promise<Guidance[]> {
  if (guidancesCache) return guidancesCache;
  const mod = (await import('./vault/guidances.json')) as { default: Guidance[] };
  guidancesCache = mod.default;
  return guidancesCache;
}

export async function loadPrecedents(): Promise<Precedent[]> {
  if (precedentsCache) return precedentsCache;
  const mod = (await import('./vault/precedents.json')) as { default: Precedent[] };
  precedentsCache = mod.default;
  return precedentsCache;
}

export async function loadPlaybooks(): Promise<Playbook[]> {
  if (playbooksCache) return playbooksCache;
  const mod = (await import('./vault/playbooks.json')) as { default: Playbook[] };
  playbooksCache = mod.default;
  return playbooksCache;
}

export async function loadLedger(): Promise<VerificationLedger> {
  if (ledgerCache) return ledgerCache;
  const mod = (await import('./vault/ledger.json')) as { default: VerificationLedger };
  ledgerCache = mod.default;
  return ledgerCache;
}

export async function loadVaultData(): Promise<VaultDataBundle> {
  const [guidances, precedents, playbooks, ledger] = await Promise.all([
    loadGuidances(),
    loadPrecedents(),
    loadPlaybooks(),
    loadLedger(),
  ]);
  return { guidances, precedents, playbooks, ledger };
}
