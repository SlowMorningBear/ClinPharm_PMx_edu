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
import { simulateCnsAriaScBridge, type CnsAriaInput } from '@web/engine/pkpdEngine';
import { KpiCard, Slider, useDosePlot } from './TceMabelSudSimulator';

const DEFAULT_CNS: CnsAriaInput = {
  route: 'IV_Q2W',
  dose_mg: 750,
  scBioavailability: 0.52,
  apoeGenotype: 'HOMOZYGOTE',
  cl_Lday: 0.37,
};

export const CnsAriaScSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_CNS));
  const res = useMemo(() => simulateCnsAriaScBridge(inp), [inp]);
  const { plot, labelFormatter } = useDosePlot(res.series);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            onClick={() => setInp((p) => ({ ...p, route: 'IV_Q2W', dose_mg: 750 }))}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              inp.route === 'IV_Q2W' ? 'bg-white text-pharma-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            {t('载入静脉给药预设（750 mg，每 2 周）', 'Load IV preset (750 mg every 2 weeks)')}
          </button>
          <button
            onClick={() => setInp((p) => ({ ...p, route: 'SC_QW', dose_mg: 720 }))}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              inp.route === 'SC_QW' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            {t('载入皮下注射笔预设（720 mg，每周）', 'Load SC autoinjector preset (720 mg weekly)')}
          </button>
        </div>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_CNS))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('给药途径、基因型与 PK 参数', 'Route, genotype and PK')}
          </h4>
          <div>
            <div className="mb-1 text-xs font-medium text-slate-700">{t('APOE ε4 基因型分层', 'APOE ε4 genotype')}</div>
            <div className="grid grid-cols-3 gap-1">
              {(['NON_CARRIER', 'HETEROZYGOTE', 'HOMOZYGOTE'] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setInp((p) => ({ ...p, apoeGenotype: g }))}
                  className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                    inp.apoeGenotype === g
                      ? 'bg-pharma-700 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200'
                  }`}
                >
                  {g === 'NON_CARRIER' ? t('非携带', 'Noncarrier') : g === 'HETEROZYGOTE' ? t('杂合子', 'Heterozygous') : t('纯合子', 'Homozygous')}
                </button>
              ))}
            </div>
          </div>
          <Slider
            label={inp.route === 'IV_Q2W' ? t('IV 单次剂量 (Q2W)', 'IV dose (Q2W)') : t('SC 单次剂量 (QW)', 'SC dose (QW)')}
            value={inp.dose_mg}
            {...sliderDomains.cns_aria_sc_bridge.dose_mg}
            onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))}
          />
          {inp.route === 'SC_QW' && (
            <Slider
              label={t('SC 绝对生物利用度 F', 'Absolute SC bioavailability F')}
              value={inp.scBioavailability}
              {...sliderDomains.cns_aria_sc_bridge.scBioavailability}
              onChange={(v) => setInp((p) => ({ ...p, scBioavailability: v }))}
            />
          )}
          <Slider
            label={t('典型清除率 CL', 'Typical clearance CL')}
            value={inp.cl_Lday}
            {...sliderDomains.cns_aria_sc_bridge.cl_Lday}
            onChange={(v) => setInp((p) => ({ ...p, cl_Lday: v }))}
          />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label={t('稳态峰值 Cmax,ss', 'Steady-state peak Cmax,ss')}
              value={`${res.cmaxSs_ugMl} µg/mL`}
              tone={res.cmaxSs_ugMl > 200 ? 'rose' : 'emerald'}
              sub={t(`峰谷比 ${res.peakToTroughRatio}×`, `Peak/trough ${res.peakToTroughRatio}×`)}
            />
            <KpiCard
              label={t('稳态均值 Cavg,ss', 'Steady-state mean Cavg,ss')}
              value={`${res.cavgSs_ugMl} µg/mL`}
              tone="indigo"
              sub={t('用于估算 PET 斑块降幅', 'Drives modeled plaque reduction on PET')}
            />
            <KpiCard
              label={t('模型 ARIA-E 风险', 'Modeled ARIA-E risk')}
              value={`${res.ariaEProbabilityPct}%`}
              tone={res.ariaEProbabilityPct > 22 ? 'rose' : res.ariaEProbabilityPct > 12 ? 'amber' : 'emerald'}
              sub={t('Cmax + APOE ε4 驱动', 'Driven by Cmax and APOE ε4')}
            />
            <KpiCard
              label={t('第 18 个月斑块负荷变化', 'Change in plaque burden at 18 months')}
              value={`-${res.amyloidReduction18mPct}%`}
              tone="emerald"
              sub={t('按稳态均值估算相对降幅', 'Predicted from mean steady-state exposure')}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('前 16 周血浆浓度（左轴）与斑块负荷（右轴）。斑块曲线按 18 个月（540 天）的终点做指数插值，稳态浓度单独计算。', 'First 16 weeks of plasma concentration (left) and plaque burden (right). Plaque values use exponential interpolation to the 18-month endpoint (540 days). Steady-state concentrations are calculated separately.')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={plot} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" type="number" domain={[0, 112]} unit="d" fontSize={11} />
                  <YAxis yAxisId="left" fontSize={11} label={{ value: t('血浆浓度 (µg/mL)', 'Plasma concentration (µg/mL)'), angle: -90, position: 'insideLeft', fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" domain={[40, 105]} unit="%" fontSize={11} />
                  <Tooltip labelFormatter={labelFormatter} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line yAxisId="left" type="linear" dataKey="conc_ugMl" name={t('血药浓度 (µg/mL)', 'Plasma concentration (µg/mL)')} stroke="#006ec7" strokeWidth={2.2} dot={false} />
                  <Line yAxisId="right" type="linear" dataKey="amyloidPlaquePct" name={t('残余斑块负荷 (%)', 'Plaque remaining (%)')} stroke="#10b981" strokeWidth={2.2} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="cns_aria_sc_bridge"
              rows={[
                {
                  latex: String.raw`\begin{aligned}k&=CL/5.5,\quad k_a=0.28\\S(k)&=\sum_{i\tau\le t,\,0\le i\tau<112}e^{-k(t-i\tau)}\end{aligned}`,
                  note: t('D 为单次剂量（mg），分布容积为 5.5 L，CL 单位为 L/天。自第 0 天按间隔 τ 给药，速率单位为天⁻¹。', 'D is dose in mg, volume is 5.5 L and CL is in L/day. Doses start on day 0 at intervals of τ days. Rates are per day.'),
                },
                {
                  latex: String.raw`\begin{aligned}C_{\rm IV}&=\frac{D}{5.5}S(k)\\C_{\rm SC}&=\frac{FD}{5.5}\frac{k_a}{k_a-k}[S(k)-S(k_a)]\end{aligned}`,
                  note: t('静脉推注每 14 天一次，F 为 1。皮下给药每 7 天一次，按所选 F 和一级吸收计算。浓度单位为 µg/mL。', 'IV boluses use τ = 14 and F = 1. SC doses use τ = 7, the selected F and first-order absorption. C is in µg/mL.'),
                },
                {
                  latex: String.raw`\begin{aligned}\bar C&=\frac{FD}{CL\,\tau},\quad R=\frac{0.85\bar C^{1.3}}{65^{1.3}+\bar C^{1.3}}\\P(t)&=100(1-R)^{t/540}\end{aligned}`,
                  note: t('稳态均值决定 540 天时的斑块降幅比例 R，再按指数插值得到残余斑块 P（%）。', 'Steady-state mean concentration sets the fractional reduction R at 540 days. Exponential interpolation gives remaining plaque P (%).'),
                },
                {
                  latex: String.raw`\operatorname{logit}p_{\rm ARIA\text{-}E}=-3.35+0.0068C_{\max,\rm ss}+g`,
                  note: t('按 APOE ε4 拷贝数 0、1、2，g 依次为 −0.45、0.55、1.75。采用稳态峰浓度（µg/mL），系数仅供演示，不能预测个体风险。', 'For 0, 1 or 2 APOE ε4 copies, g is −0.45, 0.55 or 1.75, respectively. This uses steady-state peak concentration (µg/mL). The illustrative coefficients cannot predict individual risk.'),
                },
              ]}
              scope={t('每日血药浓度从首次给药算起，静推时浓度跃升。斑块曲线不跟随短期浓度波动。APOE 只影响 ARIA-E 风险估算。', 'Daily PK starts at the first dose with abrupt jumps for IV boluses. The plaque curve omits short-term fluctuations in exposure. APOE affects only estimated ARIA-E risk.')}
              example={t(`稳态均值为 ${res.cavgSs_ugMl} µg/mL。第 112 天浓度为 ${res.series[112].conc_ugMl} µg/mL，残余斑块为 ${res.series[112].amyloidPlaquePct}%。`, `Mean steady-state concentration is ${res.cavgSs_ugMl} µg/mL. On day 112, concentration is ${res.series[112].conc_ugMl} µg/mL and ${res.series[112].amyloidPlaquePct}% of plaque remains.`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
