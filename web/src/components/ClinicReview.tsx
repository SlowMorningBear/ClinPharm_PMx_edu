import { useText } from '../i18n';
import React from 'react';
import type {
  ClinicDisposition, DirtyDataEvaluation, DirtyDataLabCase, NcaMetrics,
  NonmemClinicCase, NonmemClinicOption,
} from '../engine/pmxClinicEngine';

function ChangeList({ title, action, timeline }: {
  title: string;
  action: ClinicDisposition;
  timeline: boolean;
}) {
  const t = useText();
  return (
    <section className="min-w-0 space-y-1.5 rounded-xl border border-[#dadce0] p-3">
      <h4 className="font-semibold">{title}</h4>
      <p>{action.explanationZh}</p>
      {action.changes.length === 0 ? <p>{t('没有字段变动或行排除。', 'No fields changed or rows excluded.')}</p> : (
        <ul className="list-inside list-disc">
          {action.changes.map(change => <li key={change}>{change}</li>)}
        </ul>
      )}
      {timeline && (
        <div>
          <p className="font-medium">{t('事件时间轴（h）', 'Event timeline (h)')}</p>
          <p>{action.rows.filter(r => r.time_hr <= 0).map(r =>
            `${r.time_hr} ${r.evid ? t('给药', 'Dose') : t('采样', 'Sample')}`
          ).join(' → ')}</p>
        </div>
      )}
    </section>
  );
}

