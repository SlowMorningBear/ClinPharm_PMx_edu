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

const schedule = (days: number) => days % 7 === 0 ? `Q${days / 7}W` : `Q${days}D`;

export const MabRegimenBridgeSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_MAB));
  const res = useMemo(() => simulateMabRegimenBridge(inp), [inp]);
  const refInterval = schedule(inp.refInterval_days);
  const testInterval = schedule(inp.testInterval_days);
  const refLabel = `参考 ${inp.refDose_mg} mg ${refInterval}`;
  const testLabel = `桥接 ${inp.testDose_mg} mg ${testInterval}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          二房室 PopPK 模拟 · {refLabel} 与 {testLabel}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_MAB))}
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
            label={`桥接方案剂量 (${testInterval})`}
            value={inp.testDose_mg}
            min={100}
            max={800}
            step={20}
            unit="mg"
            onChange={(v) => setInp((p) => ({ ...p, testDose_mg: v }))}
          />
          <Slider
            label="患者体重 (Body Weight)"
            value={inp.bodyWeight_kg}
            min={40}
            max={125}
            step={5}
            unit="kg"
            onChange={(v) => setInp((p) => ({ ...p, bodyWeight_kg: v }))}
          />
          <Slider
            label="典型清除率 CL (75 kg)"
            value={inp.clRef_Lday}
            min={0.06}
            max={0.40}
            step={0.01}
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
                ? '三项比值均在本练习的范围内'
                : '至少一项比值超出本练习的范围'}
            </div>
            <p className="mt-1 text-[11px] opacity-85">
              桥接与参考的 Cavg 比值须在 80–125%，Ctrough 比值 ≥75%，Cmax 比值 ≤220%。按未舍入值判断，阈值仅用于本练习。
            </p>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <p className="text-xs text-slate-600">
            下列比值按理论周期稳态计算。模型按各自给药间隔解析叠加历次剂量，周期均值 Cavg = 剂量 / (CL × 间隔)。
          </p>
          <div className="grid grid-cols-3 gap-3">
            <KpiCard
              label={`稳态 Cavg 比值 (${testInterval}/${refInterval})`}
              value={`${res.ratioCavgPct}%`}
              tone={res.matches.cavg ? 'emerald' : 'rose'}
              sub={`${res.test.cavgSs_ugMl} vs ${res.ref.cavgSs_ugMl} µg/mL`}
            />
            <KpiCard
              label="稳态 Ctrough 比值"
              value={`${res.ratioCtroughPct}%`}
              tone={res.matches.ctrough ? 'emerald' : 'amber'}
              sub={`${res.test.ctroughSs_ugMl} vs ${res.ref.ctroughSs_ugMl} µg/mL`}
            />
            <KpiCard
              label="稳态 Cmax 比值"
              value={`${res.ratioCmaxPct}%`}
              tone={res.matches.cmax ? 'indigo' : 'rose'}
              sub={`${res.test.cmaxSs_ugMl} vs ${res.ref.cmaxSs_ugMl} µg/mL`}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              前 168 天（24 周）的浓度曲线 · {refLabel} 与 {testLabel}
            </div>
            <p className="mb-2 text-xs text-slate-600">从首次给药开始逐日取样，第 168 天不再加入新剂量。曲线末段可能尚未达到周期稳态。</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={11} />
                  <YAxis fontSize={11} label={{ value: '血清浓度 (µg/mL)', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                  <Tooltip formatter={(val: number, name: string) => [`${val} µg/mL`, name]} labelFormatter={(d) => `Day ${d}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="refConc_ugMl" name={refLabel} stroke="#64748b" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="testConc_ugMl" name={testLabel} stroke="#006ec7" strokeWidth={2.4} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
