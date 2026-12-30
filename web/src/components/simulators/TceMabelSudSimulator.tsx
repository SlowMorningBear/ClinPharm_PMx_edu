import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import { useSliderLabel } from './useSliderLabel';
import {
  Area,
  AreaChart,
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
import { RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { simulateTceMabel, simulateTceStepUpDosing } from '@web/engine/pkpdEngine';

const DEFAULT_MABEL = {
  mabelConc_nM: 0.02,
  mw_kDa: 150,
  v1_L: 3.0,
  bioavailability: 1.0,
  noaelCyno_mgKg: 1.0,
  safetyFactor: 10,
  bodyWeight_kg: 60,
  kdTumor_nM: 0.5,
  kdCd3_nM: 20,
};

const DEFAULT_SUD = {
  targetDose_mg: 10,
  step1Dose_mg: 1,
  step2Dose_mg: 5,
  step2Day: 4,
  targetDay: 8,
  halfLife_days: 5,
};

export const TceMabelSudSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [tab, setTab] = useState<'mabel' | 'sud'>(() => preset.str('tab', 'mabel'));
  const [mabelIn, setMabelIn] = useState(() => preset.merge(DEFAULT_MABEL));
  const [sudIn, setSudIn] = useState(() => preset.merge(DEFAULT_SUD));

  const mabelRes = useMemo(() => simulateTceMabel(mabelIn), [mabelIn]);
  const sudRes = useMemo(() => simulateTceStepUpDosing(sudIn), [sudIn]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            onClick={() => setTab('mabel')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'mabel'
                ? 'bg-white text-pharma-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Part A: MABEL vs NOAEL & 三聚体钩状效应
          </button>
          <button
            onClick={() => setTab('sud')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'sud'
                ? 'bg-white text-pharma-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Part B: Step-Up Dosing (SUD) IL-6 削峰模拟
          </button>
        </div>
        <button
          onClick={() => {
            setTab(preset.str('tab', 'mabel'));
            setMabelIn(preset.merge(DEFAULT_MABEL));
            setSudIn(preset.merge(DEFAULT_SUD));
          }}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置参数
        </button>
      </div>

      {tab === 'mabel' ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              分子与转化参数调优
            </h4>
            <Slider
              label="体外 MABEL EC10 浓度 (nM)"
              value={mabelIn.mabelConc_nM}
              min={0.005}
              max={0.2}
              step={0.005}
              unit="nM"
              onChange={(v) => setMabelIn((p) => ({ ...p, mabelConc_nM: v }))}
            />
            <Slider
              label="分子量 MW (IgG≈150 / BiTE≈55)"
              value={mabelIn.mw_kDa}
              min={50}
              max={200}
              step={5}
              unit="kDa"
              onChange={(v) => setMabelIn((p) => ({ ...p, mw_kDa: v }))}
            />
            <Slider
              label="食蟹猴 GLP NOAEL"
              value={mabelIn.noaelCyno_mgKg}
              min={0.1}
              max={5.0}
              step={0.1}
              unit="mg/kg"
              onChange={(v) => setMabelIn((p) => ({ ...p, noaelCyno_mgKg: v }))}
            />
            <Slider
              label="肿瘤靶点结合 Kd (Tumor)"
              value={mabelIn.kdTumor_nM}
              min={0.1}
              max={10}
              step={0.1}
              unit="nM"
              onChange={(v) => setMabelIn((p) => ({ ...p, kdTumor_nM: v }))}
            />
            <Slider
              label="人 T 细胞 CD3 结合 Kd"
              value={mabelIn.kdCd3_nM}
              min={1}
              max={100}
              step={1}
              unit="nM"
              onChange={(v) => setMabelIn((p) => ({ ...p, kdCd3_nM: v }))}
            />
            <Slider
              label="生物利用度 F (IV=1.0, SC≈0.6)"
              value={mabelIn.bioavailability}
              min={0.4}
              max={1.0}
              step={0.05}
              unit=""
              onChange={(v) => setMabelIn((p) => ({ ...p, bioavailability: v }))}
            />
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KpiCard
                label="MABEL FIH 起始剂量"
                value={`${mabelRes.mabelDose_ug} µg`}
                tone="emerald"
                sub="FDA 推荐安全锚点"
              />
              <KpiCard
                label="食蟹猴 NOAEL MRSD"
                value={`${mabelRes.noaelMrsd_ug.toLocaleString()} µg`}
                tone="rose"
                sub={`HED ${mabelRes.hed_mgKg} mg/kg ÷ SF`}
              />
              <KpiCard
                label="NOAEL / MABEL 差距"
                value={`${mabelRes.noaelToMabelRatio}×`}
                tone={mabelRes.noaelToMabelRatio > 20 ? 'amber' : 'slate'}
                sub="盲套毒理极易触发 Hold"
              />
              <KpiCard
                label="三聚体峰值浓度"
                value={`${mabelRes.optimalTrimerConc_nM} nM`}
                tone="indigo"
                sub="√(Kd_Tumor × Kd_CD3)"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  靶点占领（RO%）与双抗免疫突触三聚体钟形曲线（横轴 log10[nM]）
                </span>
                <span className="text-[11px] text-slate-400">Hook Effect 直观演示</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mabelRes.bindingCurve} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="logConc"
                      tickFormatter={(v) => `10^${v}`}
                      fontSize={11}
                      label={{ value: 'log10 血浆浓度 (nM)', position: 'insideBottom', offset: -2, fontSize: 11 }}
                    />
                    <YAxis domain={[0, 100]} unit="%" fontSize={11} />
                    <Tooltip
                      formatter={(val: number, name: string) => [`${val}%`, name]}
                      labelFormatter={(v) => `浓度 ≈ ${Math.pow(10, Number(v)).toPrecision(3)} nM`}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine
                      x={Number(Math.log10(mabelIn.mabelConc_nM).toFixed(2))}
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      label={{ value: 'MABEL', position: 'top', fill: '#059669', fontSize: 10 }}
                    />
                    <Line type="monotone" dataKey="roTumorPct" name="Tumor Ag RO (%)" stroke="#0ea5e9" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="roCd3Pct" name="CD3 RO (%)" stroke="#6366f1" strokeWidth={2} dot={false} />
                    <Line
                      type="monotone"
                      dataKey="trimerIndexPct"
                      name="免疫突触 Trimer (% 峰值)"
                      stroke="#e11d48"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Cycle 1 阶梯给药（SUD）调度器
            </h4>
            <Slider
              label="目标维持剂量 (Target Dose)"
              value={sudIn.targetDose_mg}
              min={5}
              max={30}
              step={1}
              unit="mg"
              onChange={(v) => setSudIn((p) => ({ ...p, targetDose_mg: v }))}
            />
            <Slider
              label="Day 1 首步脱敏剂量 (Step 1)"
              value={sudIn.step1Dose_mg}
              min={0.2}
              max={5}
              step={0.2}
              unit="mg"
              onChange={(v) => setSudIn((p) => ({ ...p, step1Dose_mg: v }))}
            />
            <Slider
              label="第二步过渡剂量 (Step 2)"
              value={sudIn.step2Dose_mg}
              min={1}
              max={15}
              step={0.5}
              unit="mg"
              onChange={(v) => setSudIn((p) => ({ ...p, step2Dose_mg: v }))}
            />
            <Slider
              label="Step 2 给药日 (Day)"
              value={sudIn.step2Day}
              min={2}
              max={7}
              step={1}
              unit="d"
              onChange={(v) =>
                setSudIn((p) => ({ ...p, step2Day: v, targetDay: Math.max(p.targetDay, v + 2) }))
              }
            />
            <Slider
              label="首次全剂量日 (Target Day)"
              value={sudIn.targetDay}
              min={sudIn.step2Day + 2}
              max={14}
              step={1}
              unit="d"
              onChange={(v) => setSudIn((p) => ({ ...p, targetDay: v }))}
            />
            <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-600">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                {sudRes.peakReductionPct >= 40 ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                )}
                IL-6 峰值削峰效果：{sudRes.peakReductionPct}%
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                调小 Step 1 起始剂量并拉出 3–4 天免疫脱敏窗口，可大幅削平首次达到目标剂量时的细胞因子风暴峰值。
              </p>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="grid grid-cols-3 gap-3">
              <KpiCard
                label="直接全剂量 IL-6 峰值"
                value={`${sudRes.peakIl6Direct_pgMl} pg/mL`}
                tone="rose"
                sub="高发 Grade ≥3 CRS 风险"
              />
              <KpiCard
                label="Step-Up 后 IL-6 峰值"
                value={`${sudRes.peakIl6Sud_pgMl} pg/mL`}
                tone="emerald"
                sub={`峰值降低 ${sudRes.peakReductionPct}%`}
              />
              <KpiCard
                label="Day 21 稳态血药浓度"
                value={`${sudRes.day21ConcSud_nM} nM`}
                tone="indigo"
                sub={`对照组 ${sudRes.day21ConcDirect_nM} nM`}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 text-xs font-semibold text-slate-700">
                Cycle 1 血浆 IL-6 细胞因子风暴动态对比（直接全剂量 vs Step-Up Dosing）
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sudRes.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" unit="d" fontSize={11} />
                    <YAxis fontSize={11} label={{ value: 'IL-6 (pg/mL)', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                    <Tooltip formatter={(val: number, name: string) => [`${val} pg/mL`, name]} labelFormatter={(d) => `Day ${d}`} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine y={500} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: '高 CRS 警戒线', fill: '#d97706', fontSize: 10 }} />
                    <Area
                      type="monotone"
                      dataKey="il6Direct_pgMl"
                      name="直接全剂量 (Direct Target)"
                      stroke="#e11d48"
                      fill="#fda4af"
                      fillOpacity={0.35}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="il6Sud_pgMl"
                      name="Step-Up 阶梯给药 (SUD)"
                      stroke="#059669"
                      fill="#6ee7b7"
                      fillOpacity={0.4}
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, unit, onChange }) => {
  const range = useSliderLabel(label, value, unit);
  return (
    <label htmlFor={range.id} className="block">
      <span className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span aria-hidden="true" className="font-mono font-semibold text-pharma-700">
          {value} {unit}
        </span>
      </span>
      <input
        {...range}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-pharma-600"
      />
    </label>
  );
};

export const KpiCard: React.FC<{
  label: string;
  value: string;
  sub?: string;
  tone?: 'emerald' | 'rose' | 'amber' | 'indigo' | 'slate';
}> = ({ label, value, sub, tone = 'slate' }) => {
  const colors = {
    emerald: 'border-emerald-200 bg-emerald-50/60 text-emerald-800',
    rose: 'border-rose-200 bg-rose-50/60 text-rose-800',
    amber: 'border-amber-200 bg-amber-50/70 text-amber-800',
    indigo: 'border-indigo-200 bg-indigo-50/60 text-indigo-800',
    slate: 'border-slate-200 bg-white text-slate-800',
  }[tone];

  return (
    <div className={`rounded-xl border p-3 ${colors}`}>
      <div className="text-[11px] font-medium opacity-80">{label}</div>
      <div className="mt-0.5 font-mono text-base font-bold tracking-tight">{value}</div>
      {sub && <div className="mt-0.5 text-[10px] opacity-75">{sub}</div>}
    </div>
  );
};
