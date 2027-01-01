import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { PlotMath } from '../PlotMath';
import { C117Diary } from './C117Diary';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  Area,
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
import { RotateCcw } from 'lucide-react';
import {
  simulateAntimicrobialPta,
  simulateBlqAndTvcBias,
  simulateCnsBbbPetRo,
  simulateCovalentTargetOccupancy,
  simulateFcrnIggQsp,
  type FcrnIggInput,
  simulateLaiFlipFlopTail,
  simulateTgiOsJoint,
  simulateTmddQssSink,
} from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

// ============================================================================
// 17. Antimicrobial Monte Carlo PTA (%fT>MIC) & ICU ARC Simulator
// ============================================================================
const DEFAULT_PTA = {
  dose_g: 2.0,
  interval_hr: 8,
  infusionDuration_hr: 3.0,
  clcr_mLMin: 150,
  fu: 0.85,
  targetFtGtMicPct: 50,
  targetMic_mgL: 8,
};

export const AntimicrobialPtaSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_PTA));
  const res = useMemo(() => simulateAntimicrobialPta(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('间隔', 'Interval')} {inp.interval_hr} {t('h，游离分数', 'h, unbound fraction')} {inp.fu}{t('。在 99 个清除率分位点比较游离血浆浓度达标率。', '. Estimate plasma target attainment across 99 equally weighted clearance quantiles.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_PTA))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600"
        >
          <RotateCcw className="h-3.5 w-3.5" /> {t('重置', 'Reset')}
        </button>
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label={t('单次剂量', 'Dose')} value={inp.dose_g} {...sliderDomains.antimicrobial_pta.dose_g} onChange={(v) => setInp((p) => ({ ...p, dose_g: v }))} />
          <Slider label={t('输注时长 (0.5h 静滴 vs 3h 延长)', 'Infusion duration (compare 0.5 and 3 h)')} value={inp.infusionDuration_hr} {...sliderDomains.antimicrobial_pta.infusionDuration_hr} onChange={(v) => setInp((p) => ({ ...p, infusionDuration_hr: v }))} />
          <Slider label={t('肌酐清除率 CLcr', 'Creatinine clearance CLcr')} value={inp.clcr_mLMin} {...sliderDomains.antimicrobial_pta.clcr_mLMin} onChange={(v) => setInp((p) => ({ ...p, clcr_mLMin: v }))} />
          <Slider label={t('目标病原菌 MIC', 'Target pathogen MIC')} value={inp.targetMic_mgL} {...sliderDomains.antimicrobial_pta.targetMic_mgL} onChange={(v) => setInp((p) => ({ ...p, targetMic_mgL: v }))} />
          <Slider label={t('药效目标 %fT>MIC', 'PD target %fT>MIC')} value={inp.targetFtGtMicPct} {...sliderDomains.antimicrobial_pta.targetFtGtMicPct} onChange={(v) => setInp((p) => ({ ...p, targetFtGtMicPct: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-3 min-[480px]:grid-cols-3">
            <KpiCard label={t('典型患者 %fT>MIC', 'Typical patient %fT>MIC')} value={`${res.typicalFtGtMicPct}%`} tone={res.typicalFtGtMicPct >= inp.targetFtGtMicPct ? 'emerald' : 'rose'} sub={t(`目标 ≥${inp.targetFtGtMicPct}%`, `Target ≥${inp.targetFtGtMicPct}%`)} />
            <KpiCard label={t('目标 MIC PTA 达标率', 'Probability of target attainment at this MIC')} value={`${res.ptaAtTargetMicPct}%`} tone={res.ptaAtTargetMicPct >= 90 ? 'emerald' : 'rose'} sub={t('课堂覆盖目标 ≥90%', 'Exercise target ≥90%')} />
            <KpiCard label={t('覆盖的最高 MIC', 'Highest MIC covered')} value={res.maxBreakpointMic_mgL ? `${res.maxBreakpointMic_mgL} mg/L` : t('无', 'None')} tone="indigo" sub={t('限图示 MIC 档位', 'Among the MICs shown')} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 text-xs font-semibold text-slate-700">{t('一个给药间隔内的稳态游离药物浓度与 MIC', 'Steady-state free concentration vs MIC over one interval')}</div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={res.concSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="hour" type="number" domain={[0, 'dataMax']} unit="h" fontSize={10} />
                    <YAxis fontSize={10} />
                    <Tooltip />
                    <Area type="linear" dataKey="freeConc_mgL" name={t('游离浓度 (mg/L)', 'Free concentration (mg/L)')} stroke="#0284c7" fill="#bae6fd" fillOpacity={0.4} />
                    <Line type="monotone" dataKey="micLine" name={t('目标 MIC', 'Target MIC')} stroke="#dc2626" strokeDasharray="4 4" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 text-xs font-semibold text-slate-700">{t('不同 MIC（mg/L）下的群体 PTA (%)', 'Population PTA (%) by MIC (mg/L)')}</div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={res.ptaCurve}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="mic_mgL" fontSize={10} />
                    <YAxis domain={[0, 100]} unit="%" fontSize={10} />
                    <Tooltip />
                    <ReferenceLine y={90} stroke="#059669" strokeDasharray="4 4" />
                    <Bar dataKey="ptaPct" name="PTA (%)" fill="#0f766e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          <PlotMath
            model="antimicrobial_pta"
            rows={[
              { latex: String.raw`CL_0=1.2+0.085\,CL_{cr},\quad k=CL/22`,
                note: t('CLcr 用 mL/min。曲线采用典型清除率 CL₀（L/h），容积 22 L。', 'Enter CLcr in mL/min. The curve uses typical clearance CL₀ (L/h) and a 22 L volume.') },
              { latex: String.raw`\begin{aligned}P&=\frac{1000 D f_u}{T\,CL},\quad H=P\frac{1-e^{-kT}}{1-e^{-k\tau}}\\ L&=H e^{-k(\tau-T)}\end{aligned}`,
                note: t('剂量 D（g）每 τ 小时静滴一次，输注时间 T 不超过 τ。P 为持续输注平台，H、L 为稳态游离峰、谷浓度（mg/L）。', 'Infuse D (g) every τ hours for T hours, capped at τ. P is the infusion plateau. H and L are steady-state free peak and trough (mg/L).') },
              { latex: String.raw`C_u(t)=\begin{cases}P+(L-P)e^{-kt}&0\le t\le T\\ H e^{-k(t-T)}&T<t\le\tau\end{cases}`,
                note: t('从输注开始每隔 τ/40 取点，并补入输注结束时点。红线为选定的 MIC（mg/L）。', 'Sample every τ/40 from infusion onset and at infusion end. The red line marks the selected MIC (mg/L).') },
              { latex: String.raw`\begin{aligned}CL_i&=CL_0 e^{0.30\Phi^{-1}(i/100)}\\ F_i(M)&=\frac{100}{\tau}\int_0^\tau\mathbf{1}_{C_{u,i}(t)>M}\,dt\\ \mathrm{PTA}(M)&=\frac{100}{99}\sum_{i=1}^{99}\mathbf{1}_{F_i(M)\ge F_*}\end{aligned}`,
                note: t('按标准正态分位数取 99 个 CL。每个 MIC 值 M 下，按交点求超标时间百分比 F，再统计达到药效目标 F* 的比例。绿线为 90%。', 'Use 99 standard normal quantiles for CL. At each MIC M, calculate percent time above M from the crossings. Count profiles meeting target F*. Green marks 90% PTA.') },
            ]}
            scope={t('一室稳态模型只让清除率变化。90% 仅为本练习的覆盖标准。', 'Only clearance varies in this one-compartment steady-state model. The 90% benchmark is for this exercise.')}
            example={t(`MIC 为 ${inp.targetMic_mgL} mg/L 时，典型患者有 ${res.typicalFtGtMicPct}% 的时间超过 MIC，群体 PTA 为 ${res.ptaAtTargetMicPct}%。`, `At MIC ${inp.targetMic_mgL} mg/L, typical time above MIC is ${res.typicalFtGtMicPct}% and population PTA is ${res.ptaAtTargetMicPct}%.`)}
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 18. Long-Acting Injectable Flip-Flop Kinetics & Resistance Tail Simulator
// ============================================================================
export const LaiFlipFlopSimulator: React.FC<{ showDiary?: boolean }> = ({ showDiary = false }) => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge({
    dose_mg: 600,
    absorptionHalfLife_days: 42,
    eliminationHalfLife_days: 2,
    paIc90_ngMl: 166,
    nDosesBeforeStop: 4,
  }));
  const res = useMemo(() => simulateLaiFlipFlopTail(inp), [inp]);
  const rateLabel = inp.absorptionHalfLife_days === inp.eliminationHalfLife_days
    ? t('吸收与消除等速', 'Equal absorption and elimination rates')
    : res.isFlipFlop ? t('Flip-Flop (由吸收限速)', 'Flip-flop (absorption-limited)') : t('常规消除限速', 'Elimination-limited');

  return (
    <div className="space-y-4">
      {showDiary && <C117Diary />}
      {showDiary && <h3 className="text-sm font-bold text-slate-900">{t('独立对照 · 固定间隔长效注射', 'Independent example · Fixed-interval long-acting injections')}</h3>}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label={t('长效肌注剂量 (Q8W)', 'Long-acting IM dose (Q8W)')} value={inp.dose_mg} {...sliderDomains.lai_flipflop_tail.dose_mg} onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))} />
          <Slider label={t('储库慢释放半衰期 t1/2,abs', 'Depot release half-life t1/2,abs')} value={inp.absorptionHalfLife_days} {...sliderDomains.lai_flipflop_tail.absorptionHalfLife_days} onChange={(v) => setInp((p) => ({ ...p, absorptionHalfLife_days: v }))} />
          <Slider label={t('真实系统消除半衰期 t1/2,el', 'Systemic elimination half-life t1/2,el')} value={inp.eliminationHalfLife_days} {...sliderDomains.lai_flipflop_tail.eliminationHalfLife_days} onChange={(v) => setInp((p) => ({ ...p, eliminationHalfLife_days: v }))} />
          <Slider label={t('蛋白结合校正后的 IC90（PA-IC90）', 'Protein-adjusted IC90 (PA-IC90)')} value={inp.paIc90_ngMl} {...sliderDomains.lai_flipflop_tail.paIc90_ngMl} onChange={(v) => setInp((p) => ({ ...p, paIc90_ngMl: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-3 min-[480px]:grid-cols-3">
            <KpiCard label={t('表观终末半衰期', 'Apparent terminal half-life')} value={t(`${res.apparentHalfLife_days} 天`, `${res.apparentHalfLife_days} days`)} tone="indigo" sub={rateLabel} />
            <KpiCard label={t('末次给药前浓度', 'Concentration before the final injection')} value={`${res.preLastDose_ngMl} ng/mL`} tone="indigo" sub={`4×PA-IC90 = ${4 * inp.paIc90_ngMl} ng/mL`} />
            <KpiCard label={t('停药后模拟长尾窗口', 'Modeled tail after discontinuation')} value={t(`${res.daysInResistanceTail} 天`, `${res.daysInResistanceTail} days`)} tone="amber" sub={t('首次停针后第 1–300 天内落在 [0.5, 4) × PA-IC90 的天数', 'Days in [0.5, 4) × PA-IC90 on days 1–300 after the first omitted injection')} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">{t('长效注射 Q8W×', 'Long-acting injections Q8W ×')}{inp.nDosesBeforeStop} {t('后停药（第', 'then stop (no doses from day')} {inp.nDosesBeforeStop * 56} {t('天起不再给药） · 吸收半衰期', 'onward) · Absorption half-life')} {inp.absorptionHalfLife_days} {t('天', 'days')}</div>
            {showDiary && (
              <p className="mb-2 text-xs text-slate-600">
                {t('第 0 天首次注射，末次在第', 'First dose on day 0, last on day')} {(inp.nDosesBeforeStop - 1) * 56}{t(' 天。长尾指标统计第', '. The tail counts daily readings from day')} {inp.nDosesBeforeStop * 56 + 1} {t('至', 'to')} {inp.nDosesBeforeStop * 56 + 300}{t(' 天的逐日读数。图中每 7 天取一个点，无法直接从图上数出天数。', '. The plot shows only weekly values, so you cannot count these days directly from the curve.')}
              </p>
            )}
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={10} />
                  <YAxis fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="conc_ngMl" name={t('血浆浓度 (ng/mL)', 'Plasma concentration (ng/mL)')} stroke="#0284c7" strokeWidth={2.4} dot={false} />
                  <Line type="monotone" dataKey="target4xIc90" name={t('4×PA-IC90 模拟上界', 'Upper bound 4×PA-IC90')} stroke="#059669" strokeDasharray="4 4" dot={false} />
                  <Line type="monotone" dataKey="halfIc90" name={t('0.5×PA-IC90 模拟下界', 'Lower bound 0.5×PA-IC90')} stroke="#dc2626" strokeDasharray="3 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <PlotMath
            model="lai_flipflop_tail"
            rows={[
              { latex: String.raw`\begin{aligned}k_a&=\ln 2/t_{1/2,a},\quad k_e=\ln 2/t_{1/2,e}\\ \dot A&=-k_a A,\quad\dot B=k_a A-k_e B\end{aligned}`,
                note: t('储库 A 和中央室 B 从 0 mg 开始。半衰期用天，吸收和消除均为一级过程，等速时同样适用。', 'Depot A and central amount B start at 0 mg. Half-lives are in days. These first-order equations also hold for equal rates.') },
              { latex: String.raw`\Delta A_{56j}=D,\quad C=\frac{1000 B}{12}`,
                note: t(`第 0 天起每 56 天注射 D mg，共 ${inp.nDosesBeforeStop} 次。表观容积 12 L，每周绘制浓度 C（ng/mL）。`, `Give D mg every 56 days from day 0 for ${inp.nDosesBeforeStop} injections. The apparent volume is 12 L. Plot C (ng/mL) weekly.`) },
              { latex: String.raw`N=\sum_{d=1}^{300}\mathbf{1}_{0.5I\le C(s+d)<4I}`,
                note: t('I 为 PA-IC90。自首次停针日 s 的次日起逐日统计落在两条界线间的天数，含下界、不含上界。', 'I is PA-IC90. Count daily values between the lines starting the day after the first omitted dose s. Include the lower bound only.') },
              ...(showDiary ? [{
                latex: String.raw`\begin{aligned}N_{\rm open}&=\sum_i O_i\\N_{\rm missing}&=\sum_i(1-O_i)(1-R_i)\\ N_{\rm skipped}&=\sum_i(1-A_i)\\ N_{\rm unlogged}&=\sum_i A_i(1-O_i)\end{aligned}`,
                note: t('四天口服日记中，O、R 分别表示开盒记录和自报（有为 1）。仅在假设服药历史 Aᵢ（服为 1）下才统计漏服与已服漏记天数。日记不影响注射曲线。', 'In the four-day oral diary, O and R flag openings and reports (1 if recorded). Only an assumed dose history Aᵢ (1 if taken) permits counting skips and unlogged doses. The diary leaves injections unchanged.'),
              }] : []),
            ]}
            scope={t('有限次注射，无需假设达到稳态。模拟窗口不能预测耐药发生。', 'A finite course requires no steady-state assumption. Time in this window cannot predict resistance.')}
            example={t(`第 ${(inp.nDosesBeforeStop - 1) * 56} 天给药前为 ${res.preLastDose_ngMl} ng/mL，停针后窗口内共 ${res.daysInResistanceTail} 天。`, `Predose C on day ${(inp.nDosesBeforeStop - 1) * 56} is ${res.preLastDose_ngMl} ng/mL. The tail includes ${res.daysInResistanceTail} daily readings in range.`)}
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 19. Claret/Bruno TGI-OS Joint Modeling Simulator
// ============================================================================
export const TgiOsJointSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge({
    baselineTumor_mm: 60,
    growthRateKg_perWeek: 0.032,
    killRateKd_perWeek: 0.14,
    resistanceLambda_perWeek: 0.08,
    controlKg_perWeek: 0.048,
  }));
  const res = useMemo(() => simulateTgiOsJoint(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label={t('治疗组肿瘤杀伤速率 kd', 'Tumor kill rate on treatment (kd)')} value={inp.killRateKd_perWeek} {...sliderDomains.tgi_os_joint.killRateKd_perWeek} onChange={(v) => setInp((p) => ({ ...p, killRateKd_perWeek: v }))} />
          <Slider label={t('治疗组净生长速率 kg（扣除药物杀伤前）', 'Treatment arm growth rate before drug killing (kg)')} value={inp.growthRateKg_perWeek} {...sliderDomains.tgi_os_joint.growthRateKg_perWeek} onChange={(v) => setInp((p) => ({ ...p, growthRateKg_perWeek: v }))} />
          <Slider label={t('药效随耐药衰减的速率 λ', 'Rate of loss of drug effect (λ)')} value={inp.resistanceLambda_perWeek} {...sliderDomains.tgi_os_joint.resistanceLambda_perWeek} onChange={(v) => setInp((p) => ({ ...p, resistanceLambda_perWeek: v }))} />
          <Slider label={t('对照组生长速率 kg,ctrl', 'Control growth rate kg,ctrl')} value={inp.controlKg_perWeek} {...sliderDomains.tgi_os_joint.controlKg_perWeek} onChange={(v) => setInp((p) => ({ ...p, controlKg_perWeek: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-3 min-[480px]:grid-cols-3">
            <KpiCard label={t('Week 8 肿瘤变化', 'Week 8 tumor change')} value={`${res.week8TsrPct}%`} tone={res.week8TsrPct <= -20 ? 'emerald' : 'amber'} sub={t('早期药效预测指标', 'Early response predictor')} />
            <KpiCard label={t('最低点相对基线变化', 'Change from baseline at nadir')} value={`${res.nadirChangePct}%`} tone="indigo" sub={t(`相对基线 ${inp.baselineTumor_mm} mm`, `From ${inp.baselineTumor_mm} mm at baseline`)} />
            <KpiCard label={t('OS HR 教学值', 'Illustrative OS HR')} value={`${res.predictedOsHr}`} tone={res.predictedOsHr <= 0.78 ? 'emerald' : 'rose'} sub={t('假设系数，未拟合', 'Assumed coefficients, no fit')} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">{t('36 周肿瘤负荷动态演化（Claret TGI 模型：试验组 vs 对照组）', 'Tumor burden over 36 weeks (Claret TGI model)')}</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="week" unit="w" fontSize={10} />
                  <YAxis unit="mm" fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="treatment_mm" name={t('试验组肿瘤直径 (mm)', 'Tumor diameter on treatment (mm)')} stroke="#059669" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="control_mm" name={t('对照组肿瘤直径 (mm)', 'Tumor diameter in controls (mm)')} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <PlotMath
            model="tgi_os_joint"
            rows={[
              { latex: String.raw`\begin{aligned}L(t,r)&=(1-e^{-rt})/r,\quad L(t,0)=t\\ S_T(t)&=S_0 e^{k_g t-k_d L(t,\lambda)}\\ S_C(t)&=S_0 e^{k_{g,c}t-0.45 k_d L(t,1.2\lambda)}\end{aligned}`,
                note: t(`基线直径 S₀ 为 ${inp.baselineTumor_mm} mm。按周计算，生长、杀伤和药效衰减速率均以周⁻¹ 表示。对照组杀伤速率为治疗组的 45%，衰减快 20%。`, `Baseline diameter S₀ is ${inp.baselineTumor_mm} mm. Time is in weeks. Growth, kill and decay rates are per week. Controls have 45% of the initial kill rate and 20% faster decay.`) },
              { latex: String.raw`\Delta(t)=100\left(S_T(t)/S_0-1\right)`,
                note: t('每两周绘图。最低点取 0–36 周内治疗组的连续最小值。', 'Plot every two weeks. The nadir is the continuous treatment minimum over weeks 0–36.') },
              { latex: String.raw`\ln HR=0.55\left[\ln\frac{k_g}{k_{g,c}}+\frac{S_T(8)-S_C(8)}{S_0}\right]`,
                note: t('用两组生长速率比和第 8 周标准化直径差构造生存关联。', 'The survival link uses the growth-rate ratio and the normalized week 8 diameter difference.') },
            ]}
            scope={t('假设杀伤作用随时间指数衰减。HR 系数为教学假设，未拟合生存数据。', 'Drug killing decays exponentially. The HR coefficient is assumed for teaching. No survival data were fitted.')}
            example={t(`第 8 周治疗组直径变化 ${res.week8TsrPct}%，示例 HR 为 ${res.predictedOsHr}。`, `At week 8, treated diameter changes by ${res.week8TsrPct}%. The illustrative HR is ${res.predictedOsHr}.`)}
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 20. TMDD QSS Nonlinear Clearance & Antigen Sink Simulator
// ============================================================================
export const TmddQssSinkSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge({ dose_mg: 120, clLinear_Lday: 0.25, vmax_mgDay: 18, kss_ugMl: 3.0 }));
  const res = useMemo(() => simulateTmddQssSink(inp), [inp]);
  const postDose = res.series.find(point => point.day === 14)!.conc_ugMl;

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label={t('IV Q2W 剂量', 'IV dose every 2 weeks')} value={inp.dose_mg} {...sliderDomains.tmdd_qss_sink.dose_mg} onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))} />
          <Slider label={t('抗原沉没容量 Vmax (肿瘤负荷)', 'Maximum target-mediated elimination rate (Vmax)')} value={inp.vmax_mgDay} {...sliderDomains.tmdd_qss_sink.vmax_mgDay} onChange={(v) => setInp((p) => ({ ...p, vmax_mgDay: v }))} />
          <Slider label={t('准稳态常数 Kss', 'Quasi-steady-state constant Kss')} value={inp.kss_ugMl} {...sliderDomains.tmdd_qss_sink.kss_ugMl} onChange={(v) => setInp((p) => ({ ...p, kss_ugMl: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-3 min-[480px]:grid-cols-3">
            <KpiCard label={t('Day 14 谷浓度', 'Day 14 trough')} value={`${res.day14Trough_ugMl} μg/mL`} tone={res.sinkDepleted ? 'rose' : 'emerald'} sub={t('TMDD 非线性耗竭', 'Nonlinear depletion via TMDD')} />
            <KpiCard label={t('谷值靶点占有率', 'Trough target occupancy')} value={`${res.targetOccupancyAtTroughPct}%`} tone={res.targetOccupancyAtTroughPct >= 85 ? 'emerald' : 'rose'} sub={t('课堂占有率目标 ≥85%', 'Exercise target ≥85%')} />
            <KpiCard label={t('谷值表观总清除率', 'Apparent total clearance at trough')} value={`${res.effectiveClAtTrough_Lday} L/d`} tone="indigo" sub={t(`线性本底 ${inp.clLinear_Lday} L/d`, `Linear baseline ${inp.clLinear_Lday} L/d`)} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">{t('TMDD 模拟浓度与线性参考浓度。第 14 天图示给药后浓度，谷值卡片取给药前浓度。', 'At day 14, the chart shows the postdose concentration. The card reports the predose trough. Compare TMDD with linear elimination.')}</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={10} />
                  <YAxis fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="conc_ugMl" name={t('含 TMDD 沉没浓度 (μg/mL)', 'TMDD with sink (μg/mL)')} stroke="#e11d48" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="linearRef_ugMl" name={t('纯线性无沉没对照 (μg/mL)', 'Linear reference (μg/mL)')} stroke="#94a3b8" strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <PlotMath
            model="tmdd_qss_sink"
            rows={[
              { latex: String.raw`C(0^-)=0,\quad C(t_j^+)=C(t_j^-)+D/V`,
                note: t('两组均在第 0、14 天静脉推注 D mg，V = 4.5 L。图示给药后浓度（mg/L，等于 µg/mL），每半天取点。', 'Both curves use IV boluses of D mg on days 0 and 14 with V = 4.5 L. Plot every half day, using postdose concentrations on dosing days (mg/L, equivalent to µg/mL).') },
              { latex: String.raw`\begin{aligned}CL(C)&=CL_L+\frac{V_{\max}}{K_{ss}+C}\\ \dot C&=-CL(C)\,C/V\\ \dot C_L&=-CL_L C_L/V\end{aligned}`,
                note: t(`线性参考的清除率为 ${inp.clLinear_Lday} L/d。TMDD 另加饱和消除，Vmax 用 mg/d，Kss 用 µg/mL。`, `Linear clearance is ${inp.clLinear_Lday} L/day. TMDD adds saturable elimination with Vmax in mg/day and Kss in µg/mL.`) },
              { latex: String.raw`C_*=C(14^-),\quad TO_*=100\,C_* /(K_{ss}+C_*)`,
                note: t('谷值占有率（%）与表观清除率均按第二针前的浓度计算。', 'Trough occupancy (%) and clearance use the concentration immediately before dose two.') },
            ]}
            scope={t('一室准稳态近似，容量固定，未模拟靶点更新。非线性曲线用四阶龙格–库塔法求解，步长不超过 0.1 天。', 'This one-compartment QSS approximation fixes capacity and omits target turnover. Fourth-order Runge–Kutta steps for TMDD are at most 0.1 day.')}
            example={t(`第 14 天给药前约 ${res.day14Trough_ugMl} µg/mL，给药后约 ${postDose} µg/mL。`, `Day 14 concentration is about ${res.day14Trough_ugMl} µg/mL before dosing and ${postDose} µg/mL after dosing.`)}
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 21. Covalent Inhibitor Target Occupancy & Turnover Simulator
// ============================================================================
export const CovalentToSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge({
    dose_mg: 160,
    dosingInterval_hr: 24,
    plasmaHalfLife_hr: 3,
    targetResynthHalfLife_hr: 36,
    kinactOverKi_perHrNm: 0.015,
  }));
  const res = useMemo(() => simulateCovalentTargetOccupancy(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label={t('口服剂量', 'Oral dose')} value={inp.dose_mg} {...sliderDomains.covalent_to_turnover.dose_mg} onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))} />
          <Slider label={t('给药间隔 (12h BID / 24h QD)', 'Dosing interval (12 h for BID, 24 h for QD)')} value={inp.dosingInterval_hr} {...sliderDomains.covalent_to_turnover.dosingInterval_hr} onChange={(v) => setInp((p) => ({ ...p, dosingInterval_hr: v }))} />
          <Slider label={t('血浆半衰期', 'Plasma half-life')} value={inp.plasmaHalfLife_hr} {...sliderDomains.covalent_to_turnover.plasmaHalfLife_hr} onChange={(v) => setInp((p) => ({ ...p, plasmaHalfLife_hr: v }))} />
          <Slider label={t('靶酶再合成半衰期 T1/2,resyn', 'Target resynthesis half-life T1/2,resyn')} value={inp.targetResynthHalfLife_hr} {...sliderDomains.covalent_to_turnover.targetResynthHalfLife_hr} onChange={(v) => setInp((p) => ({ ...p, targetResynthHalfLife_hr: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-3 min-[480px]:grid-cols-3">
            <KpiCard label={t('给药前血浆浓度', 'Pre-dose plasma concentration')} value={`${res.plasmaTrough_nM} nM`} tone="slate" sub={t('第 96 小时', 'Hour 96')} />
            <KpiCard label={t('给药前靶点占有率', 'Pre-dose target occupancy')} value={`${res.steadyStateTroughOccupancyPct}%`} tone={res.steadyStateTroughOccupancyPct >= 80 ? 'emerald' : 'amber'} sub={t('第 96 小时，目标 ≥80%', 'Hour 96, target ≥80%')} />
            <KpiCard label={t('峰值占有率', 'Peak occupancy')} value={`${res.peakOccupancyPct}%`} tone="indigo" sub={t('第 96–120 小时', 'Hours 96–120')} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">{t('血浆浓度脉冲（右轴）vs 不可逆共价靶点占有率（%，左轴）', 'Free plasma concentration (right) and covalent target occupancy (%, left)')}</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={res.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="hour" unit="h" fontSize={10} />
                  <YAxis yAxisId="left" domain={[0, 100]} unit="%" fontSize={10} />
                  <YAxis yAxisId="right" orientation="right" fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area yAxisId="right" type="monotone" dataKey="freeConc_nM" name={t('血浆游离浓度 (nM)', 'Free plasma concentration (nM)')} stroke="#6366f1" fill="#c7d2fe" fillOpacity={0.35} />
                  <Line yAxisId="left" type="monotone" dataKey="targetOccupancyPct" name={t('共价靶点占有率 (%)', 'Covalent occupancy (%)')} stroke="#059669" strokeWidth={2.5} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
          <PlotMath
            model="covalent_to_turnover"
            rows={[
              { latex: String.raw`\begin{aligned}\Delta G&=0.45D,\quad \dot G=-1.1G\\ \dot C_u&=1.1G-(\ln 2/t_{1/2,p})C_u\end{aligned}`,
                note: t(`从 0 小时起每 ${inp.dosingInterval_hr} 小时口服 D mg，至 120 小时前。按 0.45 nM/mg 换算为吸收池 G，吸收速率常数为 1.1 h⁻¹。右轴为游离浓度（nM）。`, `Oral doses of D mg start at hour 0 and repeat every ${inp.dosingInterval_hr} h through hour ${120 - inp.dosingInterval_hr}. Convert to gut pool G at 0.45 nM/mg. Absorption is 1.1 h⁻¹. Free concentration (nM) uses the right axis.`) },
              { latex: String.raw`\dot O=q C_u(100-O)-\frac{\ln 2}{t_{1/2,r}}O`,
                note: t(`左轴为占有率 O（%）。共价结合效率 q = kinact/KI = ${inp.kinactOverKi_perHrNm} nM⁻¹·h⁻¹。p、r 分别指血浆和靶点再合成半衰期（小时）。`, `Left axis shows occupancy O (%). Binding efficiency q = kinact/KI = ${inp.kinactOverKi_perHrNm} nM⁻¹ h⁻¹. Half-lives p and r refer to plasma and target resynthesis (h).`) },
            ]}
            scope={t('各初值为 0。不可逆结合后靠靶点更新恢复。四阶龙格–库塔法步长 0.025 小时，每小时绘图。第 96 小时未必达到稳态。', 'All states start at zero. Target turnover restores unbound sites after irreversible binding. Fourth-order Runge–Kutta uses 0.025 h steps with hourly plotting. Steady state at 96 h is not assumed.')}
            example={t(`第 96 小时给药前游离浓度为 ${res.plasmaTrough_nM} nM，占有率为 ${res.steadyStateTroughOccupancyPct}%。`, `Just before dosing at 96 h, free concentration is ${res.plasmaTrough_nM} nM and occupancy is ${res.steadyStateTroughOccupancyPct}%.`)}
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 22. FcRn Blockade IgG QSP Simulator
// ============================================================================
export const FcrnIggQspSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState<FcrnIggInput>(() =>
    preset.merge<FcrnIggInput>({ regimen: 'CYCLIC_4QW_Q8W', dose_mgKg: 10, maxCatabolismBoost: 3.5 })
  );
  const res = useMemo(() => simulateFcrnIggQsp(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="flex gap-2">
            {(['CYCLIC_4QW_Q8W', 'CONTINUOUS_Q2W'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setInp((p) => ({ ...p, regimen: r }))}
                className={`flex-1 rounded-lg px-2 py-2 text-xs font-bold ${inp.regimen === r ? 'bg-pharma-700 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
              >
                {r === 'CYCLIC_4QW_Q8W' ? t('每 8 周一个周期，前 4 周每周给药一次', '4 weekly doses per 8-week cycle') : t('持续每 2 周给药一次', 'Every 2 weeks without a break')}
              </button>
            ))}
          </div>
          <Slider label={t('FcRn 拮抗剂剂量', 'FcRn antagonist dose')} value={inp.dose_mgKg} {...sliderDomains.fcrn_igg_qsp.dose_mgKg} onChange={(v) => setInp((p) => ({ ...p, dose_mgKg: v }))} />
          <Slider label={t('最大 IgG 代谢加速倍数', 'Maximum IgG catabolism multiplier')} value={inp.maxCatabolismBoost} {...sliderDomains.fcrn_igg_qsp.maxCatabolismBoost} onChange={(v) => setInp((p) => ({ ...p, maxCatabolismBoost: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-3 min-[480px]:grid-cols-3">
            <KpiCard label={t('IgG 最大降幅', 'Maximum IgG reduction')} value={`-${res.nadirIggReductionPct}%`} tone="emerald" sub={t('112 天内最大降幅', 'Largest decline over 112 days')} />
            <KpiCard label={t('第 56 天 IgG 降幅', 'Day 56 IgG reduction')} value={`-${res.day56IggReductionPct}%`} tone="indigo" sub={t('给药前读数', 'Predose value')} />
            <KpiCard label={t('16 周平均 IgG 降幅', '16-week mean IgG reduction')} value={`-${res.timeAveragedReductionPct}%`} tone="emerald" sub={t('总 IgG 降幅的时间均值', 'Time-averaged decline in total IgG')} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">{t('112 天内源性总 IgG 残余水平（%）vs FcRn 靶点占据', 'Remaining endogenous IgG (%) vs FcRn occupancy over 112 days')}</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={10} />
                  <YAxis domain={[0, 105]} unit="%" fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="iggRemainingPct" name={t('血清内源 IgG 残余 (%)', 'Serum IgG remaining (%)')} stroke="#0f766e" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="fcrnOccupancyPct" name={t('FcRn 受体阻断率 (%)', 'FcRn blockade (%)')} stroke="#d97706" strokeDasharray="4 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <PlotMath
            model="fcrn_igg_qsp"
            rows={[
              { latex: String.raw`\Delta X=2.5 D,\quad \dot X=-\frac{\ln 2}{4.5}X`,
                note: inp.regimen === 'CYCLIC_4QW_Q8W'
                  ? t('药物水平 X 从 0 开始，按 D（mg/kg）换算为模型单位。第 0、7、14、21、56、63、70、77 天给药。', 'Drug level X starts at zero in model units scaled from D (mg/kg). Dose on days 0, 7, 14, 21, 56, 63, 70 and 77.')
                  : t('药物水平 X 从 0 开始，按 D（mg/kg）换算为模型单位。第 0–98 天每 14 天给药一次。', 'Drug level X starts at zero in model units scaled from D (mg/kg). Dose every 14 days from day 0 through day 98.') },
              { latex: String.raw`\begin{aligned}O&=100X/(4+X)\\ B&=1+(B_{\max}-1)O/100\\ \dot I&=\frac{\ln 2}{21}(100-B I)\end{aligned}`,
                note: t('O 为 FcRn 阻断率（%），给药时取给药后值。半效水平为 4。B 为分解速率倍数。IgG 残余 I 从 100% 开始，合成恒定，基础半衰期 21 天。', 'FcRn blockade O (%) uses postdose levels at dose times. Half-blockade occurs at 4 units. B multiplies catabolism. IgG remaining I starts at 100% with constant synthesis and a baseline half-life of 21 days.') },
              { latex: String.raw`\bar R=\frac{1}{112}\int_0^{112}(100-I(t))\,dt`,
                note: t('IgG 每 0.05 天用四阶龙格–库塔法更新，平均降幅用梯形法计算。每两天绘图，部分给药日未显示。', 'Update IgG every 0.05 day by fourth-order Runge–Kutta and average the reduction by trapezoids. Plotting every two days misses some dose times.') },
            ]}
            scope={t('模型只描述总 IgG 周转。给药瞬间阻断率跳升，IgG 连续变化。', 'The model describes total IgG turnover only. Blockade jumps at doses while IgG remains continuous.')}
            example={t(`第 56 天 IgG 降幅为 ${res.day56IggReductionPct}%，112 天平均降幅为 ${res.timeAveragedReductionPct}%。`, `IgG falls ${res.day56IggReductionPct}% by day 56. The mean reduction over 112 days is ${res.timeAveragedReductionPct}%.`)}
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 23. CNS BBB Kp,uu & PET Receptor Occupancy Simulator
// ============================================================================
export const CnsBbbPetRoSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge({ unboundPlasmaConc_nM: 40, kpUuBrain: 0.25, csfToPlasmaRatio: 0.85, receptorKi_nM: 5 }));
  const res = useMemo(() => simulateCnsBbbPetRo(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label={t('血浆游离浓度 Cu,plasma', 'Free plasma concentration Cu,plasma')} value={inp.unboundPlasmaConc_nM} {...sliderDomains.cns_bbb_pet_ro.unboundPlasmaConc_nM} onChange={(v) => setInp((p) => ({ ...p, unboundPlasmaConc_nM: v }))} />
          <Slider label={t('脑内与血浆游离浓度比 Kp,uu,brain', 'Unbound brain partition coefficient (Kp,uu,brain)')} value={inp.kpUuBrain} {...sliderDomains.cns_bbb_pet_ro.kpUuBrain} onChange={(v) => setInp((p) => ({ ...p, kpUuBrain: v }))} />
          <Slider label={t('脑脊液 CSF 替代比', 'CSF-to-unbound plasma ratio')} value={inp.csfToPlasmaRatio} {...sliderDomains.cns_bbb_pet_ro.csfToPlasmaRatio} onChange={(v) => setInp((p) => ({ ...p, csfToPlasmaRatio: v }))} />
          <Slider label={t('脑内靶受体 Ki', 'Brain target Ki')} value={inp.receptorKi_nM} {...sliderDomains.cns_bbb_pet_ro.receptorKi_nM} onChange={(v) => setInp((p) => ({ ...p, receptorKi_nM: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-3 min-[480px]:grid-cols-3">
            <KpiCard label={t('模型脑内游离浓度', 'Modeled free brain concentration')} value={`${res.trueBrainUnbound_nM} nM`} tone="indigo" sub={t(`CSF 估计 ${res.csfSurrogate_nM} nM`, `CSF estimate ${res.csfSurrogate_nM} nM`)} />
            <KpiCard label={t('模型脑受体占有率', 'Modeled brain receptor occupancy')} value={`${res.truePetRoPct}%`} tone={res.inTherapeuticRoWindow ? 'emerald' : 'amber'} sub={res.inTherapeuticRoWindow ? t('窗内 · 60–85%', 'In range · 60–85%') : t('窗外 · 目标 60–85%', 'Outside range · Target 60–85%')} />
            <KpiCard label={t('朴素 CSF 预测 RO', 'Occupancy using CSF as a proxy')} value={`${res.naiveCsfRoPct}%`} tone="indigo" sub={inp.csfToPlasmaRatio === inp.kpUuBrain ? t('与脑内模型相同', 'Matches brain model') : inp.csfToPlasmaRatio > inp.kpUuBrain ? t('高于脑内模型', 'Above brain model') : t('低于脑内模型', 'Below brain model')} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">{t('脑受体占有率随血浆游离药物浓度的变化。实线为脑组织模型值，虚线为脑脊液估算值。', 'Brain receptor occupancy versus unbound plasma concentration. The solid line shows the brain model and the dashed line shows the CSF estimate.')}</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.roCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="plasmaCu_nM" unit="nM" fontSize={10} />
                  <YAxis domain={[0, 100]} unit="%" fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine y={60} stroke="#059669" strokeDasharray="4 4" />
                  <ReferenceLine y={85} stroke="#059669" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="trueBrainRoPct" name={t('模型脑组织 RO (%)', 'Modeled brain RO (%)')} stroke="#0284c7" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="csfPredRoPct" name={t('脑脊液 CSF 替代预测 RO (%)', 'CSF-based RO (%)')} stroke="#e11d48" strokeDasharray="4 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <PlotMath
            model="cns_bbb_pet_ro"
            rows={[
              { latex: String.raw`x_j=j\,C_{u,p}/10,\quad j=0,\ldots,20`,
                note: t('横轴取血浆游离浓度设定值的 0–2 倍。中点对应卡片读数。', 'The x-axis spans zero to twice the selected unbound plasma concentration. The midpoint gives the card values.') },
              { latex: String.raw`C_B=K_{p,uu,\mathrm{brain}}\,x_j,\quad C_S=r_{\rm CSF}\,x_j`,
                note: t('两种比值分别把血浆游离浓度换算为脑内游离浓度和脑脊液浓度。浓度和 Ki 均用 nM。', 'The two ratios convert unbound plasma levels to free brain and CSF concentrations. Concentrations and Ki are in nM.') },
              { latex: String.raw`RO(C)=\frac{100 C}{K_i+C}`,
                note: t('实线代入脑内浓度，虚线代入脑脊液浓度。绿线标出 60% 和 85% 两个练习界值。', 'Use brain levels for the solid line and CSF levels for the dashed line. Green marks the exercise bounds of 60% and 85%.') },
            ]}
            scope={t('假设分配比恒定、单一位点达到平衡。脑脊液替代值可能有偏，图中没有实测 PET 数据。', 'This assumes constant partitioning and single-site equilibrium. CSF can bias the estimate. No PET measurements enter these curves.')}
            example={t(`血浆游离浓度为 ${inp.unboundPlasmaConc_nM} nM 时，脑内模型占有率为 ${res.truePetRoPct}%，脑脊液估算为 ${res.naiveCsfRoPct}%。`, `At ${inp.unboundPlasmaConc_nM} nM free in plasma, brain RO is ${res.truePetRoPct}% and the CSF estimate is ${res.naiveCsfRoPct}%.`)}
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 24. Pharmacometrics Craft — BLQ M1 vs M3 & Time-Varying CL OS Confounding
// ============================================================================
export const BlqM3TvcSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge({ blqFractionPct: 30, trueHalfLife_hr: 18, cachexiaClConfoundingStrength: 0.85 }));
  const res = useMemo(() => simulateBlqAndTvcBias(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label={t('终末相低于定量下限的观测比例', 'Fraction of terminal observations below the limit of quantification')} value={inp.blqFractionPct} {...sliderDomains.blq_m3_tvc_bias.blqFractionPct} onChange={(v) => setInp((p) => ({ ...p, blqFractionPct: v }))} />
          <Slider label={t('真实消除半衰期', 'True elimination half-life')} value={inp.trueHalfLife_hr} {...sliderDomains.blq_m3_tvc_bias.trueHalfLife_hr} onChange={(v) => setInp((p) => ({ ...p, trueHalfLife_hr: v }))} />
          <Slider label={t('恶病质与高清除率所致的混杂程度', 'Confounding by cachexia and high clearance')} value={inp.cachexiaClConfoundingStrength} {...sliderDomains.blq_m3_tvc_bias.cachexiaClConfoundingStrength} onChange={(v) => setInp((p) => ({ ...p, cachexiaClConfoundingStrength: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-3 min-[480px]:grid-cols-3">
            <KpiCard label={t('M1 剔除 BLQ 数据后的半衰期（示意）', 'Illustrative M1 half-life after excluding BLQ data')} value={`${res.m1DropHalfLife_hr} h`} tone="rose" sub={t(`高估 ${res.m1BiasPct}%`, `Overestimated by ${res.m1BiasPct}%`)} />
            <KpiCard label={t('M3 似然法的半衰期（示意）', 'Illustrative half-life for the M3 likelihood method')} value={`${res.m3LikelihoodHalfLife_hr} h`} tone="emerald" sub={t(`真值 ${inp.trueHalfLife_hr} h（公式演示，未拟合）`, `True value ${inp.trueHalfLife_hr} h (formula only, no fit)`)} />
            <KpiCard label={t('总生存期风险比（Q4 对 Q1）的未校正值与假设校正值', 'Overall survival hazard ratio (Q4 vs Q1), unadjusted and assumed adjusted')} value={`${res.naiveQ4VsQ1OsHr} → ${res.adjustedQ4VsQ1OsHr}`} tone="indigo" sub={t('校正值固定为 0.94，未拟合生存数据', 'Adjusted value fixed at 0.94 without fitting survival data')} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">{t('按免疫治疗暴露四分位分组的中位 OS（月）：未校正示意（红）vs 假设平台（绿）', 'Median OS (months) by immunotherapy exposure quartile. Red for unadjusted values, green for the assumed plateau.')}</div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.quartileChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="quartile" fontSize={10} />
                  <YAxis unit="m" fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="naiveOsMonths" name={t('未校正基线 CL（伪陡峭 E-R）', 'Unadjusted for CL (apparent exposure–response)')} fill="#e11d48" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="adjustedOsMonths" name={t('校正后假设平台', 'Assumed adjusted plateau')} fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <PlotMath
            model="blq_m3_tvc_bias"
            rows={[
              { latex: String.raw`\begin{aligned}M_q&=18+c\,a_q\\ a&=(-8.5,-3,2.5,7.5)\\ M_{\rm adj}&=(17.2,17.8,18.1,18.4)\end{aligned}`,
                note: t('按谷浓度由低到高排列 Q1–Q4。红柱为中位总生存期 M（月），随混杂强度 c 变化。绿柱为固定的假设校正值。', 'Q1–Q4 run from lowest to highest trough. Red bars give median survival M (months) as confounding strength c varies. Green bars use fixed adjusted assumptions.') },
              { latex: String.raw`HR_{4:1}=e^{-0.72c},\quad HR_{\rm adj}=0.94`,
                note: t('风险比另行设定，不由柱高推算。', 'The hazard ratios are assigned separately from the survival medians.') },
              { latex: String.raw`\begin{aligned}T_{M1}&=T(1+0.95f+0.85f^2)\\ T_{M3}&=T(1+0.03 f)\end{aligned}`,
                note: t('BLQ 百分比除以 100 得 f。真实半衰期 T（小时）和 f 只影响半衰期卡片。', 'Divide the BLQ percentage by 100 to obtain f. True half-life T (h) and f affect only the half-life cards.') },
            ]}
            scope={t('两组公式独立演示偏倚。没有进行删失似然拟合或因果校正。', 'These independent illustrations of bias involve no censored-likelihood fit or causal adjustment.')}
            example={t(`c = ${inp.cachexiaClConfoundingStrength} 时，Q1 和 Q4 的未校正中位生存期分别为 ${res.quartileChart[0].naiveOsMonths} 和 ${res.quartileChart[3].naiveOsMonths} 个月。`, `At c = ${inp.cachexiaClConfoundingStrength}, unadjusted median survival is ${res.quartileChart[0].naiveOsMonths} months in Q1 and ${res.quartileChart[3].naiveOsMonths} in Q4.`)}
          />
        </div>
      </div>
    </div>
  );
};
