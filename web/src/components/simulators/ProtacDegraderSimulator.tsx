import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { simulateProtacDegrader } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_PROTAC = {
  dose_mg: 200,
  foodMultiplier: 1.5,
  targetResynthHalfLife_hr: 48,
  kdTarget_nM: 10,
  kdE3_nM: 250,
  cooperativityAlpha: 8,
};

export const ProtacDegraderSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_PROTAC));
  const res = useMemo(() => simulateProtacDegrader(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          7 天 QD 催化降解 PK/PD 耦合模型：探索高剂量钩状效应（Hook Effect）与慢靶蛋白再合成（T1/2,syn）
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_PROTAC))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            PROTAC 剂量、食物与三元热力学参数
          </h4>
          <Slider
            label="口服 QD 剂量"
            value={inp.dose_mg}
            {...sliderDomains.protac_degrader_pkpd.dose_mg}
            onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))}
          />
          <Slider
            label="食物增溶暴露倍数 (空腹 1.0× / 随餐 1.8×)"
            value={inp.foodMultiplier}
            {...sliderDomains.protac_degrader_pkpd.foodMultiplier}
            onChange={(v) => setInp((p) => ({ ...p, foodMultiplier: v }))}
          />
          <Slider
            label="靶蛋白内源再合成半衰期 T1/2,syn"
            value={inp.targetResynthHalfLife_hr}
            {...sliderDomains.protac_degrader_pkpd.targetResynthHalfLife_hr}
            onChange={(v) => setInp((p) => ({ ...p, targetResynthHalfLife_hr: v }))}
          />
          <Slider
            label="靶蛋白结合亲和力 Kd,POI"
            value={inp.kdTarget_nM}
            {...sliderDomains.protac_degrader_pkpd.kdTarget_nM}
            onChange={(v) => setInp((p) => ({ ...p, kdTarget_nM: v }))}
          />
          <Slider
            label="E3 连接酶 (CRBN) 亲和力 Kd,E3"
            value={inp.kdE3_nM}
            {...sliderDomains.protac_degrader_pkpd.kdE3_nM}
            onChange={(v) => setInp((p) => ({ ...p, kdE3_nM: v }))}
          />
          <Slider
            label="三元复合物协同系数 α"
            value={inp.cooperativityAlpha}
            {...sliderDomains.protac_degrader_pkpd.cooperativityAlpha}
            onChange={(v) => setInp((p) => ({ ...p, cooperativityAlpha: v }))}
          />
          <p className="text-xs text-slate-600">
            原始三元信号相对 α=1 放大 √α ≈ {Math.sqrt(inp.cooperativityAlpha).toFixed(2)} 倍。
            本模型用各自峰值归一化，倍数相消，降解曲线不随 α 改变。
          </p>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label="第 7 天血浆 Cmax"
              value={`${res.cmax_nM} nM`}
              tone={res.inHookZone ? 'rose' : 'indigo'}
              sub={`钩状峰 C_hook = ${res.hookPeakConc_nM} nM`}
            />
            <KpiCard
              label="谷值靶蛋白降解"
              value={`${res.troughTargetDegradationPct}%`}
              tone={res.troughTargetDegradationPct >= 80 ? 'emerald' : 'amber'}
              sub="末 24 小时最低降解率"
            />
            <KpiCard
              label="峰值靶蛋白降解"
              value={`${res.maxTargetDegradationPct}%`}
              tone="emerald"
              sub="末 24 小时最高降解率"
            />
            <KpiCard
              label="钩状区状态"
              value={res.inHookZone ? '超过标记' : '未超过标记'}
              tone={res.inHookZone ? 'rose' : 'emerald'}
              sub={res.inHookZone ? 'Cmax > 3× C_hook' : 'Cmax ≤ 3× C_hook'}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              靶蛋白残余水平（%，左轴）与血浆 PROTAC 浓度（nM，右轴）— 168 小时 QD 模拟
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="hour" unit="h" fontSize={11} />
                  <YAxis yAxisId="left" domain={[0, 105]} unit="%" fontSize={11} />
                  <YAxis yAxisId="right" orientation="right" fontSize={11} />
                  <Tooltip labelFormatter={(h) => `Hour ${h}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine
                    yAxisId="left"
                    y={20}
                    stroke="#059669"
                    strokeDasharray="4 4"
                    label={{ value: '80% 深度降解线', position: 'insideBottomLeft', fontSize: 10, fill: '#059669' }}
                  />
                  <Area
                    yAxisId="right"
                    type="monotone"
                    dataKey="conc_nM"
                    name="血浆浓度 (nM)"
                    stroke="#6366f1"
                    fill="#c7d2fe"
                    fillOpacity={0.35}
                    strokeWidth={1.5}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="targetRemainingPct"
                    name="靶蛋白残余 (%)"
                    stroke="#0f766e"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="ternaryDrivePct"
                    name="三元催化驱动力 (%)"
                    stroke="#d97706"
                    strokeWidth={1.8}
                    strokeDasharray="4 2"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
