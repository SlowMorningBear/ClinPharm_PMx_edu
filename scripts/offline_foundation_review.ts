import { createHash } from 'node:crypto';
import rules from './foundation_review_rules.json' with { type: 'json' };
import { labels, type OfflineLanguage } from './offline_language';

const reviewClient = (english: boolean) => String.raw`
'use strict';
const en = ${english};
const get = id => document.getElementById(id);
const {packetId, reviewer, items} = JSON.parse(get('data').textContent);
const textFields = ['reason', 'gap', 'suggestion'];
const blank = number => ({number, choice:'', reason:'', other:[], gap:'', suggestion:'', seen:''});
let answers = items.map(item => blank(item.number));
let index = 0;
let edited = false;
const positions = item => item.choices.map((_, i) => String(i + 1));
// Keep the original codes in drafts and CSVs in both languages.
const seenValues = ['否', '是', '未知'];
const reviewerLabel = en ? (reviewer === '甲' ? '1' : '2') : reviewer;
const missingReason = a => ${JSON.stringify(rules.missingReasons)}.includes(a.reason.trim());
function missing(a) {
  if (!a.choice) return en ? 'Choose an option or select Needs review.' : '请选择一个序号或待核。';
  if (missingReason(a)) return en ? 'Explain your choice.' : '请填写判断依据，不能只填「无」。';
  if (!a.seen) return en ? 'Indicate whether you have seen this question before.' : '请说明是否见过原题。';
  return '';
}
get('identity').textContent = (en ? 'Packet ' : '册号 ') + packetId + (en ? ' · Reviewer ' : '　评阅人 ') + reviewerLabel;
document.title = (en ? 'Foundations review · ' : '基础课独立评阅 · ') + reviewerLabel + ' · ' + packetId;

function update() {
  const count = answers.filter(a => !missing(a)).length;
  get('progress').textContent = (en ? 'Completed ' : '已完成 ') + count + ' / ' + items.length;
  get('bar').value = count / items.length;
  get('missing').disabled = count === items.length;
  get('csv').className = count === items.length ? 'primary' : '';
  get('next').className = count === items.length ? '' : 'primary';
  const hint = count === items.length
    ? (en ? 'All questions complete. Export the review CSV and send it to the organizer.' : '已填完。请导出评阅表 CSV，确认下载后交给负责人。')
    : missing(answers[index]) || (index + 1 === items.length
      ? (en ? 'Return to the first incomplete question.' : '请返回首个未完成的题目。')
      : (en ? 'Question complete. Continue to the next question.' : '本题已填完，可继续下一题。'));
  if (get('status').textContent !== hint) get('status').textContent = hint;
}

function option(name, value, caption) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = name === 'other' ? 'checkbox' : 'radio';
  input.name = name;
  input.value = value;
  const field = answers[index][name];
  input.checked = name === 'other' ? field.includes(value) : field === value;
  label.append(input, caption);
  get(name).append(label);
}

function show(i, focus = true) {
  index = i;
  const item = items[i], a = answers[i];
  get('number').textContent = item.number + (en
    ? ' · Question ' + (i + 1) + ' of ' + items.length
    : '　·　第 ' + (i + 1) + ' 题，共 ' + items.length + ' 题');
  get('prompt').textContent = item.promptZh;
  for (const name of ['choice','other','seen']) get(name).replaceChildren();
  positions(item).forEach((n, j) => {
    option('choice', n, n + '. ' + item.choices[j]);
    option('other', n, n);
  });
  option('choice', '待核', en ? 'Needs review' : '待核');
  seenValues.forEach((value, j) => option('seen', value, en ? ['No', 'Yes', 'Unknown'][j] : value));
  for (const name of textFields) get(name).value = a[name];
  get('notes').open = !!(a.other.length || a.gap || a.suggestion || a.choice === '待核');
  get('prev').disabled = !i;
  get('next').disabled = i + 1 === items.length;
  update();
  if (focus) {
    get('number').focus();
    get('number').scrollIntoView({block:'start'});
  }
}

get('review').oninput = ({target}) => {
  const a = answers[index];
  if (target.name === 'other') {
    a.other = Array.from(get('other').querySelectorAll(':checked'), input => input.value);
  } else if (textFields.includes(target.id)) a[target.id] = target.value;
  else if (target.name === 'choice' || target.name === 'seen') a[target.name] = target.value;
  else return;
  if (target.name === 'choice' && target.value === '待核') get('notes').open = true;
  edited = true;
  update();
};
get('prev').onclick = () => show(index - 1);
get('next').onclick = () => show(index + 1);
function check() {
  const i = answers.findIndex(missing);
  if (i === -1) return true;
  show(i);
  const a = answers[i];
  get('status').textContent = a.number + (en ? ' is incomplete. ' : ' 未完成。') + missing(a);
  (!a.choice ? get('choice').querySelector('input') : missingReason(a) ? get('reason') : get('seen').querySelector('input')).focus();
  return false;
}
get('missing').onclick = check;

function download(name, type, content) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], {type:type + ';charset=utf-8'}));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  get('status').textContent = en ? 'Check your downloads for ' + name + '.' : '请在下载列表确认 ' + name + ' 已保存。';
}
get('save').onclick = () => download(packetId + '-' + reviewerLabel + '.json', 'application/json',
  JSON.stringify({formatVersion:1, packetId, reviewer, index, answers}));

// Quote every cell, normalize line endings and keep spreadsheet formulas inert.
function cell(value) {
  if (/^[\s\x00-\x1f]*[=+@\-＝＋＠－]/.test(value)) value = "'" + value;
  return '"' + value.replace(/"/g, '""').replace(/\r\n?|\n/g, '\r\n') + '"';
}
get('csv').onclick = () => {
  if (!check()) return;
  const header = '册号,评阅代号,题号,所选序号或待核,判断依据,其他可能成立的序号,缺失信息或歧义,改写建议,是否见过原题';
  const rows = answers.map(a => [packetId, reviewer, a.number, a.choice, a.reason,
    a.other.join('、'), a.gap, a.suggestion, a.seen].map(cell).join(','));
  download('review.csv', 'text/csv', '\uFEFF' + [header, ...rows].join('\r\n') + '\r\n');
};

function exact(obj, keys) {
  return obj && typeof obj === 'object' && !Array.isArray(obj)
    && Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj, k));
}
function validRow(a, i) {
  const allowed = positions(items[i]);
  return exact(a, Object.keys(blank(''))) && a.number === items[i].number
    && ['', '待核', ...allowed].includes(a.choice) && ['', ...seenValues].includes(a.seen)
    && Array.isArray(a.other) && a.other.length <= allowed.length
    && new Set(a.other).size === a.other.length && a.other.every(n => allowed.includes(n))
    && textFields.every(k => typeof a[k] === 'string' && a[k].length <= get(k).maxLength);
}
function valid(d) {
  return exact(d, ['formatVersion','packetId','reviewer','index','answers'])
    && d.formatVersion === 1 && d.packetId === packetId && d.reviewer === reviewer
    && Number.isInteger(d.index) && d.index >= 0 && d.index < items.length
    && Array.isArray(d.answers) && d.answers.length === items.length && d.answers.every(validRow);
}
get('load').onclick = () => get('file').click();
get('file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  get('load').disabled = true;
  try {
    if (file.size > 4 * 1024 * 1024) throw Error();
    const draft = JSON.parse(await file.text());
    if (!valid(draft)) throw Error();
    if (edited && !confirm(en ? 'Replace all current responses with this draft?' : '导入将替换本页全部填写内容。确定继续？')) return;
    answers = draft.answers;
    edited = true;
    show(draft.index);
    get('status').textContent = (en ? 'Draft imported. ' : '已导入草稿。') + get('status').textContent;
  } catch {
    get('status').textContent = en
      ? 'Draft not imported. Check the format, packet and reviewer. Your entries have been kept.'
      : '未导入。请核对草稿格式、册号和评阅代号。当前填写已保留。';
  } finally {
    get('load').disabled = false;
  }
};
show(0, false);
`;

