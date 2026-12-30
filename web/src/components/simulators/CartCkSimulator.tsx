import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { simulateCartCellularKinetics } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_CART = {
  infusedDose_millions: 100,
  baselineTumorBurden: 1.2,
  lymphodepletionAdequate: true,
  tocilizumabGiven: false,
};

export const CartCkSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_CART));
  const res = useMemo(() => simulateCartCellularKinetics(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          90 天 CAR-T 活细胞动力学：观察效应细胞爆发扩增 → 收缩 → 记忆细胞持久期
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_CART))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            宿主生物环境与干预开关
          </h4>
          <Slider
            label="输注 CAR+ T 细胞剂量"
            value={inp.infusedDose_millions}
            {...sliderDomains.cart_cellular_kinetics.infusedDose_millions}
            onChange={(v) => setInp((p) => ({ ...p, infusedDose_millions: v }))}
          />
          <Slider
            label="基线肿瘤抗原负荷 (相对倍率)"
            value={inp.baselineTumorBurden}
            {...sliderDomains.cart_cellular_kinetics.baselineTumorBurden}
            onChange={(v) => setInp((p) => ({ ...p, baselineTumorBurden: v }))}
          />
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={inp.lymphodepletionAdequate}
              onChange={(e) => setInp((p) => ({ ...p, lymphodepletionAdequate: e.target.checked }))}
              className="h-4 w-4 rounded accent-pharma-600"
            />
            充分 Flu/Cy 清淋预处理 (Lymphodepletion)
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={inp.tocilizumabGiven}
              onChange={(e) => setInp((p) => ({ ...p, tocilizumabGiven: e.target.checked }))}
              className="h-4 w-4 rounded accent-emerald-600"
            />
            及时使用托珠单抗（Tocilizumab）控制 CRS
          </label>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label="扩增峰 Cmax" value={res.cmax_copiesUg.toLocaleString()} tone="indigo" sub={`copies/µg (Tmax D${res.tmax_days})`} />
            <KpiCard label="首月暴露 AUC0-28d" value={res.auc0to28d_copiesDayUg.toLocaleString()} tone="slate" sub={`copies·d/µg，D90 为 ${res.day90Persistence_copiesUg} copies/µg`} />
            <KpiCard label="模型 CR 缓解概率" value={`${res.crProbabilityPct}%`} tone="emerald" sub="模型假设只改变 CRS 风险" />
            <KpiCard
              label="模型重度 CRS 风险"
              value={`${res.severeCrsRiskPct}%`}
              tone={res.severeCrsRiskPct > 35 ? 'rose' : res.severeCrsRiskPct > 20 ? 'amber' : 'emerald'}
              sub="高肿瘤负荷强驱动"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              外周血 CAR-T 转基因拷贝数（copies/µg genomic DNA）：效应扩增 vs 记忆持久
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip labelFormatter={(d) => `Day ${d}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="effector_copiesUg" stackId="1" name="效应型 CAR-T" stroke="#006ec7" fill="#7cc6fc" fillOpacity={0.6} />
                  <Area type="monotone" dataKey="memory_copiesUg" stackId="1" name="记忆持久型 CAR-T" stroke="#059669" fill="#6ee7b7" fillOpacity={0.8} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
