import { createHash } from 'node:crypto';
import { z } from 'zod';
import { dimensions, englishDimensions } from '../library/assignments/catalog';
import { labels, type OfflineLanguage } from './offline_language';

// Rebuild the public view at every level. In particular, never serialize a complete roster or material.
const four = z.array(z.string()).length(dimensions.length);
const phase = z.object({
  label: z.string(), brief: z.string(), table: z.array(z.array(z.string())),
  prompts: four, reference: four,
  works: z.array(z.object({ work: z.string().regex(/^W-[a-f0-9-]{18}$/), answers: four })),
});

const scoringClient = (english: boolean) => String.raw`
'use strict';
const en = ${english};
const get = id => document.getElementById(id);
const {packet, reviewer, title, phases, dimensions} = JSON.parse(get('data').textContent);
// Only localize the labels. The CSV columns and draft values are shared across languages.
const displayDimensions = en ? ${JSON.stringify(englishDimensions)} : dimensions;
const reviewerLabel = en ? (reviewer === '甲' ? '1' : '2') : reviewer;
const items = phases.flatMap(phase => phase.works.map(entry => ({phase, ...entry})));
const blank = work => ({work, scores: dimensions.map(() => ''), major:'', reason:''});
let rows = items.map(item => blank(item.work)), index = 0, edited = false;
const complete = row => row.scores.every(Boolean) && row.major && row.reason.trim();
const started = row => row.scores.some(Boolean) || row.major || row.reason.trim();
function status(text) {
  if (get('status').textContent !== text) get('status').textContent = text;
}
get('title').textContent = title;
get('identity').textContent = packet + (en ? ' · Reviewer ' : ' · 评阅人 ') + reviewerLabel;

function update() {
  const count = rows.filter(complete).length;
  get('progress').textContent = (en ? 'Scored ' : '已评 ') + count + ' / ' + rows.length;
  get('missing').disabled = count === rows.length;
  get('next').className = index + 1 < rows.length && count < rows.length ? 'primary' : '';
  get('csv').className = index + 1 === rows.length || count === rows.length ? 'primary' : '';
  get('exportInfo').textContent = '';
  get('clear').disabled = !started(rows[index]);
  status(complete(rows[index]) ? (en ? 'Scored' : '本份已评')
    : started(rows[index]) ? (en ? 'Incomplete' : '本份待补全') : (en ? 'Unscored' : '本份未评'));
}

function node(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
const scores = ['0','1','2'], flags = ['是','否'];
function options(caption, name, values, selected) {
  const field = node('fieldset', '');
  field.append(node('legend', caption));
  for (const value of values) {
    const label = node('label', ''), input = node('input', '');
    input.type = 'radio';
    input.name = name;
    input.value = value;
    input.checked = value === selected;
    label.append(input, en && name === 'major' ? (value === '是' ? 'Yes' : 'No') : value);
    field.append(label);
  }
  return field;
}
function show(i, focus = true) {
  index = i;
  const {phase, work, answers} = items[i], row = rows[i];
  get('number').textContent = (en ? 'Submission ' + (i + 1) : '第 ' + (i + 1) + ' 份') + ' · ' + phase.label + ' · ' + work;
  get('brief').textContent = phase.brief;
  get('table').replaceChildren(...phase.table.map((cells, j) => {
    const tr = node('tr', '');
    for (const text of cells) tr.append(node(j ? 'td' : 'th', text));
    return tr;
  }));
  get('questions').replaceChildren(...displayDimensions.map((dim, j) => {
    const section = node('section', ''), answer = node('p', answers[j]);
    answer.className = 'answer';
    section.append(node('h3', dim + ' · ' + phase.prompts[j]),
      node('aside', (en ? 'Scoring guide · ' : '评阅要点　') + phase.reference[j]),
      answer, options(en ? dim + ' score' : dim + '评分', 'd' + j, scores, row.scores[j]));
    return section;
  }));
  get('major').replaceChildren(options(en ? 'Major error in the direction of the conclusion?' : '重大方向错误', 'major', flags, row.major));
  get('reason').value = row.reason;
  get('prev').disabled = i === 0;
  get('next').disabled = i + 1 === rows.length;
  update();
  if (focus) {
    get('number').focus();
    get('number').scrollIntoView();
  }
}

get('review').oninput = ({target}) => {
  const row = rows[index];
  if (target.id === 'reason') row.reason = target.value;
  else if (target.name === 'major') row.major = target.value;
  else if (/^d[0-3]$/.test(target.name)) row.scores[Number(target.name[1])] = target.value;
  else return;
  edited = true;
  update();
};
get('clear').onclick = () => {
  if (confirm(en ? 'Clear all ratings and reasoning for this submission?' : '清空本份评分和依据，恢复为未评？')) {
    rows[index] = blank(items[index].work);
    edited = true;
    show(index);
  }
};
get('prev').onclick = () => show(index - 1);
get('next').onclick = () => show(index + 1);
get('missing').onclick = () => show(rows.findIndex(row => !complete(row)));

function download(name, type, content) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], {type:type + ';charset=utf-8'}));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  if (name === 'scores.csv') {
    const left = rows.filter(row => !complete(row)).length;
    get('exportInfo').textContent = en
      ? 'Check your downloads for scores.csv.' + (left ? ' Unscored submissions left blank: ' + left + '.' : '')
      : '请确认 scores.csv 已下载。' + (left ? '其中 ' + left + ' 份未评，已保留空行。' : '');
  } else status((en ? 'Check your downloads for ' : '请确认下载已完成 · ') + name);
}
get('save').onclick = () => download(packet + '-' + reviewerLabel + '.json', 'application/json',
  JSON.stringify({formatVersion:1, packet, reviewer, index, rows}));

function exact(obj, keys) {
  return obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).length === keys.length
    && keys.every(key => Object.hasOwn(obj, key));
}
function valid(d) {
  return exact(d, ['formatVersion','packet','reviewer','index','rows'])
    && d.formatVersion === 1 && d.packet === packet && d.reviewer === reviewer
    && Number.isInteger(d.index) && d.index >= 0 && d.index < items.length
    && Array.isArray(d.rows) && d.rows.length === items.length && d.rows.every((row, i) =>
      exact(row, Object.keys(blank(''))) && row.work === items[i].work
      && Array.isArray(row.scores) && row.scores.length === dimensions.length
      && row.scores.every(s => s === '' || scores.includes(s)) && (row.major === '' || flags.includes(row.major))
      && typeof row.reason === 'string' && row.reason.length <= get('reason').maxLength);
}
get('load').onclick = () => get('file').click();
get('file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  get('load').disabled = true;
  try {
    if (file.size > 256 + items.length * (256 + 6 * get('reason').maxLength)) throw Error();
    const d = JSON.parse(await file.text());
    if (!valid(d)) throw Error();
    if (edited && !confirm(en ? 'Replace all current ratings with this draft?' : '导入草稿将替换本页全部评分，确定继续？')) return;
    rows = d.rows;
    edited = true;
    show(d.index);
    status(en ? 'Draft imported.' : '已导入草稿');
  } catch {
    status(en ? 'Draft not imported. Check the batch, reviewer, submission IDs and draft format.' : '未导入。请核对批号、评阅人、作品号和草稿格式。');
  } finally {
    get('load').disabled = false;
  }
};

function cell(value) {
  if (/^[\s\x00-\x1f]*[=+@\-＝＋＠－]/.test(value)) value = "'" + value;
  return '"' + value.replace(/"/g, '""').replace(/\r\n?|\n/g, '\r\n') + '"';
}
get('csv').onclick = () => {
  const i = rows.findIndex(row => started(row) && !complete(row));
  if (i !== -1) {
    show(i);
    const message = en
      ? 'Submission ' + (i + 1) + ' is incomplete. Enter four scores, the major error flag and your reasoning, or clear this submission.'
      : '第 ' + (i + 1) + ' 份未完成，请补齐四项分数、重大方向错误及依据，或清空本份。';
    status(message);
    return;
  }
  const table = [
    ['批号','评阅人','作品号', ...dimensions, '重大方向错误','判断依据'],
    ...rows.map(row => [packet, reviewer, row.work, ...row.scores, row.major, row.reason.trim()]),
  ];
  download('scores.csv', 'text/csv', '\uFEFF' + table.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n');
};
show(0, false);
`;

