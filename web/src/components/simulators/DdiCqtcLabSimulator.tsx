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
import { RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { evaluateCqtcWaiver, evaluateIchM12Ddi, hasValidCqtcCovariance } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_DDI = {
  fmCyp3a4: 0.8,
  inhibitorEfficiency: 0.9,
  imaxU_uM: 0.12,
  kiU_uM: 2.5,
  dose_mg: 200,
  mw_gMol: 500,
};

const DEFAULT_CQTC = {
  intercept_ms: 0.8,
  slope_msPerNgMl: 0.0045,
  seIntercept_ms: 1.1,
  seSlope_msPerNgMl: 0.0018,
  covInterceptSlope: -0.0005,
  therapeuticCmax_ngMl: 600,
  supratherapeuticMultiplier: 2.0,
  hasNegativeS7bDoubleNegative: true,
};

export const DdiCqtcLabSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [tab, setTab] = useState<'ddi' | 'cqtc'>(() => preset.str('tab', 'cqtc'));
  const [ddiIn, setDdiIn] = useState(() => preset.merge(DEFAULT_DDI));
  const [cqtcIn, setCqtcIn] = useState(() => preset.merge(DEFAULT_CQTC));

  const ddiRes = useMemo(() => evaluateIchM12Ddi(ddiIn), [ddiIn]);
  const cqtcRes = useMemo(() => hasValidCqtcCovariance(cqtcIn) ? evaluateCqtcWaiver(cqtcIn) : null, [cqtcIn]);

  const highExposure = Number((cqtcIn.therapeuticCmax_ngMl * cqtcIn.supratherapeuticMultiplier).toFixed(1));
  const belowLimit = cqtcRes?.highExposureStatus === 'BELOW_10_MS';
  const cqtcPlotData = useMemo(
    () =>
      cqtcRes?.curve.map((pt) => ({
        ...pt,
        ciBand: [pt.lower90_ms, pt.upper90_ms] as [number, number],
      })),
    [cqtcRes]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            onClick={() => setTab('ddi')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'ddi'
                ? 'bg-white text-pharma-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t('Part A: ICH M12 (2024) DDI 风险引擎', 'Part A · ICH M12 (2024) DDI risk')}
          </button>
          <button
            onClick={() => setTab('cqtc')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'cqtc'
                ? 'bg-white text-pharma-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t('Part B: ICH E14/S7B C-QTc 10 ms 区间判读', 'Part B · ICH E14/S7B C-QTc 10 ms threshold')}
          </button>
        </div>
        <button
          onClick={() => {
            setTab(preset.str('tab', 'cqtc'));
            setDdiIn(preset.merge(DEFAULT_DDI));
            setCqtcIn(preset.merge(DEFAULT_CQTC));
          }}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      {tab === 'ddi' ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {t('ICH M12 酶底物与抑制剂参数', 'ICH M12 substrate and inhibitor inputs')}
            </h4>
            <Slider
              label={t('Object Drug CYP3A4 代谢占比 fm', 'Substrate fraction metabolized by CYP3A4 (fm)')}
              value={ddiIn.fmCyp3a4}
              {...sliderDomains.ddi_cqtc_lab.fmCyp3a4}
              onChange={(v) => setDdiIn((p) => ({ ...p, fmCyp3a4: v }))}
            />
            <Slider
              label={t('合用抑制剂抑制效率 f_inh (强≈0.9 / 中≈0.65)', 'Fraction inhibited (illustrative values 0.9 and 0.65)')}
              value={ddiIn.inhibitorEfficiency}
              {...sliderDomains.ddi_cqtc_lab.inhibitorEfficiency}
              onChange={(v) => setDdiIn((p) => ({ ...p, inhibitorEfficiency: v }))}
            />
            <Slider
              label={t('Precipitant 系统游离峰浓 Imax,u', 'Peak systemic unbound inhibitor level Imax,u')}
              value={ddiIn.imaxU_uM}
              {...sliderDomains.ddi_cqtc_lab.imaxU_uM}
              onChange={(v) => setDdiIn((p) => ({ ...p, imaxU_uM: v }))}
            />
            <Slider
              label={t('CYP3A4 可逆抑制常数 Ki,u', 'Reversible CYP3A4 inhibition constant Ki,u')}
              value={ddiIn.kiU_uM}
              {...sliderDomains.ddi_cqtc_lab.kiU_uM}
              onChange={(v) => setDdiIn((p) => ({ ...p, kiU_uM: v }))}
            />
            <Slider
              label={t('口服最高单次剂量 Dose', 'Maximum oral dose')}
              value={ddiIn.dose_mg}
              {...sliderDomains.ddi_cqtc_lab.dose_mg}
              onChange={(v) => setDdiIn((p) => ({ ...p, dose_mg: v }))}
            />
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <KpiCard
                label={t('Object 理论暴露倍数 AUCR', 'Predicted substrate AUCR')}
                value={`${ddiRes.objectAucr}×`}
                tone={ddiRes.objectAucr >= 2 ? 'rose' : ddiRes.objectClinicalStudyNeeded ? 'amber' : 'emerald'}
                sub={ddiRes.objectClinicalStudyNeeded ? t('fm ≥ 0.25，达到题设阈值', 'fm ≥ 0.25, threshold reached') : t('fm < 0.25，低于题设阈值', 'fm < 0.25, below threshold')}
              />
              <KpiCard
                label={t('系统抑制指标 R1', 'Systemic inhibition R1')}
                value={`${ddiRes.r1Systemic}`}
                tone={ddiRes.r1SystemicTriggersEvaluation ? 'rose' : 'emerald'}
                sub={t('本演示筛查阈值为 R1 ≥ 1.02', 'Exercise screening threshold R1 ≥ 1.02')}
              />
              <KpiCard
                label={t('肠道抑制指标 R1,gut', 'Gut inhibition R1,gut')}
                value={`${ddiRes.r1Gut}`}
                tone={ddiRes.r1GutTriggersEvaluation ? 'rose' : 'emerald'}
                sub={t(`Igut = ${ddiRes.igut_uM} µM，筛查阈值为 R1,gut ≥ 11`, `Igut = ${ddiRes.igut_uM} µM, screening threshold R1,gut ≥ 11`)}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-700">
              <h5 className="font-bold text-slate-900">{t('静态模型筛查演示', 'Static model screening')}</h5>
              <ul className="mt-2 space-y-2">
                <li className="flex items-start gap-2">
                  <span className={`mt-0.5 inline-block h-2 w-2 rounded-full ${ddiRes.objectClinicalStudyNeeded ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                  <span>
                    <strong>{t('Object Drug（底物）', 'Victim drug (substrate)')}</strong>{' '}
                    {t('当前 fm =', 'Current fm =')} {ddiIn.fmCyp3a4} {ddiRes.objectClinicalStudyNeeded ? '≥ 0.25' : '< 0.25'}{t('。 在抑制效率', '. At an inhibition fraction of')} {ddiIn.inhibitorEfficiency}{t(' 下，模型预测 AUCR 为', ', predicted AUCR is')} {ddiRes.objectAucr}×{t('。', '.')}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className={`mt-0.5 inline-block h-2 w-2 rounded-full ${ddiRes.r1SystemicTriggersEvaluation || ddiRes.r1GutTriggersEvaluation ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                  <span>
                    <strong>{t('Precipitant Drug（抑制剂）', 'Perpetrator drug (inhibitor)')}</strong>{' '}
                    {t('系统 R1', 'Systemic R1')} {ddiRes.r1SystemicTriggersEvaluation ? t('达到', 'meets') : t('低于', 'is below')}{t('题设阈值 1.02， 肠道 R1,gut', ' the exercise threshold of 1.02. Gut R1,gut ')} {ddiRes.r1GutTriggersEvaluation ? t('达到', 'meets') : t('低于', 'is below')}{t('题设阈值 11。 本演示独立设定 Imax,u 和 Dose，按舍入前的数值比较阈值。', ' the threshold of 11. This example sets Imax,u and dose independently and compares unrounded values.')}
                  </span>
                </li>
              </ul>
              <p className="mt-2">{t('本演示用于比较模型输入的影响，不能据此决定研究豁免或用药方案。', 'Use this exercise to explore model inputs. It cannot establish a study waiver or determine a dosing regimen.')}</p>
              <PlotMath
                model="ddi_cqtc_lab"
                rows={[
                  {
                    latex: String.raw`\mathrm{AUCR}=\frac{1}{\max(0.01,1-f_m f_{\rm inh})}`,
                    note: t('底物经 CYP3A4 代谢的比例为 fm，该通路受抑制的比例为 fᵢₙₕ。题设按 fm ≥ 0.25 提示进一步评估。', 'fm is the fraction cleared by CYP3A4 and fᵢₙₕ is the fraction of that pathway inhibited. The exercise flags fm ≥ 0.25.'),
                  },
                  {
                    latex: String.raw`\begin{aligned}R_1&=1+\frac{I_{\max,u}}{K_{i,u}}\\I_{\rm gut}&=\frac{4000D}{MW},\quad R_{1,\rm gut}=1+\frac{I_{\rm gut}}{K_{i,u}}\end{aligned}`,
                    note: t(`游离峰浓度和抑制常数用 µM 表示。假设口服 D mg 溶于 250 mL，分子量为 ${ddiIn.mw_gMol} g/mol。系统与肠道筛查界值分别为 1.02 和 11。`, `Unbound peak concentration and inhibition constant are in µM. The oral dose D (mg) dissolves in 250 mL at MW ${ddiIn.mw_gMol} g/mol. Systemic and gut cutoffs are 1.02 and 11.`),
                  },
                ]}
                scope={t('仅筛查静态可逆抑制。口服剂量与系统游离峰浓度独立设定，无法推断时间依赖性抑制。', 'This screen models reversible inhibition at fixed concentrations. Dose and systemic peak are independent inputs. Time-dependent inhibition is outside its scope.')}
                example={t(`口服 ${ddiIn.dose_mg} mg 时，估算肠道浓度为 ${ddiRes.igut_uM} µM，对应肠道 R1 为 ${ddiRes.r1Gut}。`, `At ${ddiIn.dose_mg} mg, the estimated gut concentration is ${ddiRes.igut_uM} µM, giving a gut R1 of ${ddiRes.r1Gut}.`)}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {t('浓度–QTc 模型与高临床暴露情景', 'Concentration–QTc model and high clinical exposure')}
            </h4>
            <Slider
              label={t('高临床暴露倍数（HCES / Cmax）', 'High clinical exposure multiplier (HCES / Cmax)')}
              value={cqtcIn.supratherapeuticMultiplier}
              {...sliderDomains.ddi_cqtc_lab.supratherapeuticMultiplier}
              onChange={(v) => setCqtcIn((p) => ({ ...p, supratherapeuticMultiplier: v }))}
            />
            <Slider
              label={t('C-QTc 斜率 β1 (ms per ng/mL)', 'C-QTc slope β1 (ms per ng/mL)')}
              value={cqtcIn.slope_msPerNgMl}
              {...sliderDomains.ddi_cqtc_lab.slope_msPerNgMl}
              onChange={(v) => setCqtcIn((p) => ({ ...p, slope_msPerNgMl: v }))}
            />
            <Slider
              label={t('斜率标准误 SE(β1)', 'Standard error of the slope SE(β1)')}
              value={cqtcIn.seSlope_msPerNgMl}
              {...sliderDomains.ddi_cqtc_lab.seSlope_msPerNgMl}
              onChange={(v) => setCqtcIn((p) => ({ ...p, seSlope_msPerNgMl: v }))}
            />
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={cqtcIn.hasNegativeS7bDoubleNegative}
                onChange={(e) =>
                  setCqtcIn((p) => ({ ...p, hasNegativeS7bDoubleNegative: e.target.checked }))
                }
                className="h-4 w-4 rounded accent-pharma-600"
              />
              {t('具备 ICH S7B 最佳实践“双阴性”包（hERG + 遥测）', 'Negative hERG and telemetry results under ICH S7B best practices')}
            </label>

            {cqtcRes && <div role="status" aria-label={belowLimit ? t('高暴露 QTc 上限低于 10 ms', 'Upper QTc confidence limit <10 ms at high exposure') : t('高暴露 QTc 上限达到或超过 10 ms', 'Upper QTc confidence limit ≥10 ms at high exposure')}
              className={`rounded-lg border p-3 text-xs ${belowLimit
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'}`}
            >
              <p className="flex items-center gap-1.5 font-semibold">
                {belowLimit ? (
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0 text-rose-600" />
                )}
                {belowLimit
                  ? t('高暴露 90% 区间上限低于 10 ms。仍需核查暴露覆盖、试验灵敏度和模型适用性。', 'The upper 90% confidence limit at high exposure is below 10 ms. Check exposure coverage, assay sensitivity and model applicability.')
                  : t('高暴露 90% 区间上限达到或超过 10 ms，无法排除关注幅度。', 'The upper 90% confidence limit at high exposure is ≥10 ms. An effect of concern cannot be excluded.')}
              </p>
              {cqtcIn.hasNegativeS7bDoubleNegative && (
                <p className="mt-1">{t('S7B 双阴性仅提供补充证据，不能单独决定 TQT 豁免。', 'Double-negative S7B data provide supporting evidence only. They cannot independently establish a TQT waiver.')}</p>
              )}
            </div>}
          </div>

          {!cqtcRes ? (
            <p role="alert" className="text-sm text-rose-800 lg:col-span-8">
              {t('协方差无效，无法计算置信区间。请检查预设或增大斜率标准误。', 'Invalid covariance. Check the preset or increase the slope SE before calculating an interval.')}
              {' '}|{cqtcIn.covInterceptSlope}| &gt; {cqtcIn.seIntercept_ms} × {cqtcIn.seSlope_msPerNgMl}
            </p>
          ) : (
          <div className="space-y-4 lg:col-span-8">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KpiCard
                label={t('治疗 Cmax ΔΔQTcF 均值', 'Mean ΔΔQTcF at therapeutic Cmax')}
                value={`${cqtcRes.predAtTherapeutic_ms} ms`}
                tone="slate"
                sub={`1× Cmax = ${cqtcIn.therapeuticCmax_ngMl} ng/mL`}
              />
              <KpiCard
                label={t('治疗 Cmax 90% CI 上限', 'Upper 90% confidence limit at therapeutic Cmax')}
                value={`${cqtcRes.upper90AtTherapeutic_ms} ms`}
                tone={cqtcRes.upper90AtTherapeutic_ms < 10 ? 'emerald' : 'rose'}
                sub={t('比较阈值 < 10.0 ms', 'Threshold <10.0 ms')}
              />
              <KpiCard
                label={t(`HCES (${cqtcIn.supratherapeuticMultiplier}×) 均值`, `HCES (${cqtcIn.supratherapeuticMultiplier}×) mean`)}
                value={`${cqtcRes.predAtSupra_ms} ms`}
                tone="indigo"
                sub={t(`浓度 ${highExposure} ng/mL`, `Concentration ${highExposure} ng/mL`)}
              />
              <KpiCard
                label={t(`HCES (${cqtcIn.supratherapeuticMultiplier}×) 90% 上限`, `HCES (${cqtcIn.supratherapeuticMultiplier}×) upper 90% bound`)}
                value={`${cqtcRes.upper90AtSupra_ms} ms`}
                tone={belowLimit ? 'emerald' : 'rose'}
                sub={belowLimit ? t('低于 10 ms 红线', 'Below 10 ms') : t('达到或超过 10 ms', 'At or above 10 ms')}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 text-xs font-semibold text-slate-700">
                {t('各浓度下 ΔΔQTcF 的预测均值、双侧 90% 置信区间上限与 10 ms 参考线', 'Predicted mean ΔΔQTcF and upper limit of its pointwise two-sided 90% CI vs the 10 ms reference')}
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={cqtcPlotData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" domain={[0, 'dataMax']} dataKey="conc_ngMl" unit=" ng/mL" fontSize={11} />
                    <YAxis domain={[(min: number) => Math.min(-5, Math.floor(min * 1.1)),
                      (max: number) => Math.max(20, Math.ceil(max * 1.15))]} unit=" ms" fontSize={11} />
                    <Tooltip labelFormatter={(c) => t(`血浆浓度 ${c} ng/mL`, `Plasma concentration ${c} ng/mL`)} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine y={10} stroke="#e11d48" strokeWidth={2} strokeDasharray="5 5" label={{ value: t('10 ms 参考线', '10 ms threshold'), fill: '#be123c', fontSize: 10, position: 'insideTopRight' }} />
                    <ReferenceLine
                      x={cqtcIn.therapeuticCmax_ngMl}
                      stroke="#64748b"
                      strokeDasharray="3 3"
                      label={{ value: '1× Cmax', fill: '#475569', fontSize: 10, position: 'insideBottomRight' }}
                    />
                    {cqtcIn.supratherapeuticMultiplier > 1 && (
                      <ReferenceLine x={highExposure} stroke="#0369a1" strokeDasharray="4 3"
                        label={{ value: 'HCES', fill: '#0369a1', fontSize: 10, position: 'insideTopLeft' }} />
                    )}
                    <Area type="monotone" dataKey="ciBand" name={t('逐点双侧 90% CI', 'Pointwise two-sided 90% CI')} fill="#bae0fd" stroke="none" fillOpacity={0.55} />
                    <Line type="monotone" dataKey="upper90_ms" name={t('90% CI 上限 (UB90)', 'Upper 90% bound (UB90)')} stroke="#0284c7" strokeDasharray="3 3" strokeWidth={1.8} dot={false} />
                    <Line type="monotone" dataKey="meanDdQtc_ms" name={t('ΔΔQTcF 预测均值', 'Predicted mean ΔΔQTcF')} stroke="#0b3f6e" strokeWidth={2.5} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <PlotMath
                model="ddi_cqtc_lab"
                rows={[
                  {
                    latex: String.raw`C_H=mC_{\max},\quad \mu(C)=\beta_0+\beta_1 C`,
                    note: t(`治疗峰浓度（ng/mL）乘以所选倍数 m 即为高暴露浓度。曲线延伸至高暴露的 1.2 倍。截距为 ${cqtcIn.intercept_ms} ms，斜率单位为 ms/(ng/mL)。`, `Multiply therapeutic Cmax (ng/mL) by m for high exposure. The curve extends to 1.2 times that level. The intercept is ${cqtcIn.intercept_ms} ms and the slope is in ms/(ng/mL).`),
                  },
                  {
                    latex: String.raw`\begin{aligned}V(C)&=\max(0,s_0^2+2Cq+C^2s_1^2)\\\mathrm{CI}_{90}(C)&=\mu(C)\pm\Phi^{-1}(0.95)\sqrt{V(C)}\end{aligned}`,
                    note: t(`截距标准误 s₀ 为 ${cqtcIn.seIntercept_ms} ms，s₁ 为斜率标准误，协方差 q 为 ${cqtcIn.covInterceptSlope} ms²/(ng/mL)。须满足 |q| ≤ s₀s₁。阴影表示均值的逐点双侧 90% 置信区间，虚线为上限。`, `The intercept SE s₀ is ${cqtcIn.seIntercept_ms} ms, s₁ is the slope SE and covariance q is ${cqtcIn.covInterceptSlope} ms²/(ng/mL). Require |q| ≤ s₀s₁. Shading gives the pointwise two-sided 90% CI for the mean. The dashed curve is its upper limit.`),
                  },
                ]}
                scope={t('假设线性关系并用正态近似。将高暴露上限与 10 ms 比较。S7B 结果不改变区间，不能据此单独判定豁免。', 'The linear model uses a normal approximation. Compare the high-exposure upper limit with 10 ms. S7B results leave the interval unchanged. This comparison alone cannot establish a waiver.')}
                example={t(`高暴露为 ${highExposure} ng/mL 时，ΔΔQTcF 均值为 ${cqtcRes.predAtSupra_ms} ms，上限为 ${cqtcRes.upper90AtSupra_ms} ms。`, `At ${highExposure} ng/mL, mean ΔΔQTcF is ${cqtcRes.predAtSupra_ms} ms and its upper limit is ${cqtcRes.upper90AtSupra_ms} ms.`)}
              />
            </div>
          </div>
          )}
        </div>
      )}
    </div>
  );
};
