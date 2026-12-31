// Offline only. Prepare one case, revision and cohort at a time, after collection.
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { z } from 'zod';
import { scoringPage } from './offline_scoring';
import { englishAssignments } from '../library/assignments/english';
import { dimensions, hasAssignment } from '../library/assignments/catalog';
import { editionFor, materialFor, worksheet, type Material } from './review_material';
import { displayTable, modes, observationsCsv, snapshot, submitWork, type Mode } from '../web/src/utils/assignmentWork';

const absent = z.strictObject({ missing: z.enum(['pending', 'absent', 'technical', 'other']) });
const submitted = z.strictObject({
  file: z.string().regex(/^[a-zA-Z0-9_-]+\.json$/),
  seen: z.boolean().nullable(), hinted: z.boolean().nullable(),
});
const count = z.number().int().nonnegative();
const manifest = z.strictObject({
  caseId: z.string(), version: z.number().int().positive(),
  cohort: z.enum(['demo', 'pilot', 'rollout']),
  withdrawn: count, declined: count,
  people: z.array(z.strictObject({
    code: z.string().regex(/^P[0-9]{3,8}$/), consent: z.literal(true),
    main: z.union([absent, submitted]),
    transfer: z.union([absent, submitted.extend({ day: count })]),
  })).min(1),
});

function save(path: string, text: string) {
  writeFileSync(path, text, { flag: 'wx', mode: 0o600 });
}

