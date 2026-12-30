import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { simulateAdcMultiAnalyte } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_ADC = {
  dose_mgKg: 5.4,
  dar: 8,
  ddiAucFactor: 1.0,
  renalFactor: 1.0,
  linkerDeconjRate_perDay: 0.035,
};

export const AdcMultiAnalyteSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_ADC));
  const res = useMemo(() => simulateAdcMultiAnalyte(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          3 周期 Q3W 给药：对比 Intact ADC/Total Ab（µg/mL，左轴）与游离载荷 Free Payload（ng/mL，右轴）
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_ADC))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            ADC 给药、DDI 与肾功能情景
          </h4>
          <Slider
            label="Q3W 静脉剂量"
            value={inp.dose_mgKg}
            min={1.8}
            max={7.4}
            step={0.2}
            unit="mg/kg"
            onChange={(v) => setInp((p) => ({ ...p, dose_mgKg: v }))}
          />
          <Slider
            label="CYP3A/OATP DDI 载荷暴露倍数"
            value={inp.ddiAucFactor}
            min={1.0}
            max={2.5}
            step={0.05}
            unit="×"
            onChange={(v) => setInp((p) => ({ ...p, ddiAucFactor: v }))}
          />
          <Slider
            label="载荷清除相对倍数 (基准 1)"
            value={inp.renalFactor}
            min={0.5}
            max={1.1}
            step={0.05}
            unit="(1=正常)"
            onChange={(v) => setInp((p) => ({ ...p, renalFactor: v }))}
          />
          <Slider
            label="血浆接头脱偶联速率 k_dec"
            value={inp.linkerDeconjRate_perDay}
            min={0.01}
            max={0.08}
            step={0.005}
            unit="/day"
            onChange={(v) => setInp((p) => ({ ...p, linkerDeconjRate_perDay: v }))}
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              onClick={() => setInp({ ...DEFAULT_ADC, dose_mgKg: 5.4, ddiAucFactor: 1.22, renalFactor: 1.0 })}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
            >
              预设：Enhertu + 强 CYP3A (+22%)
            </button>
            <button
              onClick={() => setInp({ ...DEFAULT_ADC, dose_mgKg: 6.4, ddiAucFactor: 1.0, renalFactor: 0.65 })}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50"
            >
              预设：6.4 mg/kg + 中度肾损
            </button>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label="Intact ADC Cmax" value={`${res.adcCmax_ugMl} µg/mL`} tone="indigo" sub="几乎不受 DDI/肾损影响" />
            <KpiCard label="Free Payload Cmax" value={`${res.payloadCmax_ngMl} ng/mL`} tone="amber" sub={`C3 AUC: ${res.payloadAucCycle3_ngDayMl} ng·d/mL`} />
            <KpiCard
              label="模型 G≥3 中性粒减少"
              value={`${res.neutropeniaG3Pct}%`}
              tone={res.neutropeniaG3Pct > 30 ? 'rose' : 'emerald'}
              sub="主要由游离载荷驱动"
            />
            <KpiCard
              label="模型任何级别 ILD 风险"
              value={`${res.ildAnyGradePct}%`}
              tone={res.ildAnyGradePct > 14 ? 'rose' : 'amber'}
              sub="高暴露与中度肾损叠加上升"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              三分析物耦合 PK 曲线（注意游离载荷呈 Formation-Rate Limited 终末相！）
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={11} />
                  <YAxis yAxisId="left" fontSize={11} label={{ value: 'ADC / Total Ab (µg/mL)', angle: -90, position: 'insideLeft', fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" fontSize={11} label={{ value: 'Free Payload (ng/mL)', angle: 90, position: 'insideRight', fontSize: 10 }} />
                  <Tooltip labelFormatter={(d) => `Day ${d}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line yAxisId="left" type="monotone" dataKey="totalAb_ugMl" name="Total Antibody (µg/mL)" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.8} dot={false} />
                  <Line yAxisId="left" type="monotone" dataKey="adc_ugMl" name="Intact ADC (µg/mL)" stroke="#006ec7" strokeWidth={2.2} dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="payload_ngMl" name="Free Payload (ng/mL)" stroke="#e11d48" strokeWidth={2.4} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
