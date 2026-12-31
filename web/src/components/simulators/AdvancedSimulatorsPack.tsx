import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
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
          <Slider label={t('治疗组净生长速率 kg', 'Tumor growth rate on treatment (kg)')} value={inp.growthRateKg_perWeek} {...sliderDomains.tgi_os_joint.growthRateKg_perWeek} onChange={(v) => setInp((p) => ({ ...p, growthRateKg_perWeek: v }))} />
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
        </div>
      </div>
    </div>
  );
};
