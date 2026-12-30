import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import { useSliderLabel } from './useSliderLabel';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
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
  evaluateDOptimalFimDesign,
  simulateDiseaseProgAndRtte,
  simulateFribergMyelosuppression,
  simulateMbmaBenchmarkPos,
  type DOptimalFimInput,
  type DiseaseProgRtteInput,
  type FribergMyeloInput,
} from '@web/engine/pkpdEngine';

const Slider: React.FC<{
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
    <label htmlFor={range.id} className="block">
      <span className="mb-1 flex justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span aria-hidden="true" className="font-mono font-bold text-pharma-800">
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
        className="w-full accent-pharma-600"
      />
    </label>
  );
};

const Kpi: React.FC<{
  label: string;
  value: string;
  tone?: 'neutral' | 'good' | 'warn' | 'bad';
}> = ({ label, value, tone = 'neutral' }) => {
  const cls = {
    neutral: 'border-slate-200 bg-slate-50 text-slate-900',
    good: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    warn: 'border-amber-200 bg-amber-50 text-amber-900',
    bad: 'border-rose-200 bg-rose-50 text-rose-900',
  }[tone];
  return (
    <div className={`rounded-xl border p-3 ${cls}`}>
      <div className="text-[11px] font-semibold opacity-75">{label}</div>
      <div className="mt-0.5 font-mono text-base font-bold">{value}</div>
    </div>
  );
};

