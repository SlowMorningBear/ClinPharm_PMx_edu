import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { evaluateScRhuph20Bridge } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_SC = {
  scDose_mg: 1200,
  scBioavailability: 0.72,
  ivRefDose_mg: 480,
  sampleSizePerArm: 200,
  pkCvPct: 40,
};

export const ScRhuph20Simulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_SC));
  const res = useMemo(() => evaluateScRhuph20Bridge(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          肿瘤单抗 rHuPH20 大体积皮下桥接（CheckMate-67T / IMscin001 模式）：验证双主要 PK 非劣效（90% CI 下限 ≥ 0.80）
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_SC))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            SC 固定剂量、生物利用度与桥接试验样本量
          </h4>
          <Slider
            label="SC rHuPH20 固定剂量 (Q4W)"
            value={inp.scDose_mg}
            {...sliderDomains.sc_rhuph20_ni_bridge.scDose_mg}
            onChange={(v) => setInp((p) => ({ ...p, scDose_mg: v }))}
          />
          <Slider
            label="皮下绝对生物利用度 (F_sc)"
            value={inp.scBioavailability}
            {...sliderDomains.sc_rhuph20_ni_bridge.scBioavailability}
            onChange={(v) => setInp((p) => ({ ...p, scBioavailability: v }))}
          />
          <Slider
            label="IV 参比等效 4 周剂量"
            value={inp.ivRefDose_mg}
            {...sliderDomains.sc_rhuph20_ni_bridge.ivRefDose_mg}
            onChange={(v) => setInp((p) => ({ ...p, ivRefDose_mg: v }))}
          />
          <Slider
            label="每组随机样本量 (N / arm)"
            value={inp.sampleSizePerArm}
            {...sliderDomains.sc_rhuph20_ni_bridge.sampleSizePerArm}
            onChange={(v) => setInp((p) => ({ ...p, sampleSizePerArm: v }))}
          />
          <Slider
            label="群体暴露变异度 (CV%)"
            value={inp.pkCvPct}
            {...sliderDomains.sc_rhuph20_ni_bridge.pkCvPct}
            onChange={(v) => setInp((p) => ({ ...p, pkCvPct: v }))}
          />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label="Cavg,d28 GMR"
              value={`${res.cavgGmr}`}
              tone={res.cavgLower90 >= 0.8 ? 'emerald' : 'rose'}
              sub={`90% CI 下限 = ${res.cavgLower90}`}
            />
            <KpiCard
              label="Ctrough,ss GMR"
              value={`${res.ctroughGmr}`}
              tone={res.ctroughLower90 >= 0.8 ? 'emerald' : 'rose'}
              sub={`90% CI 下限 = ${res.ctroughLower90}`}
            />
            <KpiCard
              label="本例非劣效界值"
              value={res.passesCoPrimaryNi ? 'PASS (双达标)' : 'FAIL (<0.80)'}
              tone={res.passesCoPrimaryNi ? 'emerald' : 'rose'}
              sub="Cavg & Ctrough 下限均 ≥0.80"
            />
            <KpiCard
              label="单抗皮下优势"
              value="3–5 min SC"
              tone="indigo"
              sub="替代 30–60 min 静脉输注"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              SC / IV 几何均值比与 90% 置信区间下限（本例界值 0.80）
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.metrics} layout="vertical" margin={{ top: 22, right: 12, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 2.5]} fontSize={11} />
                  <YAxis type="category" dataKey="endpoint" width={76} fontSize={11}
                    tickFormatter={value => String(value).split(' ')[0]} />
                  <Tooltip contentStyle={{ fontSize: 12, padding: 6, maxWidth: 144, whiteSpace: 'normal',
                    backgroundColor: 'var(--md-surface-card)', color: 'var(--md-on-surface)' }}
                    itemStyle={{ color: 'var(--md-on-surface)' }} />
                  <ReferenceLine
                    x={0.8}
                    stroke="#dc2626"
                    strokeDasharray="4 4"
                    label={{ value: '界值 0.80', position: 'top', fontSize: 10, fill: '#dc2626' }}
                  />
                  <ReferenceLine x={1.0} stroke="#64748b" strokeDasharray="3 3" />
                  <Bar dataKey="lower90" name="90% CI 下限" barSize={18} radius={[0, 4, 4, 0]}>
                    {res.metrics.map((m, idx) => (
                      <Cell key={idx} fill={m.lower90 >= 0.8 ? '#059669' : '#e11d48'} />
                    ))}
                  </Bar>
                  <Bar dataKey="gmr" name="点估计 GMR" barSize={18} fill="#0284c7" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
