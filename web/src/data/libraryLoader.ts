/// <reference types="vite/client" />
import type { EnglishOverlay } from '@library/englishContent';
import { registerEnglish } from '../i18n/content';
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

const overlays = import.meta.glob<EnglishOverlay>('../../../library/english/**/*.json', { import: 'default' });
function english(name: string) {
  return overlays['../../../library/english/' + name + '.json']();
}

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
  const [mod, overlay] = await Promise.all([loader(), english('cases/' + caseId)]);
  const data = mod.default;
  if (data.id !== caseId) throw new Error('Case resource does not match the requested ID');
  registerEnglish(data, overlay);
  caseCache.set(data.id, data);
  return data;
}

export async function loadGuidances(): Promise<Guidance[]> {
  if (guidancesCache) return guidancesCache;
  const [mod, overlay] = await Promise.all([import('./vault/guidances.json'), english('guidances')]);
  guidancesCache = registerEnglish(mod.default as Guidance[], overlay);
  return guidancesCache;
}

export async function loadPrecedents(): Promise<Precedent[]> {
  if (precedentsCache) return precedentsCache;
  const [mod, overlay] = await Promise.all([import('./vault/precedents.json'), english('precedents')]);
  precedentsCache = registerEnglish(mod.default as Precedent[], overlay);
  return precedentsCache;
}

export async function loadPlaybooks(): Promise<Playbook[]> {
  if (playbooksCache) return playbooksCache;
  const [mod, overlay] = await Promise.all([import('./vault/playbooks.json'), english('playbooks')]);
  playbooksCache = registerEnglish(mod.default as Playbook[], overlay);
  return playbooksCache;
}

export async function loadLedger(): Promise<VerificationLedger> {
  if (ledgerCache) return ledgerCache;
  const [mod, overlay] = await Promise.all([import('./vault/ledger.json'), english('ledger')]);
  ledgerCache = registerEnglish(mod.default as VerificationLedger, overlay);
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