function readJson(file: string): unknown {
  if (!lstatSync(file).isFile()) throw new Error('需要本地普通 JSON 文件');
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

class LegacyWorksheet extends Error {}

function responses(file: string, item: Material, mode: Mode, allowLegacy: boolean) {
  const raw = readJson(file);
  const fields = z.object({
    edition: z.string().optional(), submittedAt: z.iso.datetime(), confidence: z.number().int().min(1).max(5),
    responses: z.array(z.object({ answer: z.string().trim().min(1) })).length(dimensions.length),
  }).parse(raw);
  // Rebuild from the specified revision instead of trusting user-supplied prompts or tables.
  const answers = fields.responses.map(r => r.answer);
  const expected = snapshot(worksheet(item, mode), answers, String(fields.confidence));
  const edition = editionFor(item);
  const legacy = !!edition && fields.edition === undefined;
  if (legacy && !allowLegacy) throw new LegacyWorksheet();
  const stamp = edition && !legacy ? { edition } : {};
  if (!expected || !isDeepStrictEqual(raw, { ...expected, ...stamp, submittedAt: fields.submittedAt })) {
    // Check a complete alternate snapshot, never a mix of prompts or translated fields.
    const english = !edition && hasAssignment(item.id) &&
      submitWork(item.id, mode, englishAssignments[item.id], answers, String(fields.confidence), 'en');
    if (!english || !isDeepStrictEqual(raw, { ...english, submittedAt: fields.submittedAt })) {
      throw new Error('作品与本版题表、题型、问题或导出字段不符');
    }
  }
  // Within a case and revision the remaining fields are fixed. Ignore JSON key order and whitespace.
  return { answers, legacy, identity: JSON.stringify([mode, fields.submittedAt, fields.confidence, answers]) };
}

const phases = ['main', 'transfer'] as const;

export function prepare(input: string, dest: string, bank?: string, allowLegacy = false) {
  const batch = manifest.parse(readJson(input));
  const { version, cohort, declined, withdrawn } = batch;
  const caseId = batch.caseId;
  const item = materialFor(caseId, bank);
  if (version !== item.version) throw new Error('未知案例或题版');
  const codes = new Set<string>();
  const files = new Set<string>();
  const snapshots = new Set<string>();
  let legacyCount = 0;
  const works: { work: string; phase: Mode; answers: string[] }[] = [];
  const people = batch.people.map(person => {
    if (codes.has(person.code)) throw new Error('同批重复编号');
    codes.add(person.code);
    const collect = (phase: Mode) => {
      const record = person[phase];
      if ('missing' in record) return record;
      if (files.has(record.file)) throw new Error('同一文件重复分配');
      files.add(record.file);
      let submission: ReturnType<typeof responses>;
      try {
        submission = responses(join(dirname(input), record.file), item, phase, allowLegacy);
      } catch (error) {
        if (error instanceof LegacyWorksheet) throw new Error(person.code + ' ' + phase +
          ' 缺少题版摘要。请核对旧题库原件，确认后才可使用 --allow-legacy。');
        throw new Error(person.code + ' ' + phase + ' 请检查作品文件、题版和输入字段，外部题库须与出卷时一致');
      }
      if (submission.legacy) legacyCount++;
      if (snapshots.has(submission.identity)) throw new Error(person.code + ' ' + phase + ' 作品副本重复，请核对原件');
      snapshots.add(submission.identity);
      const work = 'W-' + randomUUID().slice(0, 18);
      works.push({ work, phase, answers: submission.answers });
      const { file: _, ...flags } = record;
      return { work, ...flags };
    };
    return { code: person.code, main: collect('main'), transfer: collect('transfer') };
  });
  if (legacyCount && legacyCount !== works.length) throw new Error('不可混用有无题版摘要的作品');
  // Do not disclose which main and transfer scripts came from the same person.
  for (let i = works.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [works[i], works[j]] = [works[j], works[i]];
  }
  works.sort((a, b) => phases.indexOf(a.phase) - phases.indexOf(b.phase));
  const packet = 'B-' + randomUUID().slice(0, 18);
  const roster = { schema: 2, packet, cohort, caseId, version, declined, withdrawn, people, legacyCount };
  const title = caseId + ' · v' + version + ' · ' + item.title;
  const lines = [
    packet + ' · ' + title,
    cohort === 'demo' ? '演练材料，所有作品均为虚构。' : '仅供本批次独立评阅，请勿转发。',
    '每项按 0、1、2 评分。缺失或方向错误为 0，方向正确但依据不全为 1，可复核且说明局限为 2。',
    '重大方向错误单列填是或否，另填写判断依据。整行评分留空表示未评。独立完成前请勿对照他人评分。',
  ];
  const sections: Parameters<typeof scoringPage>[3] = [];
  for (const phase of phases) {
    const entries = works.filter(w => w.phase === phase).map(({ work, answers }) => ({ work, answers }));
    if (!entries.length) continue;
    const problem = item[phase];
    const table = displayTable(caseId, phase, item);
    sections.push({ label: modes[phase], brief: problem.brief, table, works: entries,
      prompts: [...problem.prompts], reference: [...problem.reference] });
    lines.push('', '【' + modes[phase] + '】', problem.brief, ...table.map(row => row.join('　|　')));
    dimensions.forEach((d, i) => lines.push(d + '　' + problem.prompts[i], '评阅要点　' + problem.reference[i]));
    for (const entry of entries) {
      lines.push('', '作品 ' + entry.work);
      // Keep free text out of the spreadsheet and escape line breaks in the text booklet.
      entry.answers.forEach((a, i) => lines.push(dimensions[i] + '　' + JSON.stringify(a)));
    }
  }
  const pages = ['甲', '乙'].map(reviewer => works.length
    ? scoringPage(packet, reviewer, title + (cohort === 'demo' ? ' · 虚构演练' : ''), sections) : null);
  mkdirSync(dest, { mode: 0o700 });
  mkdirSync(join(dest, 'owner'), { mode: 0o700 });
  // Only the scores are edited after distribution. Keep an inventory of all fixed files.
  const checksums: Record<string, string> = {};
  const seal = (path: string, text: string) => {
    save(join(dest, path), text);
    checksums[path] = createHash('sha256').update(text.replace(/\r\n?/g, '\n')).digest('hex');
  };
  seal('owner/roster.json', JSON.stringify(roster, null, 2) + '\n');
  for (const [index, reviewer] of ['甲', '乙'].entries()) {
    const folder = 'reviewer-' + (index + 1);
    const dir = join(dest, folder);
    mkdirSync(dir, { mode: 0o700 });
    seal(folder + '/works.txt', lines.join('\n') + '\n');
    if (pages[index]) seal(folder + '/scores.html', pages[index]);
    save(join(dir, 'scores.csv'), observationsCsv([
      ['批号', '评阅人', '作品号', ...dimensions, '重大方向错误', '判断依据'],
      ...works.map(({ work }) => [packet, reviewer, work, '', '', '', '', '', '']),
    ]));
  }
  save(join(dest, 'owner', 'checksums.json'), JSON.stringify(checksums, null, 2) + '\n');
  return works.length;
}

export function example(dest: string, id: string, bank?: string) {
  const item = materialFor(id, bank);
  mkdirSync(dest, { mode: 0o700 });
  const sample = (code: string, mode: Mode) => {
    const file = code + '-' + mode + '.json';
    const answers = dimensions.map(d => '虚构作答 · ' + d + ' · ' + modes[mode] +
      (code === 'B' ? ' · 请复核单位' : ''));
    const work = snapshot(worksheet(item, mode), answers, '3');
    save(join(dest, file), JSON.stringify({ ...work, edition: editionFor(item) }, null, 2));
    return { file, seen: false, hinted: false };
  };
  save(join(dest, 'batch.json'), JSON.stringify({
    cohort: 'demo', caseId: id, version: item.version, declined: 0, withdrawn: 0,
    people: [
      { code: 'P001', consent: true, main: sample('A', 'main'), transfer: { ...sample('A', 'transfer'), day: 14 } },
      { code: 'P002', consent: true, main: sample('B', 'main'), transfer: { missing: 'absent' } },
    ],
  }, null, 2) + '\n');
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values: { input, out, demo, bank, 'allow-legacy': legacy } } = parseArgs({ options: {
      'allow-legacy': { type: 'boolean' }, input: { type: 'string' }, out: { type: 'string' }, demo: { type: 'string' }, bank: { type: 'string' },
    } });
    if (!out || !!demo === !!input) throw new Error('请指定 --demo C105 或 --input batch.json，并指定 --out 新目录');
    if (legacy) console.warn('旧卷无法核对评分依据。仅可在人工核对出卷原件后继续。');
    if (demo) example(out, demo, bank);
    else {
      const count = prepare(input!, out, bank, legacy);
      console.log(count ? '已准备 ' + count + ' 份作品。请检查自由文本，核对封存文件后分开发放两个评阅目录。'
        : '尚无交回作品。可汇总缺失情况，无需发放评阅页。');
    }
  } catch (err) {
    // Never log responses or decoded input on a validation failure.
    console.error(err instanceof z.ZodError ? '清单字段无效 ' + err.issues.map(i => i.path.join('.')).join('、')
      : err instanceof SyntaxError ? 'JSON 格式不正确' : (err as NodeJS.ErrnoException).code === 'EEXIST'
      ? '目标已存在，拒绝覆盖。' : (err as Error).message);
    process.exitCode = 1;
  }
}