/* 25. MBMA Competitor Benchmarking & Phase 3 PoS */
export const MbmaBenchmarkSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [dose, setDose] = useState(() => p.num('dose', 100));
  const [emax, setEmax] = useState(() => p.num('emax', 66));
  const [ed50, setEd50] = useState(() => p.num('ed50', 32));
  const [soc, setSoc] = useState(() => p.num('soc', 64));
  const [tpp, setTpp] = useState(() => p.num('tpp', 8));
  const [tau, setTau] = useState(() => p.num('tau', 4.5));
  const [nArm, setNArm] = useState(() => p.num('nArm', 150));

  const res = useMemo(
    () =>
      simulateMbmaBenchmarkPos({
        candidateDose_mg: dose,
        candidateEmaxPct: emax,
        candidateEd50_mg: ed50,
        socResponsePct: soc,
        tppMarginPct: tpp,
        betweenTrialTauPct: tau,
        phase3SampleSizePerArm: nArm,
      }),
    [dose, emax, ed50, soc, tpp, tau, nArm]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Kpi label="候选药预测应答" value={`${res.predictedCandidatePct}%`} />
        <Kpi
          label="对比 SOC 差值 Δ"
          value={`${res.deltaVsSocPct > 0 ? '+' : ''}${res.deltaVsSocPct}%`}
          tone={res.deltaVsSocPct >= tpp ? 'good' : res.deltaVsSocPct > 0 ? 'warn' : 'bad'}
        />
        <Kpi
          label="击败 TPP 门槛概率"
          value={`${res.probBeatTppPct}%`}
          tone={res.probBeatTppPct >= 60 ? 'good' : res.probBeatTppPct >= 35 ? 'warn' : 'bad'}
        />
        <Kpi
          label="MBMA Go/No-Go 建议"
          value={res.goNoGoDecision}
          tone={res.goNoGoDecision === 'STRONG_GO' ? 'good' : res.goNoGoDecision === 'CONDITIONAL_GO' ? 'warn' : 'bad'}
        />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
          <Slider label="候选药目标剂量" value={dose} min={10} max={250} step={10} unit=" mg" onChange={setDose} />
          <Slider label="候选药 Emax（超安慰剂）" value={emax} min={40} max={82} step={2} unit="%" onChange={setEmax} />
          <Slider label="候选药 ED50" value={ed50} min={10} max={100} step={1} unit=" mg" onChange={setEd50} />
          <Slider label="市场标杆 SOC 应答率" value={soc} min={45} max={80} step={1} unit="%" onChange={setSoc} />
          <Slider label="商业差异化 TPP 门槛 (+Δ)" value={tpp} min={2} max={15} step={1} unit="%" onChange={setTpp} />
          <Slider label="试验间异质性 τ (MBMA)" value={tau} min={1} max={10} step={0.5} unit="%" onChange={setTau} />
          <Slider label="Phase 3 单臂样本量 N" value={nArm} min={60} max={350} step={10} onChange={setNArm} />
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white p-3 lg:col-span-7">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={res.doseCurve}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="dose_mg" unit="mg" fontSize={11} />
              <YAxis unit="%" domain={[20, 95]} fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="candidatePct" name="候选药 MBMA 剂量-效应曲线" stroke="#0284c7" strokeWidth={2.6} />
              <Line type="monotone" dataKey="socRefPct" name="标杆 SOC 历史均值" stroke="#64748b" strokeDasharray="4 4" strokeWidth={2} />
              <Line type="monotone" dataKey="tppTargetPct" name="商业 TPP 差异化目标线" stroke="#059669" strokeDasharray="5 3" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

/* 26. Friberg 5-Compartment Myelosuppression Simulator */
export const FribergMyeloSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [dose, setDose] = useState(() => p.num('dose', 160));
  const [schedule, setSchedule] = useState<FribergMyeloInput['schedule']>(() => p.str('schedule', 'Q21D'));
  const [mtt, setMtt] = useState(() => p.num('mtt', 110));
  const [gamma, setGamma] = useState(() => p.num('gamma', 0.18));
  const [slope, setSlope] = useState(() => p.num('slope', 0.24));

  const res = useMemo(
    () =>
      simulateFribergMyelosuppression({
        dose_mg: dose,
        schedule,
        baselineAnc: 4.2,
        mtt_hr: mtt,
        feedbackGamma: gamma,
        drugSlope_perUgMl: slope,
      }),
    [dose, schedule, mtt, gamma, slope]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Kpi label="中性粒细胞谷值 ANC Nadir" value={`${res.nadirAnc} ×10⁹/L`} tone={res.nadirAnc >= 1.0 ? 'good' : res.nadirAnc >= 0.5 ? 'warn' : 'bad'} />
        <Kpi label="达谷时间 (Time to Nadir)" value={`Day ${res.timeToNadir_days}`} />
        <Kpi label="Grade 4 发生风险 (<0.5)" value={`${res.grade4RiskPct}%`} tone={res.grade4RiskPct <= 15 ? 'good' : res.grade4RiskPct <= 30 ? 'warn' : 'bad'} />
        <Kpi label="双周期方案安全判定" value={res.scheduleSafe ? 'PASS (低发热性粒缺)' : 'HIGH RISK (需拉长间隔)'} tone={res.scheduleSafe ? 'good' : 'bad'} />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
          <div className="flex gap-1.5">
            {(['Q14D', 'Q21D', 'Q28D'] as const).map((sc) => (
              <button
                key={sc}
                onClick={() => setSchedule(sc)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${schedule === sc ? 'bg-pharma-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
              >
                {sc}
              </button>
            ))}
          </div>
          <Slider label="单周期剂量" value={dose} min={60} max={280} step={10} unit=" mg" onChange={setDose} />
          <Slider label="骨髓成熟平均通过时间 MTT" value={mtt} min={80} max={145} step={5} unit=" h" onChange={setMtt} />
          <Slider label="内源 G-CSF 反馈指数 γ" value={gamma} min={0.1} max={0.28} step={0.01} onChange={setGamma} />
          <Slider label="药物骨髓抑制斜率 Slope" value={slope} min={0.1} max={0.45} step={0.02} onChange={setSlope} />
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white p-3 lg:col-span-7">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={res.series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="day" unit="d" fontSize={11} />
              <YAxis domain={[0, 6]} unit="" fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine y={0.5} stroke="#e11d48" strokeDasharray="4 4" label={{ value: 'Grade 4 (0.5)', fontSize: 10, fill: '#e11d48' }} />
              <ReferenceLine y={1.0} stroke="#d97706" strokeDasharray="3 3" label={{ value: 'Grade 3 (1.0)', fontSize: 10, fill: '#d97706' }} />
              <Line type="monotone" dataKey="anc" name="外周血 ANC (×10⁹/L)" stroke="#0284c7" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

/* 27. D-Optimal FIM Design Optimizer */
export const DOptimalFimSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [preset, setPreset] = useState<DOptimalFimInput['designPreset']>(() => p.str('designPreset', 'D_OPTIMAL_4PT'));
  const [nSubj, setNSubj] = useState(() => p.num('nSubj', 24));
  const [cv, setCv] = useState(() => p.num('cv', 18));

  const res = useMemo(
    () => evaluateDOptimalFimDesign({ designPreset: preset, nSubjects: nSubj, propResidualCvPct: cv }),
    [preset, nSubj, cv]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Kpi label="CL 估计精度 RSE" value={`${res.clRsePct}%`} tone={res.clRsePct < 15 ? 'good' : res.clRsePct < 20 ? 'warn' : 'bad'} />
        <Kpi label="V 估计精度 RSE" value={`${res.vRsePct}%`} tone={res.vRsePct < 15 ? 'good' : res.vRsePct < 20 ? 'warn' : 'bad'} />
        <Kpi label="Ka 估计精度 RSE" value={`${res.kaRsePct}%`} tone={res.kaRsePct < 15 ? 'good' : res.kaRsePct < 20 ? 'warn' : 'bad'} />
        <Kpi label="D-效率 (vs 10 点密集)" value={`${res.dEfficiencyPct}%`} tone={res.identifiablePass ? 'good' : 'bad'} />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
          <div className="space-y-1.5">
            {(
              [
                { id: 'NAIVE_SPARSE_3PT', label: 'Naive 3 点 (2, 4, 6 h) — 漏掉吸收与消除相' },
                { id: 'D_OPTIMAL_4PT', label: 'D-Optimal 4 点 (0.5, 2.5, 8, 24 h) — FIM 最优' },
                { id: 'DENSE_REF_10PT', label: 'Dense 10 点基准 (0.25–24 h) — 密集采血' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => setPreset(p.id)}
                className={`w-full rounded-lg border p-2 text-left text-xs font-semibold ${preset === p.id ? 'border-pharma-600 bg-pharma-50 text-pharma-900' : 'border-slate-200 bg-white text-slate-700'}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <Slider label="入组受试者数 N" value={nSubj} min={8} max={60} step={2} onChange={setNSubj} />
          <Slider label="比例测定残差 CV" value={cv} min={8} max={35} step={1} unit="%" onChange={setCv} />
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white p-3 lg:col-span-7">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={res.comparisonRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="design" fontSize={10} />
              <YAxis unit="%" domain={[0, 100]} fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine y={20} stroke="#e11d48" strokeDasharray="4 4" label={{ value: '20% RSE 门限', fontSize: 10, fill: '#e11d48' }} />
              <Bar dataKey="clRsePct" name="CL RSE%" fill="#0284c7" />
              <Bar dataKey="vRsePct" name="V RSE%" fill="#6366f1" />
              <Bar dataKey="kaRsePct" name="Ka RSE%" fill="#f59e0b" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

/* 28. Disease Progression (Symptomatic vs Disease-Modifying) & RTTE Hazard */
export const DiseaseProgRtteSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [mech, setMech] = useState<DiseaseProgRtteInput['mechanism']>(() => p.str('mech', 'DISEASE_MODIFYING_SLOPE'));
  const [slope, setSlope] = useState(() => p.num('slope', 1.6));
  const [effect, setEffect] = useState(() => p.num('effect', 30));
  const [baseRate, setBaseRate] = useState(() => p.num('baseRate', 12));

  const res = useMemo(
    () =>
      simulateDiseaseProgAndRtte({
        mechanism: mech,
        naturalSlopePerYear: slope,
        drugEffectPct: effect,
        delayedStartSwitchMonth: 12,
        baselineAnnualEventRate: baseRate,
      }),
    [mech, slope, effect, baseRate]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Kpi label="12 月双盲期末差值 Δ" value={`${res.month12Delta} 分`} />
        <Kpi
          label="24 月延迟启动后残余 Δ"
          value={`${res.month24DelayedStartDelta} 分`}
          tone={res.trueDiseaseModificationProven ? 'good' : 'warn'}
        />
        <Kpi
          label="疾病修饰判定 (Delayed-Start)"
          value={res.trueDiseaseModificationProven ? '疾病修饰 (斜率不可逆)' : '纯对症偏移 (切换后收敛)'}
          tone={res.trueDiseaseModificationProven ? 'good' : 'warn'}
        />
        <Kpi label="RTTE 年化事件率 (HR)" value={`${res.activeAnnualEventRate}/yr (${res.rtteHazardRatio})`} tone="good" />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
          <div className="flex gap-1.5">
            <button
              onClick={() => setMech('DISEASE_MODIFYING_SLOPE')}
              className={`flex-1 rounded-lg py-2 text-xs font-bold ${mech === 'DISEASE_MODIFYING_SLOPE' ? 'bg-pharma-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
            >
              疾病修饰（改变斜率）
            </button>
            <button
              onClick={() => setMech('SYMPTOMATIC_OFFSET')}
              className={`flex-1 rounded-lg py-2 text-xs font-bold ${mech === 'SYMPTOMATIC_OFFSET' ? 'bg-amber-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
            >
              对症改善（平行偏移）
            </button>
          </div>
          <Slider label="自然疾病进展斜率 α" value={slope} min={0.8} max={2.8} step={0.1} unit=" 分/年" onChange={setSlope} />
          <Slider label="药物效应强度（斜率减缓%）" value={effect} min={10} max={60} step={5} unit="%" onChange={setEffect} />
          <Slider label="RTTE 基线年发作/出血率" value={baseRate} min={4} max={24} step={1} unit=" 次/年" onChange={setBaseRate} />
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white p-3 lg:col-span-7">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={res.series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" unit="m" fontSize={11} />
              <YAxis domain={[2.5, 8]} fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine x={12} stroke="#0f172a" strokeDasharray="4 4" label={{ value: 'M12 切换活性药', fontSize: 10 }} />
              <Line type="monotone" dataKey="purePlaceboScore" name="纯自然病程参考" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.8} />
              <Line type="monotone" dataKey="delayedStartScore" name="延迟启动组 (M12 切药)" stroke="#f59e0b" strokeWidth={2.4} />
              <Line type="monotone" dataKey="activeScore" name="早期持续治疗组" stroke="#0284c7" strokeWidth={2.6} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
