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
import { evaluateFoodAndFormulationBridge } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_FOOD = {
  tabletFrelVsFfp: 1.35,
  lowFatFoodFactor: 2.4,
  highFatFoodFactor: 3.8,
  safetyCeilingRatio: 4.5,
  efficacyFloorRatio: 1.8,
};

const STRATEGY_LABEL: Record<string, { zh: string; tone: 'emerald' | 'amber' | 'rose' | 'indigo' }> = {
  NO_FOOD_RESTRICTION: { zh: '无进餐限制（空腹/随餐皆可）', tone: 'emerald' },
  TAKE_WITH_MEAL: { zh: '推荐强制随餐（Venclexta 模式）', tone: 'emerald' },
  TAKE_FASTED: { zh: '强制空腹给药（Zytiga 模式）', tone: 'amber' },
  REFORMULATE_OR_DOSE_ADJUST: { zh: '超出治疗窗：需降剂或改制剂！', tone: 'rose' },
};

export const FoodFormulationSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_FOOD));
  const res = useMemo(() => evaluateFoodAndFormulationBridge(inp), [inp]);
  const badge = STRATEGY_LABEL[res.recommendedLabelStrategy];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          FFP 胶囊 → 商业片相对生物利用度（rBA）与低脂/高脂食物效应耦合治疗窗评估引擎（FDA 2022 双终稿）
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              setInp({
                tabletFrelVsFfp: 1.01,
                lowFatFoodFactor: 2.4,
                highFatFoodFactor: 3.8,
                safetyCeilingRatio: 4.5,
                efficacyFloorRatio: 1.8,
              })
            }
            className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
          >
            一键应用 300mg 随餐破局
          </button>
          <button
            onClick={() => setInp(DEFAULT_FOOD)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重置
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            剂型 rBA、餐食放大与治疗窗上下限
          </h4>
          <Slider
            label="商业片有效相对暴露 (F_rel × 剂量比)"
            value={inp.tabletFrelVsFfp}
            min={0.5}
            max={2.2}
            step={0.05}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, tabletFrelVsFfp: v }))}
          />
          <Slider
            label="低脂餐暴露倍数 (400–500 kcal)"
            value={inp.lowFatFoodFactor}
            min={1.0}
            max={5.0}
            step={0.1}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, lowFatFoodFactor: v }))}
          />
          <Slider
            label="高脂餐暴露倍数 (800–1000 kcal)"
            value={inp.highFatFoodFactor}
            min={1.0}
            max={10.0}
            step={0.2}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, highFatFoodFactor: v }))}
          />
          <Slider
            label="最低有效暴露底线 (vs 空腹 FFP)"
            value={inp.efficacyFloorRatio}
            min={0.8}
            max={3.0}
            step={0.1}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, efficacyFloorRatio: v }))}
          />
          <Slider
            label="最高安全暴露上限 (vs 空腹 FFP)"
            value={inp.safetyCeilingRatio}
            min={2.5}
            max={8.0}
            step={0.25}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, safetyCeilingRatio: v }))}
          />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiCard
              label="USPI Section 2 策略建议"
              value={badge.zh}
              tone={badge.tone}
              sub={res.recommendedLabelStrategy}
            />
            <KpiCard
              label="低脂餐商业片暴露"
              value={`${res.scenarios[2].aucRatio}×`}
              tone={res.scenarios[2].withinWindow ? 'emerald' : 'rose'}
              sub={`相对空腹 FFP (${inp.efficacyFloorRatio}–${inp.safetyCeilingRatio}× 窗)`}
            />
            <KpiCard
              label="高脂餐商业片暴露"
              value={`${res.scenarios[3].aucRatio}×`}
              tone={res.scenarios[3].withinWindow ? 'emerald' : 'rose'}
              sub={res.scenarios[3].withinWindow ? '稳稳压在安全红线内' : '击穿安全上限！'}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              四种剂型/进餐状态暴露倍数（相对空腹 FFP 参比）vs 安全有效治疗窗
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.scenarios} margin={{ top: 14, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="scenario" fontSize={10} />
                  <YAxis unit="×" fontSize={11} />
                  <Tooltip />
                  <ReferenceLine
                    y={inp.efficacyFloorRatio}
                    stroke="#0284c7"
                    strokeDasharray="4 4"
                    label={{ value: `药效底线 ${inp.efficacyFloorRatio}×`, position: 'insideBottomRight', fontSize: 10, fill: '#0284c7' }}
                  />
                  <ReferenceLine
                    y={inp.safetyCeilingRatio}
                    stroke="#dc2626"
                    strokeDasharray="4 4"
                    label={{ value: `安全红线 ${inp.safetyCeilingRatio}×`, position: 'insideTopRight', fontSize: 10, fill: '#dc2626' }}
                  />
                  <Bar dataKey="aucRatio" name="系统暴露比 (vs FFP 空腹)" radius={[6, 6, 0, 0]} barSize={44}>
                    {res.scenarios.map((sc, idx) => (
                      <Cell key={idx} fill={sc.withinWindow ? '#059669' : '#e11d48'} />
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
