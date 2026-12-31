import { compileEnglish } from './validate_english';
import fs from 'node:fs';
import path from 'node:path';
import { DIRTY_DATA_LABS, NONMEM_CLINIC_CASES } from '../web/src/engine/pmxClinicEngine';
import numericalChecks from '../library/numericalChecks.json';
import { buildEvidenceIndex } from '../library/evidence';
import sourcePins from '../library/evidence/versions.json';
import { assignments } from '../library/assignments/tasks';
import { validateAssignments } from '../library/assignments/validate';
import { CURRICULUM_TRACKS } from '../web/src/data/curriculumTracks';
import { courseArtifacts } from '../library/courseArtifacts';
import { validateCourseArtifacts } from '../library/artifactDelivery';
import { validateLibraryStructure } from '../library/validation';
import {
  CaseModuleSchema,
  GuidanceSchema,
  PlaybookSchema,
  PrecedentSchema,
  VerificationLedgerSchema,
  type CaseModule,
  type Guidance,
  type Playbook,
  type Precedent,
  type VerificationLedger,
} from '../library/schema/schemas';

const ROOT = process.cwd();
const LIB_DIR = path.join(ROOT, 'library');
const DATA_DIR = path.join(ROOT, 'web', 'src', 'data');
const OUT_META = path.join(DATA_DIR, 'libraryMeta.ts');
const OUT_CASES_DIR = path.join(DATA_DIR, 'cases');
const OUT_VAULT_DIR = path.join(DATA_DIR, 'vault');
const LEGACY_VAULT = path.join(DATA_DIR, 'vaultData.json');

function readJsonDir<T>(dirPath: string, parser: { parse: (v: unknown) => T }): T[] {
  if (!fs.existsSync(dirPath)) return [];
  const files = fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const items: T[] = [];
  for (const file of files) {
    const fullPath = path.join(dirPath, file);
    const raw = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
    try {
      items.push(parser.parse(raw));
    } catch (err) {
      console.error(`❌ Schema validation failed for ${path.relative(ROOT, fullPath)}:`);
      console.error(err);
      process.exit(1);
    }
  }
  return items;
}

