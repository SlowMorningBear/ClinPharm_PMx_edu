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
let vaultCache: VaultDataBundle | null = null;

export async function loadCaseById(caseId: string): Promise<CaseModule> {
  const cached = caseCache.get(caseId);
  if (cached) return cached;

  const key = `./cases/${caseId}.json`;
  const loader = caseModules[key] ?? caseModules['./cases/C01.json'];
  if (!loader) {
    throw new Error(`Case chunk not found for ${caseId}`);
  }
  const mod = await loader();
  const data = mod.default;
  caseCache.set(data.id, data);
  return data;
}

export async function loadVaultData(): Promise<VaultDataBundle> {
  if (vaultCache) return vaultCache;
  const mod = (await import('./vaultData.json')) as { default: VaultDataBundle };
  vaultCache = mod.default;
  return vaultCache;
}
