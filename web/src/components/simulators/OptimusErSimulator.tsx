import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { simulateOptimusTradeoff } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_OPT = {
  selectedDose_mg: 480,
  d50Abs_mg: 140,
  aucMax_ugHrMl: 95,
  ec50Eff_ugHrMl: 35,
  emaxOrrPct: 45,
  giToxSlopePer100mg: 0.22,
  tabletStrength_mg: 120,
};

export const OptimusErSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_OPT));
  const res = useMemo(() => simulateOptimusTradeoff(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          请从指标卡读取当前输入对应的结果。图中仅展示预设网格，当前输入可能落在两个刻度之间。
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_OPT))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            剂量优化与药动参数
          </h4>
          <Slider
            label="评估候选剂量 (QD)"
            value={inp.selectedDose_mg}
            min={60}
            max={960}
            step={20}
            unit="mg"
            onChange={(v) => setInp((p) => ({ ...p, selectedDose_mg: v }))}
          />
          <Slider
            label="吸收饱和半数剂量 D50,abs"
            value={inp.d50Abs_mg}
            min={60}
            max={400}
            step={20}
            unit="mg"
            onChange={(v) => setInp((p) => ({ ...p, d50Abs_mg: v }))}
          />
          <Slider
            label="疗效半数暴露 EC50,eff"
            value={inp.ec50Eff_ugHrMl}
            min={15}
            max={75}
            step={1}
            unit="µg·h/mL"
            onChange={(v) => setInp((p) => ({ ...p, ec50Eff_ugHrMl: v }))}
          />
          <Slider
            label="胃肠道局部剂量毒性斜率 β_GI"
            value={inp.giToxSlopePer100mg}
            min={0.05}
            max={0.4}
            step={0.01}
            unit="/100mg"
            onChange={(v) => setInp((p) => ({ ...p, giToxSlopePer100mg: v }))}
          />
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-3 text-xs text-indigo-900">
            <div className="font-semibold">
              本演示网格中 CUI 最高的输入为 {res.optimalDose_mg} mg
            </div>
            <p className="mt-1 text-[11px] text-indigo-800/80">
              按 {inp.tabletStrength_mg} mg/片向上取整为{' '}
              <strong>{res.selectedPoint.tabletsPerDay} 片</strong>，仅用于表示负担。模型按输入的 {inp.selectedDose_mg} mg 计算，AUC 达饱和上限的{' '}
              <strong>{Math.round((res.selectedPoint.auc_ugHrMl / inp.aucMax_ugHrMl) * 100)}%</strong>。
            </p>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label="稳态系统暴露 AUCss"
              value={`${res.selectedPoint.auc_ugHrMl} µg·h/mL`}
              tone="indigo"
              sub={`饱和上限 ${inp.aucMax_ugHrMl}`}
            />
            <KpiCard
              label="预测客观缓解率 ORR"
              value={`${res.selectedPoint.orrPct}%`}
              tone="emerald"
              sub={`最大可达 ${inp.emaxOrrPct}%`}
            />
            <KpiCard
              label="预测 Grade ≥3 AE"
              value={`${res.selectedPoint.grade3AePct}%`}
              tone={res.selectedPoint.grade3AePct > 35 ? 'rose' : 'amber'}
              sub="系统暴露 + 局部 GI 负荷"
            />
            <KpiCard
              label="每日服药负担"
              value={`${res.selectedPoint.tabletsPerDay} 片/天`}
              tone={res.selectedPoint.tabletsPerDay >= 6 ? 'rose' : 'slate'}
              sub={`临床效用指数 CUI: ${res.selectedPoint.utilityIndex}`}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              吸收饱和 AUC（柱状，右轴）vs ORR 疗效平台 & Grade ≥3 毒性曲线（左轴）
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={res.curve} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="dose_mg" unit="mg" fontSize={11} />
                  <YAxis yAxisId="left" domain={[0, 80]} unit="%" fontSize={11} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} fontSize={11} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine
                    yAxisId="left"
                    x={inp.selectedDose_mg}
                    stroke="#0c8ce9"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    label={{ value: `当前 ${inp.selectedDose_mg}mg`, position: 'top', fill: '#006ec7', fontSize: 10 }}
                  />
                  <Bar yAxisId="right" dataKey="auc_ugHrMl" name="AUCss (µg·h/mL)" fill="#cbd5e1" barSize={18} radius={[4, 4, 0, 0]} />
                  <Line yAxisId="left" type="monotone" dataKey="orrPct" name="ORR (%)" stroke="#059669" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line yAxisId="left" type="monotone" dataKey="grade3AePct" name="Grade ≥3 AE (%)" stroke="#e11d48" strokeWidth={2.5} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
