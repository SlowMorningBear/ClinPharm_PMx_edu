import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { reviewPage } from '../scripts/offline_foundation_review';

const packet = 'R-0123456789abcdef';
const markup = '</script><img src=x><script>throw Error()</script>';
const items = [
  { number: 'Q01', promptZh: markup, choices: ['一', markup, '三'] },
  { number: 'Q02', promptZh: '问题', choices: ['一', '二', '三', '四'] },
];
const html = reviewPage(packet, '甲', items);
it('pins local code and strips all but visible fields', () => {
  expect(reviewPage(packet, '甲', items.map(item => ({ ...item, verdict: 'hidden', toJSON: () => 'hidden' })))).toBe(html);
  expect(html).not.toMatch(/<img|\.innerHTML|fetch\(|sendBeacon|localStorage|sessionStorage|indexedDB/);
  expect(html.match(/<script\b/g)).toHaveLength(2);
  expect(html).toContain("default-src 'none'; base-uri 'none'; form-action 'none'");
  for (const tag of ['script', 'style']) {
    const source = html.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>'))![1];
    expect(html).toContain(tag + "-src 'sha256-" + createHash('sha256').update(source).digest('base64') + "'");
  }
  expect(() => reviewPage(packet, '甲', [{ ...items[0], choices: [1, 2, {}] as unknown as string[] }])).toThrow();
});

// Run the embedded client with only the DOM operations used at the file boundary.
function openPage() {
  const nodes = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => [id, {
    textContent: '', maxLength: 4000, append() {}, replaceChildren() {}, focus() {}, scrollIntoView() {},
    querySelector: () => ({ focus() {} }), querySelectorAll: () => [{ value: '1' }, { value: '3' }],
    onclick() {}, oninput(_event: unknown) {}, onchange(_event: unknown) {},
  }]));
  nodes.data.textContent = html.match(/<script type="application\/json" id="data">([^<]*)<\/script>/)![1];
  let blob: Blob;
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1], {
    document: { getElementById: (id: string) => nodes[id], createElement: () => ({ append() {}, click() {} }) },
    Blob, URL: { createObjectURL(b: Blob) { blob = b; return 'blob:local'; } }, setTimeout() {}, confirm: () => true,
  }, { timeout: 1000 });
  return {
    nodes,
    input(name: string, value: string) { nodes.review.oninput({ target: { name, id: name, value } }); },
    async save() { nodes.save.onclick(); return JSON.parse(await blob.text()); },
    load(data: unknown) { return nodes.file.onchange({ target: { files: [new Blob([JSON.stringify(data)])] } }); },
    downloaded: () => blob,
  };
}

it('validates before exporting BOM-prefixed CSV in booklet order', async () => {
  const { nodes, input, downloaded } = openPage();
  expect(nodes.prompt.textContent).toBe(markup);
  input('choice', '待核');
  input('reason', '  ');
  input('seen', '未知');
  nodes.next.onclick();
  input('choice', '4');
  input('reason', ' =1+2');
  input('seen', '否');
  nodes.csv.onclick();
  expect(downloaded()).toBeUndefined();
  expect(nodes.status.textContent).toContain('Q01 未完成');
  input('reason', '理由,"一"\n二');
  input('other', '3');
  input('gap', '缺失');
  input('suggestion', '补充');
  nodes.csv.onclick();
  const csv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await downloaded().arrayBuffer());
  expect(csv).toBe('\uFEFF册号,评阅代号,题号,所选序号或待核,判断依据,其他可能成立的序号,缺失信息或歧义,改写建议,是否见过原题\r\n'
    + `"${packet}","甲","Q01","待核","理由,""一""\r\n二","1、3","缺失","补充","未知"\r\n`
    + `"${packet}","甲","Q02","4","' =1+2","","","","否"\r\n`);
});

it.each(['1', '待核'])('requires evidence for %s even in saved drafts', async choice => {
  const { nodes, input, save, load, downloaded } = openPage();
  let focusCount = 0;
  nodes.reason.focus = () => { focusCount++; };
  input('choice', choice);
  input('seen', '否');
  for (const reason of [' ', '无', '  无　']) {
    input('reason', reason);
    await load(await save());
    expect(nodes.progress.textContent).toBe('已完成 0 / 2');
    nodes.csv.onclick();
    expect(nodes.status.textContent).toContain('Q01 未完成');
    expect(downloaded().type).toContain('json');
  }
  expect(focusCount).toBe(3);
  input('reason', '无对照组，需核对。');
  expect(nodes.progress.textContent).toBe('已完成 1 / 2');
});

it('resumes only complete, strictly scoped draft structures and rejects bad rows atomically', async () => {
  const page = openPage();
  page.input('reason', markup);
  page.nodes.next.onclick();
  const draft = await page.save();
  const { nodes, load, save } = openPage();
  await load(draft);
  expect(nodes.prompt.textContent).toBe('问题');
  expect(await save()).toEqual(draft);
  for (const change of [{ reviewer: '乙' }, { packetId: 'R-0000000000000000' }, { index: 2 }, { extra: true },
    { answers: [] }, { formatVersion: 2 }, ...[{ choice: '4' }, { number: 'Q02' }, { seen: false }, { other: ['4'] },
      { reason: null }, { gap: 'x'.repeat(4001) }, { extra: true }].map(bad => ({
      answers: [{ ...draft.answers[0], ...bad }, draft.answers[1]],
    }))]) {
    await load({ ...draft, ...change });
    expect(nodes.status.textContent).toContain('未导入');
    expect(await save()).toEqual(draft);
  }
});
