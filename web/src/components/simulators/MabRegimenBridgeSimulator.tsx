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
import { RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { simulateMabRegimenBridge } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_MAB = {
  refDose_mg: 200,
  refInterval_days: 21,
  testDose_mg: 400,
  testInterval_days: 42,
  bodyWeight_kg: 75,
  clRef_Lday: 0.22,
  v1Ref_L: 3.5,
  q_Lday: 0.8,
  v2Ref_L: 2.8,
};

export const MabRegimenBridgeSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_MAB));
  const res = useMemo(() => simulateMabRegimenBridge(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          24 周二房室 PopPK 稳态模拟：对比参考方案（200 mg Q3W）与桥接方案（400 mg Q6W）
        </span>
        <button
          onClick={() => setInp(DEFAULT_MAB)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            桥接方案与患者敏感性参数
          </h4>
          <Slider
            label="桥接方案剂量 (Q6W)"
            value={inp.testDose_mg}
            min={300}
            max={600}
            step={20}
            unit="mg"
            onChange={(v) => setInp((p) => ({ ...p, testDose_mg: v }))}
          />
          <Slider
            label="患者体重 (Body Weight)"
            value={inp.bodyWeight_kg}
            min={45}
            max={125}
            step={5}
            unit="kg"
            onChange={(v) => setInp((p) => ({ ...p, bodyWeight_kg: v }))}
          />
          <Slider
            label="典型清除率 CL (75 kg)"
            value={inp.clRef_Lday}
            min={0.14}
            max={0.40}
            step={0.02}
            unit="L/day"
            onChange={(v) => setInp((p) => ({ ...p, clRef_Lday: v }))}
          />

          <div
            className={`rounded-lg border p-3 text-xs ${
              res.passesExposureMatch
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {res.passesExposureMatch ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              )}
              {res.passesExposureMatch
                ? '满足暴露量匹配三护栏（支持 MIDD 桥接）'
                : '警戒：存在谷浓度偏低或 Cavg 偏离风险'}
            </div>
            <p className="mt-1 text-[11px] opacity-85">
              判定护栏：Cavg 比值 80–125%，Ctrough 比值 ≥75%（且高于 2 mg/kg Q3W 下限），Cmax 不超历史安全上限。
            </p>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard
              label="稳态 Cavg 比值 (Q6W/Q3W)"
              value={`${res.ratioCavgPct}%`}
              tone={res.ratioCavgPct >= 80 && res.ratioCavgPct <= 125 ? 'emerald' : 'rose'}
              sub={`${res.test.cavgSs_ugMl} vs ${res.ref.cavgSs_ugMl} µg/mL`}
            />
            <KpiCard
              label="稳态 Ctrough 比值"
              value={`${res.ratioCtroughPct}%`}
              tone={res.ratioCtroughPct >= 75 ? 'emerald' : 'amber'}
              sub={`${res.test.ctroughSs_ugMl} vs ${res.ref.ctroughSs_ugMl} µg/mL`}
            />
            <KpiCard
              label="稳态 Cmax 比值"
              value={`${res.ratioCmaxPct}%`}
              tone={res.ratioCmaxPct <= 220 ? 'indigo' : 'rose'}
              sub={`${res.test.cmaxSs_ugMl} vs ${res.ref.cmaxSs_ugMl} µg/mL`}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              168 天（24 周）二房室单抗血药浓度曲线（200 mg Q3W vs {inp.testDose_mg} mg Q6W）
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={11} />
                  <YAxis fontSize={11} label={{ value: '血清浓度 (µg/mL)', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                  <Tooltip formatter={(val: number, name: string) => [`${val} µg/mL`, name]} labelFormatter={(d) => `Day ${d}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="refConc_ugMl" name="参考 200 mg Q3W" stroke="#64748b" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="testConc_ugMl" name={`桥接 ${inp.testDose_mg} mg Q6W`} stroke="#006ec7" strokeWidth={2.4} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
