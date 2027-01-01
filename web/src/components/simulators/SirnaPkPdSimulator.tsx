import { PlotMath } from '../PlotMath';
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
import { KpiCard, Slider, useDosePlot } from './TceMabelSudSimulator';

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
  const { plot, labelFormatter } = useDosePlot(res.series);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('模拟期为 360 天。右轴显示血浆浓度，左轴显示 LDL-C 相对基线的变化。模型仅计算每次给药后 5 天内的血浆浓度脉冲。图中每 3 天及给药当天取点。脉冲间连线仅示意，无法据此判断浓度何时低于定量下限。', 'Over 360 days, the right axis shows plasma concentration and the left shows LDL-C change from baseline. Plasma pulses are modeled for only 5 days per dose. Lines join samples every third day and on dosing days. They cannot establish when levels fall below the limit of quantification.')}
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
            {t('增加第 90 天的负荷剂量，并从当天起计算维持给药间隔', 'Include the day 90 loading dose and count maintenance intervals from that day')}
          </label>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label={t('血浆峰浓度', 'Peak plasma concentration')} value={`${res.plasmaCmax_ngMl} ng/mL`} tone="slate" sub={t(`模型半衰期 ${inp.plasmaHalfLife_hr} 小时`, `Modeled half-life ${inp.plasmaHalfLife_hr} hours`)} />
            <KpiCard label={t('第 180 天 LDL-C 变化', 'LDL-C change at day 180')} value={`-${res.day180LdlReductionPct}%`} tone="emerald" sub={t('相对初始基线', 'Relative to baseline')} />
            <KpiCard label={t('第 360 天 LDL-C 变化', 'LDL-C change at day 360')} value={`-${res.day360LdlReductionPct}%`} tone="indigo" sub={t('相对初始基线', 'Relative to baseline')} />
            <KpiCard label={t('LDL-C 时间平均变化', 'Time-averaged LDL-C change')} value={`-${res.timeAveragedLdlReductionPct}%`} tone="emerald" sub={t('第 30 至 360 天的平均变化', 'Mean change over days 30–360')} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('血浆脉冲浓度（ng/mL，右轴）vs LDL-C 较基线变化百分比（%，左轴）', 'Plasma concentration (ng/mL, right) and LDL-C change from baseline (%, left)')}
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={plot} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" type="number" domain={[0, 360]} unit="d" fontSize={11} />
                  <YAxis yAxisId="left" domain={[-65, 5]} unit="%" fontSize={11} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 750]} fontSize={11} />
                  <Tooltip labelFormatter={labelFormatter} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area yAxisId="right" type="linear" dataKey="plasmaConc_ngMl" name={t('血浆瞬时浓度 (ng/mL)', 'Plasma concentration (ng/mL)')} stroke="#9333ea" fill="#d8b4fe" fillOpacity={0.45} strokeWidth={1.5} />
                  <Line yAxisId="left" type="linear" dataKey="ldlChangePct" name={t('LDL-C 较基线变化 (%)', 'LDL-C change from baseline (%)')} stroke="#059669" strokeWidth={2.6} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="sirna_pkpd_decouple"
              rows={[
                {
                  latex: String.raw`\begin{aligned}d&=D/284,\quad u_i=t-t_i\\C(t)&=500d\sum_{0\le u_i\le5}2^{-24u_i/T_p}\end{aligned}`,
                  note: t(`第 0 天皮下注射 D mg。维持间隔为 ${inp.maintenanceInterval_days} 天，从第 0 天算起。若第 90 天追加负荷剂量，间隔改从该日算起。每剂血浆脉冲（ng/mL）仅保留 5 天，半衰期为 ${inp.plasmaHalfLife_hr} 小时。`, `Dosing starts with D mg SC on day 0. Count maintenance intervals of ${inp.maintenanceInterval_days} days from the optional day 90 booster or from day 0 without it. Each plasma pulse (ng/mL) lasts at most 5 days with half-life ${inp.plasmaHalfLife_hr} h.`),
                },
                {
                  latex: String.raw`\begin{aligned}R(0^-)&=0,\quad R(t_i^+)=R(t_i^-)+100df\\\dot R&=-\frac{\ln 2}{95}R,\quad I=\frac{0.58R}{14+R}\end{aligned}`,
                  note: t('f 为相对肝摄取倍数。肝内 RISC 负荷 R 以相对单位表示，半衰期为 95 天，决定抑制比例 I。', 'f is relative hepatic uptake. Hepatic RISC load R in scaled units decays with a 95-day half-life and determines fractional inhibition I.'),
                },
                {
                  latex: String.raw`\begin{aligned}L(0)&=100,\quad \dot L=\frac{\ln 2}{7}[100(1-I)-L]\\\Delta_{\rm LDL}(\%)&=L-100\end{aligned}`,
                  note: t('LDL-C 周转半衰期为 7 天。四阶龙格–库塔法每半天更新一次，L 限在基线的 25%–100%。', 'LDL-C turnover half-life is 7 days. RK4 updates every half day and bounds L at 25–100% of baseline.'),
                },
              ]}
              scope={t('模型假设给药时血浆浓度立即达峰并瞬时装载 RISC。每 3 天及给药日取点至第 360 天，不能从脉冲图推断吸收过程。', 'Plasma peaks and RISC loads instantly at dosing. Samples every 3 days and on dose days through day 360 cannot resolve absorption.')}
              example={t(`每剂 ${inp.dose_mg} mg 对应血浆脉冲峰值 ${res.plasmaCmax_ngMl} ng/mL。第 360 天 LDL-C 较基线下降 ${res.day360LdlReductionPct}%。`, `Each ${inp.dose_mg} mg dose gives a plasma pulse of ${res.plasmaCmax_ngMl} ng/mL. LDL-C is ${res.day360LdlReductionPct}% below baseline on day 360.`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
