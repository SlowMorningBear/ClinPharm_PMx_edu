import { PlotMath } from '../PlotMath';
import { useText } from '@web/i18n';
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
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_CART));
  const res = useMemo(() => simulateCartCellularKinetics(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('90 天 CAR-T 细胞动力学。以转基因拷贝数模拟扩增、收缩和记忆组分的持续。', 'CAR-T kinetics over 90 days. Transgene copies model expansion, contraction and memory persistence.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_CART))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('宿主生物环境与干预开关', 'Host factors and interventions')}
          </h4>
          <Slider
            label={t('输注 CAR+ T 细胞剂量', 'CAR+ T-cell infusion dose')}
            value={inp.infusedDose_millions}
            {...sliderDomains.cart_cellular_kinetics.infusedDose_millions}
            onChange={(v) => setInp((p) => ({ ...p, infusedDose_millions: v }))}
          />
          <Slider
            label={t('基线肿瘤抗原负荷 (相对倍率)', 'Baseline tumor antigen burden (relative)')}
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
            {t('充分 Flu/Cy 清淋预处理 (Lymphodepletion)', 'Adequate Flu/Cy lymphodepletion')}
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={inp.tocilizumabGiven}
              onChange={(e) => setInp((p) => ({ ...p, tocilizumabGiven: e.target.checked }))}
              className="h-4 w-4 rounded accent-emerald-600"
            />
            {t('及时使用托珠单抗（Tocilizumab）控制 CRS', 'Timely tocilizumab for CRS')}
          </label>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label={t('扩增峰 Cmax', 'Expansion peak Cmax')} value={res.cmax_copiesUg.toLocaleString()} tone="indigo" sub={`copies/µg (Tmax D${res.tmax_days})`} />
            <KpiCard label={t('首月暴露 AUC0-28d', 'AUC over days 0–28')} value={res.auc0to28d_copiesDayUg.toLocaleString()} tone="slate" sub={t(`copies·d/µg，D90 为 ${res.day90Persistence_copiesUg} copies/µg`, `copies·d/µg, day 90 ${res.day90Persistence_copiesUg} copies/µg`)} />
            <KpiCard label={t('模型 CR 缓解概率', 'Modeled CR probability')} value={`${res.crProbabilityPct}%`} tone="emerald" sub={t('托珠单抗仅改变模型中的重度 CRS 风险', 'Tocilizumab affects only modeled severe CRS risk')} />
            <KpiCard
              label={t('模型重度 CRS 风险', 'Modeled severe CRS risk')}
              value={`${res.severeCrsRiskPct}%`}
              tone={res.severeCrsRiskPct > 35 ? 'rose' : res.severeCrsRiskPct > 20 ? 'amber' : 'emerald'}
              sub={t('取决于扩增峰、肿瘤负荷及托珠单抗', 'Uses Cmax, tumor burden and tocilizumab status')}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('外周血 CAR-T 转基因拷贝数（copies/µg genomic DNA）：效应扩增 vs 记忆持久', 'Peripheral CAR-T transgene copies per µg of genomic DNA over time')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip labelFormatter={(d) => t(`第 ${d} 天`, `Day ${d}`)} formatter={(v: number) => `${v} copies/µg`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="effector_copiesUg" stackId="1" name={t('效应型 CAR-T', 'Effector CAR-T')} stroke="#006ec7" fill="#7cc6fc" fillOpacity={0.6} />
                  <Area type="monotone" dataKey="memory_copiesUg" stackId="1" name={t('记忆持久型 CAR-T', 'Memory CAR-T')} stroke="#059669" fill="#6ee7b7" fillOpacity={0.8} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="cart_cellular_kinetics"
              rows={[
                {
                  latex: String.raw`\begin{aligned}S&=18(D/100)^{0.2}(0.55+0.75B)\\P&=Se^{\rho T}\end{aligned}`,
                  note: t('第 0 天输注 D 百万个细胞，B 为相对肿瘤负荷。清淋充分时扩增速率 ρ 为 0.72/天，第 10 天达峰。否则为 0.42/天，第 12 天达峰。', 'D is the day 0 infusion in millions of cells and B is relative tumor burden. Adequate lymphodepletion sets ρ to 0.72/day and peak day T to 10. Otherwise use 0.42/day and day 12.'),
                },
                {
                  latex: String.raw`(E,M)=\begin{cases}(Se^{\rho t},0)&t<T\\(0.92Pe^{-0.16u},\,0.08Pe^{-0.008u})&t\ge T\end{cases}`,
                  note: t('u 为达峰后天数 t−T。峰值 P 的 8% 转入记忆组分 M，其余为效应组分 E。堆叠总高度为每 µg 基因组 DNA 的转基因拷贝数。', 'u is days since peak, t−T. At the peak P, 8% enters the memory component M and the rest remains effector E. Stack height gives transgene copies per µg genomic DNA.'),
                },
                {
                  latex: String.raw`\begin{aligned}A&=\int_0^{28}(E+M)\,dt,\quad \ell(x)=\log_{10}\max(10,x)\\\operatorname{logit}p_{\rm CR}&=2.1[\ell(A)-4.4]\\ \operatorname{logit}p_{\rm CRS}&=2.4[\ell(P)-4.55]+0.7(B-1)-0.9Z\end{aligned}`,
                  note: t('A 为总拷贝数的积分（copies·天/µg），P 为峰值（copies/µg）。使用托珠单抗时 Z 为 1，否则为 0。完全缓解和重度 CRS 概率仅供演示。', 'A integrates total copies (copies·d/µg). P is the peak (copies/µg). Z is 1 with tocilizumab and 0 otherwise. Complete response and severe CRS probabilities are illustrative.'),
                },
              ]}
              scope={t('每日取点至第 90 天。拷贝数不能确定活细胞数，两个组分按模型分配。模型固定达峰时间和分配比例，托珠单抗仅影响重度 CRS 风险估算。', 'Daily samples run to day 90. Transgene copies cannot establish viable cell counts. The two components are modeled. Peak timing within each group and the split are fixed. Tocilizumab affects only the severe CRS estimate.')}
              example={t(`第 ${res.tmax_days} 天达峰时，效应组分为 ${res.series[res.tmax_days].effector_copiesUg}，记忆组分为 ${res.series[res.tmax_days].memory_copiesUg} copies/µg。`, `At the day ${res.tmax_days} peak, effector and memory components contribute ${res.series[res.tmax_days].effector_copiesUg} and ${res.series[res.tmax_days].memory_copiesUg} copies/µg, respectively.`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
