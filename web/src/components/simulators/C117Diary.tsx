import React, { useState } from 'react';

export const diaryViews = {
  observed: '仅看观测',
  A: '假设 A · 周四已服',
  B: '假设 B · 周四漏服',
} as const;
type View = keyof typeof diaryViews;

// Fictional local timestamps. A device event, a diary entry and an ingestion
// are distinct variables. Neither absence of a log nor self-report defines truth.
const observations = [
  { date: '2026-03-02', day: '周一', opened: '08:05', report: '09:10 自报已服' },
  { date: '2026-03-03', day: '周二', opened: null, report: '09:35 自报已服，使用备用盒' },
  { date: '2026-03-04', day: '周三', opened: '08:10', report: '12:20 自报未服' },
  { date: '2026-03-05', day: '周四', opened: null, report: null },
] as const;

export function diarySummary(view: View, includeBackup: boolean) {
  // undefined = actual event unknown, null = explicitly skipped in this hypothetical history.
  const takenAt: (string | null)[] = ['08:06', '08:13', null, view === 'A' ? '08:16' : null];
  const days = observations.map((obs, i) => {
    const backup = includeBackup && obs.day === '周二';
    const opened = backup ? '08:12' : obs.opened;
    const taken = view === 'observed' ? undefined : takenAt[i];
    const interpretation = taken === undefined
      ? (!opened && !obs.report ? '两项均缺，无法判断' : '实际服药待核')
      : taken === null
        ? (opened ? '开盒但未服' : '漏服且无记录')
        : (opened ? '有开盒记录' : '已服但设备漏记');
    return { ...obs, opened, backup, taken, interpretation };
  });
  return {
    days,
    openedDays: days.filter(d => d.opened).length,
    missingBoth: days.filter(d => !d.opened && !d.report).length,
    missedDoses: view === 'observed' ? null : days.filter(d => d.taken === null).length,
    missedLogs: view === 'observed' ? null : days.filter(d => d.taken && !d.opened).length,
  };
}

export const C117Diary: React.FC = () => {
  const [view, setView] = useState<View>('observed');
  const [includeBackup, setIncludeBackup] = useState(false);
  const summary = diarySummary(view, includeBackup);
  return (
    <section aria-label="每日口服事件练习" className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/60 p-4 text-xs leading-relaxed text-slate-700">
      <h3 className="text-sm font-bold text-slate-900">每日口服事件练习 · 虚构日记</h3>
      <p>每天计划时点为当地时间 08:00。自报栏显示填表时间。先判断哪些事件有记录，再对照两种可能的服药历史。两种假设使用相同的原始观测，均不驱动下方的长效注射曲线。</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="口服事件视图">
        {(Object.keys(diaryViews) as View[]).map(key => (
          <button type="button" key={key} aria-pressed={view === key} onClick={() => setView(key)}
            className={`rounded-lg border px-3 py-2 font-semibold ${view === key ? 'border-sky-800 bg-sky-800 text-white' : 'border-slate-300 bg-white hover:bg-slate-100'}`}>
            {diaryViews[key]}
          </button>
        ))}
        <button type="button" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-100"
          onClick={() => { setView('observed'); setIncludeBackup(false); }}>重置日记</button>
      </div>
      <label className="inline-flex items-center gap-2">
        <input type="checkbox" checked={includeBackup} onChange={e => setIncludeBackup(e.currentTarget.checked)} />
        补入周二 08:12 的备用盒开盒记录
      </label>
      <figure>
        <figcaption className="mb-2 font-semibold">
          口服事件时间线 · {diaryViews[view]} · {includeBackup ? '已合并备用盒' : '原始记录'}
        </figcaption>
        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {summary.days.map(d => (
            <li key={d.date} className="rounded-lg border border-slate-200 bg-white p-3">
              <strong>{d.day}　<time dateTime={d.date}>{d.date}</time></strong>
              <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
                <dt>计划</dt><dd>08:00</dd>
                <dt>开盒</dt><dd>{d.opened ?? '无记录'}{d.backup && '（备用盒）'}</dd>
                <dt>自报</dt><dd>{d.report ?? '无记录'}</dd>
                <dt>服药假设</dt><dd>{d.taken === undefined ? '未知' : d.taken ?? '未服'}</dd>
              </dl>
              <p className="mt-2 border-t border-slate-100 pt-1 font-semibold text-sky-900">{d.interpretation}</p>
            </li>
          ))}
        </ol>
      </figure>
      <p aria-live="polite" className="font-semibold">
        开盒有记录 {summary.openedDays} 天 · 两种观测均缺 {summary.missingBoth} 天 ·
        {summary.missedDoses === null ? ' 漏服与设备漏记天数未知'
          : ` 假设漏服 ${summary.missedDoses} 天 · 已服但设备漏记 ${summary.missedLogs} 天`}
      </p>
    </section>
  );
};
