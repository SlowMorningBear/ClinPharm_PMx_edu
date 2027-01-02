import { createHash } from 'node:crypto';
import { dimensions, englishDimensions } from '../library/assignments/catalog';
import type { Worksheet } from '../web/src/utils/assignmentWork';
import { labels, type OfflineLanguage } from './offline_language';

// Keep every authored value out of executable code. The browser reads one
// inert JSON payload and inserts its strings exclusively through textContent.
const worksheetClient = (english: boolean) => String.raw`
'use strict';
const en = ${english};
const byId = id => document.getElementById(id);
const { id, mode, version, edition, title, format, goal, brief, table, questions } = JSON.parse(byId('data').textContent);
document.title = title + ' · ClinPharm_PMx_edu';
byId('code').textContent = id + ' · v' + version + ' · ' + (mode === 'main'
  ? (en ? 'Main assignment' : '主作业') : (en ? 'Transfer task' : '迁移题'));
for (const [key, value] of Object.entries({ title, goal, format, brief })) byId(key).textContent = value;

table.forEach((cells, i) => {
  const row = byId(i ? 'rows' : 'columns').insertRow();
  for (const value of cells) {
    const cell = document.createElement(i ? 'td' : 'th');
    if (!i) cell.scope = 'col';
    cell.textContent = value;
    row.append(cell);
  }
});
const answers = questions.map(({dimension, prompt}, i) => {
  // The exported assignment keeps the original dimension identifiers.
  byId('dimension' + i).textContent = en ? ${JSON.stringify(englishDimensions)}[i] : dimension;
  byId('prompt' + i).textContent = prompt;
  return byId('answer' + i);
});
const confidence = byId('confidence');
const fields = [...answers, confidence];
const missing = field => field === confidence ? !/^[1-5]$/.test(field.value) : !field.value.trim();
let attempted = false;
let result;
function validate() {
  const invalid = fields.filter(missing);
  byId('progress').textContent = (answers.length - answers.filter(missing).length) + ' / ' + answers.length
    + (en ? ' answered' : ' 项已填写');
  if (attempted) {
    for (const field of fields) {
      field.setAttribute('aria-invalid', String(invalid.includes(field)));
      if (invalid.includes(field)) field.setAttribute('aria-describedby', 'error');
      else field.removeAttribute('aria-describedby');
    }
    byId('error').textContent = invalid.length
      ? (en ? 'Answer all four questions and select your confidence. Spaces alone do not count.' : '请填完四项回答并选择信心。回答不能只有空格。') : '';
  }
  return invalid[0];
}
byId('form').addEventListener('input', validate);
byId('form').addEventListener('submit', event => {
  event.preventDefault();
  if (!result) {
    attempted = true;
    const first = validate();
    if (first) return first.focus();
    const work = {
      id, mode, version, edition, title, format, goal, brief, table,
      confidence: Number(confidence.value), submittedAt: new Date().toISOString(),
      responses: questions.map(({dimension, prompt}, i) => ({dimension, prompt, answer: answers[i].value.trim()})),
    };
    result = new Blob([JSON.stringify(work, null, 2)], {type: 'application/json;charset=utf-8'});
    answers.forEach(field => { field.readOnly = true; });
    confidence.disabled = true;
    byId('save').textContent = en ? 'Download the same submission again' : '再次下载同一份作品';
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(result);
  link.download = id.replace(/[^a-zA-Z0-9_-]/g, '_') + '-' + mode + '-v' + version + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  byId('status').textContent = en ? 'Submission locked. Check your downloads for the JSON file before closing this page.'
    : '作品已锁定。请在浏览器下载列表中确认 JSON 文件已保存，再关闭本页。';
});
validate();
byId('save').disabled = false;
`;

const style = `
*{box-sizing:border-box}
body{margin:0;background:#f1f5f7;color:#18334b;font:16px/1.7 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;overflow-wrap:anywhere}
main{width:min(1100px,100%);margin:auto;padding:clamp(14px,4vw,48px)}
header{border-top:5px solid #0e7168;padding:18px 0}
.meta,.row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.meta{color:#125e58;font-size:14px;font-weight:650}
h1{font-size:clamp(24px,4vw,36px);line-height:1.35;margin:18px 0 10px}
h2{font-size:20px;margin:0}
p{margin:8px 0}
.grid{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,5fr);gap:20px;align-items:start}
section,form{background:white;border:1px solid #cfdae3;border-radius:16px;padding:clamp(16px,2.5vw,28px)}
.note,#progress{color:#465e70;font-size:14px}
#brief,td,th,.prompt{white-space:pre-wrap}
#brief{margin:14px 0 20px}
.table{overflow-x:auto;border:1px solid #cedbe3;border-radius:10px;margin:16px 0}
table{width:100%;border-collapse:collapse;font-size:15px;text-align:left;font-variant-numeric:tabular-nums}
th,td{padding:9px 12px;min-width:6em}
th{background:#e2f3ef;color:#125e58}
td{border-top:1px solid #dce4ec}
tr:nth-child(even){background:#f6f9fb}
label{display:block;margin:20px 0 8px}
label strong{color:#125e58}
.prompt{display:block}
textarea,select,button{display:block;width:100%;font:inherit;color:inherit;padding:10px 12px;border:1px solid #8295a4;background:#fff;border-radius:8px}
textarea{resize:vertical;min-height:100px}
textarea:read-only,select:disabled{background:#f1f5f7;color:#384c5b}
button{margin-top:16px;background:#0c605a;color:white;font-weight:bold;cursor:pointer;border:0}
button:hover{background:#09443f}
:focus-visible{outline:3px solid #1759bf;outline-offset:3px}
[aria-invalid=true]{border-color:#af2539}
#error{color:#9c1632}
#status{font-weight:bold;color:#125e58}
@media(max-width:780px){.grid{grid-template-columns:minmax(0,1fr);gap:14px}}
@media(max-width:480px){th,td{padding:8px 6px;min-width:4.5em;font-size:14px}}
`;

