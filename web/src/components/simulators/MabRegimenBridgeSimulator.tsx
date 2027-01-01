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
import { RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { simulateMabRegimenBridge } from '@web/engine/pkpdEngine';
import { KpiCard, Slider, useDosePlot } from './TceMabelSudSimulator';

const DEFAULT_MAB = {
  refDose_mg: 200,
  refInterval_days: 21,
  testDose_mg: 400,
  testInterval_days: 42,
  bodyWeight_kg: 75,
  clRef_Lday: 0.22,
  v1Ref_L: 3.5,
  q_Lday: 0.8,
  v2Ref_L: 2.8,
};

const schedule = (days: number) => days % 7 === 0 ? `Q${days / 7}W` : `Q${days}D`;

export const MabRegimenBridgeSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_MAB));
  const res = useMemo(() => simulateMabRegimenBridge(inp), [inp]);
  const { plot, labelFormatter } = useDosePlot(res.series);
  const refInterval = schedule(inp.refInterval_days);
  const testInterval = schedule(inp.testInterval_days);
  const refLabel = t(`参考 ${inp.refDose_mg} mg ${refInterval}`, `Reference ${inp.refDose_mg} mg ${refInterval}`);
  const testLabel = t(`桥接 ${inp.testDose_mg} mg ${testInterval}`, `Test ${inp.testDose_mg} mg ${testInterval}`);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('二房室 PopPK 模拟 ·', 'Two-compartment PopPK ·')} {refLabel} {t('与', 'vs')} {testLabel}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_MAB))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('桥接方案与患者敏感性参数', 'Test regimen and patient factors')}
          </h4>
          <Slider
            label={t(`桥接方案剂量 (${testInterval})`, `Test dose (${testInterval})`)}
            value={inp.testDose_mg}
            {...sliderDomains.mab_regimen_bridge.testDose_mg}
            onChange={(v) => setInp((p) => ({ ...p, testDose_mg: v }))}
          />
          <Slider
            label={t('患者体重 (Body Weight)', 'Body weight')}
            value={inp.bodyWeight_kg}
            {...sliderDomains.mab_regimen_bridge.bodyWeight_kg}
            onChange={(v) => setInp((p) => ({ ...p, bodyWeight_kg: v }))}
          />
          <Slider
            label={t('典型清除率 CL (75 kg)', 'Typical CL at 75 kg')}
            value={inp.clRef_Lday}
            {...sliderDomains.mab_regimen_bridge.clRef_Lday}
            onChange={(v) => setInp((p) => ({ ...p, clRef_Lday: v }))}
          />

          <div
            className={`rounded-lg border p-3 text-xs ${
              res.passesExposureMatch
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {res.passesExposureMatch ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              )}
              {res.passesExposureMatch
                ? t('三项比值均在本练习的范围内', 'All three ratios are in range')
                : t('至少一项比值超出本练习的范围', 'At least one ratio is outside the exercise range')}
            </div>
            <p className="mt-1 text-[11px] opacity-85">
              {t('桥接与参考的 Cavg 比值须在 80–125%，Ctrough 比值 ≥75%，Cmax 比值 ≤220%。按未舍入值判断，阈值仅用于本练习。', 'Exercise limits for test/reference ratios are 80–125% for Cavg, ≥75% for trough and ≤220% for peak. Compare ratios before rounding.')}
            </p>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <p className="text-xs text-slate-600">
            {t('下列比值按理论周期稳态计算。模型按各自给药间隔解析叠加历次剂量，周期均值 Cavg = 剂量 / (CL × 间隔)。', 'Ratios are evaluated at theoretical periodic steady state by analytically summing previous doses at each interval. Cavg = dose / (CL × interval).')}
          </p>
          <div className="grid gap-3 min-[480px]:grid-cols-3">
            <KpiCard
              label={t(`稳态 Cavg 比值 (${testInterval}/${refInterval})`, `Steady-state Cavg ratio (${testInterval}/${refInterval})`)}
              value={`${res.ratioCavgPct}%`}
              tone={res.matches.cavg ? 'emerald' : 'rose'}
              sub={`${res.test.cavgSs_ugMl} vs ${res.ref.cavgSs_ugMl} µg/mL`}
            />
            <KpiCard
              label={t('稳态 Ctrough 比值', 'Steady-state trough ratio')}
              value={`${res.ratioCtroughPct}%`}
              tone={res.matches.ctrough ? 'emerald' : 'amber'}
              sub={`${res.test.ctroughSs_ugMl} vs ${res.ref.ctroughSs_ugMl} µg/mL`}
            />
            <KpiCard
              label={t('稳态 Cmax 比值', 'Steady-state peak ratio')}
              value={`${res.ratioCmaxPct}%`}
              tone={res.matches.cmax ? 'indigo' : 'rose'}
              sub={`${res.test.cmaxSs_ugMl} vs ${res.ref.cmaxSs_ugMl} µg/mL`}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('前 168 天（24 周）的浓度曲线 ·', 'First 168 days (24 weeks) ·')} {refLabel} {t('与', 'vs')} {testLabel}
            </div>
            <p className="mb-2 text-xs text-slate-600">{t('从首次给药开始逐日取样，第 168 天不再加入新剂量。曲线末段可能尚未达到周期稳态。', 'The daily series starts at the first dose. There is no dose on day 168. The profile may still be approaching periodic steady state.')}</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={plot} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" type="number" domain={[0, 168]} unit="d" fontSize={11} />
                  <YAxis fontSize={11} label={{ value: t('血清浓度 (µg/mL)', 'Serum concentration (µg/mL)'), angle: -90, position: 'insideLeft', fontSize: 11 }} />
                  <Tooltip formatter={(val: number, name: string) => [`${val} µg/mL`, name]} labelFormatter={labelFormatter} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="linear" dataKey="refConc_ugMl" name={refLabel} stroke="#64748b" strokeWidth={2} dot={false} />
                  <Line type="linear" dataKey="testConc_ugMl" name={testLabel} stroke="#006ec7" strokeWidth={2.4} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="mab_regimen_bridge"
              rows={[
                {
                  latex: String.raw`\begin{aligned}w&=W/75,\quad (CL,Q)=(CL_0,Q_0)w^{0.6}\\V_i&=V_{i,0}w^{0.5},\quad i=1,2\end{aligned}`,
                  note: t(`W 为体重（kg）。75 kg 时，CL 和 Q 分别为 ${inp.clRef_Lday} 和 ${inp.q_Lday} L/天，中央室与外周室容积分别为 ${inp.v1Ref_L} 和 ${inp.v2Ref_L} L。`, `W is weight (kg). At 75 kg, CL and Q are ${inp.clRef_Lday} and ${inp.q_Lday} L/day. Central and peripheral volumes are ${inp.v1Ref_L} and ${inp.v2Ref_L} L.`),
                },
                {
                  latex: String.raw`\begin{aligned}k_{10}&=CL/V_1,\quad k_{12}=Q/V_1,\quad k_{21}=Q/V_2\\\alpha+\beta&=k_{10}+k_{12}+k_{21},\quad \alpha\beta=k_{10}k_{21}\\a&=(\alpha-k_{21})/(\alpha-\beta)\end{aligned}`,
                  note: t('α 和 β 为快、慢相速率（天⁻¹），a 为快相权重。Q 为 0 时仅按 k₁₀ 单指数消除。', 'α and β are fast and slow rates per day. a weights the fast phase. When Q is zero, only the single rate k₁₀ applies.'),
                },
                {
                  latex: String.raw`\begin{aligned}u_i&=t-i\tau,\quad i\ge0\\C(t)&=\frac{D}{V_1}\!\!\sum_{i\tau\le t,\,i\tau<168}\!\!\big[ae^{-\alpha u_i}+(1-a)e^{-\beta u_i}\big]\end{aligned}`,
                  note: t('两组均从第 0 天开始，每隔 τ 天静推 D mg。叠加已给剂量得到中央室浓度（µg/mL），重复给药日竖线连接给药前后值。', 'Each arm starts on day 0 with IV boluses of D mg every τ days. Sum prior and current doses for central concentration (µg/mL), with vertical jumps at repeat doses.'),
                },
              ]}
              scope={t('线性二房室模型逐日取点，第 168 天不再给药。卡片另按无限次重复给药计算稳态。', 'This linear two-compartment model samples daily and omits a day 168 dose. Cards use indefinite repeat dosing for steady state.')}
              example={t(`第 168 天，${refLabel} 为 ${res.series[168].refConc_ugMl} µg/mL，${testLabel} 为 ${res.series[168].testConc_ugMl} µg/mL。`, `On day 168, ${refLabel} gives ${res.series[168].refConc_ugMl} µg/mL and ${testLabel} gives ${res.series[168].testConc_ugMl} µg/mL.`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
