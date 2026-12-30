import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { simulatePediatricWeightTiers } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_PED = {
  tier1Dose_mg: 300,
  tier2Dose_mg: 200,
  tier3Dose_mg: 300,
  allometricExponent: 0.75,
};

export const PediatricBridgeSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_PED));
  const res = useMemo(() => simulatePediatricWeightTiers(inp), [inp]);
  const p5 = res.points[0]?.adultP5_ugMl ?? 54;
  const p95 = res.points[0]?.adultP95_ugMl ?? 171;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          ICH E11A 儿科暴露量匹配：绿色阴影带为成人 300 mg Q2W 的 5th–95th 稳态暴露目标窗
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_PED))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            体重分段固定预充笔方案
          </h4>
          <Slider
            label="Tier 1 (15–<30 kg) Q4W 剂量"
            value={inp.tier1Dose_mg}
            min={100}
            max={600}
            step={50}
            unit="mg"
            onChange={(v) => setInp((p) => ({ ...p, tier1Dose_mg: v }))}
          />
          <Slider
            label="Tier 2 (30–<60 kg) Q2W 剂量"
            value={inp.tier2Dose_mg}
            min={100}
            max={400}
            step={50}
            unit="mg"
            onChange={(v) => setInp((p) => ({ ...p, tier2Dose_mg: v }))}
          />
          <Slider
            label="Tier 3 (≥60 kg) Q2W 剂量"
            value={inp.tier3Dose_mg}
            min={200}
            max={400}
            step={50}
            unit="mg"
            onChange={(v) => setInp((p) => ({ ...p, tier3Dose_mg: v }))}
          />
          <Slider
            label="清除率异速缩放指数 θ_allom"
            value={inp.allometricExponent}
            min={0.5}
            max={1.0}
            step={0.05}
            unit=""
            onChange={(v) => setInp((p) => ({ ...p, allometricExponent: v }))}
          />
          <div
            className={`rounded-lg border p-2.5 text-xs ${
              res.pediatricMatchRatePct === 100
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {res.pediatricMatchRatePct === 100 ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              )}
              全区间体重匹配达标率：{res.pediatricMatchRatePct}%
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard label="成人参考中位 Cavg" value={`${res.adultRefCavg_ugMl} µg/mL`} tone="indigo" sub="75 kg · 300 mg Q2W" />
            <KpiCard label="成人 5th–95th 窗口" value={`${p5} – ${p95} µg/mL`} tone="slate" sub="儿科外推暴露护栏" />
            <KpiCard
              label="体重点匹配率"
              value={`${res.pediatricMatchRatePct}%`}
              tone={res.pediatricMatchRatePct === 100 ? 'emerald' : 'rose'}
              sub="红柱表示越过边界"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              15 kg 至 90 kg 各体重点稳态 Cavg (µg/mL) vs 成人参考窗
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.points} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="weight_kg" unit="kg" fontSize={11} />
                  <YAxis domain={[0, 260]} fontSize={11} />
                  <Tooltip
                    formatter={(val: number) => [`${val} µg/mL`, 'Cavg,ss']}
                    labelFormatter={(wt) => `体重 ${wt} kg`}
                  />
                  <ReferenceArea y1={p5} y2={p95} fill="#dcfce7" fillOpacity={0.55} />
                  <ReferenceLine y={res.adultRefCavg_ugMl} stroke="#059669" strokeDasharray="4 4" label={{ value: '成人中位', fill: '#047857', fontSize: 10 }} />
                  <Bar dataKey="cavgSs_ugMl" radius={[4, 4, 0, 0]} barSize={22}>
                    {res.points.map((pt) => (
                      <Cell key={pt.weight_kg} fill={pt.withinAdultBand ? '#006ec7' : '#e11d48'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
