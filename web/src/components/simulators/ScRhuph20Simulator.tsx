import { PlotMath } from '../PlotMath';
import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { evaluateScRhuph20Bridge } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_SC = {
  scDose_mg: 1200,
  scBioavailability: 0.72,
  ivRefDose_mg: 480,
  sampleSizePerArm: 200,
  pkCvPct: 40,
};

export const ScRhuph20Simulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_SC));
  const res = useMemo(() => evaluateScRhuph20Bridge(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('假定清除率和给药间隔相同，比较 SC/IV 稳态浓度比。谷浓度比及其对数尺度标准误分别设为平均浓度相应值的 1.12 和 1.08 倍。', 'Compare steady-state SC/IV ratios assuming equal clearance and dosing intervals. The illustrative trough ratio is 1.12 times the average concentration ratio, and its log-scale SE is 1.08 times the corresponding SE for the average.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_SC))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('SC 固定剂量、生物利用度与桥接试验样本量', 'SC dose, bioavailability and bridge sample size')}
          </h4>
          <Slider
            label={t('SC rHuPH20 固定剂量 (Q4W)', 'Fixed SC dose with rHuPH20 (Q4W)')}
            value={inp.scDose_mg}
            {...sliderDomains.sc_rhuph20_ni_bridge.scDose_mg}
            onChange={(v) => setInp((p) => ({ ...p, scDose_mg: v }))}
          />
          <Slider
            label={t('皮下绝对生物利用度 (F_sc)', 'Absolute SC bioavailability F_sc')}
            value={inp.scBioavailability}
            {...sliderDomains.sc_rhuph20_ni_bridge.scBioavailability}
            onChange={(v) => setInp((p) => ({ ...p, scBioavailability: v }))}
          />
          <Slider
            label={t('IV 参比等效 4 周剂量', 'IV reference dose every 4 weeks')}
            value={inp.ivRefDose_mg}
            {...sliderDomains.sc_rhuph20_ni_bridge.ivRefDose_mg}
            onChange={(v) => setInp((p) => ({ ...p, ivRefDose_mg: v }))}
          />
          <Slider
            label={t('每组随机样本量 (N / arm)', 'Randomized participants per arm')}
            value={inp.sampleSizePerArm}
            {...sliderDomains.sc_rhuph20_ni_bridge.sampleSizePerArm}
            onChange={(v) => setInp((p) => ({ ...p, sampleSizePerArm: v }))}
          />
          <Slider
            label={t('群体暴露变异度 (CV%)', 'Population exposure variability (CV%)')}
            value={inp.pkCvPct}
            {...sliderDomains.sc_rhuph20_ni_bridge.pkCvPct}
            onChange={(v) => setInp((p) => ({ ...p, pkCvPct: v }))}
          />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label="Cavg,ss GMR"
              value={`${res.cavgGmr}`}
              tone={res.cavgLower90 >= 0.8 ? 'emerald' : 'rose'}
              sub={t(`90% CI 下限 = ${res.cavgLower90}`, `Lower limit of 90% CI = ${res.cavgLower90}`)}
            />
            <KpiCard
              label="Ctrough,ss GMR"
              value={`${res.ctroughGmr}`}
              tone={res.ctroughLower90 >= 0.8 ? 'emerald' : 'rose'}
              sub={t(`90% CI 下限 = ${res.ctroughLower90}`, `Lower limit of 90% CI = ${res.ctroughLower90}`)}
            />
            <KpiCard
              label={t('本例非劣效界值', 'Exercise NI margin')}
              value={res.passesCoPrimaryNi ? t('PASS (双达标)', 'PASS (both met)') : t('未达标', 'FAIL')}
              tone={res.passesCoPrimaryNi ? 'emerald' : 'rose'}
              sub={t('要求两项下限均 ≥0.80', 'Both lower limits must be ≥0.80')}
            />
            <KpiCard
              label={t('分析范围', 'Analysis scope')}
              value={t('稳态 PK', 'Steady-state PK')}
              tone="indigo"
              sub={t('另需检查高暴露风险', 'Also assess high exposure risk')}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('SC / IV 几何均值比与 90% 置信区间下限（本例界值 0.80）', 'SC/IV geometric mean ratios and lower 90% confidence limits (margin 0.80)')}
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.metrics} layout="vertical" margin={{ top: 22, right: 12, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, (max: number) => Math.max(2.5, Math.ceil(max * 11) / 10)]} fontSize={11} />
                  <YAxis type="category" dataKey="endpoint" width={76} fontSize={11}
                    tickFormatter={value => String(value).split(' ')[0]} />
                  <Tooltip contentStyle={{ fontSize: 12, padding: 6, maxWidth: 144, whiteSpace: 'normal',
                    backgroundColor: 'var(--md-surface-card)', color: 'var(--md-on-surface)' }}
                    itemStyle={{ color: 'var(--md-on-surface)' }} />
                  <ReferenceLine
                    x={0.8}
                    stroke="#dc2626"
                    strokeDasharray="4 4"
                    label={{ value: t('界值 0.80', 'Margin 0.80'), position: 'top', fontSize: 10, fill: '#dc2626' }}
                  />
                  <ReferenceLine x={1.0} stroke="#64748b" strokeDasharray="3 3" />
                  <Bar dataKey="lower90" name={t('90% CI 下限', 'Lower limit of 90% CI')} barSize={18} radius={[0, 4, 4, 0]}>
                    {res.metrics.map((m, idx) => (
                      <Cell key={idx} fill={m.lower90 >= 0.8 ? '#059669' : '#e11d48'} />
                    ))}
                  </Bar>
                  <Bar dataKey="gmr" name={t('点估计 GMR', 'GMR estimate')} barSize={18} fill="#0284c7" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="sc_rhuph20_ni_bridge"
              rows={[
                {
                  latex: String.raw`G_a=\frac{F_{\rm SC}D_{\rm SC}}{D_{\rm IV}},\qquad G_t=1.12G_a`,
                  note: t('两组每 4 周给药一次，剂量单位为 mg。Gₐ 和 Gₜ 分别为稳态平均、谷浓度的 SC/IV 几何均值比。比值 1 表示相等。', 'Both arms receive doses in mg every 4 weeks. Gₐ and Gₜ are steady-state SC/IV geometric mean ratios for average and trough concentrations. A ratio of 1 means equality.'),
                },
                {
                  latex: String.raw`\begin{aligned}s_a&=\sqrt{\frac{2}{N}\ln[1+(CV/100)^2]},\quad s_t=1.08s_a\\L_j&=G_j\exp[-\Phi^{-1}(0.95)s_j],\quad j=a,t\end{aligned}`,
                  note: t('N 为每组人数，CV 以百分数输入。用对数尺度标准误 s 计算双侧 90% 置信区间下限 L，两项均须达到 0.80。', 'N is the sample size per arm and CV is entered as a percentage. Log-scale SE s gives the lower limit L of the two-sided 90% CI. Both limits must reach 0.80.'),
                },
              ]}
              scope={t('假设平行组、清除率相同、暴露服从对数正态分布。谷浓度倍数为教学设定，无法据此判断高暴露风险。', 'This assumes parallel arms, equal clearance and lognormal exposure. Trough multipliers are illustrative and cannot establish high-exposure safety.')}
              example={t(`每组 ${inp.sampleSizePerArm} 人、CV 为 ${inp.pkCvPct}% 时，平均浓度比为 ${res.cavgGmr}（下限 ${res.cavgLower90}），谷浓度比为 ${res.ctroughGmr}（下限 ${res.ctroughLower90}）。`, `With ${inp.sampleSizePerArm} per arm and CV ${inp.pkCvPct}%, the average ratio is ${res.cavgGmr} (lower limit ${res.cavgLower90}) and the trough ratio is ${res.ctroughGmr} (lower limit ${res.ctroughLower90}).`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
