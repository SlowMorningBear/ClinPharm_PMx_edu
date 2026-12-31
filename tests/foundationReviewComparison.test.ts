import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';

const root = mkdtempSync(join(tmpdir(), 'pmx-compare-'));
const empty = join(root, 'empty');
const secret = '仅供测试的私密原文';
let packet: string;
let output: string;
const sheet = (i: number) => join(packet, 'reviewer-' + i, 'review.csv');
const read = (file: string) => readFileSync(file, 'utf8');
const compare = (...args: string[]) => spawnSync('python3', [
  '-I', 'scripts/compare_foundation_reviews.py', packet, ...args,
], { encoding: 'utf8', timeout: 10000 });

// Only parse the pristine generator template, whose cells contain no quoted text.
function edit(i: number, change: (rows: string[][]) => void) {
  const [header, ...lines] = read(sheet(i)).trim().split('\r\n');
  const rows = lines.map(line => line.split(','));
  change(rows);
  const values = rows.map(row => row.map(cell => '"' + cell.replaceAll('"', '""') + '"').join(','));
  writeFileSync(sheet(i), '\uFEFF' + [header, ...values].join('\r\n') + '\r\n');
}

interface Question {
  choices: { position: number; correct: boolean }[];
}
const keyPath = () => join(packet, 'owner/key.json');
const questions = (): Question[] => JSON.parse(read(keyPath())).questions;