function hash(value: string) {
  return "'sha256-" + createHash('sha256').update(value).digest('base64') + "'";
}

export function renderWorksheet(sheet: Worksheet, edition?: string, lang: OfflineLanguage = 'zh'): string {
  const t = labels(lang);
  const client = worksheetClient(lang === 'en');
  if ((edition !== undefined || /^F[0-9]{2,3}$/.test(sheet.id)) &&
      (typeof edition !== 'string' || !/^[0-9a-f]{64}$/.test(edition))) throw new Error('缺少有效题版摘要');
  const { id, mode, version, title, format, goal, brief, table, prompts } = sheet;
  const text = (value: string) => {
    if (typeof value !== 'string') throw new TypeError('作业字段必须为字符串');
    return value;
  };
  if (!['main', 'transfer'].includes(mode) || !Number.isSafeInteger(version) || version < 1 ||
      !Array.isArray(prompts) || prompts.length !== dimensions.length) throw new TypeError('题型、版本或问题数量无效');
  if (!Array.isArray(table) || !table.length || table.some(row => !Array.isArray(row))) {
    throw new TypeError('作业数据表必须为二维数组');
  }
  // Copy only whitelisted primitives, even when the caller passes a larger source object.
  const payload = JSON.stringify({
    id: text(id), mode, version, edition, title: text(title), format: text(format), goal: text(goal), brief: text(brief),
    table: Array.from(table, row => Array.from(row, text)),
    questions: dimensions.map((dimension, i) => ({ dimension, prompt: text(prompts[i]) })),
  }).replaceAll('<', '\\u003c');

  return `<!doctype html>
<html lang="${t('en', 'zh-CN')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src ${hash(client)}; style-src ${hash(style)}">
<title>ClinPharm_PMx_edu · ${t('Offline assignment', '离线作业')}</title>
<style>${style}</style>
</head>
<body>
<main>
  <header>
    <div class="meta"><span>ClinPharm_PMx_edu · ${t('Offline assignment', '离线作业')}</span><span id="code"></span></div>
    <h1 id="title"></h1>
    <p><strong>${t('Learning objective · ', '学习目标　')}</strong><span id="goal"></span></p>
    <p class="note">${t('Omit names and personal details. Your answers stay on this page without autosave or upload. Download your work before refreshing or closing.', '请勿填写姓名或个人信息。回答仅留在本页，不会自动保存或上传。刷新或关闭前请下载作品。')}</p>
  </header>
  <noscript>${t('Enable JavaScript in your browser. You can work offline.', '请在允许 JavaScript 的浏览器中打开此文件。无需联网。')}</noscript>
  <div class="grid">
    <section aria-labelledby="material">
      <h2 id="material">${t('Reading material', '阅读材料')}</h2>
      <p id="brief"></p>
      <p class="note" id="tip">${t('Scroll sideways to see more columns, or focus the table and use the arrow keys.', '若有列未显示，可左右滑动表格，或选中表格后按左右方向键。')}</p>
      <div class="table" tabindex="0" role="region" aria-label="${t('Assignment data table', '作业数据表')}" aria-describedby="tip">
        <table aria-label="${t('Assignment data', '作业数据')}"><thead id="columns"></thead><tbody id="rows"></tbody></table>
      </div>
      <p><strong>${t('Submission format · ', '提交格式　')}</strong><span id="format"></span></p>
    </section>
    <form id="form" aria-labelledby="questions" autocomplete="off" spellcheck="false" novalidate>
      <div class="row"><h2 id="questions">${t('Your answers', '独立作答')}</h2><span id="progress"></span></div>
      ${dimensions.map((_, i) => `<label for="answer${i}"><strong>${i + 1} · <span id="dimension${i}"></span></strong>
        <span class="prompt" id="prompt${i}"></span></label>
      <textarea id="answer${i}" rows="4" required></textarea>`).join('')}
      <label for="confidence"><strong>${t('Confidence', '作答信心')}</strong>${t(' · 1 lowest, 5 highest', '　1 最低，5 最高')}</label>
      <select id="confidence" required><option value="">${t('Select a rating', '请选择')}</option>
        <option>1</option><option>2</option><option>3</option><option>4</option><option>5</option>
      </select>
      <p role="alert" id="error"></p>
      <p class="note">${t('Review your four answers. Downloading locks this submission.', '请先核对四项回答。下载时锁定本次作品。')}</p>
      <button type="submit" id="save" disabled>${t('Lock and download JSON', '锁定并下载作品 JSON')}</button>
      <p role="status" id="status"></p>
    </form>
  </div>
</main>
<script type="application/json" id="data">${payload}</script>
<script>${client}</script>
</body>
</html>`;
}
