import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import { PrecisionSlider as Slider } from './PrecisionSlider';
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
  const t = useText();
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
        <Kpi label={t('候选药预测应答', 'Predicted response')} value={`${res.predictedCandidatePct}%`} />
        <Kpi
          label={t('对比 SOC 差值 Δ（百分点）', 'Δ vs SOC (percentage points)')}
          value={`${res.deltaVsSocPct > 0 ? '+' : ''}${res.deltaVsSocPct}`}
          tone={res.deltaVsSocPct >= tpp ? 'good' : res.deltaVsSocPct > 0 ? 'warn' : 'bad'}
        />
        <Kpi
          label={t('击败 TPP 门槛概率', 'Probability of exceeding TPP')}
          value={`${res.probBeatTppPct}%`}
          tone={res.goNoGoDecision === 'STRONG_GO' ? 'good' : res.probBeatTppPct >= 35 ? 'warn' : 'bad'}
        />
        <Kpi
          label={t('Go/No-Go 课堂规则', 'Exercise decision rule')}
          value={res.goNoGoDecision}
          tone={res.goNoGoDecision === 'STRONG_GO' ? 'good' : res.goNoGoDecision === 'CONDITIONAL_GO' ? 'warn' : 'bad'}
        />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
          <p className="text-xs text-slate-600">
            {t('以百分点表示超安慰剂效应、TPP 差值和试验间标准差。正态近似下，超过 SOC 的概率为', 'Effects above placebo, the TPP margin and between-trial SD are in percentage points. The normal approximation gives a probability of beating SOC of')} {res.probBeatSocPct}{t('%。 按未舍入值，超过 TPP 的概率 ≥60% 为 STRONG_GO，否则超过 SOC 的概率 ≥70% 为 CONDITIONAL_GO。 这里估算预测差值超过目标的概率，未检验统计显著性。', '%. Using unrounded values, a probability ≥60% of exceeding TPP gives STRONG_GO. Otherwise ≥70% probability of exceeding SOC gives CONDITIONAL_GO. These probabilities refer to predicted response differences and do not test statistical significance.')}
          </p>
          <Slider label={t('候选药目标剂量', 'Candidate dose')} value={dose} {...sliderDomains.mbma_benchmark_pos.dose} onChange={setDose} />
          <Slider label={t('候选药 Emax（超安慰剂）', 'Emax above placebo')} value={emax} {...sliderDomains.mbma_benchmark_pos.emax} onChange={setEmax} />
          <Slider label={t('候选药 ED50', 'Candidate ED50')} value={ed50} {...sliderDomains.mbma_benchmark_pos.ed50} onChange={setEd50} />
          <Slider label={t('市场标杆 SOC 应答率', 'Standard-of-care response')} value={soc} {...sliderDomains.mbma_benchmark_pos.soc} onChange={setSoc} />
          <Slider label={t('商业差异化 TPP 门槛 (+Δ)', 'TPP differentiation margin (+Δ)')} value={tpp} {...sliderDomains.mbma_benchmark_pos.tpp} onChange={setTpp} />
          <Slider label={t('试验间异质性 τ (MBMA)', 'Between-trial heterogeneity τ')} value={tau} {...sliderDomains.mbma_benchmark_pos.tau} onChange={setTau} />
          <Slider label={t('Phase 3 单臂样本量 N', 'Phase 3 participants per arm')} value={nArm} {...sliderDomains.mbma_benchmark_pos.nArm} onChange={setNArm} />
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white p-3 lg:col-span-7">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={res.doseCurve}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" domain={[10, 250]} dataKey="dose_mg" unit="mg" fontSize={11} />
              <YAxis unit="%" domain={[20, 95]} fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine x={dose} stroke="#475569" strokeDasharray="3 3" />
              <Line type="monotone" dataKey="candidatePct" name={t('候选药 MBMA 剂量-效应曲线', 'MBMA dose–response curve')} stroke="#0284c7" strokeWidth={2.6} />
              <Line type="monotone" dataKey="socRefPct" name={t('标杆 SOC 历史均值', 'Historical SOC mean')} stroke="#64748b" strokeDasharray="4 4" strokeWidth={2} />
              <Line type="monotone" dataKey="tppTargetPct" name={t('商业 TPP 差异化目标线', 'TPP target')} stroke="#059669" strokeDasharray="5 3" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

