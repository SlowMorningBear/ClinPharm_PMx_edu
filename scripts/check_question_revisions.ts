// Run with node --import tsx scripts/check_question_revisions.ts <trusted base commit>.
// Read all questions from Git, without keeping another copy of the bank.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import type { CaseModule } from '../library/schema/schemas';
import { questionRevision } from '../web/src/utils/assessment';

// Exceptions are bound to the precise before/after pair. A later edit requires
// fresh review. Never waive scoring changes, which need legacy key handling.
const wordingOnly = new Map<string, string>([
  ['C105/C105-ISS-1 052e2492a6817785→18cb2509c5d3a692', 'Describe the same BLQ observations and 13-hour contrast without assuming its cause. The same truncation analysis is required.'],
  ['C105/C105-ISS-3 02704245b693fd97→6a1430e2485a4de3', 'Identify the 36-hour typical and 50-hour slow elimination values as case assumptions. Same MAD design and time-linearity assessment.'],
  ['C43/main c5707d36d758bbc7→38b2839d6bb9e035', 'State the same longer maintenance interval, weight stratification and functional endpoint proposal without implying guaranteed regulatory acceptance.'],
  ['C51/main f1baf51049795c88→a99ac735f0ddaa6d', 'Describe the same 2:1 double-blind randomized placebo comparison in 90 participants without guaranteeing regulatory acceptance.'],
  ['C22/main 512338e8bc77d396→868e5223d4551dc1', 'Identify supplemental antibody dosing after bypass. Same 5 kg threshold, syringe strengths and follow-up strategies.'],
  ['C22/C22-ISS-02 c07610d9139744d0→83f9a43a3ed769da', 'Describe supplemental antibody dosing after bypass with the same concentration decline and labeling proposals.'],
  ['C22/C22-ISS-03 d7ff6186b9a3db97→fada1d5c96a413d7', 'Use antibody administration terminology for the same second-season dose and proposed ADA screening.'],
  ['C90/C90-ISS-2 be541b41ba2a1920→1143843f2ca302cd', 'Describe assessment of the same late ADA signal and second-season PK and safety subgroup without presuming a mathematically zero effect.'],
  ['C74/main e269893560114516→27988e39858d0d13', 'Separate the 80 mg single-dose projection from the uncertainty at 50 mg after repeat dosing. The same review of time dependence remains the best answer.'],
  ['C102/C102-ISS-3 c2bc4b91355e5a0b→e53de0def9d14bb6', 'Apply ASTCT to grading and attribute the same ICANS treatment proposal to the exercise.'],
  ['C104/C104-ISS-3 f0e234e58fd199fb→bcfec01276cf12c8', 'At a 4.0 mg/eye reference dose, 0.4 and 0.5 give factors of 10 and 8. Same escalation and safety monitoring.'],
  ['C13/main 74472db6ee400056→1dc37393215054b7', 'Clarify that 14% and <2% are metabolite fractions, not toxicology coverage. Same 200 mg QD plan and MIST review.'],
  ['C13/C13-ISS-3 7836f715968d5e15→e975e3d91f14c981', 'Do not call the M1 metabolite human-specific based on exposure fractions. Same 14% and follow-up options.'],
  ['C26/C26-ISS-3 68ab432860f147f1→9441e19edecb013f', 'Clarify the assumptions needed to separate Fg from Fh. Same IV microdose, DDI studies and dose reduction proposal.'],
  ['C61/C61-ISS-4 d657dde7f7a79514→67d4c5b58eb0f0c3', 'Clarify the purpose of the same $MIX simulation and 50% dose reduction for CYP2D6 poor metabolizers.'],
  ['C76/C76-ISS-2 47ef41e76f3143b6→23fcf9cf4a9a3e5b', 'Identify the proposed M4 panel and joint PBPK work as the case strategy. Same assays and DDI evaluation.'],
  ['C76/C76-ISS-4 a27a57ffc6336ed9→4048b5cc6bc69ee4', 'Specify the plasma AUC denominator for the same 16.5% M4 fraction and day 14 comparison.'],
  ['C60/C60-ISS-2 6d2eb5c5bbc4c52e→2c3ada0e729f6901', 'Ask about the same 25% difference in predictions at 50 mg without implying a dedicated QM CoE review. Same calibration data, options and scoring.'],
  ['C74/main bb6e4257faf91b02→e269893560114516', 'Describe neurological symptoms from day 5 as reported in PMID 27806235. The proposed reduction from 10 to 5 days at 50 mg and its evaluation are unchanged.'],
  ['C33/C33-ISS-3 08426878aaec20cb→7a46e24a5a9663c2', 'Clarify the protocol review with cystatin C and EDC alerts. Distinguish Calvert GFR from the pemetrexed creatinine clearance criterion, as in the rationale.'],
  ['C48/C48-ISS-1 40023153657c1569→e76564f6a32e50c9', 'Keep the same dosing proposals and single-dose data. An increase from 300 to 900 mg is threefold.'],
  ['C48/C48-ISS-2 1798080052d67b50→06450fee95899ccb', 'The 33% increase in total T4 was observed with oral semaglutide. Clarify the comparator and preserve all three PEP-801 study proposals.'],
  ['C57/C57-ISS-1 8c91f619960460a0→9bf0a91563bab626', 'An increase from 24 to 56 is more than double. Same sample sizes and SSE choice.'],
  ['C70/main ec7ed8edd7f4777a→b0258f729b2e6624', 'Attribute conflicting clearance estimates to the project email. Remove incorrect ratio.'],
  ['C69/main 1c174f8de0dda3e5→080ed805ac71bb78', '19.4 divided by 4 rounds to 5 from 4.85. Same starting dose and rationale.'],
  ['C57/main 2f67dbaf49da645b→dff6eaab868bd224', '24 to 60 increases enrollment by a factor of 2.5. Same sampling schedule and sizes.'],
  ['C56/main 12b4bddba649e91c→8df80a380a417831', '13 mg daily over 14 days is 182 mg, close to 180 mg. The continuous regimen is unchanged.'],
  ['C109/C109-ISS-2 82ad09901b6c132f→e18945a753301a15', 'OFV subtraction order and sign reversed together'],
  ['C109/C109-ISS-4 03d20562b5063750→464be92e6311ce73', 'Same IIV vs CI decision in a shorter prompt'],
]);

