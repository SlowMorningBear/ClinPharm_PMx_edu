import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { simulateSirnaPkPd } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_SIRNA = {
  dose_mg: 284,
  includeMonth3Booster: true,
  maintenanceInterval_days: 180,
  hepaticUptakeFactor: 1.0,
  plasmaHalfLife_hr: 9,
};

export const SirnaPkPdSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_SIRNA));
  const res = useMemo(() => simulateSirnaPkPd(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('360 天模拟中，右轴表示血浆浓度，左轴表示 LDL-C 相对基线的变化。 每次输入的血浆脉冲只计算到第 5 天。图中每 3 天和输入日取点，不能由曲线判断何时低于定量限。', 'Over 360 days, the right axis shows plasma concentration and the left shows LDL-C change from baseline. Plasma pulses are modeled for only 5 days per dose. The plot samples every third day and on dosing days, so it cannot establish when levels fall below the limit of quantification.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_SIRNA))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('GalNAc-siRNA 给药与肝脏摄取参数', 'GalNAc-siRNA dosing and liver uptake')}
          </h4>
          <Slider
            label={t('单次皮下剂量 (Inclisiran=284mg)', 'SC dose (inclisiran 284 mg)')}
            value={inp.dose_mg}
            {...sliderDomains.sirna_pkpd_decouple.dose_mg}
            onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))}
          />
          <Slider
            label={t('维持给药间隔 (Q6M = 180d)', 'Maintenance interval (Q6M = 180 days)')}
            value={inp.maintenanceInterval_days}
            {...sliderDomains.sirna_pkpd_decouple.maintenanceInterval_days}
            onChange={(v) => setInp((p) => ({ ...p, maintenanceInterval_days: v }))}
          />
          <Slider
            label={t('肝脏 ASGPR 相对摄取倍数 (基准 1)', 'Relative hepatic ASGPR uptake (reference 1)')}
            value={inp.hepaticUptakeFactor}
            {...sliderDomains.sirna_pkpd_decouple.hepaticUptakeFactor}
            onChange={(v) => setInp((p) => ({ ...p, hepaticUptakeFactor: v }))}
          />
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={inp.includeMonth3Booster}
              onChange={(e) => setInp((p) => ({ ...p, includeMonth3Booster: e.target.checked }))}
              className="h-4 w-4 rounded accent-pharma-600"
            />
            {t('加入 Day 90 负荷针，维持间隔从该日起算', 'Include the month 3 loading dose and count maintenance intervals from day 90')}
          </label>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label={t('血浆峰浓度', 'Peak plasma concentration')} value={`${res.plasmaCmax_ngMl} ng/mL`} tone="slate" sub={t(`模型半衰期 ${inp.plasmaHalfLife_hr} 小时`, `Modeled half-life ${inp.plasmaHalfLife_hr} hours`)} />
            <KpiCard label={t('Day 180 LDL-C 变化', 'LDL-C change at day 180')} value={`-${res.day180LdlReductionPct}%`} tone="emerald" sub={t('第 180 天相对基线', 'Measured against the initial baseline')} />
            <KpiCard label={t('Day 360 LDL-C 变化', 'LDL-C change at day 360')} value={`-${res.day360LdlReductionPct}%`} tone="indigo" sub={t('第 360 天相对基线', 'Measured against the initial baseline')} />
            <KpiCard label={t('LDL-C 时间平均变化', 'Time-averaged LDL-C change')} value={`-${res.timeAveragedLdlReductionPct}%`} tone="emerald" sub={t('第 30 至 360 天的平均变化', 'Mean change over days 30–360')} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('血浆脉冲浓度（ng/mL，右轴）vs LDL-C 较基线变化百分比（%，左轴）', 'Plasma concentration (ng/mL, right) and LDL-C change from baseline (%, left)')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={11} />
                  <YAxis yAxisId="left" domain={[-65, 5]} unit="%" fontSize={11} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 750]} fontSize={11} />
                  <Tooltip labelFormatter={(d) => `Day ${d}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area yAxisId="right" type="monotone" dataKey="plasmaConc_ngMl" name={t('血浆瞬时浓度 (ng/mL)', 'Plasma concentration (ng/mL)')} stroke="#9333ea" fill="#d8b4fe" fillOpacity={0.45} strokeWidth={1.5} />
                  <Line yAxisId="left" type="monotone" dataKey="ldlChangePct" name={t('LDL-C 较基线变化 (%)', 'LDL-C change from baseline (%)')} stroke="#059669" strokeWidth={2.6} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
