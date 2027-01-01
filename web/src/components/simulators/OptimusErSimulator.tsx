import { PlotMath } from '../PlotMath';
import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { simulateOptimusTradeoff } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_OPT = {
  selectedDose_mg: 480,
  d50Abs_mg: 140,
  aucMax_ugHrMl: 95,
  ec50Eff_ugHrMl: 35,
  emaxOrrPct: 45,
  giToxSlopePer100mg: 0.22,
  tabletStrength_mg: 120,
};

export const OptimusErSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_OPT));
  const res = useMemo(() => simulateOptimusTradeoff(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('请从指标卡读取当前输入对应的结果。图中仅展示预设网格，竖线标出所选剂量。', 'Use the cards for the selected dose. The chart samples a fixed grid and the vertical line marks the selected dose.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_OPT))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('剂量优化与药动参数', 'Dose optimization and PK')}
          </h4>
          <Slider
            label={t('评估候选剂量 (QD)', 'Candidate daily dose')}
            value={inp.selectedDose_mg}
            {...sliderDomains.optimus_er_tradeoff.selectedDose_mg}
            onChange={(v) => setInp((p) => ({ ...p, selectedDose_mg: v }))}
          />
          <Slider
            label={t('吸收饱和半数剂量 D50,abs', 'Half-saturation dose D50,abs')}
            value={inp.d50Abs_mg}
            {...sliderDomains.optimus_er_tradeoff.d50Abs_mg}
            onChange={(v) => setInp((p) => ({ ...p, d50Abs_mg: v }))}
          />
          <Slider
            label={t('疗效半数暴露 EC50,eff', 'Exposure at half-maximal efficacy (EC50,eff)')}
            value={inp.ec50Eff_ugHrMl}
            {...sliderDomains.optimus_er_tradeoff.ec50Eff_ugHrMl}
            onChange={(v) => setInp((p) => ({ ...p, ec50Eff_ugHrMl: v }))}
          />
          <Slider
            label={t('胃肠道局部剂量毒性斜率 β_GI', 'Local GI toxicity slope β_GI')}
            value={inp.giToxSlopePer100mg}
            {...sliderDomains.optimus_er_tradeoff.giToxSlopePer100mg}
            onChange={(v) => setInp((p) => ({ ...p, giToxSlopePer100mg: v }))}
          />
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-3 text-xs text-indigo-900">
            <div className="font-semibold">
              {t('本演示网格中 CUI 最高的输入为', 'Highest CUI on the example grid at')} {res.optimalDose_mg} mg
            </div>
            <p className="mt-1 text-[11px] text-indigo-800/80">
              {t('CUI = ORR (%) − 1.2 × ≥3 级不良事件发生率 (%)。网格按未舍入的 CUI 排序。当前输入按', 'CUI = ORR (%) − 1.2 × grade ≥3 AE rate (%). Grid ranking uses unrounded CUI. At')} {inp.tabletStrength_mg} {t('mg/片向上取整为', 'mg/tablet, the tablet count rounds up to')}{' '}
              <strong>{res.selectedPoint.tabletsPerDay} {t('片', 'tablets')}</strong>{t('，仅用于表示负担。模型按输入的', ' for pill burden only. The model uses')} {inp.selectedDose_mg} {t('mg 计算，AUC 达饱和上限的', 'mg, reaching')}{' '}
              <strong>{Math.round(100 * inp.selectedDose_mg / (inp.d50Abs_mg + inp.selectedDose_mg))}%</strong>{t('。', ' of the AUC ceiling.')}
            </p>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label={t('稳态系统暴露 AUCss', 'Steady-state systemic AUCss')}
              value={`${res.selectedPoint.auc_ugHrMl} µg·h/mL`}
              tone="indigo"
              sub={t(`饱和上限 ${inp.aucMax_ugHrMl}`, `Saturation limit ${inp.aucMax_ugHrMl}`)}
            />
            <KpiCard
              label={t('预测客观缓解率 ORR', 'Predicted objective response rate (ORR)')}
              value={`${res.selectedPoint.orrPct}%`}
              tone="emerald"
              sub={t(`Emax 参数 ${inp.emaxOrrPct}%`, `Emax parameter ${inp.emaxOrrPct}%`)}
            />
            <KpiCard
              label={t('预测 Grade ≥3 AE', 'Predicted grade ≥3 AE risk')}
              value={`${res.selectedPoint.grade3AePct}%`}
              tone={res.selectedPoint.grade3AePct > 35 ? 'rose' : 'amber'}
              sub={t('系统暴露 + 局部 GI 负荷', 'Systemic exposure + local GI burden')}
            />
            <KpiCard
              label={t('每日服药负担', 'Daily pill burden')}
              value={t(`${res.selectedPoint.tabletsPerDay} 片/天`, `${res.selectedPoint.tabletsPerDay} tablets/day`)}
              tone={res.selectedPoint.tabletsPerDay >= 6 ? 'rose' : 'slate'}
              sub={t(`临床效用指数 CUI: ${res.selectedPoint.utilityIndex}`, `Clinical utility index ${res.selectedPoint.utilityIndex}`)}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('吸收饱和 AUC（柱状，右轴）vs ORR 疗效平台 & Grade ≥3 毒性曲线（左轴）', 'Saturable AUC (bars, right) vs ORR and grade ≥3 toxicity (left)')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={res.curve} margin={{ top: 20, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="dose_mg" type="number" domain={[0, 1020]} ticks={res.curve.map(p => p.dose_mg)} unit="mg" fontSize={11} />
                  <YAxis yAxisId="left" domain={[0, 80]} unit="%" fontSize={11} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} fontSize={11} />
                  <Tooltip labelFormatter={dose => `${dose} mg`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine
                    yAxisId="left"
                    x={inp.selectedDose_mg}
                    stroke="#0c8ce9"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    label={{ value: t(`当前 ${inp.selectedDose_mg}mg`, `Selected ${inp.selectedDose_mg} mg`), position: 'top', fill: '#006ec7', fontSize: 10 }}
                  />
                  <Bar yAxisId="right" dataKey="auc_ugHrMl" name="AUCss (µg·h/mL)" fill="#cbd5e1" maxBarSize={18} radius={[4, 4, 0, 0]} />
                  <Line yAxisId="left" type="monotone" dataKey="orrPct" name="ORR (%)" stroke="#059669" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line yAxisId="left" type="monotone" dataKey="grade3AePct" name={t('≥3 级不良事件（%）', 'Grade ≥3 adverse events (%)')} stroke="#e11d48" strokeWidth={2.5} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="optimus_er_tradeoff"
              rows={[
                {
                  latex: String.raw`A=\frac{A_{\max}D}{D_{50}+D}`,
                  note: t(`每日一次，剂量 D 和半饱和剂量 D₅₀ 均以 mg 计。柱高 A 为稳态 AUC，上限为 ${inp.aucMax_ugHrMl} µg·h/mL。`, `D is the once-daily dose and D₅₀ the half-saturation dose, both in mg. Bar height A is steady-state AUC with a ceiling of ${inp.aucMax_ugHrMl} µg·h/mL.`),
                },
                {
                  latex: String.raw`\mathrm{ORR}=\frac{E_{\max}A^{1.5}}{EC_{50}^{1.5}+A^{1.5}}`,
                  note: t(`Emax 为 ${inp.emaxOrrPct}%，A 等于 EC₅₀ 时达到其一半。口服 AUC 受限，缓解率平台低于 Emax。`, `Emax is ${inp.emaxOrrPct}%. ORR reaches half of Emax at A = EC₅₀. Saturable oral exposure limits the plateau to less than Emax.`),
                },
                {
                  latex: String.raw`\begin{aligned}z&=-2.6+0.022A+\beta_{\rm GI}D/100\\\mathrm{AE}_{\ge3}&=100/(1+e^{-z})\end{aligned}`,
                  note: t('≥3 级不良事件率（%）取决于系统暴露和局部剂量。βGI 为每增加 100 mg 带来的局部对数优势增量。', 'Grade ≥3 AE rate (%) depends on exposure and local dose. βGI is the local increase in log odds per 100 mg.'),
                },
              ]}
              scope={t('仅比较固定网格上的模拟率。所选剂量单独计算，片数取整不改变实际模型剂量。', 'The curves compare modeled rates on a fixed grid. The selected dose is evaluated separately. Rounding tablet count leaves that dose unchanged.')}
              example={t(`每日 ${inp.selectedDose_mg} mg 对应 AUC ${res.selectedPoint.auc_ugHrMl} µg·h/mL、ORR ${res.selectedPoint.orrPct}% 和 ≥3 级不良事件率 ${res.selectedPoint.grade3AePct}%。`, `At ${inp.selectedDose_mg} mg daily, AUC is ${res.selectedPoint.auc_ugHrMl} µg·h/mL, ORR is ${res.selectedPoint.orrPct}% and grade ≥3 AE rate is ${res.selectedPoint.grade3AePct}%.`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
