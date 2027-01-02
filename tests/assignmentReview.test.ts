import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { assignmentCatalog, englishCatalog, type AssignmentId } from '../library/assignments/catalog';
import { englishAssignments } from '../library/assignments/english';
import { example, prepare } from '../scripts/prepare_assignment_review';
import { displayTable, observationsCsv } from '../web/src/utils/assignmentWork';

const root = mkdtempSync(join(tmpdir(), 'pmx-work-test-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const read = (file: string) => readFileSync(file, 'utf8');
const json = (file: string) => JSON.parse(read(file));
const write = (file: string, data: unknown) => writeFileSync(file, JSON.stringify(data));
const demo = (id = 'C105') => {
  const dir = mkdtempSync(join(root, 'case-'));
  const src = join(dir, 'source');
  example(src, id);
  const batch = join(src, 'batch.json');
  return { dir, src, batch, packet: join(dir, 'packet') };
};
const run = (packet: string, out: string, ...args: string[]) => spawnSync('python3', [
  'scripts/report_assignment_review.py', packet, '--out', out, ...args,
], { encoding: 'utf8', timeout: 10000 });

it.each(Object.keys(assignmentCatalog))('validates %s exports and separates answers from pairing data', id => {
  const { batch, packet, src } = demo(id);
  const file = join(src, 'A-main.json');
  const work = json(file);
  work.responses[0].answer = '=1+1\n"测试"';
  write(file, work);
  expect(prepare(batch, packet)).toBe(3);
  const text = read(join(packet, 'reviewer-1/works.txt'));
  expect(read(join(packet, 'reviewer-2/works.txt'))).toBe(text);
  expect(text).toContain(JSON.stringify(work.responses[0].answer));
  for (const privateValue of [work.submittedAt, 'P001', 'A-main.json', 'confidence', 'submittedAt', 'hinted']) {
    expect(text).not.toContain(privateValue);
  }
  expect(read(join(packet, 'reviewer-1/scores.csv'))).not.toContain('=1+1');
  const owner = read(join(packet, 'owner/roster.json'));
  expect(owner).not.toContain('=1+1');
  expect(owner).not.toContain(work.submittedAt);
  expect(prepare.bind(null, batch, packet)).toThrow(/EEXIST/);
});

it.each(Object.keys(assignmentCatalog) as AssignmentId[])('renders the English %s rubric without translating answers', id => {
  const { batch, packet, src } = demo(id);
  expect(prepare(batch, packet, undefined, false, 'en')).toBe(3);
  const html = read(join(packet, 'reviewer-1/scores.html'));
  expect(html).toContain('<html lang="en">');
  const data = JSON.parse(html.match(/<script type="application\/json" id="data">([^<]*)<\/script>/)![1]);
  expect(data.title).toContain(englishCatalog[id][0]);
  const task = englishAssignments[id];
  for (const [index, mode] of (['main', 'transfer'] as const).entries()) {
    expect(data.phases[index]).toMatchObject({ ...task[mode], table: displayTable(id, mode, task) });
    const work = json(join(src, 'A-' + mode + '.json'));
    expect(data.phases[index].works).toContainEqual(expect.objectContaining({
      answers: work.responses.map((r: { answer: string }) => r.answer),
    }));
  }
});

it('rejects non-consent, invalid dates, unsafe paths, duplicate people and duplicate assignments before writing', () => {
  const { batch, packet } = demo();
  const valid = json(batch);
  for (const patch of [
    { consent: false }, { code: 'P002' }, { main: valid.people[1].main },
    { transfer: { ...valid.people[0].transfer, day: -1 } },
    { main: { ...valid.people[0].main, file: '../A-main.json' } },
    { main: { ...valid.people[0].main, seen: undefined } },
  ]) {
    const input = structuredClone(valid);
    Object.assign(input.people[0], patch);
    write(batch, input);
    expect(() => prepare(batch, packet)).toThrow();
    expect(existsSync(packet)).toBe(false);
  }
});

it('catches renamed duplicate snapshots but accepts identical answers submitted at different times', () => {
  const { src, batch, packet } = demo();
  const original = json(join(src, 'A-main.json'));
  const other = join(src, 'B-main.json');
  write(other, Object.fromEntries(Object.entries(original).reverse()));
  expect(() => prepare(batch, packet)).toThrow(/P002 main 作品副本重复/);
  expect(existsSync(packet)).toBe(false);
  write(other, { ...original, submittedAt: new Date(Date.parse(original.submittedAt) + 1000).toISOString() });
  expect(prepare(batch, packet)).toBe(3);
});

it('rejects altered questions, tables, answer keys and wrong revisions rather than passing them to reviewers', () => {
  const { src, batch, packet } = demo();
  const file = join(src, 'A-main.json');
  const original = json(file);
  for (const patch of [
    { table: [['fake']] }, { mode: 'transfer' }, { version: 2 }, { reference: 'key' },
    { brief: 'wrong question' }, { confidence: 0 }, { submittedAt: 'yesterday' },
    { responses: [...original.responses].reverse() }, { responses: [] },
  ]) {
    write(file, { ...original, ...patch });
    expect(() => prepare(batch, packet)).toThrow(/P001 main/);
    expect(existsSync(packet)).toBe(false);
  }
});

function reviewed(transfer: Record<string, unknown> = {}, cohort = 'pilot', missingGrade = false) {
  const { dir, batch, packet } = demo();
  const source = json(batch);
  Object.assign(source.people[0].transfer, transfer);
  write(batch, { ...source, declined: 1, withdrawn: 2, cohort });
  prepare(batch, packet);
  const owner = json(join(packet, 'owner/roster.json'));
  const first = owner.people[0];
  const blank = owner.people[1].main.work;
  for (const [i, r] of ['甲', '乙'].entries()) {
    const main = missingGrade ? ['', '', '', '', '', ''] : ['0', '1', '2', '0', '否', '原始依据，禁止转录'];
    writeFileSync(join(packet, 'reviewer-' + (i + 1), 'scores.csv'), observationsCsv([
      ['批号', '评阅人', '作品号', '数据判断', '定量推理', '证据使用', '决策沟通', '重大方向错误', '判断依据'],
      [owner.packet, r, first.main.work, ...main],
      [owner.packet, r, first.transfer.work, '2', '1', '2', String(i), i ? '是' : '否', '依据,含逗号\n和换行'],
      [owner.packet, r, blank, '', '', '', '', '', ''],
    ]));
  }
  return { owner, packet, dir, first, blank };
}

it('keeps both original grades, distinguishes a real zero from a missing assessment and adjudicates before pairing', () => {
  const { dir, packet, first, blank } = reviewed();
  const initial = join(dir, 'initial');
  const status = run(packet, initial);
  expect(status.status, status.stderr).toBe(0);
  const summary = read(join(initial, 'summary.md'));
  for (const item of ['试点', '曾同意 4 人，撤回 2 人，当前同意 2 人，未同意 1 人', '有两份定稿可配对 0',
    '| 数据判断 | 1/1 | 0 共 1 份', '原判有分歧 1', '未完成 1', '重大方向错误 | 0/1']) expect(summary).toContain(item);
  expect(summary).toContain('| 尚待裁决 | 1/2 |');
  expect(summary).toContain('| 两次未交齐 | 1/2 |');
  expect(summary).toContain('已裁决 0/1 份分歧作品，其中建议修订量表 0/0');
  expect(summary).not.toMatch(/P001|原始依据|含逗号|W-/);
  expect(read(join(initial, 'pending.csv'))).toContain(blank + ',是,是');
  expect(run(packet, initial).status).not.toBe(0);
  const decisions = join(initial, 'decisions.csv');
  const template = read(decisions);
  expect(template).toContain(first.transfer.work + ',2/1/2/0/否,2/1/2/1/是');
  const signed = template.replace(/,{8}\r?\n$/, ',2,1,2,1,是,复核证据,R1,否\n');
  writeFileSync(decisions, signed);
  const after = join(dir, 'after');
  expect(run(packet, after, '--decisions', decisions).status).toBe(0);
  const resolved = read(join(after, 'summary.md'));
  expect(resolved).toContain('有两份定稿可配对 1');
  expect(resolved).toContain('差值分布　3 共 1 份');
  expect(resolved).toContain('原判有分歧 1');
  expect(resolved).toContain('已裁决 1/1 份分歧作品，其中建议修订量表 0/1');
  expect(resolved).toContain('| 数据判断 | 0 | 0 | 1 |');
  expect(resolved).toContain('否 → 是 共 1 人');
  expect(resolved).not.toContain('复核证据');
  writeFileSync(decisions, signed.replace('2/1/2/0/否', '2/1/2/1/否'));
  expect(run(packet, join(dir, 'stale'), '--decisions', decisions).status).not.toBe(0);
});

it('refuses stale adjudication when only the supporting notes changed', () => {
  const { dir, packet } = reviewed();
  const draft = join(dir, 'before');
  expect(run(packet, draft).status).toBe(0);
  const scores = join(packet, 'reviewer-2/scores.csv');
  writeFileSync(scores, read(scores).replace('依据,含逗号', '依据已修改'));
  const stale = run(packet, join(dir, 'after'), '--decisions', join(draft, 'decisions.csv'));
  expect(stale.stderr).toContain('原判或依据已变');
  expect(stale.stderr).not.toContain('依据已修改');
  expect(existsSync(join(dir, 'after'))).toBe(false);
});

it('requires the post-scoring decision sheet even when both total scores match', () => {
  const { dir, packet, batch } = demo();
  prepare(batch, packet);
  const initial = join(dir, 'before-scoring');
  expect(run(packet, initial).status).toBe(0);
  const owner = json(join(packet, 'owner/roster.json'));
  const target = owner.people[0].transfer.work;
  for (const i of [1, 2]) {
    const path = join(packet, 'reviewer-' + i, 'scores.csv');
    const scores = read(path).trim().split('\r\n').map((line, n) => {
      if (!n) return line;
      const marks = line.includes(target) && i === 2 ? [0, 2, 1, 1] : [2, 0, 1, 1];
      return line.split(',').slice(0, 3).join(',') + ',' + marks.join(',') + ',否,虚构依据';
    });
    writeFileSync(path, scores.join('\r\n') + '\r\n');
  }
  const after = join(dir, 'after');
  const stale = run(packet, after, '--decisions', join(initial, 'decisions.csv'));
  expect(stale.stderr).toContain('作品行缺失');
  expect(existsSync(after)).toBe(false);
  const scored = join(dir, 'scored');
  expect(run(packet, scored).status).toBe(0);
  const template = read(join(scored, 'decisions.csv'));
  expect(template).toContain(target + ',2/0/1/1/否,0/2/1/1/否');
  const copy = join(dir, 'decisions.csv');
  writeFileSync(copy, template.replace(/,{8}\r?\n$/, ',1,1,1,1,否,复核证据,R2,是\n'));
  expect(run(packet, after, '--decisions', copy).status).toBe(0);
  const results = read(join(after, 'summary.md'));
  expect(results).toContain('差值分布　0 共 1 份');
  expect(results).toContain('建议修订量表 1/1');
  expect(results).toContain('| 数据判断 | 1 | 0 | 0 |');
  expect(results).toContain('| 定量推理 | 0 | 0 | 1 |');
  expect(read(join(scored, 'decisions.csv'))).toBe(template);
});

it('does not count early, exposed, hinted or unknown cases as independent D14 pairs', () => {
  for (const [i, patch] of [{ day: 13 }, { day: 15 }, { seen: true }, { hinted: true }, { seen: null }].entries()) {
    const { dir, packet } = reviewed(patch);
    const dest = join(dir, 'disqualify-' + i);
    expect(run(packet, dest).status).toBe(0);
    expect(read(join(dest, 'summary.md'))).toContain('两次均明确未提前见题且未用提示 0');
  }
});

it.each([['pilot', '试点'], ['rollout', '扩展批次']] as const)(
  'accounts once for every %s member, even with overlapping exclusions and missing marks', (cohort, title) => {
    const cases = [
      { day: 13, seen: true, hinted: true }, { day: 14, seen: true, hinted: true },
      { day: 14, seen: null, hinted: true }, { day: 14, hinted: null }, { day: 14 },
    ];
    for (const [index, patch] of cases.entries()) {
      const { dir, packet } = reviewed(patch, cohort, index === 4);
      const dest = join(dir, 'reasons-' + index);
      const status = run(packet, dest);
      expect(status.status, status.stderr).toBe(0);
      const summary = read(join(dest, 'summary.md'));
      expect(summary).toContain('专题作品双评记录 · ' + title);
      const section = summary.split('| 配对状态 |')[1].split('同一学员')[0];
      const reason = ['间隔非 14 天', '提前见题', '使用提示', '接触史或提示未知', '尚缺评分'][index];
      expect(section).toContain('| ' + reason + ' | 1/2 |');
      expect(section.match(/1\/2/g)).toHaveLength(2);
      expect(section).toContain('| 可配对 | 0/2 |');
      expect(summary).not.toMatch(/P00|W-|复核证据|原始依据/);
    }
  });

it('stops if a same-batch roster is edited or the distributed review copies get mixed up', () => {
  const { packet, dir, owner } = reviewed();
  const dest = join(dir, 'report');
  const roster = join(packet, 'owner/roster.json');
  const original = read(roster);
  const [a, b] = owner.people;
  [a.main, b.main] = [b.main, a.main];
  writeFileSync(roster, JSON.stringify(owner, null, 2) + '\n');
  expect(run(packet, dest, '--allow-legacy').stderr).toContain('与封存摘要不符');
  expect(existsSync(dest)).toBe(false);
  writeFileSync(roster, original);
  const other = reviewed();
  for (const file of ['reviewer-2/works.txt', 'reviewer-1/scores.html']) {
    const path = join(packet, file);
    const saved = read(path);
    writeFileSync(path, read(join(other.packet, file)));
    expect(run(packet, dest).stderr).toContain('与封存摘要不符');
    expect(existsSync(dest)).toBe(false);
    writeFileSync(path, saved.replaceAll('\n', '\r\n'));
  }
  expect(run(packet, dest).status).toBe(0);
});

it('reports an all-missing batch without asking graders to open empty pages', () => {
  const { packet, batch, dir } = demo();
  const input = json(batch);
  input.people = [{ code: 'P001', consent: true, main: { missing: 'absent' }, transfer: { missing: 'pending' } }];
  write(batch, input);
  expect(prepare(batch, packet)).toBe(0);
  expect(existsSync(join(packet, 'reviewer-1/scores.html'))).toBe(false);
  const dest = join(dir, 'report');
  expect(run(packet, dest).status).toBe(0);
  expect(read(join(dest, 'summary.md'))).toContain('| 两次未交齐 | 1/1 |');
});

it('requires explicit legacy review and marks the missing pairing check', () => {
  const { dir, packet, owner } = reviewed();
  const dest = join(dir, 'legacy');
  write(join(packet, 'owner/roster.json'), { ...owner, schema: 1 });
  rmSync(join(packet, 'owner/checksums.json'));
  expect(run(packet, dest).stderr).toContain('--allow-legacy');
  expect(run(packet, dest, '--allow-legacy').status).toBe(0);
  expect(read(join(dest, 'summary.md'))).toContain('无法验证作品归属');
});

it('rejects mixed packets, missing rows, repeated rows and incomplete grades', () => {
  const { packet, dir, owner } = reviewed();
  const file = join(packet, 'reviewer-1/scores.csv');
  const csv = read(file);
  const target = join(dir, 'invalid');
  for (const bad of [
    csv.replace(owner.packet, 'wrong'), csv.replace('甲', '乙'), csv + csv.split('\r\n')[1],
    csv.split('\r\n').slice(0, 3).join('\r\n'), csv.replace('"0"', '"3"'), csv.replace('"0"', '""'),
    csv.replace('原始依据，禁止转录', ' '), csv.replace('"否"', '"NaN"'),
  ]) {
    writeFileSync(file, bad);
    expect(run(packet, target).status).not.toBe(0);
    expect(existsSync(target)).toBe(false);
  }
});

it('keeps a separately supplied form out of its counterpart and checks the original private revision on return', async () => {
  const { exportWorksheets } = await import('../scripts/export_worksheets');
  const { assignments } = await import('../library/assignments/tasks');
  const folder = mkdtempSync(join(root, 'offline-'));
  const file = join(folder, 'input.json');
  const dest = join(folder, 'pages');
  const task = { title: '演练题', format: '复核表', goal: '数值检查', ...structuredClone(assignments.C105) };
  task.version = 2;
  task.main.brief = 'FirstBrief';
  task.transfer.brief = 'SecondBrief';
  task.main.reference[0] = 'OnlyInInstructorBank';
  write(file, { F99: task });
  expect(exportWorksheets(file, dest)).toBe(1);
  const first = read(join(dest, 'main/F99-v2.html'));
  const follow = read(join(dest, 'transfer/F99-v2.html'));
  expect(first).toContain('FirstBrief');
  expect(follow).toContain('SecondBrief');
  expect(first).not.toContain('SecondBrief');
  expect(follow).not.toContain('FirstBrief');
  expect(first + follow).not.toContain('OnlyInInstructorBank');
  expect(() => exportWorksheets(file, dest)).toThrow(/EEXIST/);
  example(join(folder, 'source'), 'F99', file);
  const batch = join(folder, 'source/batch.json');
  const output = join(folder, 'packet');
  expect(() => prepare(batch, output)).toThrow();
  expect(prepare(batch, output, file)).toBe(3);
  expect(read(join(output, 'reviewer-1/works.txt'))).toContain('OnlyInInstructorBank');
  const report = join(folder, 'report');
  expect(run(output, report).status).toBe(0);
  expect(read(join(report, 'summary.md'))).toContain('单独发放的离线题');
  // Unchanged visible fields, version and ID cannot hide swapped grading references.
  const swapped = structuredClone(task);
  [swapped.main.reference, swapped.transfer.reference] = [task.transfer.reference, task.main.reference];
  write(file, { F99: swapped });
  const mismatch = join(folder, 'mismatch');
  for (const allow of [false, true]) expect(() => prepare(batch, mismatch, file, allow)).toThrow(/题版/);
  expect(existsSync(mismatch)).toBe(false);
  write(file, { F99: task });
  for (const filename of ['A-main', 'A-transfer', 'B-main']) {
    const path = join(folder, 'source', filename + '.json');
    const work = json(path);
    expect(work.edition).toMatch(/^[0-9a-f]{64}$/);
    expect(first).toContain(work.edition);
    expect(follow).toContain(work.edition);
    delete work.edition;
    write(path, work);
    if (filename === 'A-main') expect(() => prepare(batch, mismatch, file, true)).toThrow(/混用/);
  }
  expect(() => prepare(batch, mismatch, file)).toThrow(/题版/);
  expect(prepare(batch, join(folder, 'legacy'), file, true)).toBe(3);
  task.transfer.brief = 'changed after handout';
  write(file, { F99: task });
  expect(() => prepare(batch, join(folder, 'wrong'), file)).toThrow();
  const duplicate = { ...task, main: { ...task.main, table: [['时间', '数量'], [1, 2]] },
    transfer: { ...task.transfer, table: [['时间', '数量'], ['1', ' 2 ']] } };
  for (const bad of [{}, { F99: duplicate }, { C105: task }, { '../x': task }, { F99: { ...task, transfer: task.main } }]) {
    write(file, bad);
    expect(() => exportWorksheets(file, join(folder, 'unsafe'))).toThrow();
    expect(existsSync(join(folder, 'unsafe'))).toBe(false);
  }
});
