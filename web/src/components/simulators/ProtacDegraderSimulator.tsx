import { PlotMath } from '../PlotMath';
import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { simulateProtacDegrader } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_PROTAC = {
  dose_mg: 200,
  foodMultiplier: 1.5,
  targetResynthHalfLife_hr: 48,
  kdTarget_nM: 10,
  kdE3_nM: 250,
  cooperativityAlpha: 8,
};

export const ProtacDegraderSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_PROTAC));
  const res = useMemo(() => simulateProtacDegrader(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('模拟 PROTAC 每日给药一次、连续 7 天的 PK/PD 过程，观察高剂量下的钩状效应和靶蛋白的缓慢再合成。', 'Explore the high-dose hook effect and slow target resynthesis in a 7-day, once-daily PROTAC PK/PD model.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_PROTAC))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('PROTAC 剂量、食物与三元热力学参数', 'PROTAC dose, meals and ternary complex')}
          </h4>
          <Slider
            label={t('口服 QD 剂量', 'Once-daily oral dose')}
            value={inp.dose_mg}
            {...sliderDomains.protac_degrader_pkpd.dose_mg}
            onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))}
          />
          <Slider
            label={t('食物增溶暴露倍数 (空腹 1.0× / 随餐 1.8×)', 'Food multiplier (fasted 1.0× / fed 1.8×)')}
            value={inp.foodMultiplier}
            {...sliderDomains.protac_degrader_pkpd.foodMultiplier}
            onChange={(v) => setInp((p) => ({ ...p, foodMultiplier: v }))}
          />
          <Slider
            label={t('靶蛋白再合成半衰期', 'Target resynthesis half-life')}
            value={inp.targetResynthHalfLife_hr}
            {...sliderDomains.protac_degrader_pkpd.targetResynthHalfLife_hr}
            onChange={(v) => setInp((p) => ({ ...p, targetResynthHalfLife_hr: v }))}
          />
          <Slider
            label={t('靶蛋白结合亲和力 Kd,POI', 'Target affinity Kd,POI')}
            value={inp.kdTarget_nM}
            {...sliderDomains.protac_degrader_pkpd.kdTarget_nM}
            onChange={(v) => setInp((p) => ({ ...p, kdTarget_nM: v }))}
          />
          <Slider
            label={t('E3 连接酶 (CRBN) 亲和力 Kd,E3', 'E3 ligase affinity Kd,E3 (CRBN)')}
            value={inp.kdE3_nM}
            {...sliderDomains.protac_degrader_pkpd.kdE3_nM}
            onChange={(v) => setInp((p) => ({ ...p, kdE3_nM: v }))}
          />
          <Slider
            label={t('三元复合物协同系数 α', 'Ternary cooperativity α')}
            value={inp.cooperativityAlpha}
            {...sliderDomains.protac_degrader_pkpd.cooperativityAlpha}
            onChange={(v) => setInp((p) => ({ ...p, cooperativityAlpha: v }))}
          />
          <p className="text-xs text-slate-600">
            {t('原始三元信号相对 α=1 放大 √α ≈', 'Raw ternary signal relative to α=1 increases by √α ≈')} {Math.sqrt(inp.cooperativityAlpha).toFixed(2)} {t('倍。 本模型用各自峰值归一化，倍数相消，降解曲线不随 α 改变。', '×. Normalizing each curve to its own peak cancels the factor, so α does not affect degradation here.')}
          </p>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label={t('第 7 天血浆 Cmax', 'Day 7 plasma Cmax')}
              value={`${res.cmax_nM} nM`}
              tone={res.inHookZone ? 'rose' : 'indigo'}
              sub={t(`钩状峰 C_hook = ${res.hookPeakConc_nM} nM`, `Hook peak ${res.hookPeakConc_nM} nM`)}
            />
            <KpiCard
              label={t('谷值靶蛋白降解', 'Minimum degradation')}
              value={`${res.troughTargetDegradationPct}%`}
              tone={res.troughTargetDegradationPct >= 80 ? 'emerald' : 'amber'}
              sub={t('末 24 小时最低降解率', 'Lowest value in the final 24 h')}
            />
            <KpiCard
              label={t('峰值靶蛋白降解', 'Peak degradation')}
              value={`${res.maxTargetDegradationPct}%`}
              tone="emerald"
              sub={t('末 24 小时最高降解率', 'Maximum in final 24 h')}
            />
            <KpiCard
              label={t('钩状区状态', 'Hook region')}
              value={res.inHookZone ? t('超过标记', 'Above marker') : t('未超过标记', 'At or below marker')}
              tone={res.inHookZone ? 'rose' : 'emerald'}
              sub={res.inHookZone ? 'Cmax > 3× C_hook' : 'Cmax ≤ 3× C_hook'}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('靶蛋白残余和三元催化驱动力（%，左轴）与血浆 PROTAC 浓度（nM，右轴）', 'Target remaining and ternary activity (%, left) with plasma PROTAC (nM, right)')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="hour" unit="h" fontSize={11} />
                  <YAxis yAxisId="left" domain={[0, 105]} unit="%" fontSize={11} />
                  <YAxis yAxisId="right" orientation="right" fontSize={11} />
                  <Tooltip labelFormatter={(h) => t(`第 ${h} 小时`, `Hour ${h}`)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine
                    yAxisId="left"
                    y={20}
                    stroke="#059669"
                    strokeDasharray="4 4"
                    label={{ value: t('80% 深度降解线', '80% degradation'), position: 'insideBottomLeft', fontSize: 10, fill: '#059669' }}
                  />
                  <Area
                    yAxisId="right"
                    type="monotone"
                    dataKey="conc_nM"
                    name={t('血浆浓度 (nM)', 'Plasma level (nM)')}
                    stroke="#6366f1"
                    fill="#c7d2fe"
                    fillOpacity={0.35}
                    strokeWidth={1.5}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="targetRemainingPct"
                    name={t('靶蛋白残余 (%)', 'Target remaining (%)')}
                    stroke="#0f766e"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="ternaryDrivePct"
                    name={t('三元催化驱动力 (%)', 'Ternary activity (%)')}
                    stroke="#d97706"
                    strokeWidth={1.8}
                    strokeDasharray="4 2"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="protac_degrader_pkpd"
              rows={[
                {
                  latex: String.raw`\begin{aligned}u_i&=t-24i,\quad k=\ln(2)/12,\quad k_a=0.6\\C(t)&=\frac{1000Dm}{0.75(300)}\frac{k_a}{k_a-k}\!\!\sum_{\substack{0\le i\le6\\u_i\ge0}}\!\!(e^{-ku_i}-e^{-k_a u_i})\end{aligned}`,
                  note: t('第 0 至 144 小时每 24 小时口服 D mg，食物倍数为 m。速率用 h⁻¹ 表示。表观容积为 300 L，分子量为 750 g/mol，血药浓度以 nM 计。', 'Oral doses of D mg occur every 24 h from hour 0 to 144 with food multiplier m. Rates are per hour. Apparent volume is 300 L and molecular weight is 750 g/mol, giving C in nM.'),
                },
                {
                  latex: String.raw`\begin{aligned}B(C)&=\frac{C}{(K_T+C)(K_E+C)},\quad C_*=\sqrt{K_TK_E}\\H(C)&=\min\{1,B(C)/B(C_*)\}\end{aligned}`,
                  note: t('靶蛋白和 E3 的解离常数以 nM 计。三元催化驱动力为 100H（%），在 C* 达峰，继续增加浓度会降低驱动力。', 'Target and E3 dissociation constants are in nM. Ternary activity is 100H (%). It peaks at C* and declines at higher concentrations.'),
                },
                {
                  latex: String.raw`\begin{aligned}k_d&=\ln(2)/T_{1/2},\quad P(0)=100\\\dot P&=k_d(100-P)-0.45H(C)P\end{aligned}`,
                  note: t('靶蛋白残余量 P（%）由再合成半衰期（小时）和催化降解共同决定。20% 残余对应 80% 降解。', 'Protein remaining P (%) depends on the resynthesis half-life (hours) and catalytic degradation. The 20% line marks 80% degradation.'),
                },
              ]}
              scope={t('用四阶龙格–库塔法每 0.05 小时更新 P，每小时取点至 168 小时。3C* 仅为教学标记，驱动力从 C* 起下降。峰值归一化使共同因子 √α 相消，无法估计独立的协同效应。', 'RK4 updates P every 0.05 h with hourly samples to 168 h. Activity declines above C*. The 3C* marker is illustrative. Normalizing by the peak cancels the common √α factor, so the model cannot estimate a separate cooperativity effect.')}
              example={t(`第 168 小时浓度为 ${res.series[168].conc_nM} nM，驱动力为 ${res.series[168].ternaryDrivePct}%，靶蛋白残余为 ${res.series[168].targetRemainingPct}%。`, `At 168 h, C is ${res.series[168].conc_nM} nM, ternary activity is ${res.series[168].ternaryDrivePct}% and ${res.series[168].targetRemainingPct}% of target remains.`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
