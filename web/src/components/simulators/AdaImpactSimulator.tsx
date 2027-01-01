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
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { simulateAdaImpact } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_ADA = {
  adaClMultiplier: 3.5,
  adaOnsetWeek: 8,
  isNeutralizing: true,
  assayDrugTolerance_ugMl: 5.0,
};

export const AdaImpactSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_ADA));
  const res = useMemo(() => simulateAdaImpact(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('模拟每两周皮下给药 150 mg，观察 52 周内的变化。模型假设每次剂量的 65% 立即吸收，清除率随时间变化。', 'Follow 150 mg SC doses every 2 weeks for 52 weeks. The model assumes immediate absorption of 65% of each dose and time-varying clearance.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_ADA))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('免疫原性特征与检测药物耐受性', 'Immunogenicity and assay drug tolerance')}
          </h4>
          <Slider
            label={t('ADA 清除率加速倍数（作用充分时）', 'Clearance multiplier at full ADA effect')}
            value={inp.adaClMultiplier}
            {...sliderDomains.ada_clearance_impact.adaClMultiplier}
            onChange={(v) => setInp((p) => ({ ...p, adaClMultiplier: v }))}
          />
          <Slider
            label={t('ADA 开始起作用的周次', 'Week ADA effects begin')}
            value={inp.adaOnsetWeek}
            {...sliderDomains.ada_clearance_impact.adaOnsetWeek}
            onChange={(v) => setInp((p) => ({ ...p, adaOnsetWeek: v }))}
          />
          <Slider
            label={t('ADA 检测方法药物耐受性上限', 'Drug tolerance limit of the ADA assay')}
            value={inp.assayDrugTolerance_ugMl}
            {...sliderDomains.ada_clearance_impact.assayDrugTolerance_ugMl}
            onChange={(v) => setInp((p) => ({ ...p, assayDrugTolerance_ugMl: v }))}
          />
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={inp.isNeutralizing}
              onChange={(e) => setInp((p) => ({ ...p, isNeutralizing: e.target.checked }))}
              className="h-4 w-4 rounded accent-rose-600"
            />
            {t('具备中和活性（NAb 提高表观 EC50）', 'Neutralizing antibodies increase apparent EC50')}
          </label>

          <div
            className={`rounded-lg border p-2.5 text-xs ${
              res.falseNegativeRiskAtWeek12
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {res.falseNegativeRiskAtWeek12 ? (
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              )}
              {res.falseNegativeRiskAtWeek12
                ? t(`存在药物干扰风险。W12 ADA− 参照谷浓 (${res.week12TroughAdaNeg_ugMl} µg/mL) > 方法耐受性 (${inp.assayDrugTolerance_ugMl} µg/mL)`, `Possible drug interference. The week 12 ADA− reference trough (${res.week12TroughAdaNeg_ugMl} µg/mL) exceeds assay tolerance (${inp.assayDrugTolerance_ugMl} µg/mL).`)
                : t(`W12 ADA− 参照谷浓未超过耐受性上限，仍需验证检测方法。`, 'The week 12 ADA− reference trough is within the tolerance limit. Assay validation is still needed.')}
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label={t('W12 谷浓 (ADA-)', 'Week 12 trough (ADA−)')} value={`${res.week12TroughAdaNeg_ugMl} µg/mL`} tone="indigo" />
            <KpiCard label={t('W52 谷浓 (ADA+)', 'Week 52 trough (ADA+)')} value={`${res.week52TroughAdaPos_ugMl} µg/mL`} tone={res.week52TroughAdaPos_ugMl < 5 ? 'rose' : 'emerald'} />
            <KpiCard label={t('W12 生物标志物降幅 (ADA+)', 'Week 12 biomarker reduction (ADA+)')} value={`${res.week12BiomarkerRedPct}%`} tone="emerald" sub={t('第 12 周相对基线', 'Change from baseline at week 12')} />
            <KpiCard label={t('W52 生物标志物降幅 (ADA+)', 'Week 52 biomarker reduction (ADA+)')} value={`${res.week52BiomarkerRedPct}%`} tone={res.week52BiomarkerRedPct < 35 ? 'rose' : 'emerald'} sub={t('第 52 周相对基线', 'Change from baseline at week 52')} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('52 周内两组的生物标志物降幅（左轴 %）和 ADA+ 组谷浓度（右轴 µg/mL）', 'Biomarker reduction in both groups (%, left) and ADA+ trough concentration (µg/mL, right) over 52 weeks')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="week" unit="w" fontSize={11} />
                  <YAxis yAxisId="left" domain={[0, 70]} unit="%" fontSize={11} />
                  <YAxis yAxisId="right" orientation="right" fontSize={11} />
                  <Tooltip labelFormatter={(w) => t(`第 ${w} 周`, `Week ${w}`)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine yAxisId="right" y={inp.assayDrugTolerance_ugMl} ifOverflow="extendDomain" stroke="#f59e0b" strokeDasharray="4 4" label={{ value: t('方法药物耐受线', 'Assay tolerance'), fill: '#d97706', fontSize: 10 }} />
                  <ReferenceDot yAxisId="right" x={12} y={res.week12TroughAdaNeg_ugMl} ifOverflow="extendDomain"
                    r={4} fill="#d97706" stroke="white" label={{ value: 'W12 ADA−', fontSize: 10, position: 'right' }} />
                  <Line yAxisId="left" type="monotone" dataKey="effectNegPct" name={t('ADA- 持久药效 (%)', 'ADA− effect (%)')} stroke="#059669" strokeWidth={2.2} dot={false} />
                  <Line yAxisId="left" type="monotone" dataKey="effectPosPct" name={inp.isNeutralizing ? t("ADA+/NAb+ 药效 (%)", 'ADA+/NAb+ effect (%)') : t("ADA+/NAb− 药效 (%)", 'ADA+/NAb− effect (%)')} stroke="#e11d48" strokeWidth={2.5} dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="troughPos_ugMl" name={t('ADA+ 血药谷浓 (µg/mL)', 'ADA+ trough (µg/mL)')} stroke="#6366f1" strokeDasharray="4 4" strokeWidth={1.8} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="ada_clearance_impact"
              rows={[
                {
                  latex: String.raw`\begin{aligned}a_w&=\max(0,w-w_0),\quad r_w=1-e^{-a_w/6}\\H_w&=a_w-6r_w,\quad A_w=H_w-H_{w-2}\end{aligned}`,
                  note: t('从第 w₀ 周起，ADA 作用比例 r 逐渐升高。A 为本次 2 周内 r 的积分（周）。', 'The ADA effect r rises from onset week w₀. A integrates r over the latest 2 weeks.'),
                },
                {
                  latex: String.raw`\begin{aligned}C_0&=0,\quad J=150(0.65)/5=19.5\\C_w&=(C_{w-2}+J)e^{-0.35[2+(M-1)A_w]}\end{aligned}`,
                  note: t('第 0 至 50 周每 2 周皮下注射 150 mg。V 为 5 L，基础 CL 为 0.25 L/天，故每周消除速率为 0.35。ADA+ 用所选清除倍数 M，ADA− 取 1。', 'The model uses 150 mg SC every 2 weeks from week 0 to 50. V is 5 L and baseline CL is 0.25 L/day, giving 0.35/week. Use the selected clearance multiplier M for ADA+ and 1 for ADA−.'),
                },
                {
                  latex: String.raw`E_w=\frac{62C_w}{6(1+3.5Nr_w)+C_w}`,
                  note: t('两组降幅 E（%）由给药前谷浓度 C（µg/mL）决定。仅 ADA+ 且有中和活性时 N 为 1，其余取 0。', 'Both reductions E (%) use predose trough C (µg/mL). N is 1 only for neutralizing ADA+, otherwise 0.'),
                },
              ]}
              scope={t('假设瞬时吸收。橙点为第 12 周 ADA− 参照谷浓度，仅与橙色虚线耐受上限比较，不能预测检测灵敏度。', 'Absorption is instantaneous. The assay limit screens the week 12 ADA− trough (orange dot) for interference and cannot predict assay sensitivity.')}
              example={t(`第 52 周 ADA+ 谷浓度为 ${res.week52TroughAdaPos_ugMl} µg/mL，降幅为 ${res.week52BiomarkerRedPct}%。`, `At week 52, the ADA+ trough is ${res.week52TroughAdaPos_ugMl} µg/mL and the reduction is ${res.week52BiomarkerRedPct}%.`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
