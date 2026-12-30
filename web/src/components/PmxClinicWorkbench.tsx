import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  Database,
  RotateCcw,
  Terminal,
  Wrench,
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
  applyRowsRepair,
  computeRowNca,
  DIRTY_DATA_LABS,
  evaluateDirtyDataLab,
  NONMEM_CLINIC_CASES,
} from '@web/engine/pmxClinicEngine';
import { useModeTabs } from './useModeTabs';

type ClinicMode = 'NMTRAN_QC' | 'NONMEM_LST';

export const PmxClinicWorkbench: React.FC<{
  completedClinicIds?: string[];
  onCompleteLab?: (labId: string) => void;
}> = ({ completedClinicIds = [], onCompleteLab }) => {
  const [mode, setMode] = useState<ClinicMode>('NMTRAN_QC');
  const { tabProps, panelProps } = useModeTabs(['NMTRAN_QC', 'NONMEM_LST'], mode, setMode);

  // Module 1: NM-TRAN Dirty-Data QC state
  const [activeLabId, setActiveLabId] = useState<string>(DIRTY_DATA_LABS[0].id);
  const [flaggedRowIds, setFlaggedRowIds] = useState<number[]>([]);
  const [chosenFixId, setChosenFixId] = useState<string>('');
  const [qcLocked, setQcLocked] = useState<boolean>(false);

  // Module 2: NONMEM .lst Clinic state
  const [activeNmId, setActiveNmId] = useState<string>(NONMEM_CLINIC_CASES[0].id);
  const [chosenNmOptId, setChosenNmOptId] = useState<string>('');
  const [nmLocked, setNmLocked] = useState<boolean>(false);

  const activeLab = useMemo(
    () => DIRTY_DATA_LABS.find((l) => l.id === activeLabId) ?? DIRTY_DATA_LABS[0],
    [activeLabId]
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

  const rawNca = useMemo(
    () => computeRowNca(activeLab.rows, activeLab.dose_mg),
    [activeLab]
  );
  const previewRepairedRows = useMemo(
    () => applyRowsRepair(activeLab.rows, flaggedRowIds),
    [activeLab, flaggedRowIds]
  );
  const repairedNca = useMemo(
    () => computeRowNca(previewRepairedRows, activeLab.dose_mg),
    [previewRepairedRows, activeLab.dose_mg]
  );

  const qcEval = useMemo(
    () => (qcLocked ? evaluateDirtyDataLab(activeLab, flaggedRowIds, chosenFixId) : null),
    [qcLocked, activeLab, flaggedRowIds, chosenFixId]
  );

  const chartData = useMemo(() => {
    const rawMap = new Map<number, number>();
    const repMap = new Map<number, number>();
    const times = new Set<number>();

    for (const r of activeLab.rows) {
      if (r.evid === 0 && r.mdv === 0) {
        times.add(r.time_hr);
        rawMap.set(r.time_hr, r.dv_ngMl);
      }
    }
    for (const r of previewRepairedRows) {
      if (r.evid === 0 && r.mdv === 0) {
        times.add(r.time_hr);
        repMap.set(r.time_hr, r.dv_ngMl);
      }
    }
    return Array.from(times)
      .sort((a, b) => a - b)
      .map((t) => ({
        time_hr: t,
        rawDv: rawMap.get(t) ?? null,
        repairedDv: repMap.get(t) ?? null,
      }));
  }, [activeLab, previewRepairedRows]);

  const activeNm = useMemo(
    () => NONMEM_CLINIC_CASES.find((c) => c.id === activeNmId) ?? NONMEM_CLINIC_CASES[0],
    [activeNmId]
  );
  const chosenNmOpt = activeNm.options.find((o) => o.id === chosenNmOptId);

  const selectNmCase = (nmId: string) => {
    setActiveNmId(nmId);
    setChosenNmOptId('');
    setNmLocked(false);
  };

  return (
    <div className="space-y-6">
      {/* Mode Selector Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[#dadce0] bg-white p-6 shadow-m3-1">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1967d2]">
            <Wrench className="h-4 w-4" />
            Hands-On PMx Data Wrangling & NONMEM Debugging Clinic
          </div>
          <h2 className="mt-1 font-display text-lg font-semibold text-[#1f1f1f]">
            PMx 实战动手排错工坊：NM-TRAN 脏数据质检 & NONMEM .lst 报错诊所
          </h2>
          <p className="mt-1 text-xs text-[#5f6368]">
            还原美国药企定量药理学家日常最高频的 12 项一线硬核实操：在真实 NM-TRAN 数据表中定位污染行并实时重算 NCA，以及解读报错 `.lst` 输出并修复控制流。
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="PMx Clinic Modes">
          <button
            type="button"
            {...tabProps('NMTRAN_QC')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition ${
              mode === 'NMTRAN_QC'
                ? 'bg-[#1a73e8] text-white shadow-sm'
                : 'border border-[#dadce0] bg-white text-[#444746] hover:bg-[#f0f4f9]'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            NM-TRAN 脏数据质检 (6 案)
          </button>
          <button
            type="button"
            {...tabProps('NONMEM_LST')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition ${
              mode === 'NONMEM_LST'
                ? 'bg-[#1a73e8] text-white shadow-sm'
                : 'border border-[#dadce0] bg-white text-[#444746] hover:bg-[#f0f4f9]'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            NONMEM .lst 报错诊所 (6 案)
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
            {DIRTY_DATA_LABS.map((lab) => {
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
                  重置勾选
                </button>
              </div>

              <p className="rounded-xl bg-[#f8f9fa] p-3 text-xs leading-relaxed text-[#444746] ring-1 ring-[#e8eaed]">
                <strong>任务背景：</strong> {activeLab.scenarioZh}
              </p>

              <div className="text-xs font-semibold text-[#1f1f1f]">
                第一步：点击勾选下表中你认为存在数据缺陷/污染的 NM-TRAN 记录行（已勾选 {flaggedRowIds.length} 行）
              </div>

              <div role="region" aria-label="NM-TRAN 数据表" tabIndex={0} className="overflow-x-auto rounded-xl border border-[#dadce0]">
                <table className="w-full border-collapse text-left font-mono text-[11px]">
                  <thead className="bg-[#f0f4f9] text-[#444746]">
                    <tr>
                      <th className="px-2.5 py-2">标记</th>
                      <th className="px-2 py-2">ID</th>
                      <th className="px-2 py-2">TIME(h)</th>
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
                              readOnly
                              aria-label={`Flag NM-TRAN row ${r.rowId}`}
                              className="h-3.5 w-3.5 accent-[#1a73e8]"
                            />
                          </td>
                          <td className="px-2 py-2">{r.id}</td>
                          <td className="px-2 py-2 font-semibold">{r.time_hr}</td>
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
                  第二步：选择最符合 US Pharma / FDA PopPK 规范的数据修复策略
                </div>
                <div className="space-y-2">
                  {activeLab.fixOptions.map((opt) => {
                    const selected = chosenFixId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={qcLocked}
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
                        <div className="text-xs font-semibold text-[#1f1f1f]">{opt.labelZh}</div>
                        <p className="mt-1 text-[11px] text-[#5f6368]">{opt.descZh}</p>
                        {qcLocked && (
                          <p className="mt-1.5 text-[11px] font-medium text-[#1f1f1f]">
                            评审点评：{opt.critiqueZh}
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
                      const ev = evaluateDirtyDataLab(activeLab, flaggedRowIds, chosenFixId);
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
                    提交质检定位并核验修复后 NCA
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
                      数据质检得分：{qcEval.score} / 100
                    </span>
                    <span className="font-mono text-[11px]">
                      命中 {qcEval.hits}/{qcEval.trueCorruptedIds.length} · 误标 {qcEval.falsePositives}
                    </span>
                  </div>
                  <p className="mt-1.5">{qcEval.feedbackZh}</p>
                  <p className="mt-2 border-t border-current/15 pt-2 text-[11px]">
                    <strong>工业界铁律：</strong> {activeLab.pmxRuleTakeawayZh}
                  </p>
                </div>
              )}
            </div>

            {/* Right: Live Raw vs Repaired PK Profile & NCA Delta */}
            <div className="min-w-0 space-y-4 rounded-[24px] border border-[#dadce0] bg-white p-5 shadow-m3-1 lg:col-span-5">
              <div className="text-xs font-semibold text-[#1f1f1f]">
                实时 PK 曲线与修复前后 NCA 指标对比
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 4, left: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                    <XAxis dataKey="time_hr" unit="h" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line
                      type="monotone"
                      dataKey="rawDv"
                      name="原始未洗数据 DV (ng/mL)"
                      stroke="#d93025"
                      strokeDasharray="4 4"
                      strokeWidth={2}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="repairedDv"
                      name="按当前勾选修复后 DV"
                      stroke="#1a73e8"
                      strokeWidth={2.5}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                <NcaCompareCard
                  label="Cmax (ng/mL)"
                  raw={`${rawNca.cmax_ngMl}`}
                  repaired={`${repairedNca.cmax_ngMl}`}
                />
                <NcaCompareCard
                  label="AUC0-t (ng·h/mL)"
                  raw={`${rawNca.auc0t_ngHrMl}`}
                  repaired={`${repairedNca.auc0t_ngHrMl}`}
                />
                <NcaCompareCard
                  label="表观 t1/2 (h)"
                  raw={`${rawNca.tHalf_hr}`}
                  repaired={`${repairedNca.tHalf_hr}`}
                />
                <NcaCompareCard
                  label="CL/F (L/h)"
                  raw={`${rawNca.clOverF_Lhr}`}
                  repaired={`${repairedNca.clOverF_Lhr}`}
                />
              </div>

              <div className="rounded-xl border border-[#e8eaed] bg-[#f8f9fa] p-3.5 text-[11px] leading-relaxed text-[#444746]">
                <strong className="text-[#1f1f1f]">FDA 审评关联：</strong> {activeLab.regulatoryImpactZh}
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
            {NONMEM_CLINIC_CASES.map((nm) => {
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
                    问题控制流 ({activeNm.code}.ctl)
                  </span>
                  <span className="font-mono text-[11px] text-rose-300">
                    OFV={activeNm.baselineOfv} | κ={activeNm.baselineKappa}
                  </span>
                </div>
                <pre role="region" aria-label="问题控制流" tabIndex={0} className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-sky-100 focus-visible:-outline-offset-2">
                  <code>{activeNm.controlStreamExcerpt}</code>
                </pre>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#f5c2c0] bg-[#1e1e1f] text-rose-100">
                <div className="border-b border-rose-900/50 bg-rose-950/60 px-4 py-2 font-mono text-[11px] font-bold text-rose-300">
                  NONMEM .lst 报错与诊断摘要
                </div>
                <pre role="region" aria-label="NONMEM .lst 报错与诊断摘要" tabIndex={0} className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-rose-100 focus-visible:-outline-offset-2">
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
                      <div className="text-xs font-semibold text-[#1f1f1f]">{opt.labelZh}</div>
                      {nmLocked && (
                        <div className="mt-2 space-y-2">
                          <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                            <span className="rounded bg-white px-2 py-0.5 ring-1 ring-[#dadce0]">
                              修复后 OFV: {opt.resultingOfv}
                            </span>
                            <span className="rounded bg-white px-2 py-0.5 ring-1 ring-[#dadce0]">
                              条件数 κ: {opt.resultingKappa}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 font-bold ${
                                opt.covStepStatus === 'SUCCESSFUL'
                                  ? 'bg-[#e6f4ea] text-[#137333]'
                                  : 'bg-[#fce8e6] text-[#c5221f]'
                              }`}
                            >
                              $COV: {opt.covStepStatus}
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
                    锁定排障方案并运行修复控制流
                  </button>
                </div>
              ) : (
                chosenNmOpt && (
                  <div className="space-y-3">
                    <div className="overflow-hidden rounded-xl border border-[#dadce0] bg-slate-950">
                      <div className="bg-slate-900 px-3.5 py-2 font-mono text-[11px] font-semibold text-emerald-300">
                        修复后参考控制流片段
                      </div>
                      <pre role="region" aria-label="修复后参考控制流片段" tabIndex={0} className="overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed text-emerald-100 focus-visible:-outline-offset-2">
                        <code>
                          {(activeNm.options.find((o) => o.isOptimal) ?? chosenNmOpt).codeFixSnippet}
                        </code>
                      </pre>
                    </div>
                    <div className="rounded-xl border border-[#a8c7fa] bg-[#f0f4f9] p-3 text-xs text-[#1967d2]">
                      <strong>核心排障原则：</strong> {activeNm.takeawayZh}
                    </div>
                  </div>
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

const NcaCompareCard: React.FC<{ label: string; raw: string; repaired: string }> = ({
  label,
  raw,
  repaired,
}) => (
  <div className="rounded-xl border border-[#e8eaed] bg-[#f8f9fa] p-3">
    <div className="text-[10px] font-medium text-[#5f6368]">{label}</div>
    <div className="mt-1 flex items-baseline justify-between font-mono">
      <span className="text-[11px] text-[#c5221f] line-through">{raw}</span>
      <span className="text-sm font-bold text-[#137333]">{repaired}</span>
    </div>
  </div>
);
