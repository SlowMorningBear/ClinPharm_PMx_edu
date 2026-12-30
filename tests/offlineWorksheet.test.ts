import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { renderWorksheet } from '../scripts/offline_worksheet';
import { snapshot, type Worksheet } from '../web/src/utils/assignmentWork';

const markup = '</script><script>globalThis.breached = true</script><img src="a">\u2028&';
const sheet: Worksheet = {
  id: 'DEMO-01', mode: 'main', version: 4, title: '测试' + markup, format: '短文', goal: '比较两组数据',
  brief: '虚构材料\n“甲”和“乙”', table: [['组', '值'], ['甲', '0.00'], ['乙', markup]],
  prompts: ['说明' + markup, '展示计算', '列出依据', '给出结论'],
};

it('emits only worksheet fields and hash-pinned local code, with author text kept inert', () => {
  const extra = { ...sheet, reference: ['private'], answers: ['private'], toJSON: () => 'private' };
  const html = renderWorksheet(extra);
  expect(html).toBe(renderWorksheet(sheet));
  expect(html).not.toContain('private');
  expect(html).not.toMatch(/<img|<link|<script src|\.innerHTML|fetch\(|sendBeacon|localStorage|sessionStorage|indexedDB/);
  expect(html.match(/<script\b/g)).toHaveLength(2);
  expect(html).toContain("default-src 'none'; base-uri 'none'; form-action 'none'");
  for (const tag of ['script', 'style']) {
    const source = html.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>'))![1];
    const hash = createHash('sha256').update(source).digest('base64');
    expect(html).toContain(tag + "-src 'sha256-" + hash + "'");
  }
  expect(() => renderWorksheet({ ...sheet, prompts: ['missing'] })).toThrow();
  expect(() => renderWorksheet({ ...sheet, table: [[extra as unknown as string]] })).toThrow();
});

// Exercise the exact embedded script without a browser dependency. The stubs
// expose only text nodes, form events and the local download boundary.
function openSheet(source: Worksheet) {
  const html = renderWorksheet(source);
  const handlers: Record<string, (event: { preventDefault(): void }) => void> = {};
  const downloads: Blob[] = [];
  const link = { download: '', click() {} };
  let focused = '';
  const nodes = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => [id, {
    value: '', textContent: '', readOnly: false, disabled: false,
    focus() { focused = id; }, setAttribute() {}, removeAttribute() {}, insertRow: () => ({ append() {} }),
    addEventListener(name: string, handler: typeof handlers[string]) { handlers[name] = handler; },
  }]));
  nodes.data.textContent = html.match(/<script type="application\/json" id="data">([^<]*)<\/script>/)![1];
  const context = {
    document: { getElementById: (id: string) => nodes[id], createElement: (tag: string) => tag === 'a' ? link : {} },
    Blob, URL: { createObjectURL(blob: Blob) { downloads.push(blob); return 'blob:local'; } }, setTimeout() {},
  };
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1], context, { timeout: 1000 });
  return { nodes, downloads, link, submit() { handlers.submit({ preventDefault() {} }); return focused; } };
}

it.each(['main', 'transfer'] as const)('validates and downloads exactly one %s work snapshot', async mode => {
  const source = { ...sheet, mode };
  const { nodes, downloads, link, submit } = openSheet(source);
  expect(nodes.title.textContent).toBe(sheet.title);
  expect(submit()).toBe('answer0');
  const answers = [' 0 ', '分两行\n回答', '  证据  ', markup];
  answers.forEach((answer, i) => { nodes['answer' + i].value = answer; });
  for (const value of ['', '6', '1 ']) {
    nodes.confidence.value = value;
    expect(submit()).toBe('confidence');
  }
  nodes.confidence.value = '5';
  nodes.answer2.value = '\t\n ';
  expect(submit()).toBe('answer2');
  expect(downloads).toHaveLength(0);
  nodes.answer2.value = answers[2];
  submit();
  const result = JSON.parse(await downloads[0].text());
  expect(result).toStrictEqual({ ...snapshot(source, answers, '5'), submittedAt: result.submittedAt });
  expect(new Date(result.submittedAt).toISOString()).toBe(result.submittedAt);
  expect(link.download).toBe('DEMO-01-' + mode + '-v4.json');
  expect(nodes.confidence.disabled).toBe(true);
  answers.forEach((_, i) => expect(nodes['answer' + i].readOnly).toBe(true));
  nodes.answer0.value = 'changed';
  submit();
  expect(downloads[1]).toBe(downloads[0]);
});