const style = `
:root{color-scheme:light dark;--bg:#f2f6f7;--panel:white;--ink:#173348;--muted:#476272;--line:#b8cbd1;--accent:#00685d;--tint:#e0f5ee}
@media(prefers-color-scheme:dark){
:root{--bg:#111b24;--panel:#192a36;--ink:#edf6fa;--muted:#b6ced9;--line:#55717e;--accent:#77e1cc;--tint:#173f40}}
*{box-sizing:border-box}
body{margin:0;color:var(--ink);background:var(--bg);font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif;overflow-wrap:anywhere;accent-color:var(--accent)}
main{max-width:1140px;margin:auto;padding:clamp(12px,3vw,36px)}
.row,.group,#seen,#other{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.row{justify-content:space-between}
header,p,fieldset,details{margin:0 0 14px}
h1{font-size:24px;margin:0}
h2,#identity,#status,summary{color:var(--accent);font-weight:650}
h2{font-size:16px;margin:0 0 8px;scroll-margin-top:16px}
small,aside{font-size:14px;color:var(--muted)}
aside{margin-top:10px}
progress{width:100%;height:10px;display:block;margin:8px 0 16px}
article,button,textarea,fieldset div>label{background:var(--panel);color:inherit;border:1px solid var(--line);border-radius:9px;padding:8px 12px;font:inherit}
article{padding:clamp(14px,2.5vw,28px);border-radius:16px}
#review{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:28px}
fieldset{padding:0;border:0;min-width:0}
legend,strong{font-weight:650;padding:0;display:block;margin-bottom:6px}
#prompt{font-size:18px;font-weight:600;white-space:pre-wrap}
fieldset div>label{display:flex;align-items:baseline;gap:8px;white-space:pre-wrap}
#choice{display:grid;gap:8px}
input{margin:0;flex:none;width:1em;height:1em}
button,summary,fieldset div>label,input{cursor:pointer}
button:disabled{opacity:.5;cursor:default}
button:enabled:hover,fieldset div>label:hover,fieldset div>label:has(:checked){border-color:var(--accent);background:var(--tint);color:var(--accent)}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
textarea{display:block;width:100%;resize:vertical;margin:6px 0 14px}
details{border-top:1px solid var(--line);padding-top:12px}
summary{margin-bottom:12px}
footer{border-top:1px solid var(--line);padding-top:14px}
button.primary:enabled{color:var(--panel);background:var(--accent);border-color:var(--accent)}
@media(max-width:800px){#review{grid-template-columns:minmax(0,1fr);gap:6px}}
`;

