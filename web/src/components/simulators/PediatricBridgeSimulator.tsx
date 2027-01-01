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
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { simulatePediatricWeightTiers } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_PED = {
  tier1Dose_mg: 300,
  tier2Dose_mg: 200,
  tier3Dose_mg: 300,
  allometricExponent: 0.75,
};

export const PediatricBridgeSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_PED));
  const res = useMemo(() => simulatePediatricWeightTiers(inp), [inp]);
  const p5 = res.points[0]?.adultP5_ugMl ?? 54;
  const p95 = res.points[0]?.adultP95_ugMl ?? 171;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('绿色区域为题设成人 300 mg Q2W 参考窗，范围取成人参考值的 55% 至 175%。各体重点权重相同。', 'Green marks the assumed adult range for 300 mg every 2 weeks, from 55% to 175% of the reference value. Each modeled body weight counts equally.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_PED))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('体重分段固定预充笔方案', 'Fixed prefilled-pen doses by weight')}
          </h4>
          <Slider
            label={t('Tier 1 (15–<30 kg) Q4W 剂量', 'Tier 1 dose (15 to <30 kg, Q4W)')}
            value={inp.tier1Dose_mg}
            {...sliderDomains.pediatric_allometry.tier1Dose_mg}
            onChange={(v) => setInp((p) => ({ ...p, tier1Dose_mg: v }))}
          />
          <Slider
            label={t('Tier 2 (30–<60 kg) Q2W 剂量', 'Tier 2 dose (30 to <60 kg, Q2W)')}
            value={inp.tier2Dose_mg}
            {...sliderDomains.pediatric_allometry.tier2Dose_mg}
            onChange={(v) => setInp((p) => ({ ...p, tier2Dose_mg: v }))}
          />
          <Slider
            label={t('Tier 3 (≥60 kg) Q2W 剂量', 'Tier 3 dose (≥60 kg, Q2W)')}
            value={inp.tier3Dose_mg}
            {...sliderDomains.pediatric_allometry.tier3Dose_mg}
            onChange={(v) => setInp((p) => ({ ...p, tier3Dose_mg: v }))}
          />
          <Slider
            label={t('清除率异速缩放指数 θ_allom', 'CL allometric exponent θ_allom')}
            value={inp.allometricExponent}
            {...sliderDomains.pediatric_allometry.allometricExponent}
            onChange={(v) => setInp((p) => ({ ...p, allometricExponent: v }))}
          />
          <div
            className={`rounded-lg border p-2.5 text-xs ${
              res.pediatricMatchRatePct === 100
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {res.pediatricMatchRatePct === 100 ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              )}
              {res.points.length} {t('个体重点的匹配率为', 'weight points. Match rate')} {res.pediatricMatchRatePct}%
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-3 min-[480px]:grid-cols-3">
            <KpiCard label={t('成人参考 Cavg', 'Adult reference Cavg')} value={`${res.adultRefCavg_ugMl} µg/mL`} tone="indigo" sub="75 kg · 300 mg Q2W" />
            <KpiCard label={t('成人参考窗（55%–175%）', 'Adult window (55–175% of reference)')} value={`${p5} – ${p95} µg/mL`} tone="slate" sub={t('题设范围，未拟合人群分布', 'Assumed limits without a population fit')} />
            <KpiCard
              label={t('体重点匹配率', 'Weight points in range')}
              value={`${res.pediatricMatchRatePct}%`}
              tone={res.pediatricMatchRatePct === 100 ? 'emerald' : 'rose'}
              sub={t('红柱表示越过边界', 'Red bars are outside the range')}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('15 kg 至 90 kg 各体重点稳态 Cavg (µg/mL) vs 成人参考窗', 'Steady-state Cavg (µg/mL) at 15–90 kg vs adult reference')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.points} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="weight_kg" unit="kg" fontSize={11} />
                  <YAxis domain={[0, 260]} fontSize={11} />
                  <Tooltip
                    formatter={(val: number) => [`${val} µg/mL`, 'Cavg,ss']}
                    labelFormatter={(wt, items) => {
                      const pt = items[0]?.payload;
                      if (!pt) return `${wt} kg`;
                      const status = pt.withinAdultBand ? t('窗内', 'In range') : t('窗外', 'Out of range');
                      return `${wt} kg · ${pt.regimenLabel} · ${status}`;
                    }}
                  />
                  <ReferenceArea y1={p5} y2={p95} fill="#dcfce7" fillOpacity={0.55} />
                  <ReferenceLine y={res.adultRefCavg_ugMl} stroke="#059669" strokeDasharray="4 4" label={{ value: t('成人参考值', 'Adult reference'), fill: '#047857', fontSize: 10 }} />
                  <Bar dataKey="cavgSs_ugMl" radius={[4, 4, 0, 0]} barSize={22}>
                    {res.points.map((pt) => (
                      <Cell key={pt.weight_kg} fill={pt.withinAdultBand ? '#006ec7' : '#e11d48'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="pediatric_allometry"
              rows={[
                {
                  latex: String.raw`CL(W)=0.14(W/75)^\theta,\qquad \bar C_{\rm ss}=\frac{0.64D}{CL(W)\tau}`,
                  note: t('体重 W（kg）和指数 θ 决定清除率（L/天）。皮下生物利用度固定为 0.64。稳态平均浓度以 µg/mL 表示。', 'Weight W (kg) and exponent θ determine clearance (L/day). SC bioavailability is fixed at 0.64. Steady-state average concentration is in µg/mL.'),
                },
                {
                  latex: String.raw`(D,\tau)=\begin{cases}(D_1,28)&15\le W<30\\(D_2,14)&30\le W<60\\(D_3,14)&W\ge60\end{cases}`,
                  note: t('各档剂量用 mg 表示，间隔用天表示。跨过分界体重时，剂量或间隔可能改变。', 'Each tier pairs a dose in mg with an interval in days. Dose or interval can change at the weight boundaries.'),
                },
                {
                  latex: String.raw`\begin{aligned}C_{\rm ref}&=\frac{0.64(300)}{0.14(14)}\\0.55C_{\rm ref}&\le\bar C_{\rm ss}\le1.75C_{\rm ref}\end{aligned}`,
                  note: t('成人参考线按 75 kg、每 14 天 300 mg 计算。绿色范围含边界，以未舍入值判断。', 'The adult reference uses 75 kg and 300 mg every 14 days. The green band includes both limits, tested before rounding.'),
                },
              ]}
              scope={t('仅按体重缩放，未考虑成熟度。匹配率是 12 个等权体重点中达标的比例，不能估算患儿人群覆盖率。', 'Scaling uses weight alone and omits maturation. The match rate counts 12 equally weighted examples and cannot estimate population coverage.')}
              example={t(`20、45、75 kg 对应的稳态平均浓度分别为 ${res.points[1].cavgSs_ugMl}、${res.points[6].cavgSs_ugMl}、${res.points[10].cavgSs_ugMl} µg/mL。`, `At 20, 45 and 75 kg, steady-state averages are ${res.points[1].cavgSs_ugMl}, ${res.points[6].cavgSs_ugMl} and ${res.points[10].cavgSs_ugMl} µg/mL, respectively.`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
