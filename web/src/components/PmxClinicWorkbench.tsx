import { PlotMath } from './PlotMath';
import { useLanguage, useText } from '../i18n';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  Database,
  RotateCcw,
  Terminal,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  type NmTranRow,
  computeRowNca,
  dirtyDataLabs,
  evaluateDirtyDataLab,
  nonmemClinicCases,
} from '@web/engine/pmxClinicEngine';
import { useModeTabs } from './useModeTabs';
import { ClinicComparison, ClinicLogReview } from './ClinicReview';

type ClinicMode = 'NMTRAN_QC' | 'NONMEM_LST';

export const PmxClinicWorkbench: React.FC<{
  completedClinicIds?: string[];
  onCompleteLab?: (labId: string) => void;
}> = ({ completedClinicIds = [], onCompleteLab }) => {
  const t = useText();
  const language = useLanguage();
  const labs = useMemo(() => dirtyDataLabs(language), [language]);
  const lessons = useMemo(() => nonmemClinicCases(language), [language]);
  const [mode, setMode] = useState<ClinicMode>('NMTRAN_QC');
  const { tabProps, panelProps } = useModeTabs(['NMTRAN_QC', 'NONMEM_LST'], mode, setMode);

  // Module 1: NM-TRAN Dirty-Data QC state
  const [activeLabId, setActiveLabId] = useState<string>(labs[0].id);
  const [flaggedRowIds, setFlaggedRowIds] = useState<number[]>([]);
  const [chosenFixId, setChosenFixId] = useState<string>('');
  const [qcLocked, setQcLocked] = useState<boolean>(false);

  // Module 2: NONMEM .lst Clinic state
  const [activeNmId, setActiveNmId] = useState<string>(lessons[0].id);
  const [chosenNmOptId, setChosenNmOptId] = useState<string>('');
  const [nmLocked, setNmLocked] = useState<boolean>(false);

  const activeLab = useMemo(
    () => labs.find((l) => l.id === activeLabId) ?? labs[0],
    [activeLabId, labs]
  );

  const selectLab = (labId: string) => {
    setActiveLabId(labId);
    setFlaggedRowIds([]);
    setChosenFixId('');
    setQcLocked(false);
  };

  const toggleRowFlag = (rowId: number) => {
    if (qcLocked) return;
    setFlaggedRowIds((prev) =>
      prev.includes(rowId) ? prev.filter((id) => id !== rowId) : [...prev, rowId]
    );
  };

  const qcEval = useMemo(
    () => qcLocked ? evaluateDirtyDataLab(activeLab, flaggedRowIds, chosenFixId, language) : null,
    [qcLocked, activeLab, flaggedRowIds, chosenFixId, language]
  );
  const rawNca = qcEval?.rawNca ?? computeRowNca(activeLab.rows, activeLab.dose_mg, activeLab.interval_hr, language);
  const chartData = useMemo(() => {
    const profile = (rows: NmTranRow[]) => new Map(rows
      .filter(r => r.evid === 0 && r.mdv === 0)
      .map(r => [r.time_hr, r.dv_ngMl]));
    const raw = profile(activeLab.rows);
    const learner = profile(qcEval?.learner.rows ?? []);
    const standard = profile(qcEval?.standard.rows ?? []);
    const times = new Set([...raw.keys(), ...learner.keys(), ...standard.keys()]);
    return [...times].sort((a, b) => a - b).map(time_hr => ({
      time_hr,
      rawDv: raw.get(time_hr) ?? null,
      learnerDv: learner.get(time_hr) ?? null,
      standardDv: standard.get(time_hr) ?? null,
    }));
  }, [activeLab, qcEval]);

  const activeNm = useMemo(
    () => lessons.find((c) => c.id === activeNmId) ?? lessons[0],
    [activeNmId, lessons]
  );
  const chosenNmOpt = activeNm.options.find((o) => o.id === chosenNmOptId);

  const selectNmCase = (nmId: string) => {
    setActiveNmId(nmId);
    setChosenNmOptId('');
    setNmLocked(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dadce0] bg-white p-3 sm:p-5">
        <div>
          <h2 className="text-base font-semibold">{t('排错工坊', 'Troubleshooting lab')}</h2>
          <p className="mt-1 text-xs text-[#5f6368]">
            {mode === 'NMTRAN_QC'
              ? t('处置后会重算观测指标。对照原表，检查改动对结果的影响。', 'NCA metrics update after your action. Compare them with the original results.')
              : t('阅读日志节选，定位错误并选择修复方法。此处提供固定教学对照，不调用 NONMEM。', 'Read the log, identify the issue and choose a fix. This exercise uses preset comparisons and does not run NONMEM.')}
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto" role="tablist" aria-label="PMx Clinic Modes">
          <button
            type="button"
            {...tabProps('NMTRAN_QC')}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-1 text-xs font-medium transition sm:px-4 ${
              mode === 'NMTRAN_QC'
                ? 'bg-[#1a73e8] text-white shadow-sm'
                : 'border border-[#dadce0] bg-white text-[#444746] hover:bg-[#f0f4f9]'
            }`}
          >
            <Database className="hidden h-3.5 w-3.5 sm:block" />
            {t('NM-TRAN 质检', 'NM-TRAN checks')}
          </button>
          <button
            type="button"
            {...tabProps('NONMEM_LST')}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-1 text-xs font-medium transition sm:px-4 ${
              mode === 'NONMEM_LST'
                ? 'bg-[#1a73e8] text-white shadow-sm'
                : 'border border-[#dadce0] bg-white text-[#444746] hover:bg-[#f0f4f9]'
            }`}
          >
            <Terminal className="hidden h-3.5 w-3.5 sm:block" />
            {t('NONMEM .lst 报错诊所', 'NONMEM .lst errors')}
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MODULE 1: NM-TRAN DIRTY-DATA QC WORKBENCH                         */}
      {/* ================================================================= */}
      <div {...panelProps('NMTRAN_QC')}>
        {mode === 'NMTRAN_QC' && (
        <div className="space-y-5">
          {/* Case Selector Strip */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {labs.map((lab) => {
              const sel = lab.id === activeLab.id;
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => selectLab(lab.id)}
                  className={`min-w-0 rounded-2xl border p-3.5 text-left transition ${
                    sel
                      ? 'border-[#1a73e8] bg-[#e8f0fe]/60 shadow-sm'
                      : 'border-[#dadce0] bg-white hover:border-[#a8c7fa]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#1967d2]">
                      {completedClinicIds.includes(lab.id) ? '✓ ' : ''}
                      {lab.code}
                    </span>
                    <span className="rounded-full bg-[#f0f4f9] px-2 py-0.5 text-[10px] font-medium text-[#444746]">
                      {lab.difficulty}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-semibold text-[#1f1f1f]">{lab.titleZh}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-[#5f6368] truncate">{lab.titleEn}</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Interactive NM-TRAN Data Table */}
            <div className="min-w-0 space-y-4 rounded-[24px] border border-[#dadce0] bg-white p-5 shadow-m3-1 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-[#1967d2]">
                    {activeLab.code} · {activeLab.route} {activeLab.dose_mg} mg
                  </span>
                  <h3 className="mt-0.5 text-base font-semibold text-[#1f1f1f]">{activeLab.titleZh}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFlaggedRowIds([]);
                    setChosenFixId('');
                    setQcLocked(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#dadce0] px-3 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  <RotateCcw className="h-3 w-3" />
                  {t('重置勾选', 'Reset selection')}
                </button>
              </div>

              <p className="rounded-xl bg-[#f8f9fa] p-3 text-xs leading-relaxed text-[#444746] ring-1 ring-[#e8eaed]">
                <strong>{t('任务背景：', 'Scenario ')}</strong> {activeLab.scenarioZh}
              </p>

              <div className="text-xs font-semibold text-[#1f1f1f]">
                {t('第一步 · 勾选需要核查的记录行（已勾选', '1 · Select records to check (')} {flaggedRowIds.length} {t('行）', ' selected)')}
              </div>

              <div role="region" aria-label={t('NM-TRAN 数据表', 'NM-TRAN dataset')} tabIndex={0} className="overflow-x-auto rounded-xl border border-[#dadce0]">
                <table className="w-full border-collapse text-left font-mono text-[11px]">
                  <thead className="bg-[#f0f4f9] text-[#444746]">
                    <tr>
                      <th className="px-2.5 py-2">{t('标记', 'Flag')}</th>
                      <th className="px-2 py-2">{t('行号', 'Row')}</th>
                      <th className="px-2 py-2">ID</th>
                      <th className="px-2 py-2">TIME(h)</th>
                      {activeLab.rows.some(r => r.nominalTime_hr !== undefined) && <th className="px-2 py-2">{t('计划(h)', 'Planned (h)')}</th>}
                      <th className="px-2 py-2">AMT</th>
                      <th className="px-2 py-2">DV</th>
                      <th className="px-2 py-2">UNIT</th>
                      <th className="px-2 py-2">EVID</th>
                      <th className="px-2 py-2">MDV</th>
                      <th className="px-2 py-2">CMT</th>
                      <th className="px-2 py-2">ADDL/II</th>
                      <th className="px-2 py-2">BLQ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e8eaed]">
                    {activeLab.rows.map((r) => {
                      const flagged = flaggedRowIds.includes(r.rowId);
                      const revealCorrect = qcLocked && r.isCorrupted;
                      const revealFalsePos = qcLocked && flagged && !r.isCorrupted;
                      return (
                        <tr
                          key={r.rowId}
                          onClick={() => toggleRowFlag(r.rowId)}
                          className={`cursor-pointer transition ${
                            revealCorrect
                              ? 'bg-[#e6f4ea] text-[#137333]'
                              : revealFalsePos
                              ? 'bg-[#fce8e6] text-[#c5221f]'
                              : flagged
                              ? 'bg-[#e8f0fe] text-[#1967d2]'
                              : 'bg-white hover:bg-[#f8f9fa]'
                          }`}
                        >
                          <td className="px-2.5 py-2">
                            <input
                              type="checkbox"
                              checked={flagged}
                              disabled={qcLocked}
                              readOnly
                              aria-label={`Flag NM-TRAN row ${r.rowId}`}
                              className="h-3.5 w-3.5 accent-[#1a73e8]"
                            />
                          </td>
                          <td className="px-2 py-2">{r.rowId}</td>
                          <td className="px-2 py-2">{r.id}</td>
                          <td className="px-2 py-2 font-semibold">{r.time_hr}</td>
                          {activeLab.rows.some(row => row.nominalTime_hr !== undefined) && (
                            <td className="px-2 py-2">{r.nominalTime_hr ?? '—'}</td>
                          )}
                          <td className="px-2 py-2">{r.amt_mg}</td>
                          <td className="px-2 py-2 font-semibold">{r.dv_ngMl}</td>
                          <td className="px-2 py-2">{r.unitLabel}</td>
                          <td className="px-2 py-2">{r.evid}</td>
                          <td className="px-2 py-2">{r.mdv}</td>
                          <td className="px-2 py-2">{r.cmt}</td>
                          <td className="px-2 py-2">
                            {r.addl}/{r.ii_hr}
                          </td>
                          <td className="px-2 py-2">{r.blq}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Step 2: Choose Root-Cause Remediation */}
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold text-[#1f1f1f]">
                  {t('第二步 · 选择与记录证据相符的处置，留意作用范围', '2 · Choose an action supported by the records and check its scope')}
                </div>
                <div className="space-y-2">
                  {activeLab.fixOptions.map((opt) => {
                    const selected = chosenFixId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={qcLocked}
                        aria-pressed={selected}
                        onClick={() => setChosenFixId(opt.id)}
                        className={`w-full rounded-xl border p-3 text-left transition ${
                          qcLocked
                            ? opt.isOptimal
                              ? 'border-[#137333] bg-[#e6f4ea]/70'
                              : selected
                              ? 'border-[#c5221f] bg-[#fce8e6]/60'
                              : 'border-[#e8eaed] bg-white opacity-75'
                            : selected
                            ? 'border-[#1a73e8] bg-[#e8f0fe]/60 ring-1 ring-[#1a73e8]'
                            : 'border-[#dadce0] bg-white hover:bg-[#f8f9fa]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-[#1f1f1f]">
                          {selected && t('你的选择 · ', 'Your choice · ')}{qcLocked && opt.isOptimal && t('本题参考 · ', 'Reference · ')}{opt.labelZh}
                        </div>
                        <p className="mt-1 text-[11px] text-[#5f6368]">{opt.descZh}</p>
                        {qcLocked && (
                          <p className="mt-1.5 text-[11px] font-medium text-[#1f1f1f]">
                            {opt.critiqueZh}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!qcLocked && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={flaggedRowIds.length === 0 || !chosenFixId}
                    onClick={() => {
                      setQcLocked(true);
                      const ev = evaluateDirtyDataLab(activeLab, flaggedRowIds, chosenFixId, language);
                      if (ev.rowSelectionExact && ev.fixOptimal) {
                        onCompleteLab?.(activeLab.id);
                      }
                    }}
                    className={`rounded-full px-5 py-2 text-xs font-semibold transition ${
                      flaggedRowIds.length > 0 && chosenFixId
                        ? 'bg-[#1a73e8] text-white hover:bg-[#1557b0]'
                        : 'cursor-not-allowed bg-[#e8eaed] text-[#5f6368]'
                    }`}
                  >
                    {t('提交质检定位并核验修复后 NCA', 'Submit and check NCA after the fix')}
                  </button>
                </div>
              )}

              {qcEval && (
                <div
                  className={`rounded-2xl border p-4 text-xs leading-relaxed ${
                    qcEval.rowSelectionExact && qcEval.fixOptimal
                      ? 'border-[#81c995] bg-[#e6f4ea] text-[#0d652d]'
                      : 'border-[#f6d5a8] bg-[#fef7e0] text-[#7a4100]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      {qcEval.rowSelectionExact && qcEval.fixOptimal ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <AlertTriangle className="h-4 w-4" />
                      )}
                      {t('数据质检得分：', 'QC score ')}{qcEval.score} / 100
                    </span>
                    <span className="font-mono text-[11px]">
                      {t('命中', 'Found')} {qcEval.hits}/{qcEval.trueCorruptedIds.length} {t('· 误标', '· False positives')} {qcEval.falsePositives}
                    </span>
                  </div>
                  <p role="status" className="mt-1.5">{qcEval.feedbackZh} {t('参考行号', 'Reference rows')} {qcEval.trueCorruptedIds.join(t('、', ', '))}{t('。', '.')}</p>
                  <p className="mt-2 border-t border-current/15 pt-2 text-[11px]">
                    <strong>{t('复查提示', 'Review tip')}</strong> · {activeLab.pmxRuleTakeawayZh}
                  </p>
                </div>
              )}
            </div>

            {/* Right: Live Raw vs Repaired PK Profile & NCA Delta */}
            <div className="min-w-0 space-y-4 rounded-[24px] border border-[#dadce0] bg-white p-5 shadow-m3-1 lg:col-span-5">
              <div className="text-xs font-semibold text-[#1f1f1f]">
                {t('观测曲线与 NCA 汇总 · DV 数值按 ng/mL 读取', 'Observations and NCA · DV read as ng/mL')}
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 4, left: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                    <XAxis type="number" dataKey="time_hr" domain={['dataMin', 'dataMax']} unit="h" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="linear" dataKey="rawDv" name={t('原始 DV', 'Original DV')} stroke="#5f6368" strokeWidth={2} connectNulls />
                    {qcEval && (
                      <Line type="linear" dataKey="learnerDv" name={t('你的处置', 'Your action')} stroke="#1a73e8" strokeWidth={3} connectNulls />
                    )}
                    {qcEval && (
                      <Line type="linear" dataKey="standardDv" name={t('标准修复', 'Reference fix')} stroke="#137333" strokeDasharray="4 4" strokeWidth={2} connectNulls />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <PlotMath model="clinic" rows={[
                { latex: String.raw`(x_i,y_i)=(t_i,DV_i),\quad C_{\max}=\max_i y_i`,
                  note: t('各条曲线仅保留 EVID = 0 且 MDV = 0 的行，按小时排序。相邻有效点直线连接。首次达到最大值的时刻为 Tmax。', 'Each series uses EVID = 0 and MDV = 0 rows in time order (hours). Straight lines join available observations. Tmax is the first time at the maximum.') },
                { latex: String.raw`\begin{aligned} \mathrm{AUC}_{\rm obs}&=\sum_i (t_{i+1}-t_i)\,L(y_i,y_{i+1})\\L(a,b)&=\begin{cases}(a-b)/\ln(a/b)&a>b>0\\(a+b)/2&\text{otherwise}\end{cases}\end{aligned}`,
                  note: t('仅对首末观测之间积分。正浓度下降时用对数梯形，其余情况用线性梯形。图中连线只为方便阅读。同一时点有多条记录时图中保留最后一条，NCA 停止计算。', 'Integrate between the first and last observations. Use log trapezoids for positive declines and linear trapezoids elsewhere. Connecting lines are visual guides. At duplicate times the plot keeps the last row and NCA stops.') },
                { latex: String.raw`\lambda_z=-\frac{\sum(t_i-\bar t)(\ln y_i-\overline{\ln y})}{\sum(t_i-\bar t)^2},\qquad t_{1/2}=\frac{\ln 2}{\lambda_z}`,
                  note: t('取峰后最后三个正浓度点。斜率须为负。固定取三点是教学简化，需另行确认末端相是否符合对数线性。', 'Use the last three positive post-peak points and require a negative slope. This three-point shortcut still requires checking terminal log linearity.') },
                { latex: String.raw`\begin{aligned} CL/F&=1000D/A\\A_{\rm single}&=\mathrm{AUC}_{\rm obs}+y_{\rm last}/\lambda_z\\A_{\rm ss}&=\mathrm{AUC}_{0-\tau}\end{aligned}`,
                  note: t('D 用 mg，面积用 ng·h/mL，CL/F 用 L/h。单次给药需末次浓度为正，未补首点以前的面积。稳态按完整给药间隔计算，两个端点均须实测。', 'Use D in mg, area in ng·h/mL and CL/F in L/h. A single dose requires a positive last concentration. No area is added before the first observation. At steady state both interval boundaries must be observed.') },
              ]} example={t(`原始数据 · 可用记录 ${rawNca.nObsUsed} 条，观测窗 AUC ${rawNca.aucFirstLast_ngHrMl ?? '不可估'}${rawNca.aucFirstLast_ngHrMl === null ? '' : ' ng·h/mL'}。`,
                `Original data · ${rawNca.nObsUsed} usable rows. Observed AUC ${rawNca.aucFirstLast_ngHrMl ?? 'unavailable'}${rawNca.aucFirstLast_ngHrMl === null ? '' : ' ng·h/mL'}.`)}
                scope={t('工作坊把 DV 读作 ng/mL。单位混用、BLQ 处置或缺少早期采样均可使清除率估计失真。', 'The workshop reads DV as ng/mL. Mixed units, BLQ handling or missing early samples can distort clearance estimates.')} />
              <ClinicComparison lab={activeLab} raw={rawNca} evaluation={qcEval} />

              <div className="rounded-xl border border-[#e8eaed] bg-[#f8f9fa] p-3.5 text-[11px] leading-relaxed text-[#444746]">
                <strong className="text-[#1f1f1f]">{t('记录与追溯', 'Records and audit trail')}</strong> · {activeLab.regulatoryImpactZh}
              </div>
            </div>
          </div>
        </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* MODULE 2: NONMEM .lst / CONTROL STREAM TROUBLESHOOTING CLINIC     */}
      {/* ================================================================= */}
      <div {...panelProps('NONMEM_LST')}>
        {mode === 'NONMEM_LST' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {lessons.map((nm) => {
              const sel = nm.id === activeNm.id;
              return (
                <button
                  key={nm.id}
                  type="button"
                  onClick={() => selectNmCase(nm.id)}
                  className={`min-w-0 rounded-2xl border p-3.5 text-left transition ${
                    sel
                      ? 'border-[#1a73e8] bg-[#e8f0fe]/60 shadow-sm'
                      : 'border-[#dadce0] bg-white hover:border-[#a8c7fa]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#1967d2]">
                      {completedClinicIds.includes(nm.id) ? '✓ ' : ''}
                      {nm.code}
                    </span>
                    <span className="rounded-full bg-[#f0f4f9] px-2 py-0.5 text-[10px] font-medium text-[#444746]">
                      {nm.difficulty}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-semibold text-[#1f1f1f]">{nm.titleZh}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-[#5f6368] truncate">{nm.titleEn}</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Control Stream + Authentic .lst Diagnostic Output */}
            <div className="min-w-0 space-y-4 lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-[#dadce0] bg-slate-950 text-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-800 bg-slate-900 px-4 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-sky-300">
                    <Bug className="h-3.5 w-3.5" />
                    {t('问题控制流 (', 'Problem control stream (')}{activeNm.code}.ctl)
                  </span>
                  <span className="font-mono text-[11px] text-rose-300">
                    {t('题设 OFV', 'Given OFV')} {activeNm.baselineOfv ?? t('不可用', 'Unavailable')} | κ {activeNm.baselineKappa ?? t('不可用', 'Unavailable')}
                  </span>
                </div>
                <pre role="region" aria-label={t('问题控制流', 'Problem control stream')} tabIndex={0} className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-sky-100 focus-visible:-outline-offset-2">
                  <code>{activeNm.controlStreamExcerpt}</code>
                </pre>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#f5c2c0] bg-[#1e1e1f] text-rose-100">
                <div className="border-b border-rose-900/50 bg-rose-950/60 px-4 py-2 font-mono text-[11px] font-bold text-rose-300">
                  {t('NONMEM .lst 报错与诊断摘要', 'NONMEM .lst errors and diagnostics')}
                </div>
                <pre role="region" aria-label={t('NONMEM .lst 报错与诊断摘要', 'NONMEM .lst errors and diagnostics')} tabIndex={0} className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-rose-100 focus-visible:-outline-offset-2">
                  <code>{activeNm.lstDiagnosticOutput}</code>
                </pre>
              </div>
            </div>

            {/* Right: Fix Selection & Quantitative Aftermath */}
            <div className="min-w-0 space-y-4 rounded-[24px] border border-[#dadce0] bg-white p-5 shadow-m3-1 lg:col-span-6">
              <h3 className="text-sm font-semibold text-[#1f1f1f]">{activeNm.promptZh}</h3>

              <div className="space-y-2.5">
                {activeNm.options.map((opt) => {
                  const sel = chosenNmOptId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={nmLocked}
                      aria-pressed={sel}
                      onClick={() => setChosenNmOptId(opt.id)}
                      className={`w-full rounded-xl border p-3.5 text-left transition ${
                        nmLocked
                          ? opt.isOptimal
                            ? 'border-[#137333] bg-[#e6f4ea]/70'
                            : sel
                            ? 'border-[#c5221f] bg-[#fce8e6]/60'
                            : 'border-[#e8eaed] bg-white opacity-75'
                          : sel
                          ? 'border-[#1a73e8] bg-[#e8f0fe]/60 ring-1 ring-[#1a73e8]'
                          : 'border-[#dadce0] bg-white hover:bg-[#f8f9fa]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#1f1f1f]">
                        {sel && t('你的选择 · ', 'Your choice · ')}{nmLocked && opt.isOptimal && t('本题参考 · ', 'Reference · ')}{opt.labelZh}
                      </div>
                      {nmLocked && (
                        <div className="mt-2 space-y-2">
                          <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                            <span className="rounded bg-white px-2 py-0.5 ring-1 ring-[#dadce0]">
                              {t('示例 OFV', 'Example OFV')} {opt.resultingOfv ?? t('不可用', 'Unavailable')}
                            </span>
                            <span className="rounded bg-white px-2 py-0.5 ring-1 ring-[#dadce0]">
                              {t('示例 κ', 'Example κ')} {opt.resultingKappa ?? t('不可用', 'Unavailable')}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 font-bold ${
                                opt.covStepStatus === 'SUCCESSFUL'
                                  ? 'bg-[#e6f4ea] text-[#137333]'
                                  : 'bg-[#fce8e6] text-[#c5221f]'
                              }`}
                            >
                              {t('示例 $COV', 'Example $COV')} {opt.covStepStatus}
                            </span>
                          </div>
                          <p className="text-[11px] leading-relaxed text-[#444746]">{opt.critiqueZh}</p>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {!nmLocked ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!chosenNmOptId}
                    onClick={() => {
                      setNmLocked(true);
                      const selOpt = activeNm.options.find((o) => o.id === chosenNmOptId);
                      if (selOpt?.isOptimal) {
                        onCompleteLab?.(activeNm.id);
                      }
                    }}
                    className={`rounded-full px-5 py-2 text-xs font-semibold transition ${
                      chosenNmOptId
                        ? 'bg-[#1a73e8] text-white hover:bg-[#1557b0]'
                        : 'cursor-not-allowed bg-[#e8eaed] text-[#5f6368]'
                    }`}
                  >
                    {t('提交排障选择并查看教学对照', 'Submit and compare')}
                  </button>
                </div>
              ) : (
                chosenNmOpt && (
                  <>
                    <ClinicLogReview lesson={activeNm} choice={chosenNmOpt} />
                    <button type="button" onClick={() => selectNmCase(activeNm.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#dadce0] px-4 py-2 text-xs font-medium">
                      <RotateCcw className="h-3.5 w-3.5" />{t('重新作答', 'Try again')}
                    </button>
                  </>
                )
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
