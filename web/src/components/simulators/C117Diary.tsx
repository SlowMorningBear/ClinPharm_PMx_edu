import { useText } from '@web/i18n';
import React, { useState } from 'react';

type Text = ReturnType<typeof useText>;
const source: Text = zh => zh;

const viewLabels = (t: Text) => ({
  observed: t('仅看观测', 'Observations only'),
  A: t('假设 A · 周四已服', 'A · Taken on Thursday'),
  B: t('假设 B · 周四漏服', 'B · Missed on Thursday'),
} as const);
export const diaryViews = viewLabels(source);
type View = keyof typeof diaryViews;

// Fictional local timestamps. A device event, a diary entry and an ingestion
// are distinct variables. Neither absence of a log nor self-report defines truth.
const observations = (t: Text) => [
  { date: '2026-03-02', day: t('周一', 'Monday'), opened: '08:05', report: t('09:10 自报已服', '09:10 Reports taking dose') },
  { date: '2026-03-03', day: t('周二', 'Tuesday'), opened: null, report: t('09:35 自报已服，使用备用盒', '09:35 Reports taking dose from spare box') },
  { date: '2026-03-04', day: t('周三', 'Wednesday'), opened: '08:10', report: t('12:20 自报未服', '12:20 Reports skipping dose') },
  { date: '2026-03-05', day: t('周四', 'Thursday'), opened: null, report: null },
] as const;

export function diarySummary(view: View, includeBackup: boolean, t: Text = source) {
  // undefined = actual event unknown, null = explicitly skipped in this hypothetical history.
  const takenAt: (string | null)[] = ['08:06', '08:13', null, view === 'A' ? '08:16' : null];
  const days = observations(t).map((obs, i) => {
    const backup = includeBackup && obs.date === '2026-03-03';
    const opened = backup ? '08:12' : obs.opened;
    const taken = view === 'observed' ? undefined : takenAt[i];
    const interpretation = taken === undefined
      ? (!opened && !obs.report ? t('两项均缺，无法判断', 'Both records missing, dose unknown') : t('实际服药待核', 'Dose unconfirmed'))
      : taken === null
        ? (opened ? t('开盒但未服', 'Opened without taking a dose') : t('漏服且无记录', 'Missed dose without an opening record'))
        : (opened ? t('有开盒记录', 'Opening recorded') : t('已服但设备漏记', 'Dose taken without an opening record'));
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
  const t = useText();
  const [view, setView] = useState<View>('observed');
  const [includeBackup, setIncludeBackup] = useState(false);
  const labels = viewLabels(t);
  const summary = diarySummary(view, includeBackup, t);
  return (
    <section aria-label={t('每日口服事件练习', 'Daily oral dosing exercise')} className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/60 p-4 text-xs leading-relaxed text-slate-700">
      <h3 className="text-sm font-bold text-slate-900">{t('每日口服事件练习 · 虚构日记', 'Daily oral doses · Fictional diary')}</h3>
      <p>{t('每天计划时点为当地时间 08:00。自报栏显示填表时间。先判断哪些事件有记录，再对照两种可能的服药历史。两种假设使用相同的原始观测，均不驱动下方的长效注射曲线。', 'Each dose is scheduled for 08:00 local time. Self-reports show entry times. Identify the recorded events, then compare two possible histories. Both use the same observations. Neither changes the long-acting injection curve below.')}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('口服事件视图', 'Oral dose view')}>
        {(Object.keys(labels) as View[]).map(key => (
          <button type="button" key={key} aria-pressed={view === key} onClick={() => setView(key)}
            className={`rounded-lg border px-3 py-2 font-semibold ${view === key ? 'border-sky-800 bg-sky-800 text-white' : 'border-slate-300 bg-white hover:bg-slate-100'}`}>
            {labels[key]}
          </button>
        ))}
        <button type="button" className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-100"
          onClick={() => { setView('observed'); setIncludeBackup(false); }}>{t('重置日记', 'Reset diary')}</button>
      </div>
      <label className="inline-flex items-center gap-2">
        <input type="checkbox" checked={includeBackup} onChange={e => setIncludeBackup(e.currentTarget.checked)} />
        {t('补入周二 08:12 的备用盒开盒记录', 'Include Tuesday’s 08:12 opening of the spare container')}
      </label>
      <figure>
        <figcaption className="mb-2 font-semibold">
          {t('口服事件时间线 ·', 'Oral timeline ·')} {labels[view]} · {includeBackup ? t('已合并备用盒', 'Spare container included') : t('原始记录', 'Original records')}
        </figcaption>
        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {summary.days.map(d => (
            <li key={d.date} className="rounded-lg border border-slate-200 bg-white p-3">
              <strong>{d.day}　<time dateTime={d.date}>{d.date}</time></strong>
              <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
                <dt>{t('计划', 'Scheduled')}</dt><dd>08:00</dd>
                <dt>{t('开盒', 'Opened')}</dt><dd>{d.opened ?? t('无记录', 'No record')}{d.backup && t('（备用盒）', ' (spare container)')}</dd>
                <dt>{t('自报', 'Self-report')}</dt><dd>{d.report ?? t('无记录', 'No record')}</dd>
                <dt>{t('服药假设', 'Assumption')}</dt><dd>{d.taken === undefined ? t('未知', 'Unknown') : d.taken ?? t('未服', 'Skipped')}</dd>
              </dl>
              <p className="mt-2 border-t border-slate-100 pt-1 font-semibold text-sky-900">{d.interpretation}</p>
            </li>
          ))}
        </ol>
      </figure>
      <p aria-live="polite" className="font-semibold">
        {t('开盒有记录', 'Days with an opening record ·')} {summary.openedDays} {t('天 · 两种观测均缺', ' / Days missing both records ·')} {summary.missingBoth} {t('天 ·', ' ·')}
        {summary.missedDoses === null ? t(' 漏服与设备漏记天数未知', ' Missed doses and missing logs unknown')
          : t(` 假设漏服 ${summary.missedDoses} 天 · 已服但设备漏记 ${summary.missedLogs} 天`, ` Assumed missed doses · ${summary.missedDoses} / Doses without an opening record · ${summary.missedLogs}`)}
      </p>
    </section>
  );
};
