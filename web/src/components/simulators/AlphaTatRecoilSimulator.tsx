import { PlotMath } from '../PlotMath';
import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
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
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_ALPHA));
  const res = useMemo(() => simulateAlphaTatRecoil(inp), [inp]);

  const organs = [t('肾脏', 'Kidneys'), t('唾液腺', 'Salivary'), t('肿瘤', 'Tumor')];
  const bars = res.organComparison.map((row, i) => ({ ...row, organ: organs[i] }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('Ac-225 模拟中，吸收剂量乘以所选 RBE 得到加权剂量 Gy(RBE)。23 Gy(RBE) 仅为教学比较线，不能据此判断临床耐受性。', 'For Ac-225, multiply absorbed dose by the selected RBE to calculate weighted dose in Gy(RBE). The 23 Gy(RBE) line is for comparison only and cannot establish clinical tolerability.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_ALPHA))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('Ac-225 活度、RBE 与反冲子体参数', 'Ac-225 activity, RBE and recoil daughters')}
          </h4>
          <Slider
            label={t('单周期给药活度 (80 kg 时 8 MBq = 100 kBq/kg)', 'Activity per cycle (8 MBq at 80 kg = 100 kBq/kg)')}
            value={inp.activityPerCycle_MBq}
            {...sliderDomains.alpha_tat_recoil.activityPerCycle_MBq}
            onChange={(v) => setInp((p) => ({ ...p, activityPerCycle_MBq: v }))}
          />
          <Slider
            label={t('总给药周期数 (Q8W)', 'Total cycles (Q8W)')}
            value={inp.cycles}
            {...sliderDomains.alpha_tat_recoil.cycles}
            onChange={(v) => setInp((p) => ({ ...p, cycles: v }))}
          />
          <Slider
            label={t('反冲子体 (Bi-213) 肾皮质重分布比例', 'Bi-213 recoil redistribution to renal cortex')}
            value={inp.recoilKidneyRedistPct}
            {...sliderDomains.alpha_tat_recoil.recoilKidneyRedistPct}
            onChange={(v) => setInp((p) => ({ ...p, recoilKidneyRedistPct: v }))}
          />
          <Slider
            label={t('高 LET α 射线相对生物学效应 (RBE)', 'Relative biological effectiveness of high-LET α radiation')}
            value={inp.rbeFactor}
            {...sliderDomains.alpha_tat_recoil.rbeFactor}
            onChange={(v) => setInp((p) => ({ ...p, rbeFactor: v }))}
          />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label={t('肾脏加权剂量', 'Weighted renal dose')}
              value={`${res.kidneyRbeDose_SvEq} Gy(RBE)`}
              tone={res.lateNephropathyAlert ? 'rose' : 'emerald'}
              sub={t(`物理剂量 ${res.kidneyPhysicalDose_Gy} Gy`, `Physical dose ${res.kidneyPhysicalDose_Gy} Gy`)}
            />
            <KpiCard
              label={t('唾液腺加权剂量', 'Weighted salivary gland dose')}
              value={`${res.salivaryRbeDose_SvEq} Gy(RBE)`}
              tone={res.severeXerostomiaRiskPct > 55 ? 'rose' : 'amber'}
              sub={t(`模型重度口干风险 ${res.severeXerostomiaRiskPct}%`, `Modeled severe xerostomia risk ${res.severeXerostomiaRiskPct}%`)}
            />
            <KpiCard
              label={t('肿瘤病灶加权剂量', 'Weighted tumor dose')}
              value={`${res.tumorRbeDose_SvEq} Gy(RBE)`}
              tone="indigo"
              sub={t('已扣除题设反冲损失', 'After assumed recoil loss')}
            />
            <KpiCard
              label={t('肾脏加权剂量比较', 'Weighted renal dose comparison')}
              value={res.lateNephropathyAlert ? t('超过比较线', 'Above reference') : t('未超过比较线', 'At or below reference')}
              tone={res.lateNephropathyAlert ? 'rose' : 'emerald'}
              sub={t('题设比较线 23 Gy(RBE)', 'Exercise reference 23 Gy(RBE)')}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('各组织累积加权剂量 Gy(RBE)。肿瘤仅显示扣除反冲损失后的净值。', 'Cumulative weighted tissue doses in Gy(RBE). Tumor dose is net of recoil loss.')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bars} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="organ" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip formatter={(v: number) => `${v} Gy(RBE)`}
                    labelFormatter={(organ, items) => `${organ} · ${items[0]?.payload?.total_SvEq} Gy(RBE)`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine
                    y={23} ifOverflow="extendDomain"
                    label={{ value: t('肾脏 23', 'Renal 23'), position: 'insideRight', fontSize: 10, fill: '#b91c1c' }}
                    stroke="#dc2626"
                    strokeDasharray="4 4"
                  />
                  <Bar isAnimationActive={false} dataKey="parentDose_SvEq" stackId="a" name={t('母核保留或肿瘤净值', 'Retained parent contribution or net tumor dose')} fill="#0284c7" radius={[0, 0, 0, 0]} />
                  <Bar isAnimationActive={false} dataKey="recoilDaughterDose_SvEq" stackId="a" name={t('反冲游离子体贡献', 'Free recoil daughters')} fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="alpha_tat_recoil"
              rows={[
                {
                  latex: String.raw`W=A\,n\,\mathrm{RBE},\quad r=p/100`,
                  note: t('每 8 周给药一次，每次 A MBq，共 n 次。p 为反冲子体肾重分布百分数。', 'The model adds A MBq every 8 weeks for n cycles. p is the percentage of recoil daughters redistributed to the kidneys.'),
                },
                {
                  latex: String.raw`\begin{aligned}D_{\rm kidney}&=W(0.11+0.14r)\\D_{\rm salivary}&=W(0.44+0.04)\\D_{\rm tumor}&=1.15W(1-0.25r)\end{aligned}`,
                  note: t('系数单位为 Gy/MBq。肾脏与唾液腺分别堆叠母核和子体剂量。肿瘤仅计扣除损失后的净值。分项与总量分别舍入，单位均为 Gy(RBE)。', 'Coefficients are in Gy/MBq. Kidney and salivary bars stack parent and daughter doses. Tumor shows only the net dose after recoil loss. Components and totals are rounded separately in Gy(RBE).'),
                },
                {
                  latex: String.raw`p_{\rm dry}=\min\!\left(0.98,\frac{1}{1+e^{-0.12(D_{\rm salivary}-32)}}\right)`,
                  note: t('重度口干概率仅取决于唾液腺加权剂量，题设上限为 98%。此曲线不能预测个体风险。', 'Severe xerostomia probability depends only on weighted salivary dose and is capped at 98% in this exercise. This curve cannot predict individual risk.'),
                },
              ]}
              scope={t('各周期线性相加，所有组织共用一个 RBE，未模拟修复。23 Gy(RBE) 仅为肾脏比较线。', 'Cycles add linearly with one RBE across tissues and no repair. The 23 Gy(RBE) line is a renal comparison only.')}
              example={t(`累计 ${inp.activityPerCycle_MBq * inp.cycles} MBq，肾脏吸收剂量为 ${res.kidneyPhysicalDose_Gy} Gy，按 RBE ${inp.rbeFactor} 加权后为 ${res.kidneyRbeDose_SvEq} Gy(RBE)。`, `At ${inp.activityPerCycle_MBq * inp.cycles} MBq total, the kidney absorbs ${res.kidneyPhysicalDose_Gy} Gy. An RBE of ${inp.rbeFactor} gives ${res.kidneyRbeDose_SvEq} Gy(RBE).`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
