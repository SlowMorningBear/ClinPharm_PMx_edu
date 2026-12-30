import { exportDraft, MAX_DRAFT_BYTES, readDraft, type DraftAnswers } from '@web/utils/worksheetDraft';
import React, { useEffect, useRef, useState } from 'react';
import { assignmentCatalog, dimensions, goals, type AssignmentId } from '@library/assignments/catalog';
import { assignments } from '@library/assignments/tasks';
import { displayTable, modes, observationsCsv, submitWork, type Mode } from '@web/utils/assignmentWork';

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const quiet = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-pharma-800 hover:bg-pharma-50';
const primary = 'rounded-lg bg-pharma-800 px-4 py-2 text-sm font-semibold text-white hover:bg-pharma-900';
const empty = () => dimensions.map(() => '');

function DraftControls({ id, mode, answers, confidence, restore }: DraftAnswers & {
  id: AssignmentId; mode: Mode; restore: (data: DraftAnswers) => void;
}) {
  const [message, setMessage] = useState('');
  const [incoming, setIncoming] = useState<DraftAnswers | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const ticket = useRef(0);
  const assignment = assignments[id];
  const started = !!confidence || answers.some(s => s.trim());
  function save() {
    const text = exportDraft(id, mode, assignment, { answers, confidence });
    if (!text) return setMessage('草稿超过 2 MB，请先自行复制保留。');
    try {
      download(id + '-' + mode + '-v' + assignment.version + '.draft.json', text, 'application/json');
      setMessage('请确认草稿已下载。交作业时，请另行提交并下载作品。');
    } catch {
      setMessage('无法下载草稿，请先复制保留回答。');
    }
  }
  async function load(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const request = ++ticket.current;
    setIncoming(null);
    setMessage('');
    if (file.size > MAX_DRAFT_BYTES) return setMessage('文件超过 2 MB，未导入。');
    try {
      const parsed = readDraft(id, mode, assignment, await file.text());
      if (request !== ticket.current) return;
      if (parsed) setIncoming(parsed);
      else setMessage('草稿不匹配，请核对案例、题型和题版。当前回答未变。');
    } catch {
      if (request === ticket.current) setMessage('无法读取草稿。当前回答未变。');
    }
  }
  return <details className="text-sm">
    <summary className="cursor-pointer py-2 font-semibold text-blue-800">保存或恢复草稿</summary>
    <div className="space-y-2 rounded-xl bg-slate-50 p-3">
      <p>仅在本机读写当前{modes[mode]}，草稿不能交作业。</p>
      <div className="flex flex-wrap gap-2">
        {started && <button type="button" className={quiet} onClick={save}>下载草稿</button>}
        <button type="button" className={quiet} onClick={() => picker.current?.click()}>选择草稿</button>
        <input ref={picker} type="file" accept=".json,application/json" hidden onChange={load} />
      </div>
      <div aria-live="polite">{message}{incoming &&
        <p>草稿已填 {incoming.answers.filter(s => s.trim()).length} / 4 项。{started && '恢复会替换本题当前回答和信心。'}</p>}
      </div>
      {incoming && <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={() => {
          restore(incoming);
          setIncoming(null);
          setMessage('已恢复草稿，可继续作答。');
        }}>确认恢复</button>
        <button type="button" className={quiet} onClick={() => setIncoming(null)}>取消恢复</button>
      </div>}
    </div>
  </details>;
}

