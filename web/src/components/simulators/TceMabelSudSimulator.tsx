import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import { PrecisionSlider as Slider } from './PrecisionSlider';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { simulateTceMabel, simulateTceStepUpDosing } from '@web/engine/pkpdEngine';

const DEFAULT_MABEL = {
  mabelConc_nM: 0.02,
  mw_kDa: 150,
  v1_L: 3.0,
  bioavailability: 1.0,
  noaelCyno_mgKg: 1.0,
  safetyFactor: 10,
  bodyWeight_kg: 60,
  kdTumor_nM: 0.5,
  kdCd3_nM: 20,
};

const DEFAULT_SUD = {
  targetDose_mg: 10,
  step1Dose_mg: 1,
  step2Dose_mg: 5,
  step2Day: 4,
  targetDay: 8,
  halfLife_days: 5,
};

export const TceMabelSudSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [tab, setTab] = useState<'mabel' | 'sud'>(() => preset.str('tab', 'mabel'));
  const [mabelIn, setMabelIn] = useState(() => preset.merge(DEFAULT_MABEL));
  const [sudIn, setSudIn] = useState(() => preset.merge(DEFAULT_SUD));

  const mabelRes = useMemo(() => simulateTceMabel(mabelIn), [mabelIn]);
  const sudRes = useMemo(() => simulateTceStepUpDosing(sudIn), [sudIn]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            onClick={() => setTab('mabel')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'mabel'
                ? 'bg-white text-pharma-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t('Part A: MABEL vs NOAEL & 三聚体钩状效应', 'Part A · MABEL vs NOAEL and the trimer hook effect')}
          </button>
          <button
            onClick={() => setTab('sud')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'sud'
                ? 'bg-white text-pharma-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t('Part B: Step-Up Dosing (SUD) IL-6 峰值比较', 'Part B · Step-up dosing and peak IL-6')}
          </button>
        </div>
        <button
          onClick={() => {
            setTab(preset.str('tab', 'mabel'));
            setMabelIn(preset.merge(DEFAULT_MABEL));
            setSudIn(preset.merge(DEFAULT_SUD));
          }}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置参数', 'Reset parameters')}
        </button>
      </div>

      {tab === 'mabel' ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {t('分子与转化参数调优', 'Molecular and translational parameters')}
            </h4>
            <Slider
              label={t('体外 MABEL EC10 浓度 (nM)', 'In vitro EC10 for MABEL (nM)')}
              value={mabelIn.mabelConc_nM}
              {...sliderDomains.tce_mabel_sud.mabelConc_nM}
              onChange={(v) => setMabelIn((p) => ({ ...p, mabelConc_nM: v }))}
            />
            <Slider
              label={t('分子量 MW (IgG≈150 / BiTE≈55)', 'Molecular weight (IgG ≈150 / BiTE ≈55)')}
              value={mabelIn.mw_kDa}
              {...sliderDomains.tce_mabel_sud.mw_kDa}
              onChange={(v) => setMabelIn((p) => ({ ...p, mw_kDa: v }))}
            />
            <Slider
              label={t('食蟹猴 GLP NOAEL', 'Cynomolgus monkey GLP NOAEL')}
              value={mabelIn.noaelCyno_mgKg}
              {...sliderDomains.tce_mabel_sud.noaelCyno_mgKg}
              onChange={(v) => setMabelIn((p) => ({ ...p, noaelCyno_mgKg: v }))}
            />
            <Slider
              label={t('肿瘤靶点结合 Kd (Tumor)', 'Tumor antigen binding Kd')}
              value={mabelIn.kdTumor_nM}
              {...sliderDomains.tce_mabel_sud.kdTumor_nM}
              onChange={(v) => setMabelIn((p) => ({ ...p, kdTumor_nM: v }))}
            />
            <Slider
              label={t('人 T 细胞 CD3 结合 Kd', 'Human T-cell CD3 binding Kd')}
              value={mabelIn.kdCd3_nM}
              {...sliderDomains.tce_mabel_sud.kdCd3_nM}
              onChange={(v) => setMabelIn((p) => ({ ...p, kdCd3_nM: v }))}
            />
            <Slider
              label={t('生物利用度 F (IV=1.0, SC≈0.6)', 'Bioavailability F (IV 1.0, SC ≈0.6)')}
              value={mabelIn.bioavailability}
              {...sliderDomains.tce_mabel_sud.bioavailability}
              onChange={(v) => setMabelIn((p) => ({ ...p, bioavailability: v }))}
            />
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KpiCard
                label={t('MABEL FIH 起始剂量', 'MABEL-based FIH starting dose')}
                value={`${mabelRes.mabelDose_ug} µg`}
                tone="emerald"
                sub={t('假设立即分布至中央室', 'Assumes immediate central distribution')}
              />
              <KpiCard
                label={t('食蟹猴 NOAEL MRSD', 'MRSD from monkey NOAEL')}
                value={`${mabelRes.noaelMrsd_ug.toLocaleString()} µg`}
                tone="rose"
                sub={`HED ${mabelRes.hed_mgKg} mg/kg ÷ SF`}
              />
              <KpiCard
                label={t('MRSD / MABEL 差距', 'MRSD/MABEL ratio')}
                value={`${mabelRes.noaelToMabelRatio}×`}
                tone={mabelRes.noaelToMabelRatio > 20 ? 'amber' : 'slate'}
                sub={t('使用舍入前的剂量计算', 'Uses unrounded doses')}
              />
              <KpiCard
                label={t('三聚体峰值浓度', 'Concentration at peak trimer formation')}
                value={`${mabelRes.optimalTrimerConc_nM} nM`}
                tone="indigo"
                sub="√(Kd_Tumor × Kd_CD3)"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 text-xs font-semibold text-slate-700">
                {t('靶点占有率和三聚体形成随浓度的变化（横轴为以 nM 表示的浓度取常用对数）', 'Target occupancy and trimer formation versus log10 of concentration in nM')}
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mabelRes.bindingCurve} margin={{ top: 18, right: 16, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="logConc" type="number" domain={[-3, 3]} ticks={[-3, -2, -1, 0, 1, 2, 3]} fontSize={11} />
                    <YAxis domain={[0, 100]} unit="%" fontSize={11} />
                    <Tooltip
                      formatter={(val: number, name: string) => [`${val}%`, name]}
                      labelFormatter={(v) => t(`浓度 ≈ ${Math.pow(10, Number(v)).toPrecision(3)} nM`, `Concentration ≈ ${Math.pow(10, Number(v)).toPrecision(3)} nM`)}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine
                      x={Math.log10(mabelIn.mabelConc_nM)}
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      label={{ value: 'MABEL', position: 'top', fill: '#059669', fontSize: 10 }}
                    />
                    <Line isAnimationActive={false} type="monotone" dataKey="roTumorPct" name={t('肿瘤抗原占有率（%）', 'Tumor antigen occupancy (%)')} stroke="#0ea5e9" strokeWidth={2} dot={false} />
                    <Line isAnimationActive={false} type="monotone" dataKey="roCd3Pct" name={t('CD3 占有率（%）', 'CD3 occupancy (%)')} stroke="#6366f1" strokeWidth={2} dot={false} />
                    <Line
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="trimerIndexPct"
                      name={t('免疫突触 Trimer (% 峰值)', 'Immune synapse trimers (% of peak)')}
                      stroke="#e11d48"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {t('Cycle 1 阶梯给药（SUD）调度器', 'Cycle 1 step-up dosing schedule')}
            </h4>
            <Slider
              label={t('目标维持剂量 (Target Dose)', 'Target maintenance dose')}
              value={sudIn.targetDose_mg}
              {...sliderDomains.tce_mabel_sud.targetDose_mg}
              onChange={(v) => setSudIn((p) => ({ ...p, targetDose_mg: v }))}
            />
            <Slider
              label={t('Day 0 首步给药剂量 (Step 1)', 'Day 0 priming dose (step 1)')}
              value={sudIn.step1Dose_mg}
              {...sliderDomains.tce_mabel_sud.step1Dose_mg}
              onChange={(v) => setSudIn((p) => ({ ...p, step1Dose_mg: v }))}
            />
            <Slider
              label={t('第二步过渡剂量 (Step 2)', 'Intermediate dose (step 2)')}
              value={sudIn.step2Dose_mg}
              {...sliderDomains.tce_mabel_sud.step2Dose_mg}
              onChange={(v) => setSudIn((p) => ({ ...p, step2Dose_mg: v }))}
            />
            <Slider
              label={t('Step 2 给药日 (Day)', 'Step 2 dosing day')}
              value={sudIn.step2Day}
              {...sliderDomains.tce_mabel_sud.step2Day}
              onChange={(v) =>
                setSudIn((p) => ({ ...p, step2Day: v, targetDay: Math.max(p.targetDay, v + 2) }))
              }
            />
            <Slider
              label={t('首次全剂量日 (Target Day)', 'First full-dose day')}
              value={sudIn.targetDay}
              {...sliderDomains.tce_mabel_sud.targetDay} min={sudIn.step2Day + 2}
              onChange={(v) => setSudIn((p) => ({ ...p, targetDay: v }))}
            />
            {(sudIn.step1Dose_mg > sudIn.step2Dose_mg || sudIn.step2Dose_mg > sudIn.targetDose_mg) && (
              <p className="text-xs text-amber-800">{t('当前方案包含降剂量步骤，不能作为逐级递增的示例。', 'This regimen includes a dose decrease and does not illustrate stepwise escalation.')}</p>
            )}
            <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-600">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                {t('IL-6 峰值相对降幅', 'Relative reduction in peak IL-6')} {sudRes.peakReductionPct}%
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                {t('比较 21 天内的 IL-6 峰值。以起始即用全剂量时的峰值为基准，降幅为正表示阶梯给药时峰值较低，为负表示较高。第 0 天首次给药，达到目标剂量后每 7 天给药一次。第 21 天取给药前值。峰值按 0.05 天的步长计算，图中每 0.2 天取点。该比较无法预测临床 CRS 风险。', 'Compare IL-6 peaks over 21 days. A positive reduction means a lower peak with step-up dosing than with immediate full dosing. A negative value means a higher peak. Dosing begins on day 0 and continues weekly once the target dose is reached. Day 21 is predose. Peaks use a 0.05-day grid and the plot uses 0.2-day intervals. These results cannot predict clinical CRS risk.')}
              </p>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="grid gap-3 min-[480px]:grid-cols-3">
              <KpiCard
                label={t('直接全剂量 IL-6 峰值', 'Peak IL-6 with immediate full dose')}
                value={`${sudRes.peakIl6Direct_pgMl} pg/mL`}
                tone="slate"
                sub={t('相对降幅的比较基准', 'Reference for relative reduction')}
              />
              <KpiCard
                label={t('Step-Up 后 IL-6 峰值', 'Peak IL-6 after step-up dosing')}
                value={`${sudRes.peakIl6Sud_pgMl} pg/mL`}
                tone="indigo"
                sub={t('阶梯曲线的模拟峰值', 'Modeled step-up peak')}
              />
              <KpiCard
                label={t('Day 21 阶梯方案血药浓度', 'Day 21 concentration with step-up dosing')}
                value={`${sudRes.day21ConcSud_nM} nM`}
                tone="indigo"
                sub={t(`对照组 ${sudRes.day21ConcDirect_nM} nM`, `Comparator ${sudRes.day21ConcDirect_nM} nM`)}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 text-xs font-semibold text-slate-700">
                {t('Cycle 1 血浆 IL-6 模拟曲线（直接全剂量 vs Step-Up Dosing）', 'Cycle 1 plasma IL-6 with immediate full dose vs step-up dosing')}
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sudRes.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" unit="d" fontSize={11} />
                    <YAxis fontSize={11} label={{ value: 'IL-6 (pg/mL)', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                    <Tooltip formatter={(val: number, name: string) => [`${val} pg/mL`, name]} labelFormatter={(d) => `Day ${d}`} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine y={500} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: t('教学参考线', 'Teaching reference'), fill: '#d97706', fontSize: 10 }} />
                    <Area
                      type="monotone"
                      dataKey="il6Direct_pgMl"
                      name={t('直接全剂量 (Direct Target)', 'Immediate full dose')}
                      stroke="#e11d48"
                      fill="#fda4af"
                      fillOpacity={0.35}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="il6Sud_pgMl"
                      name={t('Step-Up 阶梯给药 (SUD)', 'Step-up dosing (SUD)')}
                      stroke="#059669"
                      fill="#6ee7b7"
                      fillOpacity={0.4}
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { Slider };

export const KpiCard: React.FC<{
  label: string;
  value: string;
  sub?: string;
  tone?: 'emerald' | 'rose' | 'amber' | 'indigo' | 'slate';
}> = ({ label, value, sub, tone = 'slate' }) => {
  const colors = {
    emerald: 'border-emerald-200 bg-emerald-50/60 text-emerald-800',
    rose: 'border-rose-200 bg-rose-50/60 text-rose-800',
    amber: 'border-amber-200 bg-amber-50/70 text-amber-800',
    indigo: 'border-indigo-200 bg-indigo-50/60 text-indigo-800',
    slate: 'border-slate-200 bg-white text-slate-800',
  }[tone];

  return (
    <div className={`min-w-0 rounded-xl border p-3 ${colors}`}>
      <div className="text-[11px] font-medium opacity-80">{label}</div>
      <div className="mt-0.5 font-mono text-base font-bold tracking-tight">{value}</div>
      {sub && <div className="mt-0.5 text-[10px] opacity-75">{sub}</div>}
    </div>
  );
};