function bank(cases: CaseModule[], revision: typeof questionRevision) {
  const result = new Map<string, { text: string; key: string; revision: number }>();
  for (const c of cases) {
    function add(question: string, decision: { promptZh: string; options: {
      id: string; label: string; summaryZh?: string; verdict: string;
    }[] }) {
      const options = [...decision.options].sort((a, b) => a.id.localeCompare(b.id));
      const content = [decision.promptZh, options.map(o => [o.id, o.label, o.summaryZh])];
      result.set(c.id + '/' + question, {
        text: createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 16),
        key: JSON.stringify(options.map(o => [o.id, o.verdict])),
        revision: revision(c.id, question),
      });
    }
    add('main', c.act2Decision);
    for (const i of c.programDossier.lifecycleIssues) add(i.issueId, i.miniDecision);
  }
  return result;
}

const base = process.argv[2] ?? 'HEAD';
if (!/^[a-f0-9]{7,40}$|^HEAD$/.test(base)) throw Error('Expected a base commit SHA or HEAD');
const folder = 'library/cases';
const paths = execFileSync('git', ['ls-tree', '--name-only', base, folder + '/'], { encoding: 'utf8' })
  .trim().split('\n').filter(path => path.endsWith('.json'));
if (!paths.length) throw Error('No baseline cases');
let blobs = execFileSync('git', ['cat-file', '--batch'], {
  input: paths.map(path => base + ':' + path + '\n').join(''), maxBuffer: 32 * 1024 * 1024,
});
const previous = paths.map(() => {
  const start = blobs.indexOf(10) + 1;
  const size = Number(blobs.toString('ascii', 0, start).split(' ')[2]);
  const data = JSON.parse(blobs.toString('utf8', start, start + size));
  blobs = blobs.subarray(start + size + 1);
  return data;
});
// assessment.ts is a self-contained module in the base branch.
const source = execFileSync('git', ['show', base + ':web/src/utils/assessment.ts'], { encoding: 'utf8' });
const js = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 });
const baseline = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const before = bank(previous, baseline.questionRevision);
const after = bank(readdirSync(folder).filter(file => file.endsWith('.json'))
  .map(file => JSON.parse(readFileSync(folder + '/' + file, 'utf8'))), questionRevision);
for (const [id, old] of before) {
  const current = after.get(id);
  const pair = id + ' ' + old.text + '→' + current?.text;
  if (!current) console.error(id, 'question removed or renamed, check portable records');
  else if (current.key !== old.key) console.error(id, 'option IDs or scores changed, migrate legacy keys');
  else if (current.revision < old.revision) console.error(id, 'revision decreased');
  else if (current.text !== old.text && current.revision === old.revision && !wordingOnly.get(pair)?.trim()) {
    console.error(pair, 'bump questionRevision or document the wording correction');
  } else continue;
  process.exitCode = 1;
}
console.log('Compared ' + before.size + ' questions against ' + base);
