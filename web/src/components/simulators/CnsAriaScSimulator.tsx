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
import { simulateCnsAriaScBridge, type CnsAriaInput } from '@web/engine/pkpdEngine';
import { KpiCard, Slider } from './TceMabelSudSimulator';

const DEFAULT_CNS: CnsAriaInput = {
  route: 'IV_Q2W',
  dose_mg: 750,
  scBioavailability: 0.52,
  apoeGenotype: 'HOMOZYGOTE',
  cl_Lday: 0.37,
};

export const CnsAriaScSimulator: React.FC = () => {
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_CNS));
  const res = useMemo(() => simulateCnsAriaScBridge(inp), [inp]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            onClick={() => setInp((p) => ({ ...p, route: 'IV_Q2W', dose_mg: 750 }))}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              inp.route === 'IV_Q2W' ? 'bg-white text-pharma-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            IV 10 mg/kg Q2W (750 mg)
          </button>
          <button
            onClick={() => setInp((p) => ({ ...p, route: 'SC_QW', dose_mg: 720 }))}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              inp.route === 'SC_QW' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            SC Autoinjector QW (720 mg)
          </button>
        </div>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_CNS))}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            给药途径、基因型与 PK 参数
          </h4>
          <div>
            <div className="mb-1 text-xs font-medium text-slate-700">APOE ε4 基因型分层</div>
            <div className="grid grid-cols-3 gap-1">
              {(['NON_CARRIER', 'HETEROZYGOTE', 'HOMOZYGOTE'] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setInp((p) => ({ ...p, apoeGenotype: g }))}
                  className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                    inp.apoeGenotype === g
                      ? 'bg-pharma-700 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200'
                  }`}
                >
                  {g === 'NON_CARRIER' ? '非携带' : g === 'HETEROZYGOTE' ? '杂合子' : '纯合子'}
                </button>
              ))}
            </div>
          </div>
          <Slider
            label={inp.route === 'IV_Q2W' ? 'IV 单次剂量 (Q2W)' : 'SC 单次剂量 (QW)'}
            value={inp.dose_mg}
            min={300}
            max={1000}
            step={10}
            unit="mg"
            onChange={(v) => setInp((p) => ({ ...p, dose_mg: v }))}
          />
          {inp.route === 'SC_QW' && (
            <Slider
              label="SC 绝对生物利用度 F"
              value={inp.scBioavailability}
              min={0.35}
              max={0.75}
              step={0.01}
              unit=""
              onChange={(v) => setInp((p) => ({ ...p, scBioavailability: v }))}
            />
          )}
          <Slider
            label="典型清除率 CL"
            value={inp.cl_Lday}
            min={0.22}
            max={0.65}
            step={0.01}
            unit="L/day"
            onChange={(v) => setInp((p) => ({ ...p, cl_Lday: v }))}
          />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label="稳态峰值 Cmax,ss"
              value={`${res.cmaxSs_ugMl} µg/mL`}
              tone={res.cmaxSs_ugMl > 200 ? 'rose' : 'emerald'}
              sub={`峰谷比 ${res.peakToTroughRatio}×`}
            />
            <KpiCard
              label="稳态均值 Cavg,ss"
              value={`${res.cavgSs_ugMl} µg/mL`}
              tone="indigo"
              sub="主导 PET 斑块清除"
            />
            <KpiCard
              label="预测 ARIA-E 风险"
              value={`${res.ariaEProbabilityPct}%`}
              tone={res.ariaEProbabilityPct > 22 ? 'rose' : res.ariaEProbabilityPct > 12 ? 'amber' : 'emerald'}
              sub="Cmax + APOE ε4 驱动"
            />
            <KpiCard
              label="18 个月斑块清除"
              value={`-${res.amyloidReduction18mPct}%`}
              tone="emerald"
              sub="Amyloid PET SUVR"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              16 周血浆暴露曲线（左轴）vs 淀粉样斑块负荷下降趋势（右轴）
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.series} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" unit="d" fontSize={11} />
                  <YAxis yAxisId="left" fontSize={11} label={{ value: '血清浓度 (µg/mL)', angle: -90, position: 'insideLeft', fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" domain={[40, 105]} unit="%" fontSize={11} />
                  <Tooltip labelFormatter={(d) => `Day ${d}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line yAxisId="left" type="monotone" dataKey="conc_ugMl" name="血药浓度 (µg/mL)" stroke="#006ec7" strokeWidth={2.2} dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="amyloidPlaquePct" name="残余斑块负荷 (%)" stroke="#10b981" strokeWidth={2.2} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