function Worksheet({ id, mode, active }: { id: AssignmentId; mode: Mode; active: boolean }) {
  const assignment = assignments[id];
  const problem = assignment[mode];
  const table = displayTable(id, mode, assignment);
  const key = id + '-' + mode + '-v' + assignment.version;
  const [answers, setAnswers] = useState(empty);
  const [confidence, setConfidence] = useState('');
  const [work, setWork] = useState<ReturnType<typeof submitWork>>(null);
  const [review, setReview] = useState(false);
  const [ratings, setRatings] = useState(empty);
  const [rejections, setRejections] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const firstAnswer = useRef<HTMLTextAreaElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const downloadButton = useRef<HTMLButtonElement>(null);
  const wasLocked = useRef(false);
  const missing = rejections ? [...answers, confidence].findIndex(value => !value.trim()) : -1;
  const invalid = missing >= 0;
  const error = <p id={key + '-error'} className="mt-1 text-sm font-medium text-red-800">
    {missing === answers.length ? '请选择作答信心。' : '请填写这一项，不能只写空格。'}
  </p>;
  const scored = ratings.every(Boolean);

  // Focus after descriptions are attached. A simultaneous alert would announce the error twice.
  useEffect(() => {
    if (!rejections) return;
    const frame = requestAnimationFrame(() => {
      const field = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [rejections]);

  // The submit and clear buttons disappear. Focus their replacements after React
  // commits the lock state, without moving focus when a worksheet first mounts.
  useEffect(() => {
    if (work) downloadButton.current?.focus();
    else if (wasLocked.current) firstAnswer.current?.focus();
    wasLocked.current = !!work;
  }, [work]);
  useEffect(() => {
    if (!active) setConfirmReset(false);
  }, [active]);
  function cancelReset() {
    setConfirmReset(false);
    resetButton.current?.focus();
  }

  return (
    <div id={key} className="space-y-4">
      <p>{problem.brief}</p>
      <div className="overflow-x-auto rounded-lg border border-slate-200" tabIndex={0} role="region" aria-label="作业输入数据">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{id} {modes[mode]} · v{assignment.version}</caption>
          <thead className="bg-slate-100"><tr>{table[0].map(cell =>
            <th key={cell} scope="col" className="px-3 py-2">{cell}</th>)}</tr></thead>
          <tbody>{table.slice(1).map((row, i) => <tr key={i} className="border-t border-slate-100">
            {row.map((cell, j) => <td key={j} className="px-3 py-2 tabular-nums">{cell}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
      <button className={quiet} onClick={() => download(key + '.csv', observationsCsv(table), 'text/csv')}>下载原始表格 CSV</button>
      <form ref={form} aria-label={modes[mode] + '回答'} className="space-y-4" noValidate onSubmit={event => {
        event.preventDefault();
        if (work) return;
        const snapshot = submitWork(id, mode, assignment, answers, confidence);
        setRejections(n => snapshot ? 0 : n + 1);
        if (snapshot) setWork(snapshot);
      }}>
        {dimensions.map((dimension, i) => (
          <div key={dimension}>
            <label htmlFor={key + '-a' + i}><strong>{i + 1} · {dimension}</strong>　{problem.prompts[i]}</label>
            <textarea ref={i === 0 ? firstAnswer : undefined} id={key + '-a' + i} required rows={3} readOnly={!!work} value={answers[i]}
              aria-invalid={invalid && !answers[i].trim()}
              aria-describedby={missing === i ? key + '-error' : undefined}
              onChange={e => {
                const value = e.target.value;
                setAnswers(prev => prev.map((v, n) => n === i ? value : v));
              }} className="mt-1 block w-full rounded-lg border border-slate-300 p-2 read-only:bg-slate-50 aria-invalid:border-red-700" />
            {missing === i && error}
          </div>
        ))}
        <label className="flex flex-wrap items-center gap-2">作答信心（1 最低，5 最高）
          <select required disabled={!!work} value={confidence} aria-invalid={invalid && !confidence}
            aria-describedby={missing === answers.length ? key + '-error' : undefined}
            onChange={e => setConfidence(e.target.value)} className={quiet}>
            <option value="">请选择</option>
            {[1, 2, 3, 4, 5].map(n => <option key={n}>{n}</option>)}
          </select>
        </label>
        {missing === answers.length && error}
        {!work && <button type="submit" className={primary}>在本页提交并锁定</button>}
      </form>
      {!work && active && <DraftControls id={id} mode={mode} answers={answers} confidence={confidence}
        restore={next => {
          setRejections(0);
          setAnswers(next.answers);
          setConfidence(next.confidence);
          const i = next.answers.findIndex(value => !value.trim());
          const target = form.current?.querySelectorAll<HTMLElement>('textarea,select')[i < 0 ? dimensions.length : i];
          target?.focus();
        }} />}
      {work && <>
        <p id={key + '-locked'} role="status">{modes[mode]}已在本页锁定。请先下载作品，文件不含参考答案和自评分。</p>
        <div className="flex flex-wrap gap-2">
          <button ref={downloadButton} className={primary} aria-describedby={key + '-locked'}
            onClick={() => download(key + '.json', JSON.stringify(work, null, 2), 'application/json')}>下载作品 JSON</button>
          <button className={quiet} aria-expanded={review} aria-controls={review ? key + '-review' : undefined} onClick={() => setReview(!review)}>
            {review ? '收起参考答案与自评' : '查看参考答案与自评'}
          </button>
          <button ref={resetButton} className={quiet} aria-expanded={confirmReset}
            aria-controls={confirmReset ? key + '-confirm' : undefined} onClick={() => setConfirmReset(true)}>重做本题</button>
        </div>
        {confirmReset && <div id={key + '-confirm'} role="group" aria-labelledby={key + '-warning'}
          className="flex flex-wrap items-center gap-2" onKeyDown={event => {
            if (event.key === 'Escape') cancelReset();
          }}>
          <span id={key + '-warning'}>将清除{modes[mode]}的回答及自评。</span>
          <button autoFocus className={quiet} onClick={cancelReset}>取消</button>
          <button className={quiet} onClick={() => {
            setAnswers(empty()); setConfidence(''); setWork(null); setReview(false); setRatings(empty()); setConfirmReset(false);
          }}>确认清除</button>
        </div>}
        {review && <section id={key + '-review'} aria-label="参考答案与自评" className="space-y-3 rounded-xl bg-pharma-50 p-4">
          <h3 className="font-bold">参考答案与自评</h3>
          <p>每项 0 分表示缺失或方向错误，1 分表示方向正确但依据不全，2 分表示证据可核对且交代了限制。反例和信息不足分别在证据与沟通项判断。</p>
          {dimensions.map((dimension, i) => <div key={dimension}>
            <p id={key + '-reference-' + i}><strong>{dimension}　</strong>{problem.reference[i]}</p>
            <label>{dimension}自评分　
              <select className={quiet} aria-describedby={key + '-reference-' + i} value={ratings[i]} onChange={e => {
                const value = e.target.value;
                setRatings(prev => prev.map((v, n) => n === i ? value : v));
              }}>
                <option value="">未评</option>
                {[0, 1, 2].map(n => <option key={n}>{n}</option>)}
              </select>
            </label>
          </div>)}
          <p role="status" aria-atomic="true">{scored ? '自评合计 ' + ratings.reduce((sum, n) => sum + Number(n), 0) + ' / 8' : '四项评完后显示合计。'} 自评不计入能力雷达。</p>
        </section>}
      </>}
    </div>
  );
}

export default function AssignmentStudio({ id }: { id: AssignmentId }) {
  const [mode, setMode] = useState<Mode>('main');
  const [title, format] = assignmentCatalog[id];
  return (
    <section id="assignment" className="min-w-0 space-y-4 rounded-2xl border border-pharma-200 bg-white p-4 text-sm leading-relaxed text-slate-800 shadow-sm sm:p-6">
      <p className="font-semibold text-pharma-800">专题独立作业 · {id} · v{assignments[id].version}</p>
      <h2 className="text-lg font-bold">{title}</h2>
      <p>学习目标　{goals[id]}<br />提交格式　{format}，按下列四项组织。</p>
      <div className="space-y-2 rounded-lg bg-slate-50 p-3">
        <p>NA 表示缺失。请勿填写个人信息。切换题型会保留回答。离开或刷新前，请在题末下载草稿或已锁定的作品。</p>
        <details>
          <summary className="cursor-pointer font-semibold text-[#0b57d0]">怎样提交给老师？</summary>
          <p className="mt-2">可直接阅读数据或下载 CSV。填写四项回答并选择信心，点击“在本页提交并锁定”。锁定后才能下载正式作品 JSON，请按老师指定的方式交回。网页不会自动上传，文件不含参考答案和自评分。</p>
        </details>
        <p className="text-xs text-slate-600">参加延迟评价时，请等到约定日期再打开迁移题。</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(['main', 'transfer'] as const).map(m => <button key={m} aria-pressed={m === mode} aria-controls={'assignment-' + m}
          className={m === mode ? primary : quiet} onClick={() => setMode(m)}>{modes[m]}</button>)}
      </div>
      {(['main', 'transfer'] as const).map(m => <div key={m} id={'assignment-' + m} hidden={m !== mode}>
        <Worksheet id={id} mode={m} active={m === mode} />
      </div>)}
    </section>
  );
}
