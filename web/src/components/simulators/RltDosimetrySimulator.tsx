import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { simulateRltDosimetry } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_RLT = {
  activityPerCycle_GBq: 7.4,
  cycles: 6,
  tHalfPhys_hr: 159.5,
  tHalfBiolNormal_hr: 42,
  clcr_mLMin: 100,
  renalFraction: 0.8,
};

export const RltDosimetrySimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_RLT));
  const res = useMemo(() => simulateRltDosimetry(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          校准至 Pluvicto VISION 子研究（正常肾功能：肾脏 0.43 Gy/GBq ≈ 19 Gy / 6周期）
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_RLT))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            核素活度、周期与肾功能参数
          </h4>
          <Slider
            label="患者肌酐清除率 CLcr"
            value={inp.clcr_mLMin}
            min={20}
            max={120}
            step={5}
            unit="mL/min"
            onChange={(v) => setInp((p) => ({ ...p, clcr_mLMin: v }))}
          />
          <Slider
            label="单周期给药活度 (Activity)"
            value={inp.activityPerCycle_GBq}
            min={3.7}
            max={9.2}
            step={0.1}
            unit="GBq"
            onChange={(v) => setInp((p) => ({ ...p, activityPerCycle_GBq: v }))}
          />
          <Slider
            label="累计给药周期数 (Cycles)"
            value={inp.cycles}
            min={2}
            max={8}
            step={1}
            unit="周期"
            onChange={(v) => setInp((p) => ({ ...p, cycles: v }))}
          />
          <Slider
            label="正常肾生物清除半衰期"
            value={inp.tHalfBiolNormal_hr}
            min={18}
            max={84}
            step={2}
            unit="hr"
            onChange={(v) => setInp((p) => ({ ...p, tHalfBiolNormal_hr: v }))}
          />

          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              onClick={() => setInp({ ...DEFAULT_RLT, clcr_mLMin: 100 })}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
            >
              正常肾功能 (100)
            </button>
            <button
              onClick={() => setInp({ ...DEFAULT_RLT, clcr_mLMin: 45 })}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 hover:bg-amber-50"
            >
              中度肾损 (45)
            </button>
            <button
              onClick={() => setInp({ ...DEFAULT_RLT, clcr_mLMin: 25 })}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50"
            >
              重度肾损 (25)
            </button>
          </div>

          <div
            className={`rounded-lg border p-2.5 text-xs ${
              res.exceedsEbrtKidneyLimit
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {res.exceedsEbrtKidneyLimit ? (
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              )}
              {res.exceedsEbrtKidneyLimit
                ? `肾脏累计 ${res.kidneyTotalDose_Gy} Gy 越过 EBRT 23 Gy 参考线`
                : `肾脏累计 ${res.kidneyTotalDose_Gy} Gy 低于 EBRT 23 Gy 参考线`}
            </div>
            <p className="mt-1 text-[11px] opacity-85">
              FDA 2025 RPT 草案提示：低剂量率 RPT 耐受虽常高于 EBRT 23 Gy，但肾损下必须监测 eGFR 并在必要时减量 20% 或控周期。
            </p>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label="有效半衰期 T1/2,eff"
              value={`${res.tHalfEff_hr} hr`}
              tone="indigo"
              sub={`生物 ${res.tHalfBiolPatient_hr}h | 物理 ${inp.tHalfPhys_hr}h`}
            />
            <KpiCard
              label="肾脏累计吸收剂量"
              value={`${res.kidneyTotalDose_Gy} Gy`}
              tone={res.kidneyTotalDose_Gy > 28 ? 'rose' : res.exceedsEbrtKidneyLimit ? 'amber' : 'emerald'}
              sub={`单周期 ${res.kidneyDosePerCycle_Gy} Gy`}
            />
            <KpiCard
              label="红骨髓累计剂量"
              value={`${res.redMarrowTotalDose_Gy} Gy`}
              tone={res.exceedsMarrowLimit ? 'rose' : 'emerald'}
              sub="传统参考限值 ~2.0 Gy"
            />
            <KpiCard
              label="唾液腺累计剂量"
              value={`${res.salivaryTotalDose_Gy} Gy`}
              tone="slate"
              sub="口干症 (Xerostomia) 来源"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              肾脏残余放射性活度时间曲线（物理衰变 vs 正常有效清除 vs 当前患者有效清除）
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.timeActivityCurve} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="hour" unit="h" fontSize={11} />
                  <YAxis domain={[0, 100]} unit="%" fontSize={11} />
                  <Tooltip formatter={(val: number, name: string) => [`${val}%`, name]} labelFormatter={(h) => `${h} hours post-dose`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="physicalOnlyPct" name="纯物理衰变 (Lu-177 159.5h)" stroke="#94a3b8" strokeDasharray="5 5" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="effectiveNormalPct" name="正常肾功能有效残余 (CLcr 100)" stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="effectivePatientPct" name={`当前患者有效残余 (CLcr ${inp.clcr_mLMin})`} stroke="#e11d48" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
