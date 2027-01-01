import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { PlotMath } from '../PlotMath';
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

// Both normal approximations report tenths of a percent. Avoid implying
// impossible or certain events when a finite tail rounds to an endpoint.
function normalProbability(pct: number) {
  return pct === 0 ? '<0.05%' : pct === 100 ? '≥99.95%' : `${pct}%`;
}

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
  const points = t('个百分点', 'percentage points');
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
        />
        <Kpi
          label={t('击败 TPP 门槛概率', 'Probability of exceeding TPP')}
          value={normalProbability(res.probBeatTppPct)}
          tone={res.goNoGoDecision === 'STRONG_GO' ? 'good' : 'neutral'}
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
            {t('以百分点表示超安慰剂效应、TPP 差值和试验间标准差。正态近似下，超过 SOC 的概率为', 'Effects above placebo, the TPP margin and between-trial SD are in percentage points. The normal approximation gives a probability of beating SOC of')} {normalProbability(res.probBeatSocPct)}{t('。按未舍入值，超过 TPP 的概率 ≥60% 为 STRONG_GO，否则超过 SOC 的概率 ≥70% 为 CONDITIONAL_GO。其余情况为 NO_GO。此处未检验统计显著性。', '. Using unrounded values, a probability ≥60% of exceeding TPP gives STRONG_GO. Otherwise ≥70% probability of exceeding SOC gives CONDITIONAL_GO. All other cases give NO_GO. These probabilities refer to predicted response differences and do not test statistical significance.')}
          </p>
          <Slider label={t('候选药目标剂量', 'Candidate dose')} value={dose} {...sliderDomains.mbma_benchmark_pos.dose} onChange={setDose} />
          <Slider label={t('候选药 Emax（超安慰剂）', 'Emax above placebo')} value={emax} {...sliderDomains.mbma_benchmark_pos.emax} unit={points} onChange={setEmax} />
          <Slider label={t('候选药 ED50', 'Candidate ED50')} value={ed50} {...sliderDomains.mbma_benchmark_pos.ed50} onChange={setEd50} />
          <Slider label={t('市场标杆 SOC 应答率', 'Standard-of-care response')} value={soc} {...sliderDomains.mbma_benchmark_pos.soc} onChange={setSoc} />
          <Slider label={t('商业差异化 TPP 门槛 (+Δ)', 'TPP differentiation margin (+Δ)')} value={tpp} {...sliderDomains.mbma_benchmark_pos.tpp} unit={points} onChange={setTpp} />
          <Slider label={t('试验间异质性 τ (MBMA)', 'Between-trial heterogeneity τ')} value={tau} {...sliderDomains.mbma_benchmark_pos.tau} unit={points} onChange={setTau} />
          <Slider label={t('Phase 3 单臂样本量 N', 'Phase 3 participants per arm')} value={nArm} {...sliderDomains.mbma_benchmark_pos.nArm} onChange={setNArm} />
        </div>
        <div className="min-w-0 space-y-3 lg:col-span-7">
          <div className="h-72 rounded-xl border border-slate-200 bg-white p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={res.doseCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" domain={[10, 250]} dataKey="dose_mg" unit="mg" fontSize={11} />
                <YAxis unit="%" domain={[0, 100]} fontSize={11} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine x={dose} stroke="#475569" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="candidatePct" name={t('候选药 MBMA 剂量-效应曲线', 'MBMA dose–response curve')} stroke="#0284c7" strokeWidth={2.6} />
                <Line type="monotone" dataKey="socRefPct" name={t('标杆 SOC 历史均值', 'Historical SOC mean')} stroke="#64748b" strokeDasharray="4 4" strokeWidth={2} />
                <Line type="monotone" dataKey="tppTargetPct" name={t('商业 TPP 差异化目标线', 'TPP target')} stroke="#059669" strokeDasharray="5 3" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <PlotMath
            model="mbma_benchmark_pos"
            rows={[
              { latex: String.raw`R(d)=\min\left(96,14+\frac{E_{\max}d^{1.25}}{ED_{50}^{1.25}+d^{1.25}}\right)`,
                note: t('每 10 mg 计算一次候选药应答率（%）。d 和 ED50 用 mg。安慰剂应答率为 14%，Emax 为额外应答的百分点数。竖线标出所选剂量。', 'Calculate candidate response (%) every 10 mg. Dose d and ED50 are in mg. Placebo response is 14%. Emax adds percentage points. The vertical line marks the selected dose.') },
              { latex: String.raw`R_{\rm SOC}=S,\quad R_{\rm TPP}=S+m,\quad \Delta=R(d)-S`,
                note: t('横线为标准治疗应答率 S 及其加上目标差值 m 后的应答率。', 'Horizontal lines show the standard-of-care response S and that response plus the target margin m.') },
              { latex: String.raw`\begin{aligned}\sigma^2&=\frac{10^4[p(1-p)+q(1-q)]}{\max(N,20)}+\tau^2+3^2\\ P_b&=100\Phi\big((\Delta-b)/\sigma\big)\end{aligned}`,
                note: t('p = R(d)/100，q = S/100。每组 N 人，试验间标准差 τ 和模型误差 3 均用百分点。用标准正态分布函数 Φ 计算超过 SOC（b = 0）或 TPP（b = m）的概率。', 'Set p = R(d)/100 and q = S/100. Each arm has N participants. Between-trial SD τ and model SD 3 are in percentage points. Use the standard normal CDF Φ with b = 0 for SOC or b = m for TPP.') },
            ]}
            scope={t('假设两组独立，N 和 τ 只改变预测不确定性。应答率曲线及误差均为假设，未拟合多项试验，也未计算后验分布。', 'The arms are independent. N and τ change predictive uncertainty only. The response curve and errors are assumed. No meta-analysis was fitted or posterior computed.')}
            example={t(`剂量 ${dose} mg 时，预测应答率为 ${res.predictedCandidatePct}%，预测差值的标准差为 ${res.predictiveSdPct} 个百分点。`, `At ${dose} mg, predicted response is ${res.predictedCandidatePct}%. The predicted difference has SD ${res.predictiveSdPct} percentage points.`)}
          />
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
        <Kpi label={t('中性粒细胞绝对计数（ANC）最低值', 'ANC nadir')} value={`${res.nadirAnc} ×10⁹/L`} tone={res.nadirAnc >= 0.75 ? 'good' : res.nadirAnc >= 0.5 ? 'warn' : 'bad'} />
        <Kpi label={t('降至最低值的时间', 'Time to nadir')} value={t(`第 ${res.timeToNadir_days} 天`, `Day ${res.timeToNadir_days}`)} />
        <Kpi label={t('4 级中性粒细胞减少风险（ANC <0.5 ×10⁹/L）', 'Risk of grade 4 neutropenia (ANC <0.5 ×10⁹/L)')} value={normalProbability(res.grade4RiskPct)} tone={res.grade4RiskPct <= 15 ? 'good' : res.grade4RiskPct <= 30 ? 'warn' : 'bad'} />
        <Kpi label={t('双周期 ANC 课堂判定', 'Two-cycle ANC exercise')} value={res.scheduleSafe ? t('达到两项标准', 'Both criteria met') : t('至少一项未达标', 'One or both criteria missed')} tone={res.scheduleSafe ? 'good' : 'bad'} />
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
            {t('最低值取自每小时读数，图中每 12 小时取点。课堂标准为最低值 ≥0.75 ×10⁹/L 且 4 级风险 ≤15%。风险估算假设最低值的自然对数标准差为 0.43。模型未模拟发热性中性粒细胞减少，不能据此调整给药间隔。', 'The nadir uses hourly values. The plot samples every 12 hours. Targets are nadir ≥0.75 ×10⁹/L and grade 4 risk ≤15%. Risk assumes a log-scale nadir SD of 0.43. This model omits febrile neutropenia and cannot guide schedule changes.')}
          </p>
        </div>
        <div className="min-w-0 space-y-3 lg:col-span-7">
          <div className="h-72 rounded-xl border border-slate-200 bg-white p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={res.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" unit="d" fontSize={11} />
                <YAxis domain={[0, 6]} unit="" fontSize={11} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine y={0.5} stroke="#e11d48" strokeDasharray="4 4" label={{ value: t('4 级 <0.5', 'Grade 4 <0.5'), fontSize: 10, fill: '#e11d48' }} />
                <ReferenceLine y={1.0} stroke="#d97706" strokeDasharray="3 3" label={{ value: t('3 级上界 1.0', 'Grade 3 upper limit 1.0'), fontSize: 10, fill: '#d97706' }} />
                <Line type="monotone" dataKey="anc" name={t('外周血 ANC (×10⁹/L)', 'Peripheral ANC (×10⁹/L)')} stroke="#0284c7" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <PlotMath
            model="friberg_myelosuppression"
            rows={[
              { latex: String.raw`\Delta C=D/40,\quad \dot C=-(\ln 2/28)C`,
                note: t(`第 0 天和第 ${schedule.slice(1, -1)} 天各推注 D mg。初始浓度为 0，容积 40 L，半衰期 28 小时，浓度用 µg/mL。`, `Give boluses of D mg on days 0 and ${schedule.slice(1, -1)}. Initial concentration is zero, volume is 40 L and half-life is 28 h. C is in µg/mL.`) },
              { latex: String.raw`\begin{aligned}k&=4/\mathrm{MTT},\quad E=\min(0.95,sC)\\ F&=(4.2/\max(A,0.05))^\gamma\\ \dot P&=kP[(1-E)F-1]\end{aligned}`,
                note: t('MTT 用小时。斜率 s（mL/µg）决定抑制强度 E，外周 ANC（A）经反馈 F 调节增殖池 P。', 'MTT is in hours. Slope s (mL/µg) sets inhibition E. Peripheral ANC (A) regulates proliferation P via feedback F.') },
              { latex: String.raw`\begin{aligned}X&=(P,T_1,T_2,T_3,A)\\ \dot X_i&=k(X_{i-1}-X_i),\quad i=2,\ldots,5\end{aligned}`,
                note: t('三个成熟转运室连接增殖池与外周血。各池初值 4.2，四阶龙格–库塔法每小时更新后下限为 0.02（×10⁹/L）。', 'Three transit pools link proliferation to blood. All cell pools start at 4.2 with a floor of 0.02 after each hourly fourth-order Runge–Kutta step (×10⁹/L).') },
              { latex: String.raw`P_4=100\Phi\!\left(\frac{\ln(0.5/\max(A_{\min},0.05))}{0.43}\right)`,
                note: t('按 CTCAE v5.0，ANC 在 [0.5, 1.0) ×10⁹/L 为 3 级，低于 0.5 ×10⁹/L 为 4 级。Φ 为标准正态分布函数。', 'Under CTCAE v5.0, ANC in [0.5, 1.0) ×10⁹/L is grade 3 and ANC below 0.5 ×10⁹/L is grade 4. Φ is the standard normal CDF.') },
            ]}
            scope={t('图示单条 ANC 曲线。估算人群风险时，另假设两周期内的最低 ANC 呈对数正态分布，中位数取每小时读数中的最小值，最低按 0.05 ×10⁹/L 计。', 'The plot shows one ANC trajectory. Population risk assumes lognormal nadirs with a median set to the lowest hourly ANC across both cycles, floored at 0.05 ×10⁹/L.')}
            example={t(`${schedule}、每次 ${dose} mg 时，第 ${res.timeToNadir_days} 天 ANC 最低，为 ${res.nadirAnc} ×10⁹/L。`, `With ${dose} mg ${schedule}, ANC reaches its minimum of ${res.nadirAnc} ×10⁹/L on day ${res.timeToNadir_days}.`)}
          />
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
                { id: 'NAIVE_SPARSE_3PT', label: t('3 个采样点（2、4、6 h），早期和晚期覆盖有限', 'Three samples (2, 4 and 6 h) · Limited early and late coverage') },
                { id: 'D_OPTIMAL_4PT', label: t('D 最优设计练习，候选 4 个采样点（0.5、2.5、8、24 h）', 'D-optimality exercise · 4 candidate times (0.5, 2.5, 8 and 24 h)') },
                { id: 'DENSE_REF_10PT', label: t('密集采样参照方案，10 个采样点（0.25–24 h）', 'Dense reference · 10 samples (0.25–24 h)') },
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
          <Slider label={t('比例残差变异系数（CV）', 'Proportional residual CV')} value={cv} {...sliderDomains.doptimal_fim_design.cv} onChange={setCv} />
          <p className="text-xs text-slate-600">
            {t('比较三个单次口服给药的固定采样方案，未搜索最优时间。用局部灵敏度和固定权重近似 FIM，未纳入个体间变异。 三项未舍入的 RSE', 'Compare three fixed sampling schedules after a single oral dose. No sampling time search is performed. The FIM uses local sensitivities and fixed weights and omits between-subject variability. The three unrounded RSEs')} {res.identifiablePass ? t('均低于', 'are all below') : t('未全部低于', 'are not all below')} 20%{t('。', '.')}
          </p>
        </div>
        <div className="min-w-0 space-y-3 lg:col-span-7">
          <div className="h-72 rounded-xl border border-slate-200 bg-white p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={res.comparisonRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="nSamplesPerSubj" fontSize={11} interval={0}
                  tickFormatter={n => t(`${n} 点`, `${n} pts`)} />
                <YAxis unit="%" domain={[0, 100]} fontSize={11} />
                <Tooltip labelFormatter={n => t(`每人采样 ${n} 次`, `${n} samples per person`)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine y={20} stroke="#e11d48" strokeDasharray="4 4" />
                <Bar dataKey="clRsePct" name="CL RSE%" fill="#0284c7" />
                <Bar dataKey="vRsePct" name="V RSE%" fill="#6366f1" />
                <Bar dataKey="kaRsePct" name="Ka RSE%" fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-600">{t('横轴为每人采样次数，红色虚线标示 20% RSE 门限。', 'The x-axis shows samples per person. The dashed red line marks 20% RSE.')}</p>
          <PlotMath
            model="doptimal_fim_design"
            rows={[
              { latex: String.raw`\begin{aligned}k_e&=CL/V,\quad \theta=(CL,V,k_a)\\ C(t)&=\frac{100k_a(e^{-k_et}-e^{-k_at})}{V(k_a-k_e)}\end{aligned}`,
                note: t('0 小时单次口服 100 mg，按一室模型计算浓度（mg/L）。设生物利用度 F = 1，CL = 5 L/h，V = 50 L，ka = 1 h⁻¹。', 'A single oral 100 mg dose at hour 0 gives one-compartment C (mg/L) with bioavailability F = 1, CL = 5 L/h, V = 50 L and ka = 1 h⁻¹.') },
              { latex: String.raw`\begin{aligned}J_t&=\nabla_\theta C(t),\quad r=CV/100\\ v_t&=(r\max(C(t),10^{-4}))^2+0.002^2\\ I&=N\sum_{t\in S}J_t J_t^\top/v_t\end{aligned}`,
                note: t('用相对步长 10⁻⁴ 的中心差分求导。浓度下限 10⁻⁴ mg/L 仅用于权重，加性误差标准差为 0.002 mg/L。N 人采用相同时间表 S，假设观测误差相互独立。密集组在 0.25、0.5、1、2、3、4、6、8、12、24 小时采样。', 'Use central differences with relative step 10⁻⁴. Only the weights use the 10⁻⁴ mg/L concentration floor. The additive SD is 0.002 mg/L. N people share schedule S with independent errors. Dense samples are at 0.25, 0.5, 1, 2, 3, 4, 6, 8, 12 and 24 h.') },
              { latex: String.raw`\begin{aligned}RSE_i&=100\sqrt{(I^{-1})_{ii}}/\theta_i\\ D_{\rm eff}&=100\sqrt[3]{\det I/\det I_{10}}\end{aligned}`,
                note: t('柱高为各参数的相对标准误（%），红线为 20%。D 效率以密集组信息矩阵 I₁₀ 为参照，比较相同人数的总信息量，未按采样次数归一化。', 'Bars show relative standard errors (%). Red marks 20%. D-efficiency compares total information at equal N against the dense schedule I₁₀ without normalizing by sample count.') },
            ]}
            scope={t('这是固定权重的局部近似。三个预设方案始终同时绘出，未证明四点方案最优。RSE 超标不能证明结构不可识别。', 'All three schedules use a local fixed-weight approximation. The four-point schedule has no proof of optimality. High RSE alone cannot establish structural nonidentifiability.')}
            example={t(`${nSubj} 人、每人采样 ${res.samplingTimes_hr.length} 次、CV 为 ${cv}% 时，CL、V、ka 的 RSE 分别为 ${res.clRsePct}%、${res.vRsePct}%、${res.kaRsePct}%。`, `With ${nSubj} people, ${res.samplingTimes_hr.length} samples each and CV ${cv}%, RSEs for CL, V and ka are ${res.clRsePct}%, ${res.vRsePct}% and ${res.kaRsePct}%.`)}
          />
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

  const eventRate = <Kpi label={t('治疗期年化事件率与风险比', 'Annual event rate on treatment and hazard ratio')} value={t(`${res.activeAnnualEventRate} 次/年`, `${res.activeAnnualEventRate} events/year`) + ` (HR ${res.rtteHazardRatio})`} />;
  const eventBaseline = <Slider label={t('RTTE 基线年发作/出血率', 'Baseline events or bleeds per year')} value={baseRate} {...sliderDomains.disease_prog_rtte.baseRate} onChange={setBaseRate} />;
  const eventRow = {
    latex: String.raw`\begin{aligned}f&=E/100,\quad HR=\max(0.08,1-1.45f)\\ r&=r_0\,HR\end{aligned}`,
    note: t('事件模型将效应百分数 E 换算为比例 f。假设复发事件强度恒定，基线年事件率 r₀ 乘以风险比 HR，得到治疗期间每人每年的期望事件数。', 'Convert effect percentage E to fraction f. Under constant recurrent-event intensities, multiply baseline rate r₀ by the hazard ratio HR to obtain expected events per person-year on treatment.'),
  };
  const eventExample = t(`效应为 ${effect}% 时，${baseRate} 次/年 × ${res.rtteHazardRatio} ≈ ${res.activeAnnualEventRate} 次/年。`, `At ${effect}% effect, ${baseRate} events/year × ${res.rtteHazardRatio} ≈ ${res.activeAnnualEventRate} events/year.`);

  if (view === 'events') {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          {eventRate}
          <PlotMath
            model="disease_prog_rtte"
            rows={[eventRow]}
            scope={t('此处仅换算平均事件率，未拟合复发事件时间，不能判断给药间隔内的风险变化。', 'This calculation scales a mean rate. It does not fit recurrent event times or model within-interval changes in risk.')}
            example={eventExample}
          />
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
          <Slider label={mech === 'DISEASE_MODIFYING_SLOPE' ? t('药物效应强度（斜率减缓）', 'Effect (slowing of slope)') : t('对症强度（30% 对应极限偏移 0.55 分）', 'Symptom relief (30% approaches a 0.55-point shift)')} value={effect} {...sliderDomains.disease_prog_rtte.effect} onChange={setEffect} />
          {view === 'both' && eventBaseline}
          <p className="text-xs text-slate-600">
            {t('残余差值为延迟组减早治组。0.25 分仅是练习阈值，不能证明疾病修饰。', 'Residual Δ equals delayed minus early treatment. The 0.25-point exercise threshold cannot prove disease modification.')}
          </p>
        </div>
        <div className="min-w-0 space-y-3 lg:col-span-7">
          <div className="h-72 rounded-xl border border-slate-200 bg-white p-3">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={res.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" unit={t('月', ' mo')} fontSize={11} />
                <YAxis domain={[2, 9]} unit={t('分', ' pts')} fontSize={11} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine x={12} stroke="#64748b" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="purePlaceboScore" name={t('纯自然病程参考', 'Natural history')} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.8} />
                <Line type="linear" dataKey="delayedStartScore" name={t('延迟启动组（第 12 月开始）', 'Delayed start (month 12)')} stroke="#f59e0b" strokeWidth={2.4} />
                <Line type="linear" dataKey="activeScore" name={t('早期持续治疗组', 'Early continuous treatment')} stroke="#0284c7" strokeWidth={2.6} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <PlotMath
            model="disease_prog_rtte"
            rows={[
              { latex: String.raw`P(t)=3.2+\alpha t/12,\quad f=E/100`,
                note: t('自然病程评分 P 起始于 3.2 分。α 为每年增加的分数，t 用月，E 为药物效应百分数。', 'Natural history P starts at 3.2 points. Annual slope α is in points/year, t is in months and E is the effect percentage.') },
              mech === 'DISEASE_MODIFYING_SLOPE'
                ? { latex: String.raw`B(u)=\alpha f u/12`,
                    note: t('治疗 u 个月后，评分较自然病程少增加 B 分。切换后两组斜率相同。', 'After u treatment months the score has risen B points less than natural history. Slopes match after the switch.') }
                : { latex: String.raw`B(u)=0.55(f/0.30)(1-e^{-0.55u})`,
                    note: t('对症改善 B 随用药月数 u 增加。起效速率为 0.55 月⁻¹，效应 30% 对应极限改善 0.55 分。', 'Symptomatic relief B builds over u treatment months with onset rate 0.55 per month. A 30% effect approaches 0.55 points of relief.') },
              { latex: String.raw`\begin{aligned}A(t)&=P(t)-B(t)\\ D(t)&=P(t)-B(\max(0,t-12))\\ \Delta(t)&=D(t)-A(t)\end{aligned}`,
                note: t('早治组 A 从第 0 月开始治疗，延迟组 D 在第 12 月切换。每两月取点，组差按未舍入值计算。', 'Early treatment A starts at month 0. Delayed treatment D starts at month 12. Scores are plotted every two months. Differences use unrounded scores.') },
              ...(view === 'both' ? [eventRow] : []),
            ]}
            scope={t('假设自然病程线性且持续治疗。残余组差只反映所选机制。', 'Natural progression is linear and treatment continues once started. Residual separation reflects the chosen mechanism only.') +
              (mech === 'SYMPTOMATIC_OFFSET' ? t('对症模型第 24 月差值舍入到两位小数后显示为 0。', ' The symptomatic gap at month 24 rounds to zero at two decimal places.') : '') +
              (view === 'both' ? t('事件率另按相同的 E 换算，不受评分轨迹或切换时间影响。', ' The event rate uses the same E independently of the score trajectory and switch time.') : '')}
            example={t(`药物效应 ${effect}% 时，第 12 月和第 24 月组差分别为 ${res.month12Delta} 和 ${res.month24DelayedStartDelta} 分。`, `At ${effect}% effect, the gap is ${res.month12Delta} points at month 12 and ${res.month24DelayedStartDelta} at month 24.`) + (view === 'both' ? ` ${eventExample}` : '')}
          />
        </div>
      </div>
    </div>
  );
};
