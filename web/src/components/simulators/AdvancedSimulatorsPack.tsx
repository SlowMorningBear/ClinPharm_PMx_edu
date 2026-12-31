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
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_PTA));
  const res = useMemo(() => simulateAntimicrobialPta(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          间隔 {inp.interval_hr} h，游离分数 {inp.fu}。在 99 个清除率分位点比较游离血浆浓度达标率。
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_PTA))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600"
        >
          <RotateCcw className="h-3.5 w-3.5" /> 重置
        </button>
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label="单次剂量" value={inp.dose_g} {...sliderDomains.antimicrobial_pta.dose_g} onChange={(v) => setInp((p) => ({ ...p, dose_g: v }))} />
          <Slider label="输注时长 (0.5h 静滴 vs 3h 延长)" value={inp.infusionDuration_hr} {...sliderDomains.antimicrobial_pta.infusionDuration_hr} onChange={(v) => setInp((p) => ({ ...p, infusionDuration_hr: v }))} />
          <Slider label="肌酐清除率 CLcr" value={inp.clcr_mLMin} {...sliderDomains.antimicrobial_pta.clcr_mLMin} onChange={(v) => setInp((p) => ({ ...p, clcr_mLMin: v }))} />
          <Slider label="目标病原菌 MIC" value={inp.targetMic_mgL} {...sliderDomains.antimicrobial_pta.targetMic_mgL} onChange={(v) => setInp((p) => ({ ...p, targetMic_mgL: v }))} />
          <Slider label="药效目标 %fT>MIC" value={inp.targetFtGtMicPct} {...sliderDomains.antimicrobial_pta.targetFtGtMicPct} onChange={(v) => setInp((p) => ({ ...p, targetFtGtMicPct: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard label="典型患者 %fT>MIC" value={`${res.typicalFtGtMicPct}%`} tone={res.typicalFtGtMicPct >= inp.targetFtGtMicPct ? 'emerald' : 'rose'} sub={`目标 ≥${inp.targetFtGtMicPct}%`} />
            <KpiCard label="目标 MIC PTA 达标率" value={`${res.ptaAtTargetMicPct}%`} tone={res.ptaAtTargetMicPct >= 90 ? 'emerald' : 'rose'} sub="课堂覆盖目标 ≥90%" />
            <KpiCard label="覆盖的最高 MIC" value={res.maxBreakpointMic_mgL ? `${res.maxBreakpointMic_mgL} mg/L` : '无'} tone="indigo" sub="限图示 MIC 档位" />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 text-xs font-semibold text-slate-700">稳态游离药浓 vs MIC（1 个给药间隔）</div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={res.concSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="hour" type="number" domain={[0, 'dataMax']} unit="h" fontSize={10} />
                    <YAxis fontSize={10} />
                    <Tooltip />
                    <Area type="linear" dataKey="freeConc_mgL" name="游离浓度 (mg/L)" stroke="#0284c7" fill="#bae6fd" fillOpacity={0.4} />
                    <Line type="monotone" dataKey="micLine" name="目标 MIC" stroke="#dc2626" strokeDasharray="4 4" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 text-xs font-semibold text-slate-700">不同 MIC 下的群体 PTA (%)</div>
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
    ? '吸收与消除等速'
    : res.isFlipFlop ? 'Flip-Flop (由吸收限速)' : '常规消除限速';

  return (
    <div className="space-y-4">
      {showDiary && <C117Diary />}
      {showDiary && <h3 className="text-sm font-bold text-slate-900">独立对照 · 固定间隔长效注射</h3>}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label="长效肌注剂量 (Q8W)" value={inp.dose_mg} {...sliderDomains.lai_flipflop_tail.dose_mg} onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))} />
          <Slider label="储库慢释放半衰期 t1/2,abs" value={inp.absorptionHalfLife_days} {...sliderDomains.lai_flipflop_tail.absorptionHalfLife_days} onChange={(v) => setInp((p) => ({ ...p, absorptionHalfLife_days: v }))} />
          <Slider label="真实系统消除半衰期 t1/2,el" value={inp.eliminationHalfLife_days} {...sliderDomains.lai_flipflop_tail.eliminationHalfLife_days} onChange={(v) => setInp((p) => ({ ...p, eliminationHalfLife_days: v }))} />
          <Slider label="蛋白校正 PA-IC90" value={inp.paIc90_ngMl} {...sliderDomains.lai_flipflop_tail.paIc90_ngMl} onChange={(v) => setInp((p) => ({ ...p, paIc90_ngMl: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard label="表观终末半衰期" value={`${res.apparentHalfLife_days} 天`} tone="indigo" sub={rateLabel} />
            <KpiCard label="末次给药前浓度" value={`${res.preLastDose_ngMl} ng/mL`} tone="indigo" sub={`4×PA-IC90 = ${4 * inp.paIc90_ngMl} ng/mL`} />
            <KpiCard label="停药后模拟长尾窗口" value={`${res.daysInResistanceTail} 天`} tone="amber" sub="300 天内处于 [0.5, 4) × PA-IC90 的天数" />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">长效注射 Q8W×{inp.nDosesBeforeStop} 后停药（第 {inp.nDosesBeforeStop * 56} 天起不再给药） · 吸收半衰期 {inp.absorptionHalfLife_days} 天</div>
            {showDiary && (
              <p className="mb-2 text-xs text-slate-600">
                第 0 天首次注射，末次在第 {(inp.nDosesBeforeStop - 1) * 56} 天。长尾指标统计第 {inp.nDosesBeforeStop * 56 + 1} 至 {inp.nDosesBeforeStop * 56 + 300} 天的逐日读数。曲线每 7 天显示一个点，不用于直接计数。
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
                  <Line type="monotone" dataKey="conc_ngMl" name="血浆浓度 (ng/mL)" stroke="#0284c7" strokeWidth={2.4} dot={false} />
                  <Line type="monotone" dataKey="target4xIc90" name="4×PA-IC90 模拟上界" stroke="#059669" strokeDasharray="4 4" dot={false} />
                  <Line type="monotone" dataKey="halfIc90" name="0.5×PA-IC90 模拟下界" stroke="#dc2626" strokeDasharray="3 3" dot={false} />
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
          <Slider label="治疗组肿瘤杀伤速率 kd" value={inp.killRateKd_perWeek} {...sliderDomains.tgi_os_joint.killRateKd_perWeek} onChange={(v) => setInp((p) => ({ ...p, killRateKd_perWeek: v }))} />
          <Slider label="治疗组净生长速率 kg" value={inp.growthRateKg_perWeek} {...sliderDomains.tgi_os_joint.growthRateKg_perWeek} onChange={(v) => setInp((p) => ({ ...p, growthRateKg_perWeek: v }))} />
          <Slider label="耐药衰减速率 λ" value={inp.resistanceLambda_perWeek} {...sliderDomains.tgi_os_joint.resistanceLambda_perWeek} onChange={(v) => setInp((p) => ({ ...p, resistanceLambda_perWeek: v }))} />
          <Slider label="对照组生长速率 kg,ctrl" value={inp.controlKg_perWeek} {...sliderDomains.tgi_os_joint.controlKg_perWeek} onChange={(v) => setInp((p) => ({ ...p, controlKg_perWeek: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard label="Week 8 肿瘤变化" value={`${res.week8TsrPct}%`} tone={res.week8TsrPct <= -20 ? 'emerald' : 'amber'} sub="早期药效预测指标" />
            <KpiCard label="最佳缩瘤深度 Nadir" value={`${res.nadirChangePct}%`} tone="indigo" sub={`相对基线 ${inp.baselineTumor_mm} mm`} />
            <KpiCard label="OS HR 教学值" value={`${res.predictedOsHr}`} tone={res.predictedOsHr <= 0.78 ? 'emerald' : 'rose'} sub="假设系数，未拟合" />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">36 周肿瘤负荷动态演化（Claret TGI 模型：试验组 vs 对照组）</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="week" unit="w" fontSize={10} />
                  <YAxis unit="mm" fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="treatment_mm" name="试验组肿瘤直径 (mm)" stroke="#059669" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="control_mm" name="对照组肿瘤直径 (mm)" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={2} dot={false} />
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
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge({ dose_mg: 120, clLinear_Lday: 0.25, vmax_mgDay: 18, kss_ugMl: 3.0 }));
  const res = useMemo(() => simulateTmddQssSink(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label="IV Q2W 剂量" value={inp.dose_mg} {...sliderDomains.tmdd_qss_sink.dose_mg} onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))} />
          <Slider label="抗原沉没容量 Vmax (肿瘤负荷)" value={inp.vmax_mgDay} {...sliderDomains.tmdd_qss_sink.vmax_mgDay} onChange={(v) => setInp((p) => ({ ...p, vmax_mgDay: v }))} />
          <Slider label="准稳态常数 Kss" value={inp.kss_ugMl} {...sliderDomains.tmdd_qss_sink.kss_ugMl} onChange={(v) => setInp((p) => ({ ...p, kss_ugMl: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard label="Day 14 谷浓度" value={`${res.day14Trough_ugMl} μg/mL`} tone={res.sinkDepleted ? 'rose' : 'emerald'} sub="TMDD 非线性耗竭" />
            <KpiCard label="谷值靶点占有率" value={`${res.targetOccupancyAtTroughPct}%`} tone={res.targetOccupancyAtTroughPct >= 85 ? 'emerald' : 'rose'} sub="课堂占有率目标 ≥85%" />
            <KpiCard label="谷值表观总清除率" value={`${res.effectiveClAtTrough_Lday} L/d`} tone="indigo" sub={`线性本底 ${inp.clLinear_Lday} L/d`} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">TMDD 模拟浓度与线性参考浓度。第 14 天图示给药后浓度，谷值卡片取给药前浓度。</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={10} />
                  <YAxis fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="conc_ugMl" name="含 TMDD 沉没浓度 (μg/mL)" stroke="#e11d48" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="linearRef_ugMl" name="纯线性无沉没对照 (μg/mL)" stroke="#94a3b8" strokeDasharray="4 4" dot={false} />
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
          <Slider label="口服剂量" value={inp.dose_mg} {...sliderDomains.covalent_to_turnover.dose_mg} onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))} />
          <Slider label="给药间隔 (12h BID / 24h QD)" value={inp.dosingInterval_hr} {...sliderDomains.covalent_to_turnover.dosingInterval_hr} onChange={(v) => setInp((p) => ({ ...p, dosingInterval_hr: v }))} />
          <Slider label="血浆半衰期" value={inp.plasmaHalfLife_hr} {...sliderDomains.covalent_to_turnover.plasmaHalfLife_hr} onChange={(v) => setInp((p) => ({ ...p, plasmaHalfLife_hr: v }))} />
          <Slider label="靶酶再合成半衰期 T1/2,resyn" value={inp.targetResynthHalfLife_hr} {...sliderDomains.covalent_to_turnover.targetResynthHalfLife_hr} onChange={(v) => setInp((p) => ({ ...p, targetResynthHalfLife_hr: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard label="给药前血浆浓度" value={`${res.plasmaTrough_nM} nM`} tone="slate" sub="第 96 小时" />
            <KpiCard label="给药前靶点占有率" value={`${res.steadyStateTroughOccupancyPct}%`} tone={res.steadyStateTroughOccupancyPct >= 80 ? 'emerald' : 'amber'} sub="第 96 小时，目标 ≥80%" />
            <KpiCard label="峰值占有率" value={`${res.peakOccupancyPct}%`} tone="indigo" sub="第 96–120 小时" />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">血浆浓度脉冲（右轴）vs 不可逆共价靶点占有率（%，左轴）</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={res.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="hour" unit="h" fontSize={10} />
                  <YAxis yAxisId="left" domain={[0, 100]} unit="%" fontSize={10} />
                  <YAxis yAxisId="right" orientation="right" fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area yAxisId="right" type="monotone" dataKey="freeConc_nM" name="血浆游离浓度 (nM)" stroke="#6366f1" fill="#c7d2fe" fillOpacity={0.35} />
                  <Line yAxisId="left" type="monotone" dataKey="targetOccupancyPct" name="共价靶点占有率 (%)" stroke="#059669" strokeWidth={2.5} dot={false} />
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
                {r === 'CYCLIC_4QW_Q8W' ? '周期性 4QW' : '持续 Q2W 维持'}
              </button>
            ))}
          </div>
          <Slider label="FcRn 拮抗剂剂量" value={inp.dose_mgKg} {...sliderDomains.fcrn_igg_qsp.dose_mgKg} onChange={(v) => setInp((p) => ({ ...p, dose_mgKg: v }))} />
          <Slider label="最大 IgG 代谢加速倍数" value={inp.maxCatabolismBoost} {...sliderDomains.fcrn_igg_qsp.maxCatabolismBoost} onChange={(v) => setInp((p) => ({ ...p, maxCatabolismBoost: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard label="最大 IgG 降幅 (Nadir)" value={`-${res.nadirIggReductionPct}%`} tone="emerald" sub="112 天内最大降幅" />
            <KpiCard label="Day 56 IgG 降幅" value={`-${res.day56IggReductionPct}%`} tone="indigo" sub="给药前的时间点" />
            <KpiCard label="16 周平均 IgG 降幅" value={`-${res.timeAveragedReductionPct}%`} tone="emerald" sub="总 IgG 降幅的时间均值" />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">112 天内源性总 IgG 残余水平（%）vs FcRn 靶点占据</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={10} />
                  <YAxis domain={[0, 105]} unit="%" fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="iggRemainingPct" name="血清内源 IgG 残余 (%)" stroke="#0f766e" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="fcrnOccupancyPct" name="FcRn 受体阻断率 (%)" stroke="#d97706" strokeDasharray="4 3" dot={false} />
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
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge({ unboundPlasmaConc_nM: 40, kpUuBrain: 0.25, csfToPlasmaRatio: 0.85, receptorKi_nM: 5 }));
  const res = useMemo(() => simulateCnsBbbPetRo(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label="血浆游离浓度 Cu,plasma" value={inp.unboundPlasmaConc_nM} {...sliderDomains.cns_bbb_pet_ro.unboundPlasmaConc_nM} onChange={(v) => setInp((p) => ({ ...p, unboundPlasmaConc_nM: v }))} />
          <Slider label="脑组织真实分配比 Kp,uu,brain (P-gp外排)" value={inp.kpUuBrain} {...sliderDomains.cns_bbb_pet_ro.kpUuBrain} onChange={(v) => setInp((p) => ({ ...p, kpUuBrain: v }))} />
          <Slider label="脑脊液 CSF 替代比" value={inp.csfToPlasmaRatio} {...sliderDomains.cns_bbb_pet_ro.csfToPlasmaRatio} onChange={(v) => setInp((p) => ({ ...p, csfToPlasmaRatio: v }))} />
          <Slider label="脑内靶受体 Ki" value={inp.receptorKi_nM} {...sliderDomains.cns_bbb_pet_ro.receptorKi_nM} onChange={(v) => setInp((p) => ({ ...p, receptorKi_nM: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard label="模型脑内游离浓度" value={`${res.trueBrainUnbound_nM} nM`} tone="indigo" sub={`CSF 估计 ${res.csfSurrogate_nM} nM`} />
            <KpiCard label="模型脑受体占有率" value={`${res.truePetRoPct}%`} tone={res.inTherapeuticRoWindow ? 'emerald' : 'amber'} sub={res.inTherapeuticRoWindow ? '窗内 · 60–85%' : '窗外 · 目标 60–85%'} />
            <KpiCard label="朴素 CSF 预测 RO" value={`${res.naiveCsfRoPct}%`} tone="indigo" sub={inp.csfToPlasmaRatio === inp.kpUuBrain ? '与脑内模型相同' : inp.csfToPlasmaRatio > inp.kpUuBrain ? '高于脑内模型' : '低于脑内模型'} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">血浆游离浓度 vs 模型脑 RO（实线）vs CSF 估算 RO（虚线）</div>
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
                  <Line type="monotone" dataKey="trueBrainRoPct" name="模型脑组织 RO (%)" stroke="#0284c7" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="csfPredRoPct" name="脑脊液 CSF 替代预测 RO (%)" stroke="#e11d48" strokeDasharray="4 3" dot={false} />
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
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge({ blqFractionPct: 30, trueHalfLife_hr: 18, cachexiaClConfoundingStrength: 0.85 }));
  const res = useMemo(() => simulateBlqAndTvcBias(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <Slider label="终末相 BLQ 缺失比例" value={inp.blqFractionPct} {...sliderDomains.blq_m3_tvc_bias.blqFractionPct} onChange={(v) => setInp((p) => ({ ...p, blqFractionPct: v }))} />
          <Slider label="真实消除半衰期 t1/2" value={inp.trueHalfLife_hr} {...sliderDomains.blq_m3_tvc_bias.trueHalfLife_hr} onChange={(v) => setInp((p) => ({ ...p, trueHalfLife_hr: v }))} />
          <Slider label="恶病质-高清除率反向因果混杂强度" value={inp.cachexiaClConfoundingStrength} {...sliderDomains.blq_m3_tvc_bias.cachexiaClConfoundingStrength} onChange={(v) => setInp((p) => ({ ...p, cachexiaClConfoundingStrength: v }))} />
        </div>
        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard label="M1 丢弃 BLQ 误估 t1/2" value={`${res.m1DropHalfLife_hr} h`} tone="rose" sub={`高估偏差 +${res.m1BiasPct}%!`} />
            <KpiCard label="Beal M3 似然法 t1/2" value={`${res.m3LikelihoodHalfLife_hr} h`} tone="emerald" sub={`真值 ${inp.trueHalfLife_hr} h（公式演示，未拟合）`} />
            <KpiCard label="朴素 vs 校正 OS HR" value={`${res.naiveQ4VsQ1OsHr} → ${res.adjustedQ4VsQ1OsHr}`} tone="indigo" sub="校正值为教学设定" />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-xs font-semibold text-slate-700">免疫治疗暴露四分位中位 OS：未校正示意（红）vs 假设平台（绿）</div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.quartileChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="quartile" fontSize={10} />
                  <YAxis unit="m" fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="naiveOsMonths" name="未校正基线 CL（伪陡峭 E-R）" fill="#e11d48" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="adjustedOsMonths" name="校正后假设平台" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