beforeAll(() => {
  const run = spawnSync(process.execPath, [
    '--import', 'tsx', 'scripts/foundation_review.ts', '--out', empty, '--seed', secret,
  ], { encoding: 'utf8', timeout: 15000 });
  expect(run.status, run.stderr).toBe(0);
}, 20000);
beforeEach(() => {
  packet = mkdtempSync(join(root, 'trial-'));
  cpSync(empty, packet, { recursive: true });
  output = join(packet, 'owner/comparison');
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

it('reports blank generated sheets without inventing wrong answers or a completed review', () => {
  const run = compare();
  expect(run.status, run.stderr).toBe(0);
  const summary = read(join(output, 'summary.md'));
  expect(summary).toContain('| 双方都选序号 | 0/40 | 0/0 | 0/0 | 0/0 | 0/0 |');
  expect(summary).toContain('任一人缺答或缺行 40/40');
  expect(summary).toContain('任一人未说明是否见过 40/40');
  expect(summary).toContain('不能证明评阅已独立完成');
  const rows = read(join(output, 'differences.csv')).trim().split('\r\n').slice(1);
  expect(rows).toHaveLength(40);
  expect(rows.every(row => row.includes(',缺答,缺答,不比较,不比较,不比较,'))).toBe(true);
});

it('flags whitespace and standalone 无 as missing evidence, including pending decisions', () => {
  for (const reviewer of [1, 2]) edit(reviewer, rows => {
    rows.forEach((row, i) => {
      row[3] = i === 1 ? '待核' : '1';
      row[4] = [' ', '无', '  无　'][i] ?? '无对照组，需核对。';
      row[8] = '否';
    });
  });
  const run = compare();
  expect(run.status, run.stderr).toBe(0);
  const report = read(join(output, 'summary.md'));
  for (const name of ['甲', '乙']) expect(report).toContain('| ' + name + ' | 39/40 | 1/40 | 0/40 | 0/40 | 3/40 |');
});

it('pairs by question number, isolates prior exposure and absent reasons, and never copies reviewer prose', () => {
  const qs = questions();
  for (const i of [1, 2]) {
    edit(i, rows => {
      rows.forEach((r, j) => {
        const sorted = [...qs[j].choices].sort((a, b) => Number(b.correct) - Number(a.correct));
        // Both agree away from the key on Q02, choose different non-key options on Q03,
        // and disagree with one choosing the key on Q04.
        const index = j === 1 ? 1 : j === 2 ? i : j === 3 && i === 2 ? 1 : 0;
        r[3] = String(sorted[index].position);
        r[4] = secret + ',"跨行"\n依据';
        r[8] = '否';
      });
      if (i === 1) {
        rows[4][3] = '待核';
        rows[4][5] = '1、2';
        rows[4][6] = '=1+1 ' + secret;
        rows[4][7] = secret;
        rows[5][3] = rows[5][4] = '';
        rows[6][8] = '是';
        rows.splice(9, 1);
      } else {
        rows[7][4] = '   ';
        rows[8][8] = '';
        rows.reverse();
      }
    });
  }
  const originals = [sheet(1), sheet(2), keyPath()].map(read);
  const other = join(packet, 'owner/second');
  const run = compare('--out', other);
  expect(run.status, run.stderr).toBe(0);
  const summary = read(join(other, 'summary.md'));
  const table = read(join(other, 'differences.csv'));
  expect(summary + table + run.stdout + run.stderr).not.toContain(secret);
  expect(summary).toContain('| 甲 | 37/40 | 1/40 | 2/40 | 1/40 | 0/38 | 1/39 | 1/40 |');
  expect(summary).toContain('| 乙 | 40/40 | 0/40 | 0/40 | 0/40 | 1/40 | 0/39 | 1/40 |');
  expect(summary).toContain('| 双方都选序号 | 37/40 | 35/37 | 2/37 | 2/37 | 1/37 |');
  expect(summary).toContain('| 且双方均填依据并明确未见 | 34/40 | 32/34 | 2/34 | 2/34 | 1/34 |');
  expect(summary).toContain('任一人待核 1/40');
  expect(summary).toContain('任一人缺答或缺行 2/40');
  expect(summary).toContain('任一人明确见过原题 1/40');
  expect(summary).toContain('任一人未说明是否见过 2/40');
  const rows = table.trim().split('\r\n');
  expect(rows[2]).toContain('一致,不同,不同');
  expect(rows[3]).toContain('分歧,不同,不同');
  expect(rows[4]).toContain('分歧,一致,不同');
  expect(rows[5]).toContain('甲待核、甲有补充');
  expect(rows[8]).toContain('乙缺依据');
  expect(rows[10]).toContain('甲缺行');
  expect([sheet(1), sheet(2), keyPath()].map(read)).toEqual(originals);
});

it.each([
  [0, 'R-0000000000000000', '册号'], [1, '乙', '评阅代号'], [2, 'Q41', '题号'],
  [2, 'Q02', '重复'], [3, 'OPT_A', '选项序号'], [5, '2、7', '选项序号'], [8, secret, '是否见过'],
] as const)('rejects an invalid value in column %i (%s) before writing any report', (column, bad, error) => {
  edit(1, rows => { rows[0][column] = bad; });
  const run = compare();
  expect(run.status).not.toBe(0);
  expect(run.stderr).toContain(error);
  expect(run.stderr).not.toContain(secret);
  expect(existsSync(output)).toBe(false);
});

it('rejects position 4 on a three-way micro decision', () => {
  const micro = questions().findIndex(q => q.choices.length === 3);
  edit(2, rows => { rows[micro][3] = '4'; });
  expect(compare().stderr).toContain('超出范围');
  expect(existsSync(output)).toBe(false);
});

it('cannot verify the packet of a sheet with only a header', () => {
  edit(2, rows => { rows.length = 0; });
  expect(compare().stderr).toContain('乙表没有可核对册号的题行');
  expect(existsSync(output)).toBe(false);
});

it('rejects an inconsistent scoring key', () => {
  const key = JSON.parse(read(keyPath()));
  key.questions[0].choices[0].correct = !key.questions[0].choices[0].correct;
  writeFileSync(keyPath(), JSON.stringify(key));
  expect(compare().stderr).toContain('判定无效');
  expect(existsSync(output)).toBe(false);
});

it('preserves the owner’s follow-up fields when the same path is requested twice', () => {
  expect(compare().status).toBe(0);
  const path = join(output, 'differences.csv');
  writeFileSync(path, secret);
  expect(compare().stderr).toContain('拒绝覆盖');
  expect(read(path)).toBe(secret);
});

it.each(['order', 'origin', 'version', 'source'])('rejects a plausible but shifted mapping (%s)', field => {
  const key = JSON.parse(read(keyPath()));
  const q = key.questions[0];
  if (field === 'order') [q.choices[0].position, q.choices[1].position] = [2, 1];
  if (field === 'origin') {
    const other = key.questions.slice(1).find((row: Question) => row.choices.length === q.choices.length);
    [q.caseId, other.caseId] = [other.caseId, q.caseId];
    [q.issueId, other.issueId] = [other.issueId, q.issueId];
  }
  if (field === 'version') q.revision += 1;
  if (field === 'source') key.sourceSha256 = '0'.repeat(64);
  writeFileSync(keyPath(), JSON.stringify(key));
  expect(compare('--allow-legacy').stderr).toContain('评分映射与册号不符');
  expect(existsSync(output)).toBe(false);
});

it.each(['reviewer-1/questions.md', 'reviewer-2/review.html'])('checks the distributed copy of %s', file => {
  const path = join(packet, file);
  writeFileSync(path, read(path).replace('Q01', 'Q03'));
  expect(compare().stderr).toContain('封存摘要不符');
  expect(existsSync(output)).toBe(false);
});

it('accepts original version 1 sheets only by explicit opt-in with a visible warning', () => {
  const key = JSON.parse(read(keyPath()));
  const oldId = 'R-' + key.bookletSha256.slice(0, 16);
  for (const i of [1, 2]) {
    for (const file of [sheet(i), join(packet, 'reviewer-' + i, 'questions.md')]) {
      writeFileSync(file, read(file).replaceAll(key.packetId, oldId));
    }
    rmSync(join(packet, 'reviewer-' + i, 'review.html'));
  }
  delete key.htmlSha256;
  delete key.bookletSha256;
  writeFileSync(keyPath(), JSON.stringify({ ...key, formatVersion: 1, packetId: oldId }));
  expect(compare().stderr).toContain('--allow-legacy');
  expect(existsSync(output)).toBe(false);
  expect(compare('--allow-legacy').status).toBe(0);
  expect(read(join(output, 'summary.md'))).toContain('无法用册号验证评分映射');
});

function followUp() {
  for (const i of [1, 2]) edit(i, rows => {
    const qs = questions();
    rows.forEach((row, n) => {
      row[3] = String(qs[n].choices.find(c => c.correct)!.position);
      row[4] = secret;
      row[8] = '否';
    });
    if (i === 1) {
      rows[0][3] = '待核';
      rows[1][8] = '是';
      rows[2][4] = '无';
    }
  });
  expect(compare().status).toBe(0);
  const file = join(packet, 'follow-up.csv');
  const [header, ...rows] = read(join(output, 'differences.csv')).trim().split('\r\n');
  rows[0] = rows[0].slice(0, -4) + ',证据,"结论,含逗号\n' + secret + '",保留原题,v1';
  const save = () => writeFileSync(file, [header, ...rows].join('\r\n') + '\r\n');
  const after = join(packet, 'owner/after');
  return { rows, file, save, after, rerun: () => compare('--follow-up', file, '--out', after) };
}

it('tracks complete follow-up separately without copying private evidence or changing original totals', () => {
  const { rows, file, save, after, rerun } = followUp();
  rows.reverse();
  save();
  const original = read(file);
  const run = rerun();
  expect(run.status, run.stderr).toBe(0);
  const summary = read(join(after, 'summary.md'));
  expect(summary).toContain('有复核事项 3/40，其中已登记四栏 1/3。全册已登记 1/40');
  expect(summary).toContain('尚待登记的标记题　Q02、Q03\n');
  expect(summary).toContain('双方都选序号 | 39/40');
  expect(summary).toContain('且双方均填依据并明确未见 | 37/40');
  expect(summary + read(join(after, 'differences.csv')) + run.stderr + run.stdout).not.toContain(secret);
  expect(read(file)).toBe(original);
});

it.each(['duplicate', 'missing', 'original', 'partial', 'reason', 'stamp'])('rejects invalid follow-up before writing (%s)', kind => {
  const { rows, save, after, rerun } = followUp();
  if (kind === 'duplicate') rows.push(rows[1]);
  if (kind === 'missing') rows.pop();
  if (kind === 'original') rows[0] = rows[0].replace(',待核,', ',1,');
  if (kind === 'partial') rows[0] = rows[0].replace('保留原题', '　');
  if (kind === 'reason') writeFileSync(sheet(1), read(sheet(1)).replace(secret, secret + '补充'));
  if (kind === 'stamp') rows[3] = rows[3].replace('S-', 'X-');
  save();
  const run = rerun();
  expect(run.status).not.toBe(0);
  expect(run.stderr).toContain('复核表');
  expect(run.stderr).not.toContain(secret);
  expect(existsSync(after)).toBe(false);
});