function main() {
  const allowDraft = process.argv.includes('--allow-draft');

  const guidances: Guidance[] = readJsonDir(path.join(LIB_DIR, 'guidances'), GuidanceSchema);
  const precedents: Precedent[] = readJsonDir(path.join(LIB_DIR, 'precedents'), PrecedentSchema);
  const cases: CaseModule[] = readJsonDir(path.join(LIB_DIR, 'cases'), CaseModuleSchema).sort(
    (a, b) => a.order - b.order
  );
  const playbooks: Playbook[] = readJsonDir(path.join(LIB_DIR, 'playbooks'), PlaybookSchema);

  const ledgerPath = path.join(LIB_DIR, 'verification', 'verification_ledger.json');
  if (!fs.existsSync(ledgerPath)) {
    console.error('❌ Missing library/verification/verification_ledger.json');
    process.exit(1);
  }
  const ledger: VerificationLedger = VerificationLedgerSchema.parse(
    JSON.parse(fs.readFileSync(ledgerPath, 'utf-8'))
  );

  // Cross-reference integrity checks
  const guidanceIds = new Set(guidances.map((g) => g.id));
  const precedentIds = new Set(precedents.map((p) => p.id));
  const ledgerItemIds = new Set(ledger.entries.map((e) => e.itemId));

  const errors: string[] = [];
  const structure = validateLibraryStructure({ cases, guidances, precedents, playbooks, ledger });
  errors.push(...structure.errors);
  for (const warning of structure.warnings) console.warn(warning);
  errors.push(...validateCourseArtifacts(cases));
  for (const [id, artifact] of Object.entries(courseArtifacts)) {
    if (artifact.language !== 'NONMEM') continue;
    const file = path.join(ROOT, 'public', 'nonmem', `${id}_synthetic.csv`);
    const [header, ...rows] = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trimEnd().split(/\r?\n/) : [];
    if (header !== artifact.fields.join(',') || !rows.length ||
        rows.some(row => row.split(',').length !== artifact.fields.length ||
          row.split(',').some(cell => !cell.trim() || !Number.isFinite(Number(cell))))) {
      errors.push(`${id} missing or invalid NONMEM synthetic CSV`);
    }
  }
  errors.push(...validateAssignments(assignments, cases, CURRICULUM_TRACKS));
  const exercises = cases.flatMap(c => c.act3Quantitative.guidedExperimentsZh);
  const taskIds = new Set(exercises.map(e => e.task.id));
  if (taskIds.size !== exercises.length) errors.push('Duplicate guided exercise IDs');
  const readings = exercises.reduce((total, e) => total + e.task.checks.length, 0);
  console.log('Guided tasks:', exercises.length, 'structured,', readings, 'numeric readings.');

  for (const p of precedents) {
    for (const gid of p.relatedGuidanceIds) {
      if (!guidanceIds.has(gid)) {
        errors.push(`Precedent ${p.id} references unknown guidance ID: ${gid}`);
      }
    }
    if (!allowDraft && p.verificationStatus !== 'VERIFIED') {
      errors.push(`Precedent ${p.id} is not VERIFIED (status: ${p.verificationStatus})`);
    }
    if (!allowDraft && !ledgerItemIds.has(p.id)) {
      errors.push(`Precedent ${p.id} has no audit entry in verification_ledger.json`);
    }
  }

  for (const g of guidances) {
    if (!allowDraft && g.verificationStatus !== 'VERIFIED') {
      errors.push(`Guidance ${g.id} is not VERIFIED (status: ${g.verificationStatus})`);
    }
    if (!allowDraft && !ledgerItemIds.has(g.id)) {
      errors.push(`Guidance ${g.id} has no audit entry in verification_ledger.json`);
    }
  }

  for (const c of cases) {
    for (const gid of c.act4Resolution.relatedGuidanceIds) {
      if (!guidanceIds.has(gid)) {
        errors.push(`Case ${c.id} references unknown guidance ID: ${gid}`);
      }
    }
    for (const pid of c.act4Resolution.relatedPrecedentIds) {
      if (!precedentIds.has(pid)) {
        errors.push(`Case ${c.id} references unknown precedent ID: ${pid}`);
      }
    }
    if (!allowDraft && c.verificationStatus !== 'VERIFIED') {
      errors.push(`Case ${c.id} is not VERIFIED (status: ${c.verificationStatus})`);
    }
    if (!allowDraft && !ledgerItemIds.has(c.id)) {
      errors.push(`Case ${c.id} has no audit entry in verification_ledger.json`);
    }
    const main = c.act2Decision.options;
    if (new Set(main.map((o) => o.id)).size !== main.length) {
      errors.push(`Case ${c.id} has duplicate main option IDs`);
    }
    const issues = c.programDossier.lifecycleIssues;
    if (new Set(issues.map((i) => i.issueId)).size !== issues.length) {
      errors.push(`Case ${c.id} has duplicate issue IDs`);
    }
    const spoilerRe = /(最优解|推荐方案|最佳方案|正确答案|（推荐）|\(推荐\)|（最优）|\(最优\)|错误方案|灾难性)/;
    for (const iss of c.programDossier.lifecycleIssues) {
      if (new Set(iss.miniDecision.options.map((o) => o.id)).size !== iss.miniDecision.options.length) {
        errors.push(`Case ${c.id} issue ${iss.issueId} has duplicate option IDs`);
      }
      const optimals = iss.miniDecision.options.filter((o) => o.verdict === 'OPTIMAL');
      if (optimals.length !== 1) {
        errors.push(`Case ${c.id} issue ${iss.issueId} must have exactly 1 OPTIMAL option (found ${optimals.length})`);
      }
      for (const opt of iss.miniDecision.options) {
        if (spoilerRe.test(opt.label)) {
          errors.push(`Case ${c.id} issue ${iss.issueId} option ${opt.id} contains a label spoiler`);
        }
      }
    }
  }

  for (const pb of playbooks) {
    if (!allowDraft && pb.verificationStatus !== 'VERIFIED') {
      errors.push(`Playbook ${pb.id} is not VERIFIED (status: ${pb.verificationStatus})`);
    }
    if (!allowDraft && !ledgerItemIds.has(pb.id)) {
      errors.push(`Playbook ${pb.id} has no audit entry in verification_ledger.json`);
    }
  }

  if (errors.length > 0) {
    console.error('❌ Library validation failed with the following errors:');
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const evidence = buildEvidenceIndex({ cases, guidances, precedents }, sourcePins);
  for (const row of evidence.index) {
    if (row.changes.length) console.warn('Review pending:', row.id, row.changes.join(', '));
  }

  fs.mkdirSync(OUT_CASES_DIR, { recursive: true });

  // Clean stale generated case files
  for (const oldFile of fs.readdirSync(OUT_CASES_DIR)) {
    if (oldFile.endsWith('.json')) fs.unlinkSync(path.join(OUT_CASES_DIR, oldFile));
  }

  // Write individual lazy-loaded JSON chunk per case (~15-20 KB each!)
  for (const c of cases) {
    fs.writeFileSync(path.join(OUT_CASES_DIR, `${c.id}.json`), JSON.stringify(c), 'utf-8');
  }

  // Write split lazy-loaded Knowledge Vault chunks (guidances / precedents / playbooks / ledger)
  fs.mkdirSync(OUT_VAULT_DIR, { recursive: true });
  if (fs.existsSync(LEGACY_VAULT)) fs.unlinkSync(LEGACY_VAULT);
  fs.writeFileSync(path.join(OUT_VAULT_DIR, 'guidances.json'), JSON.stringify(guidances), 'utf-8');
  fs.writeFileSync(path.join(OUT_VAULT_DIR, 'precedents.json'), JSON.stringify(precedents), 'utf-8');
  fs.writeFileSync(path.join(OUT_VAULT_DIR, 'playbooks.json'), JSON.stringify(playbooks), 'utf-8');
  fs.writeFileSync(path.join(OUT_VAULT_DIR, 'evidence.json'), JSON.stringify(evidence), 'utf-8');
  fs.writeFileSync(path.join(OUT_VAULT_DIR, 'ledger.json'), JSON.stringify(ledger), 'utf-8');

  const englishCatalog = Object.fromEntries(cases.map(c => {
    const { titleZh, subtitleZh, tags } = compileEnglish(c, 'cases/' + c.id);
    return [c.id, { titleZh, subtitleZh, tags }];
  }));
  for (const [name, data] of Object.entries({ guidances, precedents, playbooks, ledger })) {
    compileEnglish(data, name);
  }
  fs.writeFileSync(path.join(OUT_VAULT_DIR, 'englishCatalog.json'), JSON.stringify(englishCatalog), 'utf-8');

  // Write lightweight synchronous metadata index (~50 KB) for instant Home/Catalog/Sandbox load
  // Keep only a compact verdict key for local progress validation. Content
  // and rationales stay in the lazy case chunks.
  const answerKey = (options: { id: string; verdict: string }[]) =>
    [...options].sort((a, b) => a.id.localeCompare(b.id)).map(o => o.verdict[0]).join('');
  const caseSummaries = cases.map((c) => ({
    id: c.id,
    order: c.order,
    wave: c.wave,
    titleZh: c.titleZh,
    titleEn: c.titleEn,
    subtitleZh: c.subtitleZh,
    difficulty: c.difficulty,
    estimatedMinutes: c.estimatedMinutes,
    phases: c.phases,
    modality: c.modality,
    therapeuticArea: c.therapeuticArea,
    functionalGroups: c.functionalGroups,
    tags: c.tags,
    verificationStatus: c.verificationStatus,
    issueCount: c.programDossier.lifecycleIssues.length,
    simulatorType: c.act3Quantitative.simulatorType,
    issueIds: c.programDossier.lifecycleIssues.map(i => i.issueId),
    answerKeys: [answerKey(c.act2Decision.options), ...c.programDossier.lifecycleIssues.map(i => answerKey(i.miniDecision.options))],
  }));

  const metaGenerated = `// AUTO-GENERATED by scripts/validate_library.ts — DO NOT EDIT DIRECTLY
import type {
  CaseModule,
  DevelopmentPhase,
  FunctionalGroup,
  Modality,
  TherapeuticArea,
  VerificationStatus,
} from '@library/schema/schemas';

export interface CaseSummary {
  id: string;
  order: number;
  wave: number;
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  difficulty: CaseModule['difficulty'];
  estimatedMinutes: number;
  phases: DevelopmentPhase[];
  modality: Modality;
  therapeuticArea: TherapeuticArea;
  functionalGroups: FunctionalGroup[];
  tags: string[];
  verificationStatus: VerificationStatus;
  issueCount: number;
  simulatorType: CaseModule['act3Quantitative']['simulatorType'];
  issueIds: string[];
  answerKeys: string[];
}

export const LIBRARY_COUNTS = {
  simulators: ${new Set(cases.map(c => c.act3Quantitative.simulatorType)).size},
  clinic: ${DIRTY_DATA_LABS.length + NONMEM_CLINIC_CASES.length},
  numericalChecks: ${numericalChecks.count},
  citations: ${evidence.citations.length},
  exercises: ${exercises.length},
  structured: ${taskIds.size},
  readings: ${readings},
  cases: ${cases.length},
  guidances: ${guidances.length},
  precedents: ${precedents.length},
  playbooks: ${playbooks.length},
  auditEntries: ${ledger.entries.length},
} as const;

export const CASE_SUMMARIES: CaseSummary[] = ${JSON.stringify(caseSummaries, null, 2)};
`;

  fs.writeFileSync(OUT_META, metaGenerated, 'utf-8');
  console.log(
    `✅ Library validated & compiled (lazy chunks): ${guidances.length} guidances, ${precedents.length} precedents, ${cases.length} cases, ${playbooks.length} playbooks, ${ledger.entries.length} audit entries.`
  );
}

main();