/* 26. Friberg 5-Compartment Myelosuppression Simulator */
export const FribergMyeloSimulator: React.FC = () => {
  const t = useText();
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
        <Kpi label={t('中性粒细胞谷值 ANC Nadir', 'ANC nadir')} value={`${res.nadirAnc} ×10⁹/L`} tone={res.nadirAnc >= 1.0 ? 'good' : res.nadirAnc >= 0.5 ? 'warn' : 'bad'} />
        <Kpi label={t('达谷时间 (Time to Nadir)', 'Time to nadir')} value={`Day ${res.timeToNadir_days}`} />
        <Kpi label={t('Grade 4 发生风险 (<0.5)', 'Grade 4 risk (ANC <0.5 ×10⁹/L)')} value={`${res.grade4RiskPct}%`} tone={res.grade4RiskPct <= 15 ? 'good' : res.grade4RiskPct <= 30 ? 'warn' : 'bad'} />
        <Kpi label={t('双周期 ANC 课堂判定', 'Two-cycle ANC exercise')} value={res.scheduleSafe ? t('达到两项标准', 'Both criteria met') : t('未达到两项标准', 'One or both criteria missed')} tone={res.scheduleSafe ? 'good' : 'bad'} />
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
          <Slider label={t('单周期剂量', 'Dose per cycle')} value={dose} {...sliderDomains.friberg_myelosuppression.dose} onChange={setDose} />
          <Slider label={t('骨髓成熟平均通过时间 MTT', 'Marrow mean transit time MTT')} value={mtt} {...sliderDomains.friberg_myelosuppression.mtt} onChange={setMtt} />
          <Slider label={t('中性粒细胞计数反馈指数 γ', 'ANC feedback exponent γ')} value={gamma} {...sliderDomains.friberg_myelosuppression.gamma} onChange={setGamma} />
          <Slider label={t('药物骨髓抑制斜率 (mL/µg)', 'Myelosuppression slope (mL/µg)')} value={slope} {...sliderDomains.friberg_myelosuppression.slope} onChange={setSlope} />
          <p className="text-xs text-slate-600">
            {t('谷值按小时计算，图中每 12 小时取点。课堂标准为谷值 ≥0.75 ×10⁹/L 且 Grade 4 风险 ≤15%。风险按谷值对数标准差 0.43 估算， 未模拟发热性粒缺，也不能据此调整给药间隔。', 'The nadir uses hourly values. The plot samples every 12 hours. Targets are nadir ≥0.75 ×10⁹/L and grade 4 risk ≤15%. Risk assumes a log-scale nadir SD of 0.43. This model omits febrile neutropenia and cannot guide schedule changes.')}
          </p>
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
              <Line type="monotone" dataKey="anc" name={t('外周血 ANC (×10⁹/L)', 'Peripheral ANC (×10⁹/L)')} stroke="#0284c7" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

/* 27. D-Optimal FIM Design Optimizer */
export const DOptimalFimSimulator: React.FC = () => {
  const t = useText();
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
        <Kpi label={t('CL 估计精度 RSE', 'CL precision (RSE)')} value={`${res.clRsePct}%`} tone={res.clRsePct < 15 ? 'good' : res.clRsePct < 20 ? 'warn' : 'bad'} />
        <Kpi label={t('V 估计精度 RSE', 'V precision (RSE)')} value={`${res.vRsePct}%`} tone={res.vRsePct < 15 ? 'good' : res.vRsePct < 20 ? 'warn' : 'bad'} />
        <Kpi label={t('Ka 估计精度 RSE', 'Ka precision (RSE)')} value={`${res.kaRsePct}%`} tone={res.kaRsePct < 15 ? 'good' : res.kaRsePct < 20 ? 'warn' : 'bad'} />
        <Kpi label={t('D-效率 (vs 10 点密集)', 'D-efficiency vs 10 samples')} value={`${res.dEfficiencyPct}%`} tone="neutral" />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
          <div className="space-y-1.5">
            {(
              [
                { id: 'NAIVE_SPARSE_3PT', label: t('Naive 3 点 (2, 4, 6 h) — 漏掉吸收与消除相', 'Three samples (2, 4 and 6 h) · Limited early and late coverage') },
                { id: 'D_OPTIMAL_4PT', label: t('D-Optimal 4 点 (0.5, 2.5, 8, 24 h) — 预设方案', 'D-optimal example · 4 fixed times (0.5, 2.5, 8 and 24 h)') },
                { id: 'DENSE_REF_10PT', label: t('Dense 10 点基准 (0.25–24 h) — 密集采血', 'Dense reference · 10 samples (0.25–24 h)') },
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
          <Slider label={t('入组受试者数 N', 'Participants')} value={nSubj} {...sliderDomains.doptimal_fim_design.nSubj} onChange={setNSubj} />
          <Slider label={t('比例测定残差 CV', 'Proportional residual CV')} value={cv} {...sliderDomains.doptimal_fim_design.cv} onChange={setCv} />
          <p className="text-xs text-slate-600">
            {t('比较三个单次口服给药的固定采样方案，未搜索最优时间。用局部灵敏度和固定权重近似 FIM，未纳入个体间变异。 三项未舍入的 RSE', 'Compare three fixed sampling schedules after a single oral dose. No sampling time search is performed. The FIM uses local sensitivities and fixed weights and omits between-subject variability. The three unrounded RSEs')} {res.identifiablePass ? t('均低于', 'are all below') : t('未全部低于', 'are not all below')} 20%{t('。', '.')}
          </p>
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white p-3 lg:col-span-7">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={res.comparisonRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="design" fontSize={10} />
              <YAxis unit="%" domain={[0, 100]} fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine y={20} stroke="#e11d48" strokeDasharray="4 4" label={{ value: t('20% RSE 门限', '20% RSE threshold'), fontSize: 10, fill: '#e11d48' }} />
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
export const DiseaseProgRtteSimulator: React.FC<{
  view?: 'progression' | 'events' | 'both';
}> = ({ view = 'both' }) => {
  const t = useText();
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

  const eventRate = <Kpi label={t('RTTE 年化事件率 (HR)', 'Annualized event rate (HR)')} value={`${res.activeAnnualEventRate}/yr (${res.rtteHazardRatio})`} tone="good" />;
  const eventBaseline = <Slider label={t('RTTE 基线年发作/出血率', 'Baseline events or bleeds per year')} value={baseRate} {...sliderDomains.disease_prog_rtte.baseRate} onChange={setBaseRate} />;
  const rateHint = t('HR = 1 − 1.45 × 效应比例，年化率 = 基线率 × HR。', ' HR = 1 − 1.45 × effect fraction. Annual rate = baseline rate × HR. ');

  if (view === 'events') {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          {eventRate}
          <p className="text-xs leading-relaxed text-slate-600">
            {rateHint}{t('这里假设 HR 恒定，无法判断一次给药周期内的风险变化。', 'A constant HR cannot describe changes in risk within a dosing interval.')}
          </p>
        </div>
        <div className="space-y-3">
          <Slider label={t('药物效应强度', 'Effect size')} value={effect} {...sliderDomains.disease_prog_rtte.effect} onChange={setEffect} />
          {eventBaseline}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className={view === 'both' ? 'grid gap-3 sm:grid-cols-4' : 'grid gap-3 sm:grid-cols-3'}>
        <Kpi label={t('12 月双盲期末差值 Δ', 'Group difference at month 12 (blinded)')} value={t(`${res.month12Delta} 分`, `${res.month12Delta} points`)} />
        <Kpi
          label={t('24 月延迟启动后残余 Δ', 'Remaining difference at month 24')}
          value={t(`${res.month24DelayedStartDelta} 分`, `${res.month24DelayedStartDelta} points`)}
        />
        <Kpi
          label={t('残余差值判读 (Delayed-Start)', 'Delayed-start residual difference')}
          value={res.meetsExerciseCutoff ? t('残余差值 ≥ 0.25 分', 'Residual Δ ≥0.25 points') : t('残余差值 < 0.25 分', 'Residual Δ <0.25 points')}
        />
        {view === 'both' && eventRate}
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5">
          <div className="flex gap-1.5">
            <button
              onClick={() => setMech('DISEASE_MODIFYING_SLOPE')}
              className={`flex-1 rounded-lg py-2 text-xs font-bold ${mech === 'DISEASE_MODIFYING_SLOPE' ? 'bg-pharma-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
            >
              {t('疾病修饰（改变斜率）', 'Disease modification (slope)')}
            </button>
            <button
              onClick={() => setMech('SYMPTOMATIC_OFFSET')}
              className={`flex-1 rounded-lg py-2 text-xs font-bold ${mech === 'SYMPTOMATIC_OFFSET' ? 'bg-amber-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
            >
              {t('对症改善（平行偏移）', 'Symptomatic effect (shift)')}
            </button>
          </div>
          <Slider label={t('自然疾病进展斜率 α', 'Natural disease progression α')} value={slope} {...sliderDomains.disease_prog_rtte.slope} onChange={setSlope} />
          <Slider label={mech === 'DISEASE_MODIFYING_SLOPE' ? t('药物效应强度（斜率减缓）', 'Effect (slowing of slope)') : t('对症强度（30% 对应 0.55 分偏移）', 'Symptom relief (30% gives a 0.55-point shift)')} value={effect} {...sliderDomains.disease_prog_rtte.effect} onChange={setEffect} />
          {view === 'both' && eventBaseline}
          <p className="text-xs text-slate-600">
            {t('残余差值为延迟组减早治组。0.25 分仅是练习阈值，不能证明疾病修饰。', 'Residual Δ equals delayed minus early treatment. The 0.25-point exercise threshold cannot prove disease modification.')}
            {view === 'both' && rateHint}
          </p>
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white p-3 lg:col-span-7">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={res.series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" unit="m" fontSize={11} />
              <YAxis domain={[2.5, 8]} fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine x={12} stroke="#64748b" strokeDasharray="4 4" />
              <Line type="monotone" dataKey="purePlaceboScore" name={t('纯自然病程参考', 'Natural history')} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.8} />
              <Line type="monotone" dataKey="delayedStartScore" name={t('延迟启动组（第 12 月开始）', 'Delayed start (month 12)')} stroke="#f59e0b" strokeWidth={2.4} />
              <Line type="monotone" dataKey="activeScore" name={t('早期持续治疗组', 'Early continuous treatment')} stroke="#0284c7" strokeWidth={2.6} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
