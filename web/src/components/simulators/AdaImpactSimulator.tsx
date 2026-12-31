import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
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
import { RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { simulateAdaImpact } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_ADA = {
  adaClMultiplier: 3.5,
  adaOnsetWeek: 8,
  isNeutralizing: true,
  assayDrugTolerance_ugMl: 5.0,
};

export const AdaImpactSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_ADA));
  const res = useMemo(() => simulateAdaImpact(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('模拟每两周皮下给药 150 mg，观察 52 周内的变化。模型假设每次剂量的 65% 立即吸收，清除率随时间变化。', 'Follow 150 mg SC doses every 2 weeks for 52 weeks. The model assumes immediate absorption of 65% of each dose and time-varying clearance.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_ADA))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('免疫原性特征与检测药物耐受性', 'Immunogenicity and assay drug tolerance')}
          </h4>
          <Slider
            label={t('ADA 清除率加速倍数（作用充分时）', 'Clearance multiplier at full ADA effect')}
            value={inp.adaClMultiplier}
            {...sliderDomains.ada_clearance_impact.adaClMultiplier}
            onChange={(v) => setInp((p) => ({ ...p, adaClMultiplier: v }))}
          />
          <Slider
            label={t('ADA 开始起作用的周次', 'Week ADA effects begin')}
            value={inp.adaOnsetWeek}
            {...sliderDomains.ada_clearance_impact.adaOnsetWeek}
            onChange={(v) => setInp((p) => ({ ...p, adaOnsetWeek: v }))}
          />
          <Slider
            label={t('ADA 检测方法药物耐受性上限', 'Drug tolerance limit of the ADA assay')}
            value={inp.assayDrugTolerance_ugMl}
            {...sliderDomains.ada_clearance_impact.assayDrugTolerance_ugMl}
            onChange={(v) => setInp((p) => ({ ...p, assayDrugTolerance_ugMl: v }))}
          />
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={inp.isNeutralizing}
              onChange={(e) => setInp((p) => ({ ...p, isNeutralizing: e.target.checked }))}
              className="h-4 w-4 rounded accent-rose-600"
            />
            {t('具备中和活性（NAb 提高表观 EC50）', 'Neutralizing antibodies increase apparent EC50')}
          </label>

          <div
            className={`rounded-lg border p-2.5 text-xs ${
              res.falseNegativeRiskAtWeek12
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {res.falseNegativeRiskAtWeek12 ? (
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              )}
              {res.falseNegativeRiskAtWeek12
                ? t(`存在药物干扰风险。W12 ADA− 参照谷浓 (${res.week12TroughAdaNeg_ugMl}) > 方法耐受性 (${inp.assayDrugTolerance_ugMl} µg/mL)`, `Possible drug interference. The week 12 ADA− reference trough (${res.week12TroughAdaNeg_ugMl} µg/mL) exceeds assay tolerance (${inp.assayDrugTolerance_ugMl} µg/mL).`)
                : t(`W12 ADA− 参照谷浓未超过耐受性上限，仍需验证检测方法。`, 'The week 12 ADA− reference trough is within the tolerance limit. Assay validation is still needed.')}
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label={t('W12 谷浓 (ADA-)', 'Week 12 trough (ADA−)')} value={`${res.week12TroughAdaNeg_ugMl} µg/mL`} tone="indigo" />
            <KpiCard label={t('W52 谷浓 (ADA+)', 'Week 52 trough (ADA+)')} value={`${res.week52TroughAdaPos_ugMl} µg/mL`} tone={res.week52TroughAdaPos_ugMl < 5 ? 'rose' : 'emerald'} />
            <KpiCard label={t('W12 生物标志物降幅 (ADA+)', 'Week 12 biomarker reduction (ADA+)')} value={`${res.week12BiomarkerRedPct}%`} tone="emerald" sub={t('第 12 周相对基线', 'Change from baseline at week 12')} />
            <KpiCard label={t('W52 生物标志物降幅 (ADA+)', 'Week 52 biomarker reduction (ADA+)')} value={`${res.week52BiomarkerRedPct}%`} tone={res.week52BiomarkerRedPct < 35 ? 'rose' : 'emerald'} sub={t('第 52 周相对基线', 'Change from baseline at week 52')} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('52 周内两组的生物标志物降幅（左轴 %）和 ADA+ 组谷浓度（右轴 µg/mL）', 'Biomarker reduction in both groups (%, left) and ADA+ trough concentration (µg/mL, right) over 52 weeks')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="week" unit="w" fontSize={11} />
                  <YAxis yAxisId="left" domain={[0, 70]} unit="%" fontSize={11} />
                  <YAxis yAxisId="right" orientation="right" fontSize={11} />
                  <Tooltip labelFormatter={(w) => `Week ${w}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine yAxisId="right" y={inp.assayDrugTolerance_ugMl} ifOverflow="extendDomain" stroke="#f59e0b" strokeDasharray="4 4" label={{ value: t('方法药物耐受线', 'Assay tolerance'), fill: '#d97706', fontSize: 10 }} />
                  <Line yAxisId="left" type="monotone" dataKey="effectNegPct" name={t('ADA- 持久药效 (%)', 'ADA− effect (%)')} stroke="#059669" strokeWidth={2.2} dot={false} />
                  <Line yAxisId="left" type="monotone" dataKey="effectPosPct" name={inp.isNeutralizing ? t("ADA+/NAb+ 药效 (%)", 'ADA+/NAb+ effect (%)') : t("ADA+/NAb− 药效 (%)", 'ADA+/NAb− effect (%)')} stroke="#e11d48" strokeWidth={2.5} dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="troughPos_ugMl" name={t('ADA+ 血药谷浓 (µg/mL)', 'ADA+ trough (µg/mL)')} stroke="#6366f1" strokeDasharray="4 4" strokeWidth={1.8} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
