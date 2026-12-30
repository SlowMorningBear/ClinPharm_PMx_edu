import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import { useSliderLabel } from './useSliderLabel';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  evaluateMcpModDoseFinding,
  simulateNeonatalOntogeny,
  simulatePulmonaryOipPbbm,
  simulateVaccinePersistence,
  type McpTrueShape,
} from '@web/engine/pkpdEngine';

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, unit = '', onChange }) => {
  const range = useSliderLabel(label, value, unit);
  return (
    <label htmlFor={range.id} className="block space-y-1">
      <span className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span aria-hidden="true" className="font-mono font-semibold text-pharma-700">
          {value}
          {unit}
        </span>
      </span>
      <input
        {...range}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-pharma-600"
      />
    </label>
  );
};

// ============================================================================
// 33. Phase 2 MCP-Mod Dose-Finding Simulator (Bretz 2005 / FDA Fit-for-Purpose)
// ============================================================================
export const McpModDoseFindingSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [trueShape, setTrueShape] = useState<McpTrueShape>(() => p.str('trueShape', 'QUADRATIC_UMBRELLA'));
  const [emaxEffect, setEmaxEffect] = useState(() => p.num('emaxEffect', 12));
  const [ed50, setEd50] = useState(() => p.num('ed50', 35));
  const [nPerArm, setNPerArm] = useState(() => p.num('nPerArm', 45));
  const [residualSd, setResidualSd] = useState(() => p.num('residualSd', 24));
  const [targetDelta, setTargetDelta] = useState(() => p.num('targetDelta', 9));

  const res = useMemo(
    () =>
      evaluateMcpModDoseFinding({
        trueShape,
        emaxEffect,
        ed50_mg: ed50,
        nPerArm,
        residualSd,
        targetDelta,
      }),
    [trueShape, emaxEffect, ed50, nPerArm, residualSd, targetDelta]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="text-xs font-bold uppercase tracking-wider text-pharma-700">
            MCP-Mod 设计情景与候选模型
          </div>
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-700">假设的剂量反应形状</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['EMAX', '经典 Emax'],
                  ['SIGMOID_EMAX', '陡峭 SigEmax'],
                  ['QUADRATIC_UMBRELLA', '伞形折返'],
                  ['LINEAR', '线性上升'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  onClick={() => setTrueShape(id)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    trueShape === id
                      ? 'bg-pharma-700 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <SliderRow label="效应尺度" value={emaxEffect} min={6} max={30} step={1} unit=" pts" onChange={setEmaxEffect} />
          {(trueShape === 'EMAX' || trueShape === 'SIGMOID_EMAX') && (
            <SliderRow label="设定 ED50" value={ed50} min={10} max={150} step={5} unit=" mg" onChange={setEd50} />
          )}
          <SliderRow label="每剂量臂样本量 N (5 臂)" value={nPerArm} min={25} max={120} step={5} unit=" 例" onChange={setNPerArm} />
          <SliderRow label="终点残差标准差 σ" value={residualSd} min={12} max={35} step={1} unit=" pts" onChange={setResidualSd} />
          <SliderRow label="临床相关阈值 Δ (MED)" value={targetDelta} min={6} max={20} step={1} unit=" pts" onChange={setTargetDelta} />
        </div>

        <div className="space-y-3 lg:col-span-8">
          <p className="rounded-xl bg-sky-50 p-3 text-xs leading-relaxed text-sky-950">
            根据 0、10、30、100、300 mg 五臂的假设均值计算理论信号。
            两条参考线仅用于演示，未按试验设计校准。本页没有使用样本观测，不能确认 PoC、计算把握度或执行样本量重估。
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">最大对比信号</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{res.maxMcpTStat}</div>
              <div className="text-[10px] text-slate-500">参考线 {res.contrastReference} · {res.reachesReference ? '达到' : '未达'}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">最大成对信号</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{res.maxPairwiseTStat}</div>
              <div className="text-[10px] text-slate-500">参考线 {res.pairwiseReference.toFixed(2)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">信号最高的候选</div>
              <div className="mt-1 text-xs font-bold text-pharma-700">{res.winningCandidate}</div>
              <div className="text-[10px] text-slate-500">按未舍入信号比较</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">网格 MED</div>
              <div className="mt-1 font-mono text-lg font-bold text-pharma-700">
                {res.estimatedMed_mg ? `${res.estimatedMed_mg} mg` : res.reachesReference ? '网格内无解' : '未搜索'}
              </div>
              <div className="text-[10px] text-slate-500">2–300 mg，步长 2 mg</div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="h-56 rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 text-[11px] font-semibold text-slate-600">设定曲线与演示拟合</div>
              <ResponsiveContainer width="100%" height="90%">
                <LineChart data={res.doseCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 300]} dataKey="dose_mg" tick={{ fontSize: 10 }} unit="mg" />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <ReferenceLine y={targetDelta} stroke="#d97706" strokeDasharray="4 4" label={{ value: 'MED Δ', fontSize: 10, fill: '#b45309' }} />
                  <Line type="monotone" dataKey="trueResponse" name="设定均值" stroke="#0f172a" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="modelAvgPred" name={res.reachesReference ? '模型平均预测' : '单一候选'} stroke="#0284c7" strokeWidth={2.5} strokeDasharray="5 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="h-56 rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 text-[11px] font-semibold text-slate-600">四种候选形状的理论信号（参考线 {res.contrastReference}）</div>
              <ResponsiveContainer width="100%" height="90%">
                <BarChart data={res.candidateStats} layout="vertical" margin={{ left: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={105} />
                  <Tooltip />
                  <ReferenceLine x={res.contrastReference} stroke="#dc2626" strokeDasharray="3 3" />
                  <Bar dataKey="tStat" name="对比信号" fill="#0369a1" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            {res.verdictZh}
            <p className="mt-1">入选候选的启发式权重按 exp(0.85 × ΔT) 归一化，ΔT 为候选信号减最高信号。这里未计算 AIC。</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 34. Neonatal & Infant Developmental Ontogeny PopPK/PBPK Simulator
// ============================================================================
export const NeonatalOntogenySimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [pmaWk, setPmaWk] = useState(() => p.num('pmaWk', 34));
  const [weightKg, setWeightKg] = useState(() => p.num('weightKg', 2.1));
  const [fRenal, setFRenal] = useState(() => p.num('fRenal', 0.85));
  const [doseMgKg, setDoseMgKg] = useState(() => p.num('doseMgKg', 15));
  const [intervalHr, setIntervalHr] = useState(() => p.num('intervalHr', 12));

  const res = useMemo(
    () =>
      simulateNeonatalOntogeny({
        postmenstrualAge_wk: pmaWk,
        bodyWeight_kg: weightKg,
        fractionRenal: fRenal,
        proposedDose_mgKg: doseMgKg,
        dosingInterval_hr: intervalHr,
      }),
    [pmaWk, weightKg, fRenal, doseMgKg, intervalHr]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="text-xs font-bold uppercase tracking-wider text-pharma-700">
            Rhodin 2009 肾脏 + CYP3A4 成熟度定标
          </div>
          <SliderRow label="胎龄+日龄 PMA (40=足月)" value={pmaWk} min={26} max={92} step={1} unit=" wk" onChange={setPmaWk} />
          <SliderRow label="新生儿/婴幼儿体重 WT" value={weightKg} min={0.8} max={12} step={0.1} unit=" kg" onChange={setWeightKg} />
          <SliderRow label="肾脏清除占比 f_renal" value={fRenal} min={0} max={1} step={0.05} onChange={setFRenal} />
          <SliderRow label="拟定单次剂量" value={doseMgKg} min={5} max={40} step={1} unit=" mg/kg" onChange={setDoseMgKg} />
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-700">给药间隔 τ</div>
            <div className="grid grid-cols-4 gap-1.5">
              {[6, 8, 12, 24].map((tau) => (
                <button
                  key={tau}
                  onClick={() => setIntervalHr(tau)}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    intervalHr === tau
                      ? 'bg-pharma-700 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Q{tau}H
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">综合成熟度 F_mat</div>
              <div className="mt-1 font-mono text-lg font-bold text-pharma-700">{res.combinedMaturationPct}%</div>
              <div className="text-[10px] text-slate-500">肾 {res.fMatRenalPct}% / 肝 {res.fMatHepaticPct}%</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="text-[11px] font-medium text-slate-600">朴素 WT^0.75 高估倍率</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-800">{res.naiveOverpredictionFold}×</div>
              <div className="text-[10px] text-slate-500">忽视成熟度将过量给药</div>
            </div>
            <div className={`rounded-xl border p-3 ${res.exposureRatioVsAdult >= 0.8 && res.exposureRatioVsAdult <= 1.25 ? 'border-emerald-200 bg-emerald-50/70' : 'border-rose-200 bg-rose-50/70'}`}>
              <div className="text-[11px] font-medium text-slate-600">相对成人 AUC24 比值</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{res.exposureRatioVsAdult}×</div>
              <div className="text-[10px] text-slate-500">{res.predictedAuc24_mgHrL} vs {res.adultTargetAuc24_mgHrL}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">推荐等暴露剂量</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-700">{res.recommendedDose_mgKg} mg/kg</div>
              <div className="text-[10px] text-slate-500">匹配 Q{intervalHr}H</div>
            </div>
          </div>

          <div className="h-60 rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-[11px] font-semibold text-slate-600">
              从早产儿 (26 wk) 到 1 岁婴儿 (92 wk) 肾脏 GFR 与肝脏 CYP3A4 成熟度轨迹
            </div>
            <ResponsiveContainer width="100%" height="90%">
              <LineChart data={res.maturationCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="pma_wk" tick={{ fontSize: 10 }} unit="w" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReferenceLine x={pmaWk} stroke="#dc2626" strokeDasharray="3 3" label={{ value: `当前 ${pmaWk}w`, fontSize: 10, fill: '#dc2626' }} />
                <ReferenceLine x={47.7} stroke="#64748b" strokeDasharray="2 4" label={{ value: 'TM50=47.7w', fontSize: 9, fill: '#475569' }} />
                <Line type="monotone" dataKey="renalMatPct" name="Rhodin 肾 GFR%" stroke="#0284c7" strokeWidth={2} />
                <Line type="monotone" dataKey="hepaticMatPct" name="CYP3A4 肝成熟%" stroke="#7c3aed" strokeWidth={2} />
                <Line type="monotone" dataKey="combinedPct" name="本药综合成熟度%" stroke="#059669" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            {res.safetyVerdictZh}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 35. Vaccine Humoral Persistence & Correlate of Protection (Khoury 2021)
// ============================================================================
export const VaccinePersistenceSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [peakTiter, setPeakTiter] = useState(() => p.num('peakTiter', 3.2));
  const [llpcFrac, setLlpcFrac] = useState(() => p.num('llpcFrac', 0.15));
  const [slpcT12, setSlpcT12] = useState(() => p.num('slpcT12', 55));
  const [llpcT12, setLlpcT12] = useState(() => p.num('llpcT12', 730));
  const [variantDrop, setVariantDrop] = useState(() => p.num('variantDrop', 3.5));
  const [boosterMonth, setBoosterMonth] = useState(() => p.num('boosterMonth', 12));

  const res = useMemo(
    () =>
      simulateVaccinePersistence({
        peakTiterRatioVsConv: peakTiter,
        llpcFraction: llpcFrac,
        slpcHalfLife_days: slpcT12,
        llpcHalfLife_days: llpcT12,
        variantFoldDrop: variantDrop,
        boosterMonth,
      }),
    [peakTiter, llpcFrac, slpcT12, llpcT12, variantDrop, boosterMonth]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="text-xs font-bold uppercase tracking-wider text-pharma-700">
            双指数抗体衰减 + Khoury 2021 CoP 保护模型
          </div>
          <SliderRow label="初免峰值滴度 (相对康复者)" value={peakTiter} min={0.5} max={8} step={0.1} unit="×" onChange={setPeakTiter} />
          <SliderRow label="长寿浆细胞比例 f_LLPC" value={llpcFrac} min={0.05} max={0.45} step={0.01} onChange={setLlpcFrac} />
          <SliderRow label="短寿浆母细胞半衰期 t1/2" value={slpcT12} min={25} max={90} step={5} unit=" d" onChange={setSlpcT12} />
          <SliderRow label="长寿浆细胞半衰期 t1/2" value={llpcT12} min={365} max={1800} step={5} unit=" d" onChange={setLlpcT12} />
          <SliderRow label="变异株中和逃逸折损" value={variantDrop} min={1} max={12} step={0.5} unit="×" onChange={setVariantDrop} />
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-700">加强针接种时机</div>
            <div className="grid grid-cols-5 gap-1">
              {[0, 6, 9, 12, 18].map((m) => (
                <button
                  key={m}
                  onClick={() => setBoosterMonth(m)}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    boosterMonth === m
                      ? 'bg-pharma-700 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {m === 0 ? '不加强' : `M${m}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">M6 防症状保护力</div>
              <div className="mt-1 font-mono text-lg font-bold text-pharma-700">{res.veSympMonth6Pct}%</div>
              <div className="text-[10px] text-slate-500">IC50 = 20.2% 康复值</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">M12 防症状保护力</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{res.veSympMonth12Pct}%</div>
              <div className="text-[10px] text-slate-500">突破感染风险窗口</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="text-[11px] font-medium text-slate-600">M12 防重症保护力</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-800">{res.veSevereMonth12Pct}%</div>
              <div className="text-[10px] text-slate-500">IC50 = 3.0% 康复值</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">VE≥50% 维持月数</div>
              <div className="mt-1 font-mono text-lg font-bold text-indigo-700">{res.monthsAbove50PctSymp} / 25 月</div>
              <div className="text-[10px] text-slate-500">24 个月观察期</div>
            </div>
          </div>

          <div className="h-60 rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-[11px] font-semibold text-slate-600">
              24 个月保护力演变：防症状感染 (蓝) vs 防重症住院 (绿)
            </div>
            <ResponsiveContainer width="100%" height="90%">
              <LineChart data={res.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} unit="m" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReferenceLine y={50} stroke="#dc2626" strokeDasharray="3 3" label={{ value: 'FDA 50% VE 线', fontSize: 10, fill: '#dc2626' }} />
                <Line type="monotone" dataKey="veSympPct" name="防症状保护力 VE%" stroke="#0284c7" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="veSeverePct" name="防重症保护力 VE%" stroke="#059669" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            {res.boosterVerdictZh}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 36. Pulmonary / OIP Regional Lung Deposition, Dissolution & MCC PBBM
// ============================================================================
export const PulmonaryOipPbbmSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [mmad, setMmad] = useState(() => p.num('mmad', 3.2));
  const [pifr, setPifr] = useState(() => p.num('pifr', 60));
  const [kDiss, setKDiss] = useState(() => p.num('kDiss', 0.35));
  const [kMcc, setKMcc] = useState(() => p.num('kMcc', 0.35));
  const [oralF, setOralF] = useState(() => p.num('oralF', 15));
  const [charcoalBlock, setCharcoalBlock] = useState(() => p.bool('charcoalBlock', true));

  const res = useMemo(
    () =>
      simulatePulmonaryOipPbbm({
        mmad_um: mmad,
        pifr_Lmin: pifr,
        dissolutionRate_perHr: kDiss,
        mccRate_perHr: kMcc,
        oralBioavailabilityPct: oralF,
        charcoalBlock,
      }),
    [mmad, pifr, kDiss, kMcc, oralF, charcoalBlock]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="text-xs font-bold uppercase tracking-wider text-pharma-700">
            经口吸入 OIP 肺部区域 PBBM & 活性炭阻断
          </div>
          <SliderRow label="空气动力学粒径 MMAD" value={mmad} min={1.5} max={6.0} step={0.1} unit=" µm" onChange={setMmad} />
          <SliderRow label="吸气峰流速 PIFR" value={pifr} min={30} max={90} step={5} unit=" L/min" onChange={setPifr} />
          <SliderRow label="肺液溶出速率 k_diss" value={kDiss} min={0.08} max={2.5} step={0.01} unit=" /hr" onChange={setKDiss} />
          <SliderRow label="中央气道纤毛清除 k_MCC" value={kMcc} min={0.15} max={0.8} step={0.05} unit=" /hr" onChange={setKMcc} />
          <SliderRow label="吞咽胃肠口服生物利用度 F_oral" value={oralF} min={1} max={40} step={1} unit="%" onChange={setOralF} />
          <button
            onClick={() => setCharcoalBlock((v) => !v)}
            className={`w-full rounded-lg px-3 py-2 text-xs font-bold transition ${
              charcoalBlock
                ? 'bg-emerald-700 text-white'
                : 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
            }`}
          >
            {charcoalBlock ? '✅ 已启用 Charcoal Block（屏蔽胃肠吸收）' : '⚠️ 未启用 Charcoal Block（混杂吞咽 GI PK）'}
          </button>
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">区域沉积 (中央 / 肺泡)</div>
              <div className="mt-1 font-mono text-base font-bold text-pharma-700">
                {res.centralDepositPct}% / {res.peripheralDepositPct}%
              </div>
              <div className="text-[10px] text-slate-500">C/P = {res.cpRatio}；口咽吞咽 {res.swallowedPct}%</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="text-[11px] font-medium text-slate-600">真实肺部生物利用度</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-800">{res.lungBioavailablePct}%</div>
              <div className="text-[10px] text-slate-500">扣除 MCC 清除后</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">血浆 Cmax / AUC24</div>
              <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                {res.cmax_pgML} / {res.auc24_pgHrML}
              </div>
              <div className="text-[10px] text-slate-500">pg/mL · pg·hr/mL</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="text-[11px] font-medium text-slate-600">吞咽 GI 混杂贡献</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-800">{res.giContributionPct}%</div>
              <div className="text-[10px] text-slate-500">未阻断时占总 AUC</div>
            </div>
          </div>

          <div className="h-60 rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-[11px] font-semibold text-slate-600">
              500 µg DPI 吸入后 24 小时血浆浓度：Charcoal-Block 纯肺部 PK (蓝) vs 未阻断总 PK (橙)
            </div>
            <ResponsiveContainer width="100%" height="90%">
              <LineChart data={res.pkSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hour" tick={{ fontSize: 10 }} unit="h" />
                <YAxis tick={{ fontSize: 10 }} unit=" pg/mL" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Line type="monotone" dataKey="blockedConc_pgML" name="Charcoal-Block 纯肺部 PK" stroke="#0284c7" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="unblockedConc_pgML" name="未阻断总血浆 PK (含 GI)" stroke="#d97706" strokeWidth={2} strokeDasharray="5 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            {res.beInsightZh}
          </div>
        </div>
      </div>
    </div>
  );
};
