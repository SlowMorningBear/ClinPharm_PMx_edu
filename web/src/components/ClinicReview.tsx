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
  return (
    <section className="min-w-0 space-y-1.5 rounded-xl border border-[#dadce0] p-3">
      <h4 className="font-semibold">{title}</h4>
      <p>{action.explanationZh}</p>
      {action.changes.length === 0 ? <p>没有字段变动或行排除。</p> : (
        <ul className="list-inside list-disc">
          {action.changes.map(change => <li key={change}>{change}</li>)}
        </ul>
      )}
      {timeline && (
        <div>
          <p className="font-medium">事件时间轴（h）</p>
          <p>{action.rows.filter(r => r.time_hr <= 0).map(r =>
            `${r.time_hr} ${r.evid ? '给药' : '采样'}`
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
  const clearance = lab.route === 'IV' ? 'CL' : 'CL/F';
  const columns = [{ name: '原始', nca: raw }];
  if (evaluation) {
    columns.push({ name: '你的处置', nca: evaluation.repairedNca }, { name: '标准修复', nca: evaluation.standardNca });
  }
  const metrics: [string, (nca: NcaMetrics) => string | number | null][] = [
    ['可用观测数', n => n.nObsUsed],
    ['观测窗 (h)', n => n.nObsUsed ? `${n.firstTime_hr}–${n.lastTime_hr}` : null],
    ['Cmax (ng/mL)', n => n.cmax_ngMl],
    ['Tmax (h)', n => n.tmax_hr],
    ['观测窗 AUC (ng·h/mL)', n => n.aucFirstLast_ngHrMl],
    ['表观半衰期 (h)', n => n.tHalf_hr],
    [`${clearance} 近似值 (L/h)`, n => n.clOverF_Lhr],
  ];
  return (
    <div className="space-y-3 text-xs leading-relaxed">
      {!evaluation && <p>提交后查看你的处置与标准修复。仅勾选记录不会自动更正字段。</p>}
      <div role="region" aria-label="NCA 观测汇总" tabIndex={0} className="overflow-x-auto rounded-xl border border-[#dadce0]">
        <table className="w-full whitespace-nowrap text-right tabular-nums">
          <thead className="bg-[#f0f4f9]">
            <tr><th scope="col" className="p-2 text-left">指标</th>
              {columns.map(c => <th key={c.name} scope="col" className="p-2">{c.name}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e8eaed]">
            {metrics.map(([label, read]) => (
              <tr key={label}>
                <th scope="row" className="p-2 text-left font-medium">{label}</th>
                {columns.map(c => <td key={c.name} className="p-2">{read(c.nca) ?? '不可估'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {columns.map(c => c.nca.noteZh && <p key={c.name}><strong>{c.name} · </strong>{c.nca.noteZh}</p>)}
      <p className="text-[#5f6368]">
        仅使用 EVID=0 且 MDV=0 的观测。首末观测间上升段按线性梯形积分，正值下降段按对数梯形积分。
        峰后最后 3 个正值点用于对数线性回归，斜率为负时估算半衰期。
        {lab.interval_hr
          ? '按题设稳态假设，用单次输入量除以完整 0–24 h 面积近似 CL/F。补入历史事件不改变观测。'
          : '清除率按输入量除以观测窗面积与末端外推面积之和近似。未补首个观测前的面积，结果可能偏高。'}
      </p>
      {evaluation && (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <ChangeList title="你的处置" action={evaluation.learner} timeline={!!lab.interval_hr} />
            <ChangeList title="标准修复" action={evaluation.standard} timeline={!!lab.interval_hr} />
          </div>
          <p className="rounded-xl bg-[#f8f9fa] p-3">
            <strong>题内生成设定</strong> · {clearance} {lab.expectedClOverF_Lhr} L/h，半衰期 {lab.expectedTHalf_hr} h。
            这些预设值独立于上表的观测估计。采样时间、积分窗和末端点选择会影响估计，标准修复不保证还原设定值。
          </p>
        </>
      )}
    </div>
  );
}

export function ClinicLogReview({ lesson, choice }: { lesson: NonmemClinicCase; choice: NonmemClinicOption }) {
  const reference = lesson.options.find(o => o.isOptimal)!;
  const snippets = choice.id === reference.id ? [reference] : [choice, reference];
  return (
    <div className="min-w-0 space-y-3 text-xs leading-relaxed">
      <div role="status" className="rounded-xl border border-[#a8c7fa] bg-[#f0f4f9] p-3">
        <p className="font-semibold">{choice.isOptimal ? '你的选择与本题参考一致' : '你的选择与本题参考不同'}</p>
        <p>题内数值和代码片段是教学示例。页面没有运行 NONMEM，也未验证控制流是否可执行。</p>
      </div>
      <dl className="space-y-2">
        <div><dt className="font-semibold">日志依据</dt><dd>{lesson.evidenceZh}</dd></div>
        <div><dt className="font-semibold">反例与替代解释</dt><dd>{lesson.alternativeZh}</dd></div>
        <div><dt className="font-semibold">复查路径</dt><dd>{lesson.recheckZh}</dd></div>
      </dl>
      {snippets.map(opt => {
        const title = opt.isOptimal ? '参考控制流片段' : '你的选择对应的片段（供辨错）';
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
