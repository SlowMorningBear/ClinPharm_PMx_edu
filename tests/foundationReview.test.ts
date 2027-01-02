import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { CaseModule } from '../library/schema/schemas';
import { projectEnglish } from '../library/englishContent';
import { questionRevision, visibleOptionLabel } from '../web/src/utils/assessment';

interface Key {
  formatVersion: number;
  seed: string;
  reviewStatus: string;
  packetId: string;
  sourceSha256: string;
  questions: Array<{
    number: string;
    caseId: string;
    issueId: string | null;
    revision: number;
    choices: Array<{ position: number; optionId: string; verdict: string; correct: boolean }>;
  }>;
}

const root = mkdtempSync(join(tmpdir(), 'pmx-review-test-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const seed = '负责人专用-2026-test';
const run = (name: string, value = seed, lang = 'zh') => spawnSync(process.execPath, [
  '--import', 'tsx', 'scripts/foundation_review.ts', '--out', join(root, name), '--seed', value,
  ...(lang ? ['--lang', lang] : []),
], { encoding: 'utf8', timeout: 15000 });
const read = (name: string, file: string) => readFileSync(join(root, name, file), 'utf8');
const loadKey = (name: string): Key => JSON.parse(read(name, 'owner/key.json'));
const cases: CaseModule[] = readdirSync('library/cases').filter(file => /^C(10[5-9]|11[012])-.*\.json$/.test(file))
  .map(file => JSON.parse(readFileSync(join('library/cases', file), 'utf8')));
const decisions = (lessons: CaseModule[]) => lessons.flatMap(c => [
  { caseId: c.id, issueId: null, decision: c.act2Decision },
  ...c.programDossier.lifecycleIssues.map(i => ({ caseId: c.id, issueId: i.issueId, decision: i.miniDecision })),
]);
const source = decisions(cases);

beforeAll(() => {
  const result = run('batch');
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain('尚未开展独立盲审');
  expect(result.stdout).not.toContain(seed);
}, 20000);

it.each(['batch', 'english'])('round-trips 40 questions and 128 option IDs to the original verdicts (%s)', name => {
  const english = name === 'english';
  if (english) {
    const result = run(name, seed, '');
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('Independent review is pending');
    expect(loadKey(name).questions).toEqual(loadKey('batch').questions);
    expect(loadKey(name).packetId).not.toBe(loadKey('batch').packetId);
  }
  const key = loadKey(name);
  const questions = english ? decisions(cases.map(c => projectEnglish(c,
    JSON.parse(readFileSync(join('library/english/cases', c.id + '.json'), 'utf8')).strings))) : source;
  expect(key).toMatchObject({ seed, formatVersion: 2, reviewStatus: 'pending' });
  expect(key.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
  const pages = read(name, 'reviewer-1/questions.md').split('\n\n## ').slice(1);
  if (english) {
    expect(pages.join('')).not.toMatch(/\p{Script=Han}/u);
    for (const reviewer of [1, 2]) {
      const form = read(name, 'reviewer-' + reviewer + '/review.html');
      expect(form).toContain('<html lang="en">');
      expect(form).not.toMatch(/OPT_|OPTIMAL|HIGH_RISK|verdict|rationaleZh/);
      expect(form).not.toContain(seed);
    }
  }
  expect(pages).toHaveLength(40);
  expect(key.questions).toHaveLength(40);
  expect(key.questions.filter(q => q.issueId === null)).toHaveLength(8);
  expect(key.questions.flatMap(q => q.choices)).toHaveLength(128);
  const matched = new Set<number>();
  key.questions.forEach((q, index) => {
    const original = questions.findIndex(row => row.caseId === q.caseId && row.issueId === q.issueId);
    expect(original).toBeGreaterThanOrEqual(0);
    matched.add(original);
    const { decision } = questions[original];
    expect(q.revision).toBe(questionRevision(q.caseId, q.issueId ?? 'main'));
    expect(q.number).toBe('Q' + String(index + 1).padStart(2, '0'));
    expect(q.choices.map(c => c.optionId).sort()).toEqual(decision.options.map(o => o.id).sort());
    expect(q.choices.filter(c => c.correct)).toHaveLength(1);
    // The entire page must be reconstructible from pre-submission text and anonymous numbers.
    const choices = q.choices.map((choice, i) => {
      const option = decision.options.find(o => o.id === choice.optionId)!;
      expect(choice.position).toBe(i + 1);
      expect(choice.verdict).toBe(option.verdict);
      expect(choice.correct).toBe(option.verdict === 'OPTIMAL');
      const summary = 'summaryZh' in option ? (english ? ' ' : '　') + option.summaryZh : '';
      return (i + 1) + '. ' + visibleOptionLabel(option.label) + summary;
    });
    expect(pages[index].trimEnd()).toBe([q.number, decision.promptZh, choices.join('\n')].join('\n\n'));
  });
  expect(matched.size).toBe(source.length);
}, 20000);

it('separates the owner key from two blank response sheets with the same booklet', () => {
  const key = loadKey('batch');
  expect(readdirSync(join(root, 'batch')).sort()).toEqual(['owner', 'reviewer-1', 'reviewer-2']);
  const booklet = read('batch', 'reviewer-1/questions.md');
  expect(booklet).toContain(key.packetId);
  expect(booklet).toContain('待核');
  for (const [folder, code] of [['reviewer-1', '甲'], ['reviewer-2', '乙']]) {
    expect(readdirSync(join(root, 'batch', folder)).sort()).toEqual(['questions.md', 'review.csv', 'review.html']);
    expect(read('batch', folder + '/questions.md')).toBe(booklet);
    const form = read('batch', folder + '/review.csv');
    const [header, ...rows] = form.trim().split('\r\n');
    expect(header).toContain('是否见过原题');
    expect(rows.map(row => row.split(','))).toEqual(
      key.questions.map(q => [key.packetId, code, q.number, '', '', '', '', '', ''])
    );
    const page = read('batch', folder + '/review.html');
    expect(page).toContain(key.packetId);
    expect(page).toContain('"reviewer":"' + code + '"');
    const material = booklet + form + page;
    expect(material).not.toMatch(/OPT_|OPTIMAL|HIGH_RISK|verdict|rationaleZh|C1(?:0[5-9]|1[012])\b|正确答案|最优解/);
    for (const secret of [seed, key.sourceSha256]) expect(material).not.toContain(secret);
    for (const { decision } of source) {
      for (const o of decision.options) {
        const feedback = 'rationaleZh' in o ? [o.rationaleZh]
          : [o.regulatoryRiskZh, o.scientificCritiqueZh, o.crossFunctionalImpactZh];
        for (const text of feedback) expect(material).not.toContain(text);
      }
    }
  }
});

it('replays the same seed byte for byte and changes both permutations with a new seed', () => {
  for (const [folder, value] of [['same', seed], ['other', seed + '-2']]) {
    const result = run(folder, value);
    expect(result.status, result.stderr).toBe(0);
  }
  for (const file of ['owner/key.json', 'reviewer-1/questions.md', 'reviewer-1/review.csv',
    'reviewer-2/questions.md', 'reviewer-2/review.csv', 'reviewer-1/review.html', 'reviewer-2/review.html']) {
    expect(read('same', file)).toBe(read('batch', file));
  }
  const a = loadKey('batch'), b = loadKey('other');
  expect(a.sourceSha256).toBe(b.sourceSha256);
  expect(a.packetId).not.toBe(b.packetId);
  const identity = (q: Key['questions'][number]) => q.caseId + '/' + q.issueId;
  const order = (q: Key['questions'][number]) => q.choices.map(c => c.optionId).join(',');
  expect(a.questions.map(identity)).not.toEqual(b.questions.map(identity));
  const other = new Map(b.questions.map(q => [identity(q), order(q)]));
  expect(a.questions.some(q => other.get(identity(q)) !== order(q))).toBe(true);
}, 35000);

it('rejects an existing destination without changing even a partially completed response', () => {
  const file = 'reviewer-1/review.csv';
  const saved = '保留此前的独立评阅记录';
  mkdirSync(join(root, 'existing', 'reviewer-1'), { recursive: true });
  writeFileSync(join(root, 'existing', file), saved);
  const result = run('existing', seed + '-3');
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('拒绝覆盖');
  expect(read('existing', file)).toBe(saved);
  expect(readdirSync(join(root, 'existing'))).toEqual(['reviewer-1']);
}, 20000);