const style = `
:root{color-scheme:light dark;--bg:#f3f7f7;--panel:white;--ink:#173348;--muted:#476272;--line:#b8cbd1;--accent:#00685d;--tint:#e0f5ee}
@media(prefers-color-scheme:dark){
:root{--bg:#111b24;--panel:#192a36;--ink:#edf6fa;--muted:#b6ced9;--line:#55717e;--accent:#77e1cc;--tint:#173f40}}
*{box-sizing:border-box}
body{margin:0;color:var(--ink);background:var(--bg);font:16px/1.65 system-ui,sans-serif;overflow-wrap:anywhere;accent-color:var(--accent)}
main{max-width:960px;margin:auto;padding:clamp(12px,3vw,32px)}
.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
header,nav,footer{justify-content:space-between;margin:14px 0}
h1{font-size:22px;margin:0}
h2,h3{font-size:17px;margin:0 0 8px;scroll-margin-top:8px}
h2,#status,#progress{color:var(--accent);font-weight:650}
small,aside{font-size:15px;color:var(--muted)}
p,aside,h3{white-space:pre-wrap;margin:8px 0}
button,textarea,article,fieldset label{background:var(--panel);color:inherit;border:1px solid var(--line);border-radius:9px;padding:8px 12px;font:inherit}
article{padding:clamp(12px,2.5vw,24px)}
.scroll{overflow:auto;margin-bottom:14px}
table{border-collapse:collapse;width:100%;font-size:15px}
th,td{border:1px solid var(--line);padding:4px 10px;min-width:6em;text-align:left}
section{border-bottom:1px solid var(--line);padding:12px 0}
.answer{padding:12px;background:var(--bg);border-left:3px solid var(--accent)}
.answer:before{content:"作答　";font-weight:650;color:var(--accent)}
:lang(en).answer:before{content:"Response · "}
fieldset{border:0;padding:0;margin:12px 0;min-width:0}
legend{padding:7px 12px 7px 0;float:left;font-weight:600}
fieldset label{display:inline-flex;align-items:center;gap:6px;margin:0 6px 4px 0}
input{margin:0;width:1em;height:1em}
textarea{display:block;width:100%;resize:vertical;margin-top:6px}
button,input,fieldset label{cursor:pointer}
button:disabled{opacity:.5;cursor:default}
button:enabled:hover,fieldset label:hover,fieldset label:has(:checked){border-color:var(--accent);background:var(--tint);color:var(--accent)}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.primary:enabled{color:var(--panel);background:var(--accent)}
@media(max-width:520px){
legend{float:none}
fieldset label{min-height:44px}
footer .row{display:grid;grid-template-columns:1fr 1fr;width:100%}
#csv{grid-column:1/-1}}
`;

