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
import { RotateCcw } from 'lucide-react';
import { simulateAdcMultiAnalyte } from '@web/engine/pkpdEngine';
import { KpiCard, Slider, useDosePlot } from './TceMabelSudSimulator';

const DEFAULT_ADC = {
  dose_mgKg: 5.4,
  dar: 8,
  ddiAucFactor: 1.0,
  renalFactor: 1.0,
  linkerDeconjRate_perDay: 0.035,
};

export const ADC_DDI_EXAMPLE = { ...DEFAULT_ADC, ddiAucFactor: 1.2 };

export const AdcMultiAnalyteSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_ADC));
  const res = useMemo(() => simulateAdcMultiAnalyte(inp), [inp]);
  const { plot, labelFormatter } = useDosePlot(res.series);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('每 3 周给药一次，共 3 次。左轴显示完整 ADC 和总抗体浓度（µg/mL），右轴显示游离载荷浓度（ng/mL）。', 'Three doses at 3-week intervals. Read intact ADC and total antibody on the left axis (µg/mL) and free payload on the right (ng/mL).')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_ADC))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('ADC 给药、DDI 与肾功能情景', 'ADC dosing, DDIs and renal function')}
          </h4>
          <Slider
            label={t('Q3W 静脉剂量', 'IV dose every 3 weeks')}
            value={inp.dose_mgKg}
            {...sliderDomains.adc_multianalyte.dose_mgKg}
            onChange={(v) => setInp((p) => ({ ...p, dose_mgKg: v }))}
          />
          <Slider
            label={t('CYP3A/OATP DDI 载荷暴露倍数', 'CYP3A/OATP interaction multiplier for payload exposure')}
            value={inp.ddiAucFactor}
            {...sliderDomains.adc_multianalyte.ddiAucFactor}
            onChange={(v) => setInp((p) => ({ ...p, ddiAucFactor: v }))}
          />
          <Slider
            label={t('载荷清除相对倍数 (基准 1)', 'Payload clearance relative to baseline (1×)')}
            value={inp.renalFactor}
            {...sliderDomains.adc_multianalyte.renalFactor}
            onChange={(v) => setInp((p) => ({ ...p, renalFactor: v }))}
          />
          <Slider
            label={t('血浆接头脱偶联速率 k_dec', 'Plasma deconjugation rate k_dec')}
            value={inp.linkerDeconjRate_perDay}
            {...sliderDomains.adc_multianalyte.linkerDeconjRate_perDay}
            onChange={(v) => setInp((p) => ({ ...p, linkerDeconjRate_perDay: v }))}
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              onClick={() => setInp(ADC_DDI_EXAMPLE)}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
            >
              {t('教学预设 · DDI 倍数', 'DDI multiplier presets')} {ADC_DDI_EXAMPLE.ddiAucFactor.toFixed(2)}×
            </button>
            <button
              onClick={() => setInp({ ...DEFAULT_ADC, dose_mgKg: 6.4, ddiAucFactor: 1.0, renalFactor: 0.65 })}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50"
            >
              {t('预设：6.4 mg/kg + 中度肾损', 'Preset · 6.4 mg/kg with moderate renal impairment')}
            </button>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label={t('完整 ADC 的 Cmax', 'Intact ADC Cmax')} value={`${res.adcCmax_ugMl} µg/mL`} tone="indigo" sub={t('DDI 和肾功能仅改变载荷清除率', 'DDI and renal factors affect only payload clearance')} />
            <KpiCard label={t('游离载荷的 Cmax', 'Free payload Cmax')} value={`${res.payloadCmax_ngMl} ng/mL`} tone="amber" sub={`C3 AUC: ${res.payloadAucCycle3_ngDayMl} ng·d/mL`} />
            <KpiCard
              label={t('模型 ≥3 级中性粒细胞减少风险', 'Predicted risk of grade ≥3 neutropenia')}
              value={`${res.neutropeniaG3Pct}%`}
              tone={res.neutropeniaG3Pct > 30 ? 'rose' : 'emerald'}
              sub={t('由第 3 周期游离载荷 AUC 驱动', 'Driven by cycle 3 free payload AUC')}
            />
            <KpiCard
              label={t('模型任何级别 ILD 风险', 'Predicted risk of any-grade ILD')}
              value={`${res.ildAnyGradePct}%`}
              tone={res.ildAnyGradePct > 14 ? 'rose' : 'amber'}
              sub={t('由 ADC 峰值和载荷 AUC 驱动', 'Driven by ADC peak and payload AUC')}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('三条曲线每 12 小时取点。卡片显示第 3 周期的连续时间峰值，AUC 覆盖第 42 至 63 天。当前 DAR 为', 'The chart samples every 12 h. The cards report continuous-time peaks in cycle 3 and payload AUC over days 42–63. Current DAR')} {inp.dar}{t('。', '.')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={plot} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" type="number" domain={[0, 63]} unit="d" fontSize={11} />
                  <YAxis yAxisId="left" fontSize={11} label={{ value: t('ADC 与总抗体（µg/mL）', 'ADC / total Ab (µg/mL)'), angle: -90, position: 'insideLeft', fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" fontSize={11} label={{ value: t('游离载荷（ng/mL）', 'Free payload (ng/mL)'), angle: 90, position: 'insideRight', fontSize: 10 }} />
                  <Tooltip labelFormatter={labelFormatter} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line yAxisId="left" type="linear" dataKey="totalAb_ugMl" name={t('总抗体（µg/mL）', 'Total antibody (µg/mL)')} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.8} dot={false} />
                  <Line yAxisId="left" type="linear" dataKey="adc_ugMl" name={t('完整 ADC（µg/mL）', 'Intact ADC (µg/mL)')} stroke="#006ec7" strokeWidth={2.2} dot={false} />
                  <Line yAxisId="right" type="linear" dataKey="payload_ngMl" name={t('游离载荷（ng/mL）', 'Free payload (ng/mL)')} stroke="#e11d48" strokeWidth={2.4} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="adc_multianalyte"
              rows={[
                {
                  latex: String.raw`\begin{aligned}D&=70d,\quad S(k)=\sum_{t_i\le t}e^{-k(t-t_i)}\\k_e&=0.42/3.2,\quad k_A=k_e+k_{\rm dec}\\k_B&=0.25/3.2,\quad k_P=\frac{280r}{45m}\end{aligned}`,
                  note: t('70 kg 患者在第 0、21、42 天静推 d mg/kg。速率单位为天⁻¹。肾清除倍数 r 和 DDI 倍数 m 只改变载荷清除。', 'The model gives d mg/kg as IV boluses on days 0, 21 and 42 at 70 kg. Rates are per day. Renal factor r and DDI factor m affect only payload clearance.'),
                },
                {
                  latex: String.raw`\begin{aligned}C_A&=\frac{D}{3.2}S(k_A)\\C_{\rm total}&=C_A+\frac{Dk_{\rm dec}}{3.2}\frac{S(k_B)-S(k_A)}{k_A-k_B}\end{aligned}`,
                  note: t('完整 ADC 与脱偶联抗体共用 3.2 L 分布容积。两者相加得到总抗体浓度（µg/mL）。', 'Intact ADC and deconjugated antibody share a 3.2 L volume. Their concentrations sum to total antibody (µg/mL).'),
                },
                {
                  latex: String.raw`\begin{aligned}q&=\mathrm{DAR}\frac{493}{150000}(k_{\rm dec}+0.35k_e)\\C_P&=\frac{1000Dq}{45}\frac{S(k_A)-S(k_P)}{k_P-k_A}\end{aligned}`,
                  note: t('游离载荷（ng/mL）来自脱偶联及 35% 的 ADC 消除途径。用分子量比换算质量，载荷分布容积为 45 L。', 'Free payload (ng/mL) comes from deconjugation and 35% of ADC elimination. The molecular weight ratio converts mass. Payload volume is 45 L.'),
                },
                {
                  latex: String.raw`\begin{aligned}A&=\int_{42}^{63}C_P(t)\,dt\\ \operatorname{logit}p_{\rm neut}&=-2.6+0.042A\\ \operatorname{logit}p_{\rm ILD}&=-2.9+0.011C_{A,\max}+0.018A\end{aligned}`,
                  note: t('A 为第 3 周期载荷 AUC（ng·天/mL），ADC 峰值以 µg/mL 计。中性粒细胞减少和 ILD 风险按题设系数计算，不能预测患者个体风险。', 'A is cycle 3 payload AUC (ng·d/mL). The ADC peak is in µg/mL. Neutropenia and ILD probabilities use illustrative coefficients and cannot predict individual risk.'),
                },
              ]}
              scope={t('线性叠加假设各速率恒定。静推时只有完整 ADC 和总抗体浓度跃升。图中每半天取点至第 63 天，可能错过连续时间峰值。', 'Linear superposition assumes constant rates. Only intact ADC and total antibody jump at each bolus. Half-day samples through day 63 can miss the continuous peak.')}
              example={t(`第 42.5 天，完整 ADC 为 ${res.series[85].adc_ugMl} µg/mL，总抗体为 ${res.series[85].totalAb_ugMl} µg/mL，载荷为 ${res.series[85].payload_ngMl} ng/mL。`, `On day 42.5, intact ADC is ${res.series[85].adc_ugMl} µg/mL, total antibody is ${res.series[85].totalAb_ugMl} µg/mL and payload is ${res.series[85].payload_ngMl} ng/mL.`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
