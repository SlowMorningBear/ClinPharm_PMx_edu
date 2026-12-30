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
import { evaluateOrganImpairmentLabeling } from '@web/engine/pkpdEngine';
import { Slider } from './TceMabelSudSimulator';

const DEFAULT_ORG = {
  standardDose_mg: 200,
  feRenal: 0.2,
  fuNormal: 0.05,
  fuImpaired: 0.08,
  safetyCeilingMultiplier: 2.0,
  efficacyFloorMultiplier: 0.65,
};

export const OrganImpairmentSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_ORG));
  const res = useMemo(() => evaluateOrganImpairmentLabeling(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          高蛋白结合药物肝/肾功能不全：对比 Total AUC Ratio vs Unbound AUCu Ratio 及自动生成 USPI 剂量建议
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_ORG))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            清除路径、蛋白结合与安全窗参数
          </h4>
          <Slider
            label="肾脏原形排泄占比 fe,renal"
            value={inp.feRenal}
            min={0.05}
            max={0.9}
            step={0.01}
            unit=""
            onChange={(v) => setInp((p) => ({ ...p, feRenal: v }))}
          />
          <Slider
            label="正常血浆游离分数 fu,normal"
            value={inp.fuNormal}
            min={0.02}
            max={0.2}
            step={0.01}
            unit=""
            onChange={(v) => setInp((p) => ({ ...p, fuNormal: v }))}
          />
          <Slider
            label="重度肝/肾损游离分数 fu,impaired"
            value={inp.fuImpaired}
            min={0.02}
            max={0.25}
            step={0.01}
            unit=""
            onChange={(v) => setInp((p) => ({ ...p, fuImpaired: v }))}
          />
          <Slider
            label="游离暴露安全上限 (vs 正常)"
            value={inp.safetyCeilingMultiplier}
            min={1.4}
            max={3.0}
            step={0.1}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, safetyCeilingMultiplier: v }))}
          />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              各特殊人群总暴露倍数 vs 游离暴露倍数（红虚线 = 安全上限 {inp.safetyCeilingMultiplier}×）
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.rows} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="group" tick={{ fontSize: 10 }} interval={0} />
                  <YAxis fontSize={11} unit="×" />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine y={inp.safetyCeilingMultiplier} stroke="#e11d48" strokeDasharray="4 4" label={{ value: '安全红线', fill: '#be123c', fontSize: 10 }} />
                  <Bar dataKey="totalAucRatio" name="Total AUC Ratio" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="unboundAucRatio" name="Unbound AUCu Ratio" fill="#006ec7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                <tr>
                  <th className="px-3 py-2">人群分组</th>
                  <th className="px-3 py-2">Total Ratio</th>
                  <th className="px-3 py-2">Unbound Ratio</th>
                  <th className="px-3 py-2">推荐剂量 / USPI 行动</th>
                  <th className="px-3 py-2">调量后 AUCu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {res.rows.map((r) => (
                  <tr key={r.group}>
                    <td className="px-3 py-2 font-medium text-slate-900">{r.group}</td>
                    <td className="px-3 py-2 font-mono text-slate-600">{r.totalAucRatio}×</td>
                    <td className="px-3 py-2 font-mono font-bold text-pharma-700">{r.unboundAucRatio}×</td>
                    <td className="px-3 py-2">
                      {r.uspiAction === 'NO_CHANGE' && (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          维持 {r.recommendedDose_mg} mg QD
                        </span>
                      )}
                      {r.uspiAction === 'DOSE_REDUCE' && (
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          减量至 {r.recommendedDose_mg} mg QD
                        </span>
                      )}
                      {r.uspiAction === 'AVOID_OR_CONTRAINDICATE' && (
                        <span className="rounded bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          Avoid Use (避免使用)
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700">
                      {r.recommendedDose_mg > 0 ? `${r.adjustedUnboundRatio}×` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
