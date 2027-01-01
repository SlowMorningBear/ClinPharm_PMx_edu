import { PlotMath } from '../PlotMath';
import { useText } from '@web/i18n';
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
import { evaluateFoodAndFormulationBridge, type FoodRbaResult, type FoodWindowStatus } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_FOOD = {
  tabletFrelVsFfp: 1.35,
  lowFatFoodFactor: 2.4,
  highFatFoodFactor: 3.8,
  safetyCeilingRatio: 4.5,
  efficacyFloorRatio: 1.8,
};

const formatRatio = (ratio: number) => `${Number(ratio.toPrecision(12))}×`;

export const FoodFormulationSimulator: React.FC = () => {
  const t = useText();
  const SUMMARY: Record<FoodRbaResult['recommendedLabelStrategy'], string> = {
    NO_FOOD_RESTRICTION: t('三种片剂场景均在窗内', 'All three tablet scenarios are in range'),
    TAKE_WITH_MEAL: t('低脂餐和高脂餐均在窗内，空腹出窗', 'Both fed scenarios are in range. Fasted is outside.'),
    TAKE_FASTED: t('仅空腹场景在窗内', 'Only the fasted scenario is in range'),
    MEAL_DEPENDENT: t('低脂餐和高脂餐中仅一种在窗内', 'One of the two fed scenarios is in range'),
    REFORMULATE_OR_DOSE_ADJUST: t('三种片剂场景均出窗', 'All three tablet scenarios are outside the window'),
    INVALID_WINDOW: t('参数无效。请检查暴露比和治疗窗，确保下限不高于上限。', 'Invalid inputs. Check the exposure ratios and confirm the lower limit does not exceed the upper limit.'),
  };

  const STATUS = {
    BELOW: { text: t('低于下限', 'Below window'), tone: 'amber', color: '#b45309' },
    WITHIN: { text: t('在窗内', 'In range'), tone: 'emerald', color: '#059669' },
    ABOVE: { text: t('高于上限', 'Above window'), tone: 'rose', color: '#e11d48' },
    INVALID: { text: t('无法判断', 'Indeterminate'), tone: 'slate', color: '#64748b' },
  } as const satisfies Record<FoodWindowStatus, { text: string; tone: React.ComponentProps<typeof KpiCard>['tone']; color: string }>;

  const tabletLabels = [t('空腹', 'Fasted'), t('低脂餐', 'Low-fat'), t('高脂餐', 'High-fat')];

  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_FOOD));
  const res = useMemo(() => evaluateFoodAndFormulationBridge(inp), [inp]);
  const invalid = res.recommendedLabelStrategy === 'INVALID_WINDOW';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('FFP 胶囊与商业片相对生物利用度（rBA）及食物效应教学模型', 'Relative bioavailability and food effects for an FFP capsule vs a commercial tablet')}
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
            {t('载入正向食物效应示例', 'Load positive food effect')}
          </button>
          <button
            onClick={() => setInp(preset.merge(DEFAULT_FOOD))}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('重置', 'Reset')}
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('剂型 rBA、餐食影响与治疗窗上下限', 'Formulation, meals and therapeutic window')}
          </h4>
          <Slider
            label={t('商业片有效相对暴露 (F_rel × 剂量比)', 'Fasted tablet exposure ratio (F_rel × dose ratio)')}
            value={inp.tabletFrelVsFfp}
            {...sliderDomains.food_formulation_rba.tabletFrelVsFfp}
            onChange={(v) => setInp((p) => ({ ...p, tabletFrelVsFfp: v }))}
          />
          <Slider
            label={t('低脂餐暴露倍数 (400–500 kcal)', 'Low-fat multiplier (400–500 kcal)')}
            value={inp.lowFatFoodFactor}
            {...sliderDomains.food_formulation_rba.lowFatFoodFactor}
            onChange={(v) => setInp((p) => ({ ...p, lowFatFoodFactor: v }))}
          />
          <Slider
            label={t('高脂餐暴露倍数 (800–1000 kcal)', 'High-fat multiplier (800–1,000 kcal)')}
            value={inp.highFatFoodFactor}
            {...sliderDomains.food_formulation_rba.highFatFoodFactor}
            onChange={(v) => setInp((p) => ({ ...p, highFatFoodFactor: v }))}
          />
          <Slider
            label={t('最低有效暴露底线 (vs 空腹 FFP)', 'Efficacy floor (vs fasted FFP)')}
            value={inp.efficacyFloorRatio}
            {...sliderDomains.food_formulation_rba.efficacyFloorRatio}
            onChange={(v) => setInp((p) => ({ ...p, efficacyFloorRatio: v }))}
          />
          <Slider
            label={t('最高安全暴露上限 (vs 空腹 FFP)', 'Safety ceiling (vs fasted FFP)')}
            value={inp.safetyCeilingRatio}
            {...sliderDomains.food_formulation_rba.safetyCeilingRatio}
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
                {t('设定窗为', 'Window')} {inp.efficacyFloorRatio}–{inp.safetyCeilingRatio}{t('×（含边界），空腹 FFP 为参比。仅比较模拟暴露，不能据此确定用药要求。', '× inclusive, relative to fasted FFP. Simulated exposures cannot establish dosing instructions.')}
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {res.scenarios.slice(1).map((sc, idx) => (
                <KpiCard
                  key={sc.scenario}
                  label={t(`${tabletLabels[idx]}商业片暴露`, `${tabletLabels[idx]} tablet exposure`)}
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
                {t('四种剂型/进餐状态暴露倍数（相对空腹 FFP 参比）vs 安全有效治疗窗', 'Exposure ratios vs fasted FFP by formulation and meal, with the therapeutic window')}
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={res.scenarios.map((sc, i) => ({ ...sc, scenario: i === 0 ? t('空腹 FFP', 'Fasted FFP') : tabletLabels[i - 1] }))} margin={{ top: 14, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="scenario" interval={0} fontSize={10} />
                    <YAxis unit="×" fontSize={11} />
                    <Tooltip formatter={formatRatio} />
                    <ReferenceLine
                      y={inp.efficacyFloorRatio}
                      ifOverflow="extendDomain"
                      stroke="#0284c7"
                      strokeDasharray="4 4"
                      label={{ value: t(`药效底线 ${inp.efficacyFloorRatio}×`, `Floor ${inp.efficacyFloorRatio}×`), position: 'insideBottomRight', fontSize: 10, fill: '#0284c7' }}
                    />
                    <ReferenceLine
                      y={inp.safetyCeilingRatio}
                      ifOverflow="extendDomain"
                      stroke="#dc2626"
                      strokeDasharray="4 4"
                      label={{ value: t(`安全红线 ${inp.safetyCeilingRatio}×`, `Ceiling ${inp.safetyCeilingRatio}×`), position: 'insideTopRight', fontSize: 10, fill: '#dc2626' }}
                    />
                    <Bar dataKey="aucRatio" name={t('系统暴露比 (vs FFP 空腹)', 'Exposure ratio vs fasted FFP')} radius={[6, 6, 0, 0]} barSize={44}>
                      {res.scenarios.map((sc) => (
                        <Cell key={sc.scenario} fill={STATUS[sc.status].color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <PlotMath
                model="food_formulation_rba"
                rows={[
                  {
                    latex: String.raw`R=\frac{\mathrm{AUC}}{\mathrm{AUC}_{\rm FFP,fasted}},\quad b=F_{\rm rel}\frac{D_{\rm tablet}}{D_{\rm FFP}}`,
                    note: t('以空腹 FFP 胶囊为参比，暴露比为 1。空腹商业片的输入值 b 已包含剂量比。', 'The fasted FFP capsule defines a ratio of 1. The fasted tablet input b already includes the dose ratio.'),
                  },
                  {
                    latex: String.raw`\begin{aligned}(R_{\rm fasted},R_{\rm low},R_{\rm high})&=(b,bm_L,bm_H)\\L&\le R\le U\end{aligned}`,
                    note: t('低脂和高脂餐倍数均以空腹片剂为参比。按未舍入的比值与药效底线 L、安全上限 U 比较，含两端。', 'Low- and high-fat meal factors both use the fasted tablet as reference. Compare unrounded ratios with inclusive efficacy and safety limits L and U.'),
                  },
                ]}
                scope={t('假设餐食效应按比例改变 AUC。未模拟吸收时间或峰浓度，不能据此决定进餐要求。', 'Meal effects multiply AUC. The model omits absorption timing and peak concentrations and cannot establish meal instructions.')}
                example={t(`高脂餐下的比值为 ${inp.tabletFrelVsFfp} × ${inp.highFatFoodFactor} = ${formatRatio(res.scenarios[3].aucRatio)}，设定范围为 ${inp.efficacyFloorRatio}–${inp.safetyCeilingRatio}×。`, `The high-fat meal gives ${inp.tabletFrelVsFfp} × ${inp.highFatFoodFactor} = ${formatRatio(res.scenarios[3].aucRatio)} against a window of ${inp.efficacyFloorRatio}–${inp.safetyCeilingRatio}×.`)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
