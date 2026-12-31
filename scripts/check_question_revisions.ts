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
  ['C74/main e269893560114516→e6ca2dfb03a86b74', 'Separate the 80 mg single-dose projection from the uncertainty at 50 mg after repeat dosing. Same low-dose data, stop proposal and preferred review of time dependence.'],
  ['C02/C02-ISS-3 f2fb171fad657e84→803240a7a191acc9', 'Same single-dose interaction studies and proposed class contraindications.'],
  ['C03/C03-ISS-2 8adf7e4e5907c8a8→433c4e73630f7899', 'Same dose and CT schedule.'],
  ['C04/C04-ISS-3 5fb6133ce70212dc→2f8573a62da10877', 'Same population and delayed renal toxicity concern.'],
  ['C10/C10-ISS-03 0091a1f7888ab064→06f3501c2f642f3b', 'Same sampling window and blood volume limit.'],
  ['C11/C11-ISS-02 cf4ef0dfa6c147e9→5763b3a49346acc7', 'Same labeling emphasis on week 12 and handling of the week 52 exposure decline. Discontinuation remains at week 24.'],
  ['C12/main 39a08086fc609d40→520e925ac22c3cb2', 'Same three requests and submission deadline.'],
  ['C14/C14-ISS-2 872a1630d1bebbbe→ec59964c5c92f4a7', 'Same isotope measurement limitations and dosimetry question.'],
  ['C16/C16-ISS-4 73cf5727fc062789→287e1f5e9f4843da', 'Same accelerated approval strategy and confirmatory survival endpoint.'],
  ['C17/C17-ISS-3 908b796662412b00→4edc354f3a3a0ad6', 'Same exclusions and deferred interaction study.'],
  ['C23/main be14902db8715ad8→cb6019f3521b3732', 'Same 20 pairs, infant sampling, delay and labeling objective.'],
  ['C24/C24-ISS-2 dc6423b15add969a→9dd4ff0442a8e90f', 'Same dose, contraceptive peak decrease and labeling question.'],
  ['C25/C25-ISS-1 9e33b7b89869eba3→53bcb5d76e31fa83', 'Same response and survival findings and stop decision.'],
  ['C26/C26-ISS-2 f597aacfc2e6ef19→e04e6084f228bafe', 'Same two trials and dose schedules.'],
  ['C26/C26-ISS-3 9441e19edecb013f→a7a4972479647c27', 'Same unverified extrapolation and half-dose proposal.'],
  ['C30/C30-ISS-2 2acf6bb68ddd9a5d→6344843bf19fc0ba', 'Same daily ECG requirement and exclusions.'],
  ['C31/C31-ISS-2 5c3be5290cc1a692→52f85ed515901117', 'Same static model and contraindication proposal.'],
  ['C31/C31-ISS-4 a0523206a3ee4092→6777372ada4b0e96', 'Same omission of probe verification and same substrate classes.'],
  ['C32/main a113cec342391a8e→65a017a2d529b2d1', 'Same probe studies and temporary interruption of statins.'],
  ['C33/C33-ISS-2 c4f5242b5052b61f→600af0e5f4e680ec', 'Same measured GFR and metformin assessments.'],
  ['C33/C33-ISS-4 8d003f5215a82f91→c01f9479d1470832', 'Clarify that 82% is incidence. Same warning and dofetilide question.'],
  ['C35/C35-ISS-3 69ad29a4a10e0279→d6e6b1fa5b0b25ae', 'Same proposed human alcohol study and sample size.'],
  ['C36/C36-ISS-1 9152b189e3ff214d→d7c9e94f9974aaf6', 'Same plasma measurements and 16-week maintenance decision.'],
  ['C36/main dd74228f71ef122e→08ac30202c7aea0d', 'Same ocular model, dose, extension schedule and syringe bridging studies.'],
  ['C40/C40-ISS-04 59602f2330b7f85f→b3b0e55106e399a2', 'Same model, data and proposed interval.'],
  ['C40/main ecc84e425930f182→85520c5f6a096dae', 'Same biomarkers, twofold dose and exposure decline.'],
  ['C41/C41-ISS-02 ff0cc54e0195ab72→33b7d39ddfdf5668', 'Same M1 fraction, selectivity and toxicology assessment.'],
  ['C41/C41-ISS-03 e702ea107c4f63b4→d46b56674d4fe859', 'Same proposed contraindications.'],
  ['C42/C42-ISS-01 29dd2f90b8eeb007→0eb836670e0b38fd', 'Same cell doses and QSP basis.'],
  ['C45/C45-ISS-1 a1129a427da995d6→11272746280da8b7', 'Same immunogenicity, exposure and CARPA observations.'],
  ['C46/C46-ISS-2 64bff2406aee1f83→5f8f2c979d91217f', 'Same broad prohibition in trials and labeling.'],
  ['C47/C47-ISS-1 c2bd7a84c9ff8b70→93326d95fa768e2f', 'Same centralized monitoring requirement.'],
  ['C47/main 65204c67a8d80003→18870926be333995', 'Same starting dose for all genotypes.'],
  ['C48/C48-ISS-4 df12a0284797ba69→37c118aa66a60039', 'Same enhancer dose and potential metabolite accumulation.'],
  ['C48/main ce121db16e05c5d4→3228eac5e3419458', 'Same approach to absorption variability before phase 3.'],
  ['C52/C52-ISS-1 6d56f3bd51a88df1→35f15e106777e28b', 'Same R², waiver and untested regimen.'],
  ['C57/C57-ISS-4 193e317030357adf→6a34620ed926229a', 'Same fractions and proposed exclusion.'],
  ['C58/C58-ISS-3 f1b20ad63e117277→245e0501158b43a3', 'Same completer-only analysis.'],
  ['C60/C60-ISS-3 a97be00541d98de9→c850203ccd16f488', 'Same full adherence assumption. Same increase in sample size and omitted analysis.'],
  ['C61/main a0f1aef23a83b04d→5c045530d5be8002', 'Same proposed removal of high-exposure subgroup.'],
  ['C62/main a6a520734e3e2f4a→90b793e6f3a3f6af', 'Same blanket washout and eligibility rule.'],
  ['C66/main 1038cd52502ec5d8→86b49a14fb993625', 'Same unstratified dose reduction.'],
  ['C68/C68-ISS-3 6936f0eb87b810a0→63b241f5311d36e0', 'Same particle size, dissolution and exposure comparison.'],
  ['C69/C69-ISS-4 5b7e03250268a69a→f8de4b9d4ced355f', 'Same formulation and study stages.'],
  ['C70/C70-ISS-3 4da0945336e4bbe0→d43717734e24e7a9', 'Same inpatient duration and blood draws.'],
  ['C70/main b0258f729b2e6624→63c7a3af249198ca', 'Same reliance on a single in vitro estimate.'],
  ['C71/C71-ISS-4 d456d0244a4efd6d→4923dbb2b6792d90', 'Same concomitant medication restrictions.'],
  ['C71/main 33ef5c9b0096444a→ce955bb074e32288', 'Same empirical correction and toxicology gap.'],
  ['C72/main 04a22a3a84331ff4→9f9e81c916603b29', 'Same stop decision and alternatives left unevaluated.'],
  ['C73/C73-ISS-4 616a2cb57f26318b→b940644f1e1c2bd9', 'Same post hoc surfactant change and threshold.'],
  ['C75/main 7e55761f59cac52d→3a3a68ccbb9547f4', 'Same stop proposal and hERG margin.'],
  ['C76/main 2f4574ba1f41c14a→7dbe9bc7b9013cfd', 'Same timing and proposed suspension.'],
  ['C78/main f52459ecfe620bfd→abbc902365e99ebf', 'Same exposure findings and escalation proposal. Same stop option following the autoinhibition signal.'],
  ['C79/C79-ISS-3 e7f1a0f46b798319→11ad0d29dad98287', 'Same fasting interval and variability.'],
  ['C83/C83-ISS-2 44a8342e796bf9d2→90076f95f90c7a24', 'Same weight and eligibility limit. Same fixed reduction for all weights.'],
  ['C85/C85-ISS-1 892d0f7922a806ed→20191c07710d9121', 'Same unlabeled mass and omitted comparisons.'],
  ['C86/C86-ISS-4 b762b7b93bbab8f4→f3ca8341ac36983e', 'Same intermediate dose and cohort size.'],
  ['C96/C96-ISS-3 f9662c5990421015→077ef0cde7a145c9', 'Same long-term labeling restriction.'],
  ['C98/main 0fc03f0011bb08a8→decec34440ee2477', 'Same route change and omitted exposure cap.'],
  ['C104/C104-ISS-3 bcfec01276cf12c8→53dbf3c888e48a31', 'Same species data and human dose and volume question.'],
  ['C113/main aa1ee3cd387889e0→c3d29f104341600d', 'Same phase 3 proposal and post hoc adjustment.'],
  ['C115/main 752c4dc59d356e34→5176c216c8328449', 'Same ISR and assay findings, omission and repeat-trial alternatives.'],
  ['C117/C117-ISS-2 e5fd43a85ff1b6da→e1efb29f8b193255', 'Same 165 vs 120 ng/mL comparison and inducer labeling alternatives.'],
  ['C118/C118-ISS-3 eb4f5f6a08265055→c15757c91948554b', 'Same proposed equipment and staffing requirements at 45 clinics.'],
  ['C118/C118-ISS-4 5dd99a5c8c59b386→58d94e216a428a08', 'Grades 1–5 include events of all severities. Same full collection in 580 participants.'],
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
