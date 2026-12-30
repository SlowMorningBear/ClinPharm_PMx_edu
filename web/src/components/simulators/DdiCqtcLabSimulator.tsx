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
import { evaluateCqtcWaiver, evaluateIchM12Ddi } from '@web/engine/pkpdEngine';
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
  const preset = useSimulatorPreset();
  const [tab, setTab] = useState<'ddi' | 'cqtc'>(() => preset.str('tab', 'cqtc'));
  const [ddiIn, setDdiIn] = useState(() => preset.merge(DEFAULT_DDI));
  const [cqtcIn, setCqtcIn] = useState(() => preset.merge(DEFAULT_CQTC));

  const ddiRes = useMemo(() => evaluateIchM12Ddi(ddiIn), [ddiIn]);
  const cqtcRes = useMemo(() => evaluateCqtcWaiver(cqtcIn), [cqtcIn]);

  const cqtcPlotData = useMemo(
    () =>
      cqtcRes.curve.map((pt) => ({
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
            Part A: ICH M12 (2024) DDI 风险引擎
          </button>
          <button
            onClick={() => setTab('cqtc')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'cqtc'
                ? 'bg-white text-pharma-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Part B: ICH E14/S7B C-QTc 10 ms 红线豁免器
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
          重置
        </button>
      </div>

      {tab === 'ddi' ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              ICH M12 酶底物与抑制剂参数
            </h4>
            <Slider
              label="Object Drug CYP3A4 代谢占比 fm"
              value={ddiIn.fmCyp3a4}
              min={0.05}
              max={0.95}
              step={0.01}
              unit=""
              onChange={(v) => setDdiIn((p) => ({ ...p, fmCyp3a4: v }))}
            />
            <Slider
              label="合用抑制剂抑制效率 f_inh (强≈0.9 / 中≈0.65)"
              value={ddiIn.inhibitorEfficiency}
              min={0.2}
              max={0.95}
              step={0.01}
              unit=""
              onChange={(v) => setDdiIn((p) => ({ ...p, inhibitorEfficiency: v }))}
            />
            <Slider
              label="Precipitant 系统游离峰浓 Imax,u"
              value={ddiIn.imaxU_uM}
              min={0.01}
              max={1.0}
              step={0.01}
              unit="µM"
              onChange={(v) => setDdiIn((p) => ({ ...p, imaxU_uM: v }))}
            />
            <Slider
              label="CYP3A4 可逆抑制常数 Ki,u"
              value={ddiIn.kiU_uM}
              min={0.05}
              max={20}
              step={0.05}
              unit="µM"
              onChange={(v) => setDdiIn((p) => ({ ...p, kiU_uM: v }))}
            />
            <Slider
              label="口服最高单次剂量 Dose"
              value={ddiIn.dose_mg}
              min={20}
              max={600}
              step={10}
              unit="mg"
              onChange={(v) => setDdiIn((p) => ({ ...p, dose_mg: v }))}
            />
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <KpiCard
                label="Object 理论暴露倍数 AUCR"
                value={`${ddiRes.objectAucr}×`}
                tone={ddiRes.objectAucr >= 2 ? 'rose' : ddiRes.objectClinicalStudyNeeded ? 'amber' : 'emerald'}
                sub={ddiRes.objectClinicalStudyNeeded ? 'fm ≥ 0.25：触发临床/PBPK 评估' : 'fm < 0.25：通常可豁免'}
              />
              <KpiCard
                label="系统抑制指标 R1"
                value={`${ddiRes.r1Systemic}`}
                tone={ddiRes.r1SystemicTriggersEvaluation ? 'rose' : 'emerald'}
                sub="ICH M12 阈值：≥ 1.02"
              />
              <KpiCard
                label="肠道抑制指标 R1,gut"
                value={`${ddiRes.r1Gut}`}
                tone={ddiRes.r1GutTriggersEvaluation ? 'rose' : 'emerald'}
                sub={`Igut = ${ddiRes.igut_uM} µM (阈值 ≥ 11)`}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-700">
              <h5 className="font-bold text-slate-900">ICH M12（2024）自动化监管决策解读</h5>
              <ul className="mt-2 space-y-2">
                <li className="flex items-start gap-2">
                  <span className={`mt-0.5 inline-block h-2 w-2 rounded-full ${ddiRes.objectClinicalStudyNeeded ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                  <span>
                    <strong>作为 Object Drug（底物）：</strong>
                    当前 fm = {ddiIn.fmCyp3a4} {ddiRes.objectClinicalStudyNeeded ? '≥ 0.25' : '< 0.25'}。
                    {ddiRes.objectClinicalStudyNeeded
                      ? ` 强效抑制剂下预测 AUCR = ${ddiRes.objectAucr}×，须以强效抑制剂（如伊曲康唑）临床研究锚定 Simcyp/PK-Sim PBPK 模型，再由 PBPK 外推中效抑制剂以豁免多余临床试验。`
                      : ' 代谢途径分散，无需针对该单一酶开展专门临床 DDI 研究。'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className={`mt-0.5 inline-block h-2 w-2 rounded-full ${ddiRes.r1SystemicTriggersEvaluation || ddiRes.r1GutTriggersEvaluation ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                  <span>
                    <strong>作为 Precipitant Drug（抑制剂）：</strong>
                    系统 R1 = {ddiRes.r1Systemic}（红线 1.02），肠道 R1,gut = {ddiRes.r1Gut}（红线 11）。
                    {ddiRes.r1SystemicTriggersEvaluation || ddiRes.r1GutTriggersEvaluation
                      ? ' 已触发警戒线，需进入动态 PBPK 模型评估或以敏感 CYP3A 底物（咪达唑仑）开展临床验证。'
                      : ' 未触发抑制红线，可免除可逆抑制临床评估。'}
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              C-QTc 模型与 HCES 暴露情景
            </h4>
            <Slider
              label="最高临床暴露倍数 (HCES / 1×Cmax)"
              value={cqtcIn.supratherapeuticMultiplier}
              min={1.0}
              max={3.0}
              step={0.1}
              unit="×"
              onChange={(v) => setCqtcIn((p) => ({ ...p, supratherapeuticMultiplier: v }))}
            />
            <Slider
              label="C-QTc 斜率 β1 (ms per ng/mL)"
              value={cqtcIn.slope_msPerNgMl}
              min={0.0}
              max={0.012}
              step={0.0005}
              unit=""
              onChange={(v) => setCqtcIn((p) => ({ ...p, slope_msPerNgMl: v }))}
            />
            <Slider
              label="斜率标准误 SE(β1) (反映 ECG 噪声)"
              value={cqtcIn.seSlope_msPerNgMl}
              min={0.0005}
              max={0.004}
              step={0.0001}
              unit=""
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
              具备 ICH S7B 最佳实践“双阴性”包（hERG + 遥测）
            </label>

            <div
              className={`rounded-lg border p-3 text-xs ${
                cqtcRes.tqtWaiverStatus === 'TQT_OR_LABEL_RISK'
                  ? 'border-rose-200 bg-rose-50 text-rose-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {cqtcRes.tqtWaiverStatus === 'TQT_OR_LABEL_RISK' ? (
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                )}
                {cqtcRes.tqtWaiverStatus === 'WAIVER_LIKELY_DIRECT' &&
                  '直接满足 C-QTc 豁免 TQT 条件（HCES UB90 < 10 ms）'}
                {cqtcRes.tqtWaiverStatus === 'WAIVER_VIA_S7B_DOUBLE_NEG' &&
                  '可通过 ICH E14/S7B Q&A 双阴性整合路径争取豁免'}
                {cqtcRes.tqtWaiverStatus === 'TQT_OR_LABEL_RISK' &&
                  '高风险：UB90 越过 10 ms 红线，面临补做 TQT 或标签警示'}
              </div>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KpiCard
                label="治疗 Cmax ΔΔQTcF 均值"
                value={`${cqtcRes.predAtTherapeutic_ms} ms`}
                tone="slate"
                sub={`1× Cmax = ${cqtcIn.therapeuticCmax_ngMl} ng/mL`}
              />
              <KpiCard
                label="治疗 Cmax 90% CI 上限"
                value={`${cqtcRes.upper90AtTherapeutic_ms} ms`}
                tone={cqtcRes.upper90AtTherapeutic_ms < 10 ? 'emerald' : 'rose'}
                sub="监管红线 < 10.0 ms"
              />
              <KpiCard
                label={`HCES (${cqtcIn.supratherapeuticMultiplier}×) 均值`}
                value={`${cqtcRes.predAtSupra_ms} ms`}
                tone="indigo"
                sub={`浓度 ${Math.round(cqtcIn.therapeuticCmax_ngMl * cqtcIn.supratherapeuticMultiplier)} ng/mL`}
              />
              <KpiCard
                label={`HCES (${cqtcIn.supratherapeuticMultiplier}×) 90% 上限`}
                value={`${cqtcRes.upper90AtSupra_ms} ms`}
                tone={cqtcRes.upper90AtSupra_ms < 10 ? 'emerald' : 'rose'}
                sub={cqtcRes.upper90AtSupra_ms < 10 ? '低于 10 ms 红线' : '已突破 10 ms！'}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 text-xs font-semibold text-slate-700">
                浓度-QTc 预测均值曲线与双侧 90% 置信区间上限（对比 FDA 10 ms 红线）
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={cqtcPlotData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="conc_ngMl" unit=" ng/mL" fontSize={11} />
                    <YAxis domain={[-5, 20]} unit=" ms" fontSize={11} />
                    <Tooltip labelFormatter={(c) => `血浆浓度 ${c} ng/mL`} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine y={10} stroke="#e11d48" strokeWidth={2} strokeDasharray="5 5" label={{ value: 'FDA 10 ms 排除红线', fill: '#be123c', fontSize: 10, position: 'insideTopRight' }} />
                    <ReferenceLine
                      x={cqtcIn.therapeuticCmax_ngMl}
                      stroke="#64748b"
                      strokeDasharray="3 3"
                      label={{ value: '1× Cmax', fill: '#475569', fontSize: 10, position: 'insideBottomRight' }}
                    />
                    <Area type="monotone" dataKey="ciBand" name="双侧 90% CI 置信带" fill="#bae0fd" stroke="none" fillOpacity={0.55} />
                    <Line type="monotone" dataKey="upper90_ms" name="90% CI 上限 (UB90)" stroke="#0284c7" strokeDasharray="3 3" strokeWidth={1.8} dot={false} />
                    <Line type="monotone" dataKey="meanDdQtc_ms" name="ΔΔQTcF 预测均值" stroke="#0b3f6e" strokeWidth={2.5} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
