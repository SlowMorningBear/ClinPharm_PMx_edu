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
import { evaluateFoodAndFormulationBridge, type FoodRbaResult, type FoodWindowStatus } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_FOOD = {
  tabletFrelVsFfp: 1.35,
  lowFatFoodFactor: 2.4,
  highFatFoodFactor: 3.8,
  safetyCeilingRatio: 4.5,
  efficacyFloorRatio: 1.8,
};

const SUMMARY: Record<FoodRbaResult['recommendedLabelStrategy'], string> = {
  NO_FOOD_RESTRICTION: '三种片剂场景均在窗内',
  TAKE_WITH_MEAL: '低脂餐和高脂餐均在窗内，空腹出窗',
  TAKE_FASTED: '仅空腹场景在窗内',
  MEAL_DEPENDENT: '低脂餐和高脂餐中仅一种在窗内',
  REFORMULATE_OR_DOSE_ADJUST: '三种片剂场景均出窗',
  INVALID_WINDOW: '参数无效。请检查暴露比和治疗窗，确保下限不高于上限。',
};

const STATUS = {
  BELOW: { text: '低于下限', tone: 'amber', color: '#b45309' },
  WITHIN: { text: '在窗内', tone: 'emerald', color: '#059669' },
  ABOVE: { text: '高于上限', tone: 'rose', color: '#e11d48' },
  INVALID: { text: '无法判断', tone: 'slate', color: '#64748b' },
} as const satisfies Record<FoodWindowStatus, { text: string; tone: React.ComponentProps<typeof KpiCard>['tone']; color: string }>;

const tabletLabels = ['空腹', '低脂餐', '高脂餐'];
const formatRatio = (ratio: number) => `${Number(ratio.toPrecision(12))}×`;

export const FoodFormulationSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_FOOD));
  const res = useMemo(() => evaluateFoodAndFormulationBridge(inp), [inp]);
  const invalid = res.recommendedLabelStrategy === 'INVALID_WINDOW';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          FFP 胶囊与商业片相对生物利用度（rBA）及食物效应教学模型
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
            载入正向食物效应示例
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
            剂型 rBA、餐食影响与治疗窗上下限
          </h4>
          <Slider
            label="商业片有效相对暴露 (F_rel × 剂量比)"
            value={inp.tabletFrelVsFfp}
            min={0.5}
            max={2.2}
            step={0.01}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, tabletFrelVsFfp: v }))}
          />
          <Slider
            label="低脂餐暴露倍数 (400–500 kcal)"
            value={inp.lowFatFoodFactor}
            min={0}
            max={5.0}
            step={0.01}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, lowFatFoodFactor: v }))}
          />
          <Slider
            label="高脂餐暴露倍数 (800–1000 kcal)"
            value={inp.highFatFoodFactor}
            min={0}
            max={10.0}
            step={0.01}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, highFatFoodFactor: v }))}
          />
          <Slider
            label="最低有效暴露底线 (vs 空腹 FFP)"
            value={inp.efficacyFloorRatio}
            min={0.7}
            max={3.0}
            step={0.05}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, efficacyFloorRatio: v }))}
          />
          <Slider
            label="最高安全暴露上限 (vs 空腹 FFP)"
            value={inp.safetyCeilingRatio}
            min={1.8}
            max={8.0}
            step={0.05}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, safetyCeilingRatio: v }))}
          />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div role="status" className="space-y-2">
            <p className={`text-sm font-semibold ${invalid ? 'text-rose-700' : 'text-slate-900'}`}>
              {SUMMARY[res.recommendedLabelStrategy]}
            </p>
            {!invalid && (
              <p className="text-xs text-slate-600">
                设定窗为 {inp.efficacyFloorRatio}–{inp.safetyCeilingRatio}×（含边界），空腹 FFP 为参比。仅比较模拟暴露，不能据此确定用药要求。
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {res.scenarios.slice(1).map((sc, idx) => (
                <KpiCard
                  key={sc.scenario}
                  label={`${tabletLabels[idx]}商业片暴露`}
                  value={Number.isFinite(sc.aucRatio) ? formatRatio(sc.aucRatio) : '—'}
                  tone={STATUS[sc.status].tone}
                  sub={STATUS[sc.status].text}
                />
              ))}
            </div>
          </div>

          {!invalid && (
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
                    <Tooltip formatter={formatRatio} />
                    <ReferenceLine
                      y={inp.efficacyFloorRatio}
                      ifOverflow="extendDomain"
                      stroke="#0284c7"
                      strokeDasharray="4 4"
                      label={{ value: `药效底线 ${inp.efficacyFloorRatio}×`, position: 'insideBottomRight', fontSize: 10, fill: '#0284c7' }}
                    />
                    <ReferenceLine
                      y={inp.safetyCeilingRatio}
                      ifOverflow="extendDomain"
                      stroke="#dc2626"
                      strokeDasharray="4 4"
                      label={{ value: `安全红线 ${inp.safetyCeilingRatio}×`, position: 'insideTopRight', fontSize: 10, fill: '#dc2626' }}
                    />
                    <Bar dataKey="aucRatio" name="系统暴露比 (vs FFP 空腹)" radius={[6, 6, 0, 0]} barSize={44}>
                      {res.scenarios.map((sc) => (
                        <Cell key={sc.scenario} fill={STATUS[sc.status].color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
