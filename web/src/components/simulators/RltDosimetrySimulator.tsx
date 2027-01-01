import { PlotMath } from '../PlotMath';
import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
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
import { RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { simulateRltDosimetry } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_RLT = {
  activityPerCycle_GBq: 7.4,
  cycles: 6,
  tHalfPhys_hr: 159.5,
  tHalfBiolNormal_hr: 42,
  clcr_mLMin: 100,
  renalFraction: 0.8,
};

export const RltDosimetrySimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_RLT));
  const res = useMemo(() => simulateRltDosimetry(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('教学模型假设正常肾功能时肾脏吸收剂量系数为 0.43 Gy/GBq。下方快捷按钮只改变 CLcr。', 'Normal renal function assumes a renal absorbed dose coefficient of 0.43 Gy/GBq. Presets change CLcr only.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_RLT))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('核素活度、周期与肾功能参数', 'Activity, cycles and renal function')}
          </h4>
          <Slider
            label={t('患者肌酐清除率 CLcr', 'Creatinine clearance CLcr')}
            value={inp.clcr_mLMin}
            {...sliderDomains.rlt_dosimetry.clcr_mLMin}
            onChange={(v) => setInp((p) => ({ ...p, clcr_mLMin: v }))}
          />
          <Slider
            label={t('单周期给药活度 (Activity)', 'Activity per cycle')}
            value={inp.activityPerCycle_GBq}
            {...sliderDomains.rlt_dosimetry.activityPerCycle_GBq}
            onChange={(v) => setInp((p) => ({ ...p, activityPerCycle_GBq: v }))}
          />
          <Slider
            label={t('累计给药周期数 (Cycles)', 'Total cycles')}
            value={inp.cycles}
            {...sliderDomains.rlt_dosimetry.cycles}
            onChange={(v) => setInp((p) => ({ ...p, cycles: v }))}
          />
          <Slider
            label={t('正常肾生物清除半衰期', 'Normal renal biological half-life')}
            value={inp.tHalfBiolNormal_hr}
            {...sliderDomains.rlt_dosimetry.tHalfBiolNormal_hr}
            onChange={(v) => setInp((p) => ({ ...p, tHalfBiolNormal_hr: v }))}
          />

          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              onClick={() => setInp(p => ({ ...p, clcr_mLMin: 100 }))}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
            >
              {t('正常肾功能 (100)', 'Normal (100)')}
            </button>
            <button
              onClick={() => setInp(p => ({ ...p, clcr_mLMin: 45 }))}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 hover:bg-amber-50"
            >
              {t('中度肾损 (45)', 'Moderate impairment (45)')}
            </button>
            <button
              onClick={() => setInp(p => ({ ...p, clcr_mLMin: 25 }))}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50"
            >
              {t('重度肾损 (25)', 'Severe impairment (25)')}
            </button>
          </div>

          <div
            className={`rounded-lg border p-2.5 text-xs ${
              res.exceedsEbrtKidneyLimit
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {res.exceedsEbrtKidneyLimit ? (
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              )}
              {res.exceedsEbrtKidneyLimit
                ? t(`肾脏累计 ${res.kidneyTotalDose_Gy} Gy 越过 EBRT 23 Gy 参考线`, `Cumulative kidney dose ${res.kidneyTotalDose_Gy} Gy exceeds the 23 Gy EBRT reference.`)
                : t(`肾脏累计 ${res.kidneyTotalDose_Gy} Gy 未超过 EBRT 23 Gy 参考线`, `Cumulative kidney dose of ${res.kidneyTotalDose_Gy} Gy is at or below the 23 Gy EBRT reference.`)}
            </div>
            <p className="mt-1 text-[11px] opacity-85">
              {t('外照射参考值仅用于比较。本模型未考虑剂量率、组织修复和个体分布，无法确定核药耐受限值或减量方案。', 'External-beam values are for comparison only. This model omits dose rate, tissue repair and individual distribution, so it cannot determine tolerance limits or dose reductions.')}
            </p>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label={t('有效半衰期 T1/2,eff', 'Effective half-life')}
              value={`${res.tHalfEff_hr} hr`}
              tone="indigo"
              sub={t(`生物 ${res.tHalfBiolPatient_hr}h | 物理 ${inp.tHalfPhys_hr}h`, `Biological ${res.tHalfBiolPatient_hr} h | Physical ${inp.tHalfPhys_hr} h`)}
            />
            <KpiCard
              label={t('肾脏累计吸收剂量', 'Cumulative renal dose')}
              value={`${res.kidneyTotalDose_Gy} Gy`}
              tone={res.kidneyTotalDose_Gy > 28 ? 'rose' : res.exceedsEbrtKidneyLimit ? 'amber' : 'emerald'}
              sub={t(`单周期 ${res.kidneyDosePerCycle_Gy} Gy`, `${res.kidneyDosePerCycle_Gy} Gy per cycle`)}
            />
            <KpiCard
              label={t('红骨髓累计剂量', 'Cumulative marrow dose')}
              value={`${res.redMarrowTotalDose_Gy} Gy`}
              tone={res.exceedsMarrowLimit ? 'rose' : 'emerald'}
              sub={t('传统参考限值 ~2.0 Gy', 'Historical reference ~2.0 Gy')}
            />
            <KpiCard
              label={t('唾液腺累计剂量', 'Cumulative salivary dose')}
              value={`${res.salivaryTotalDose_Gy} Gy`}
              tone="slate"
              sub={t('口干症 (Xerostomia) 来源', 'Associated with xerostomia')}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('肾脏残余放射性活度时间曲线（物理衰变 vs 正常有效清除 vs 当前患者有效清除）', 'Renal activity over time · Physical decay alone versus effective decay at normal and current renal function')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.timeActivityCurve} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="hour" unit="h" fontSize={11} />
                  <YAxis domain={[0, 100]} unit="%" fontSize={11} />
                  <Tooltip formatter={(val: number, name: string) => [`${val}%`, name]} labelFormatter={(h) => t(`给药后 ${h} 小时`, `${h} hours post-dose`)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="physicalOnlyPct" name={t(`纯物理衰变（${inp.tHalfPhys_hr} 小时）`, `Physical decay (${inp.tHalfPhys_hr} h)`)} stroke="#94a3b8" strokeDasharray="5 5" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="effectiveNormalPct" name={t('正常肾功能有效残余 (CLcr 100)', 'Normal (CLcr 100)')} stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="effectivePatientPct" name={t(`当前患者有效残余 (CLcr ${inp.clcr_mLMin})`, `Current (CLcr ${inp.clcr_mLMin})`)} stroke="#e11d48" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="rlt_dosimetry"
              rows={[
                {
                  latex: String.raw`\begin{aligned}\lambda_p&=\ln(2)/T_p,\quad \lambda_b=\ln(2)/T_b\\r&=\min(1.5,\max(0.15,CL_{\rm cr}/100))\\\lambda_c&=\lambda_b(1-f+fr)\end{aligned}`,
                  note: t(`物理和正常生物半衰期分别为 ${inp.tHalfPhys_hr} 和 ${inp.tHalfBiolNormal_hr} 小时。将肌酐清除率（mL/min）与 100 比较，仅缩放肾清除占比 f = ${inp.renalFraction} 对应的部分。`, `Physical and normal biological half-lives are ${inp.tHalfPhys_hr} and ${inp.tHalfBiolNormal_hr} h. Compare creatinine clearance (mL/min) with 100 and scale only the renal fraction f = ${inp.renalFraction}.`),
                },
                {
                  latex: String.raw`\begin{aligned}A_p(t)&=100e^{-\lambda_p t}\\A_{\rm normal}(t)&=100e^{-(\lambda_p+\lambda_b)t}\\A_{\rm current}(t)&=100e^{-(\lambda_p+\lambda_c)t}\end{aligned}`,
                  note: t('从单次给药时的 100% 起，每 8 小时取点至 240 小时。有效速率为物理衰变与相应生物清除速率之和。', 'Each curve starts at 100% after one dose and is sampled every 8 h through 240 h. Effective rates add physical decay to biological clearance.'),
                },
                {
                  latex: String.raw`\begin{aligned}s&=\frac{\lambda_p+\lambda_b}{\lambda_p+\lambda_c},\qquad A=nA_0\\D_{\rm kidney}&=0.43 A s\\D_{\rm marrow}&=0.035 A (0.65+0.35s)\\D_{\rm salivary}&=0.63 A (0.85+0.15s)\end{aligned}`,
                  note: t('A 为 n 个周期的总给药活度（GBq）。s 为相对正常组的驻留时间比。按题设系数（Gy/GBq）估算累计吸收剂量（Gy），未考虑组织修复。', 'A is total administered activity (GBq) over n cycles. The residence time ratio s compares current with normal function. Assumed coefficients (Gy/GBq) give cumulative absorbed doses (Gy) without tissue repair.'),
                },
              ]}
              scope={t('假设一级清除。单周期活度和周期数改变累积吸收剂量，不改变归一化的残余活度曲线。23 Gy 与 2 Gy 仅供教学比较，不能判定临床耐受性。', 'Clearance is first order. Activity per cycle and cycle count change cumulative absorbed doses while the normalized curves stay fixed. The 23 Gy and 2 Gy references cannot establish clinical tolerability.')}
              example={t(`给药后 48 小时，正常组残余 ${res.timeActivityCurve[6].effectiveNormalPct}%，当前患者残余 ${res.timeActivityCurve[6].effectivePatientPct}%。`, `At 48 h, ${res.timeActivityCurve[6].effectiveNormalPct}% remains with normal function and ${res.timeActivityCurve[6].effectivePatientPct}% with current renal function.`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
