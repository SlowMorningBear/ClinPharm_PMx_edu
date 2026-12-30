import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { simulateAlphaTatRecoil } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_ALPHA = {
  activityPerCycle_MBq: 8,
  cycles: 4,
  recoilKidneyRedistPct: 35,
  rbeFactor: 5,
};

export const AlphaTatRecoilSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_ALPHA));
  const res = useMemo(() => simulateAlphaTatRecoil(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          Ac-225 靶向 α 核药剂量学模拟器：高 LET RBE=5 生物等效剂量与反冲子体（Fr-221 / Bi-213）肾脏重分布风险
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_ALPHA))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Ac-225 活度、RBE 与反冲子体参数
          </h4>
          <Slider
            label="单周期给药活度 (8 MBq ≈ 100 kBq/kg)"
            value={inp.activityPerCycle_MBq}
            min={3}
            max={12}
            step={0.5}
            unit="MBq"
            onChange={(v) => setInp((p) => ({ ...p, activityPerCycle_MBq: v }))}
          />
          <Slider
            label="总给药周期数 (Q8W)"
            value={inp.cycles}
            min={2}
            max={6}
            step={1}
            unit="周期"
            onChange={(v) => setInp((p) => ({ ...p, cycles: v }))}
          />
          <Slider
            label="反冲子体 (Bi-213) 肾皮质重分布比例"
            value={inp.recoilKidneyRedistPct}
            min={0}
            max={60}
            step={5}
            unit="%"
            onChange={(v) => setInp((p) => ({ ...p, recoilKidneyRedistPct: v }))}
          />
          <Slider
            label="高 LET α 射线相对生物学效应 (RBE)"
            value={inp.rbeFactor}
            min={1}
            max={5}
            step={1}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, rbeFactor: v }))}
          />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label="肾脏等效剂量 (Sv_RBE)"
              value={`${res.kidneyRbeDose_SvEq} Sv`}
              tone={res.lateNephropathyAlert ? 'rose' : 'emerald'}
              sub={`物理剂量 ${res.kidneyPhysicalDose_Gy} Gy (红线 23 Sv)`}
            />
            <KpiCard
              label="唾液腺等效剂量"
              value={`${res.salivaryRbeDose_SvEq} Sv`}
              tone={res.severeXerostomiaRiskPct > 55 ? 'rose' : 'amber'}
              sub={`重度口干风险 ${res.severeXerostomiaRiskPct}%`}
            />
            <KpiCard
              label="肿瘤病灶等效剂量"
              value={`${res.tumorRbeDose_SvEq} Sv`}
              tone="indigo"
              sub="高 LET 双链 DNA 杀伤"
            />
            <KpiCard
              label="迟发肾病预警"
              value={res.lateNephropathyAlert ? 'EXCEEDS 23 Sv!' : 'Within Margin'}
              tone={res.lateNephropathyAlert ? 'rose' : 'emerald'}
              sub="需 6–24 个月肾功能随访"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              各靶器官 RBE 加权累积剂量拆解：母核保留 vs 反冲游离子体贡献（Sv_RBE）
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.organComparison} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="organ" fontSize={11} />
                  <YAxis unit=" Sv" fontSize={11} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine
                    y={23}
                    stroke="#dc2626"
                    strokeDasharray="4 4"
                    label={{ value: '肾脏安全警戒线 23 Sv_RBE5', position: 'insideTopRight', fontSize: 10, fill: '#dc2626' }}
                  />
                  <Bar dataKey="parentDose_SvEq" stackId="a" name="母核结合态贡献 (Sv_RBE)" fill="#0284c7" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="recoilDaughterDose_SvEq" stackId="a" name="反冲游离子体贡献 (Sv_RBE)" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