export function reviewPage(packetId: string, reviewer: string, items: {number: string, promptZh: string, choices: string[]}[],
    lang: OfflineLanguage = 'zh'): string {
  const t = labels(lang);
  const client = reviewClient(lang === 'en');
  if (!/^R-[a-f0-9]{16}$/.test(packetId) || !['甲', '乙'].includes(reviewer) || !items.length) throw Error('评阅题册无效');
  const visible = items.map(({number, promptZh, choices}, i) => {
    if (number !== 'Q' + String(i + 1).padStart(2, '0') || !Array.isArray(choices) || ![3, 4].includes(choices.length)
        || [promptZh, ...choices].some(text => typeof text !== 'string' || !text.trim())) throw Error('评阅题目无效');
    return {number, promptZh, choices: [...choices]};
  });
  const data = JSON.stringify({packetId, reviewer, items: visible}).replace(/</g, '\\u003c');
  const hash = (s: string) => createHash('sha256').update(s).digest('base64');
  return `<!doctype html>
<html lang="${t('en', 'zh-CN')}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'sha256-${hash(client)}'; style-src 'sha256-${hash(style)}'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t('Foundations review', '基础课独立评阅')}</title><style>${style}</style></head>
<body><main>
<noscript>${t('Enable JavaScript or use questions.md and review.csv.', '请启用 JavaScript，或使用随附的题册和 CSV 表格。')}</noscript>
<header>
<div class="row"><h1>${t('Foundations · Independent review', '定量药理基础课 · 独立评阅')}</h1><span id="identity"></span></div>
<aside>${t('Work independently without consulting the course or other reviewers. If information is missing, several options fit or none fits, select Needs review and explain why.', '请独立评阅，不查阅原课或与他人讨论。信息不足、多项成立或无合适选项时，选「待核」并说明。')}</aside>
<aside class="row"><span>${t('There is no autosave. Export a draft before refreshing or closing this page.', '离线填写，不自动保存。刷新或离开前请先导出草稿。')}</span>
<div class="group"><button id="save">${t('Export draft', '导出草稿')}</button><button id="load">${t('Import draft', '导入草稿')}</button><input hidden id="file" type="file" accept=".json,application/json"></div></aside>
</header>
<div class="row"><label for="bar" id="progress"></label><button id="missing">${t('First incomplete', '首个未完成')}</button></div>
<progress id="bar" max="1" value="0"></progress>
<article>
<div id="review">
<section><h2 id="number" aria-describedby="prompt" tabindex="-1"></h2><p id="prompt"></p>
<fieldset><legend>${t('Your choice', '你的判断')}</legend><div id="choice"></div></fieldset></section>
<section>
<label><strong>${t('Reasoning', '判断依据')}</strong><textarea spellcheck="false" id="reason" rows="4" maxlength="4000" autocomplete="off" placeholder="${t('Which details support your choice?', '哪些题干信息支持你的判断？')}"></textarea></label>
<fieldset><legend>${t('Have you seen this question before?', '是否见过原题')}</legend><div id="seen"></div></fieldset>
<details id="notes"><summary>${t('Additional notes (optional)', '补充说明（选填）')}</summary>
<fieldset><legend>${t('Other plausible options (select all that apply)', '其他可能成立的序号（可多选）')}</legend><div id="other"></div></fieldset>
<label>${t('Missing information or ambiguity', '缺失信息或歧义')}<textarea spellcheck="false" id="gap" rows="2" maxlength="4000" autocomplete="off"></textarea></label>
<label>${t('Suggested wording', '改写建议')}<textarea spellcheck="false" id="suggestion" rows="2" maxlength="4000" autocomplete="off"></textarea></label>
</details></section>
</div>
<footer><p role="status" id="status"></p><div class="row"><div class="group"><button id="prev">${t('Previous question', '上一题')}</button><button id="next">${t('Next question', '下一题')}</button></div>
<button id="csv">${t('Export review CSV', '导出评阅表 CSV')}</button></div></footer>
</article>
<aside>${t('Return only review.csv to the organizer. Keep your draft for your own use.', '完成后只需将导出的 review.csv 交给负责人。草稿仅供本人续填。')}</aside>
</main>
<script type="application/json" id="data">${data}</script>
<script>${client}</script></body></html>\n`;
}