export function scoringPage(packet: string, reviewer: string, title: string, phases: z.input<typeof phase>[],
    lang: OfflineLanguage = 'zh'): string {
  const t = labels(lang);
  const client = scoringClient(lang === 'en');
  const visible = z.array(phase).parse(phases).filter(p => p.works.length);
  const ids = visible.flatMap(p => p.works.map(w => w.work));
  if (!/^B-[a-f0-9-]{18}$/.test(packet) || !['甲','乙'].includes(reviewer) || typeof title !== 'string'
      || !ids.length || ids.length !== new Set(ids).size) throw Error('评分册无效');
  const data = JSON.stringify({packet, reviewer, title, phases: visible, dimensions}).replace(/</g, '\\u003c');
  const hash = (s: string) => createHash('sha256').update(s).digest('base64');
  return `<!doctype html>
<html lang="${t('en', 'zh-CN')}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'sha256-${hash(client)}'; style-src 'sha256-${hash(style)}'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t('Independent assignment scoring', '作业独立评分')}</title><style>${style}</style></head>
<body><main>
<noscript>${t('Enable JavaScript or use works.txt and scores.csv.', '请启用 JavaScript 或使用随附的文本册和 CSV 表格。')}</noscript>
<h1 id="title"></h1>
<header class="row"><strong id="identity"></strong>
<div class="row"><button id="save">${t('Export draft', '导出草稿')}</button><button id="load">${t('Import draft', '导入草稿')}</button>
<input hidden id="file" type="file" accept=".json,application/json"></div></header>
<small>${t('Score independently. There is no autosave. Export your draft before leaving. Return only scores.csv.', '请独立评分。离线填写不自动保存，离开前请导出本人草稿。交回时只需 scores.csv。')}</small>
<nav class="row"><span id="progress"></span><button id="missing">${t('First incomplete', '首个未完成')}</button></nav>
<article>
<h2 tabindex="-1" id="number"></h2><div role="status" id="status"></div>
<p id="brief"></p><div class="scroll" tabindex="0" role="region" aria-label="${t('Assignment data', '题目数据')}"><table id="table"></table></div>
<small>${t('0 Missing or wrong direction · 1 Correct direction with incomplete support · 2 Reproducible with limitations explained. Leave all fields blank for unscored work.', '0 缺失或方向错误　·　1 方向正确但依据不全　·　2 可复核且说明局限。全部留空表示未评。')}</small>
<div id="review"><div id="questions"></div><div id="major"></div>
<label>${t('Reasoning', '判断依据')}<textarea id="reason" rows="3" maxlength="4000" autocomplete="off" spellcheck="false"></textarea></label></div>
<footer class="row"><button id="clear">${t('Clear submission ratings', '清空本份')}</button>
<div class="row"><button id="prev">${t('Previous', '上一份')}</button><button id="next">${t('Next', '下一份')}</button>
<button id="csv">${t('Export scores CSV', '导出评分表 CSV')}</button></div></footer>
<small role="status" id="exportInfo"></small>
</article></main>
<script type="application/json" id="data">${data}</script>
<script>${client}</script></body></html>\n`;
}