export function ClinicComparison({ lab, raw, evaluation }: {
  lab: DirtyDataLabCase;
  raw: NcaMetrics;
  evaluation: DirtyDataEvaluation | null;
}) {
  const t = useText();
  const clearance = lab.route === 'IV' ? 'CL' : 'CL/F';
  const columns = [{ name: t('原始', 'Original'), nca: raw }];
  if (evaluation) {
    columns.push({ name: t('你的处置', 'Your action'), nca: evaluation.repairedNca }, { name: t('标准修复', 'Reference fix'), nca: evaluation.standardNca });
  }
  const metrics: [string, (nca: NcaMetrics) => string | number | null][] = [
    [t('可用观测数', 'Usable observations'), n => n.nObsUsed],
    [t('观测窗 (h)', 'Observation window (h)'), n => n.nObsUsed ? `${n.firstTime_hr}–${n.lastTime_hr}` : null],
    ['Cmax (ng/mL)', n => n.cmax_ngMl],
    ['Tmax (h)', n => n.tmax_hr],
    [t('观测窗 AUC (ng·h/mL)', 'Window AUC (ng·h/mL)'), n => n.aucFirstLast_ngHrMl],
    [t('表观半衰期 (h)', 'Apparent half-life (h)'), n => n.tHalf_hr],
    [t(`${clearance} 近似值 (L/h)`, `Approx. ${clearance} (L/h)`), n => n.clOverF_Lhr],
  ];
  return (
    <div className="space-y-3 text-xs leading-relaxed">
      {!evaluation && <p>{t('提交后查看你的处置与标准修复。仅勾选记录不会自动更正字段。', 'Submit to see your action and the reference fix. Selecting records alone changes no fields.')}</p>}
      <div role="region" aria-label={t('NCA 观测汇总', 'NCA summary')} tabIndex={0} className="overflow-x-auto rounded-xl border border-[#dadce0]">
        <table className="w-full whitespace-nowrap text-right tabular-nums">
          <thead className="bg-[#f0f4f9]">
            <tr><th scope="col" className="p-2 text-left">{t('指标', 'Metric')}</th>
              {columns.map(c => <th key={c.name} scope="col" className="p-2">{c.name}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e8eaed]">
            {metrics.map(([label, read]) => (
              <tr key={label}>
                <th scope="row" className="p-2 text-left font-medium">{label}</th>
                {columns.map(c => <td key={c.name} className="p-2">{read(c.nca) ?? t('不可估', 'Not estimable')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {columns.map(c => c.nca.noteZh && <p key={c.name}><strong>{c.name} · </strong>{c.nca.noteZh}</p>)}
      <p className="text-[#5f6368]">
        {t('仅使用 EVID=0 且 MDV=0 的观测。首末观测间上升段按线性梯形积分，正值下降段按对数梯形积分。 峰后最后 3 个正值点用于对数线性回归，斜率为负时估算半衰期。', 'Only observations with EVID=0 and MDV=0 contribute. AUC from first to last observation uses linear trapezoids for rises and log trapezoids for positive declines. The last three positive post-peak values enter log-linear regression. A negative slope yields a half-life estimate.')}
        {lab.interval_hr
          ? t('按题设稳态假设，用单次输入量除以完整 0–24 h 面积近似 CL/F。补入历史事件不改变观测。', 'Assuming steady state, CL/F is approximated by a single dose divided by the full 0–24 h AUC. Restoring earlier doses leaves observations unchanged.')
          : t('清除率按输入量除以观测窗面积与末端外推面积之和近似。未补首个观测前的面积，结果可能偏高。', 'Clearance is approximated by dose divided by observed AUC plus the extrapolated tail. Omitting area before the first observation may overestimate clearance.')}
      </p>
      {evaluation && (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <ChangeList title={t('你的处置', 'Your action')} action={evaluation.learner} timeline={!!lab.interval_hr} />
            <ChangeList title={t('标准修复', 'Reference fix')} action={evaluation.standard} timeline={!!lab.interval_hr} />
          </div>
          <p className="rounded-xl bg-[#f8f9fa] p-3">
            <strong>{t('题内生成设定', 'Simulation settings')}</strong> · {clearance} {lab.expectedClOverF_Lhr} {t('L/h，半衰期', 'L/h, half-life')} {lab.expectedTHalf_hr} {t('h。 这些预设值独立于上表的观测估计。采样时间、积分窗和末端点选择会影响估计，标准修复不保证还原设定值。', 'h. These settings are independent of the estimates above. Sampling times, integration windows and terminal point selection affect estimates. The reference fix may not recover the preset values.')}
            {lab.code === 'QC-04' && t('本例输注 0.5 h。按一室模型从第 1 h 浓度回推，输注结束时浓度约为 1,867 ng/mL。剔除可疑值后，NCA 未计入首小时的面积。', ' The infusion lasts 0.5 h. A one-compartment extrapolation from hour 1 gives about 1,867 ng/mL at the end of infusion. After exclusion of the suspect sample, NCA omits the first hour of exposure.')}
          </p>
        </>
      )}
    </div>
  );
}

export function ClinicLogReview({ lesson, choice }: { lesson: NonmemClinicCase; choice: NonmemClinicOption }) {
  const t = useText();
  const reference = lesson.options.find(o => o.isOptimal)!;
  const snippets = choice.id === reference.id ? [reference] : [choice, reference];
  return (
    <div className="min-w-0 space-y-3 text-xs leading-relaxed">
      <div role="status" className="rounded-xl border border-[#a8c7fa] bg-[#f0f4f9] p-3">
        <p className="font-semibold">{choice.isOptimal ? t('你的选择与本题参考一致', 'Your choice matches the reference') : t('你的选择与本题参考不同', 'Your choice differs from the reference')}</p>
        <p>{t('题内数值和代码片段是教学示例。页面没有运行 NONMEM，也未验证控制流是否可执行。', 'Values and code are teaching examples. This page does not run NONMEM or verify that control streams execute.')}</p>
      </div>
      <dl className="space-y-2">
        <div><dt className="font-semibold">{t('日志依据', 'Log evidence')}</dt><dd>{lesson.evidenceZh}</dd></div>
        <div><dt className="font-semibold">{t('反例与替代解释', 'Other explanations')}</dt><dd>{lesson.alternativeZh}</dd></div>
        <div><dt className="font-semibold">{t('复查路径', 'Checks to run')}</dt><dd>{lesson.recheckZh}</dd></div>
      </dl>
      {snippets.map(opt => {
        const title = opt.isOptimal ? t('参考控制流片段', 'Reference control stream excerpt') : t('你的选择对应的片段（供辨错）', 'Your choice (for error review)');
        return (
          <div key={opt.id} className="overflow-hidden rounded-xl border border-[#dadce0] bg-slate-950">
            <div className="bg-slate-900 px-3.5 py-2 font-mono text-[11px] font-semibold text-slate-100">{title}</div>
            <pre role="region" aria-label={title} tabIndex={0} className="overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed text-slate-100 focus-visible:-outline-offset-2">
              <code>{opt.codeFixSnippet}</code>
            </pre>
          </div>
        );
      })}
      <p>{lesson.takeawayZh}</p>
    </div>
  );
}
