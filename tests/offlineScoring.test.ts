import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { scoringPage } from '../scripts/offline_scoring';

const packet = 'B-0123456789abcdef01';
const markup = '</script><img src=x><script>throw Error()</script>';
const works = ['W-0123456789abcdef01', 'W-0123456789abcdef02'].map(work =>
  ({ work, answers: ['一', markup, '三', '四'] }));
const phase = { label: '首测', brief: markup, table: [[markup]], prompts: ['A','B','C','D'],
  reference: ['甲','乙','丙','丁'], works };
const html = scoringPage(packet, '甲', markup, [phase]);

it('keeps only anonymous fields in inert data and pins the local code', () => {
  const extra = { person: 'private', toJSON: () => 'private' };
  const extended = { ...phase, ...extra, works: works.map(w => ({ ...w, ...extra })) };
  expect(scoringPage(packet, '甲', markup, [extended])).toBe(html);
  expect(html).not.toMatch(/<img|\.innerHTML|fetch\(|sendBeacon|localStorage|sessionStorage|indexedDB/);
  expect(html.match(/<script\b/g)).toHaveLength(2);
  expect(html).toContain("default-src 'none'; base-uri 'none'; form-action 'none'");
  for (const tag of ['script', 'style']) {
    const source = html.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>'))![1];
    expect(html).toContain(tag + "-src 'sha256-" + createHash('sha256').update(source).digest('base64') + "'");
  }
  expect(() => scoringPage(packet, '甲', '', [phase, phase])).toThrow();
  expect(() => scoringPage(packet, '甲', '', [{ ...phase, prompts: [] }])).toThrow();
});

// Run the real file handlers with a minimal DOM, as in offlineFoundationReview.test.ts.
function openPage(approve = true) {
  const nodes = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => [id, {
    textContent: '', maxLength: 4000, replaceChildren() {}, focus() {}, scrollIntoView() {},
    onclick() {}, oninput(_event: unknown) {}, onchange(_event: unknown) {},
  }]));
  nodes.data.textContent = html.match(/<script type="application\/json" id="data">([^<]*)<\/script>/)![1];
  let blob: Blob;
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1], {
    document: { getElementById: (id: string) => nodes[id], createElement: () => ({ append() {}, click() {} }) },
    Blob, URL: { createObjectURL(b: Blob) { blob = b; return 'blob:local'; } }, setTimeout() {}, confirm: () => approve,
  }, { timeout: 1000 });
  return {
    nodes,
    input(name: string, value: string) { nodes.review.oninput({ target: { name, id: name, value } }); },
    async save() { nodes.save.onclick(); return JSON.parse(await blob.text()); },
    load(data: unknown) { return nodes.file.onchange({ target: { files: [new Blob([JSON.stringify(data)])] } }); },
    downloaded: () => blob,
  };
}

it('distinguishes blanks from zero, locates incomplete work and quotes spreadsheet cells', async () => {
  const { nodes, input, downloaded } = openPage();
  expect(nodes.brief.textContent).toBe(markup);
  for (const name of ['d0','d1','d2','d3']) input(name, '0');
  input('major', '否');
  input('reason', '　');
  nodes.next.onclick();
  nodes.csv.onclick();
  expect(downloaded()).toBeUndefined();
  expect(nodes.number.textContent).toContain(works[0].work);
  expect(nodes.status.textContent).toContain('未完成');
  input('reason', ' =1,"二"\n三');
  expect(nodes.progress.textContent).toBe('已评 1 / 2');
  nodes.missing.onclick();
  expect(nodes.number.textContent).toContain(works[1].work);
  nodes.csv.onclick();
  expect(nodes.exportInfo.textContent).toContain('1 份未评');
  const csv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await downloaded().arrayBuffer());
  expect(csv).toBe('\uFEFF"批号","评阅人","作品号","数据判断","定量推理","证据使用","决策沟通","重大方向错误","判断依据"\r\n'
    + `"${packet}","甲","${works[0].work}","0","0","0","0","否","'=1,""二""\r\n三"\r\n`
    + `"${packet}","甲","${works[1].work}","","","","","",""\r\n`);
  nodes.prev.onclick();
  nodes.clear.onclick();
  expect(nodes.progress.textContent).toBe('已评 0 / 2');
});

it('restores partial drafts atomically and only for the same reviewer, packet and ordered works', async () => {
  const page = openPage();
  page.input('reason', markup);
  page.nodes.next.onclick();
  page.input('d1', '2');
  const draft = await page.save();
  const { nodes, load, save } = openPage();
  await load(draft);
  expect(nodes.number.textContent).toContain(works[1].work);
  expect(await save()).toEqual(draft);
  for (const change of [{ reviewer: '乙' }, { packet: 'B-000000000000000000' }, { index: 2 }, { extra: true },
    { rows: [] }, { formatVersion: 2 }, ...[{ scores: ['0','1',2,''] }, { scores: ['3','','',''] },
      { work: works[1].work }, { major: false }, { reason: null }, { reason: 'x'.repeat(4001) }, { extra: true }]
      .map(bad => ({ rows: [{ ...draft.rows[0], ...bad }, draft.rows[1]] }))]) {
    await load({ ...draft, ...change });
    expect(nodes.status.textContent).toContain('未导入');
    expect(await save()).toEqual(draft);
  }
  const cancel = openPage(false);
  cancel.input('major', '是');
  const before = await cancel.save();
  await cancel.load(draft);
  expect(await cancel.save()).toEqual(before);
});
