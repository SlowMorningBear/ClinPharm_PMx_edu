import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import { useSliderLabel } from './useSliderLabel';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  BASE_POPPK_GOF,
  evaluatePopPkGofDiagnostics,
  simulateJointBiomarkerSurvival,
  simulateLocalPbbmIvptVbe,
  simulatePbpkTdiAutoInduction,
  type PopPkGofInput,
} from '@web/engine/pkpdEngine';

const RangeSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, unit = '', onChange }) => {
  const range = useSliderLabel(label, value, unit);
  return (
    <label htmlFor={range.id} className="block space-y-1">
      <span className="flex justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span aria-hidden="true" className="font-mono font-bold text-pharma-800">
          {value}
          {unit}
        </span>
      </span>
      <input
        {...range}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-pharma-600"
      />
    </label>
  );
};

const MetricTile: React.FC<{
  label: string;
  value: string;
  tone?: 'neutral' | 'good' | 'warn' | 'bad';
}> = ({ label, value, tone = 'neutral' }) => {
  const cls = {
    neutral: 'border-slate-200 bg-white text-slate-900',
    good: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
    warn: 'border-amber-200 bg-amber-50/70 text-amber-900',
    bad: 'border-rose-200 bg-rose-50/70 text-rose-900',
  }[tone];
  return (
    <div className={`rounded-xl border p-3 ${cls}`}>
      <div className="text-[11px] font-medium opacity-75">{label}</div>
      <div className="mt-0.5 font-mono text-base font-extrabold">{value}</div>
    </div>
  );
};

// ============================================================================
// 29. Interactive PopPK GOF Diagnostics, $MIX Subpop & SCM vs FFEM Forest Lab
// ============================================================================
export const PopPkGofDiagnosticsSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [spec, setSpec] = useState<PopPkGofInput>(() => p.merge(BASE_POPPK_GOF));

  const res = useMemo(() => evaluatePopPkGofDiagnostics(spec), [spec]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div className="text-xs font-bold text-slate-900">
          交互式 PopPK 结构与残差排错台 · 切换模型假设，比较同一批模拟观测上的残差与目标函数。
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <TogglePair
            label="1. 房室结构 (Compartment)"
            value={spec.structuralModel}
            options={[
              { id: 'ONE_CMT', label: '1-CMT（欠拟合）' },
              { id: 'TWO_CMT', label: '2-CMT（双指数）' },
            ]}
            onChange={(v) => setSpec((p) => ({ ...p, structuralModel: v as PopPkGofInput['structuralModel'] }))}
          />
          <TogglePair
            label="2. 吸收模型 (Absorption)"
            value={spec.absorptionModel}
            options={[
              { id: 'FIRST_ORDER', label: '普通一阶 Ka' },
              { id: 'ALAG_TRANSIT', label: 'ALAG / Transit' },
            ]}
            onChange={(v) => setSpec((p) => ({ ...p, absorptionModel: v as PopPkGofInput['absorptionModel'] }))}
          />
          <TogglePair
            label="3. 残差模型 (Residual Error)"
            value={spec.residualModel}
            options={[
              { id: 'ADDITIVE', label: '纯加和 (Additive)' },
              { id: 'PROPORTIONAL_COMBINED', label: '比例+加和 (Prop)' },
            ]}
            onChange={(v) => setSpec((p) => ({ ...p, residualModel: v as PopPkGofInput['residualModel'] }))}
          />
          <TogglePair
            label="4. 亚群分布 ($MIX)"
            value={spec.subpopModel}
            options={[
              { id: 'UNIMODAL', label: '单峰正态 η' },
              { id: 'MIXTURE_PM', label: '$MIX 慢代谢亚群' },
            ]}
            onChange={(v) => setSpec((p) => ({ ...p, subpopModel: v as PopPkGofInput['subpopModel'] }))}
          />
        </div>
      </div>

      <p className="text-xs leading-relaxed text-slate-600">
        基准 OFV {res.baseOfv}（1-CMT、普通一阶吸收、纯加和残差、单峰 η）。两个模型对同一组 240 条模拟观测计算条件高斯目标函数，
        ΔOFV 先按原值相减再保留一位小数。本练习使用预设参数，未拟合群体模型，差值仅用于演示。
      </p>
      <div className="grid gap-3 sm:grid-cols-4">
        <MetricTile
          label="OFV / ΔOFV（当前减基准）"
          value={`${res.ofv} (${res.deltaOfvVsBase > 0 ? '+' : ''}${res.deltaOfvVsBase})`}
          tone={res.allDiagnosticsClean ? 'good' : 'warn'}
        />
        <MetricTile
          label="CWRES 微笑偏倚 (24h−6h)"
          value={`${res.cwresSmileBias > 0 ? '+' : ''}${res.cwresSmileBias}`}
          tone={Math.abs(res.cwresSmileBias) < 0.45 ? 'good' : 'bad'}
        />
        <MetricTile
          label="|IWRES| 喇叭口比 (高/低)"
          value={`${res.iwresFunnelRatio}×`}
          tone={res.iwresFunnelRatio < 1.6 ? 'good' : 'bad'}
        />
        <MetricTile
          label="η_CL 提示与条件数 κ（规则示意）"
          value={`${res.etaBimodalDetected ? '提示检查双峰' : '已设混合模型'} · κ=${res.conditionNumber}`}
          tone={!res.etaBimodalDetected ? 'good' : 'bad'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="mb-1 text-[11px] font-bold text-slate-700">
            GOF-1: CWRES vs Time（1-CMT 呈现典型 U 型微笑偏倚）
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" dataKey="time_hr" name="Time" unit="h" fontSize={10} />
                <YAxis type="number" dataKey="cwres" domain={[-4, 4]} fontSize={10} />
                <ZAxis range={[22, 22]} />
                <Tooltip />
                <ReferenceLine y={0} stroke="#0f172a" strokeWidth={1.5} />
                <ReferenceLine y={2} stroke="#94a3b8" strokeDasharray="3 3" />
                <ReferenceLine y={-2} stroke="#94a3b8" strokeDasharray="3 3" />
                <Scatter name="CWRES" data={res.cwresVsTime} fill="#0284c7" fillOpacity={0.7} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="mb-1 text-[11px] font-bold text-slate-700">
            GOF-2: |IWRES| vs IPRED（纯加和残差呈现喇叭口异方差）
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" dataKey="ipred" name="IPRED" fontSize={10} />
                <YAxis type="number" dataKey="absIwres" domain={[0, 4.5]} fontSize={10} />
                <ZAxis range={[22, 22]} />
                <Tooltip />
                <ReferenceLine y={1.0} stroke="#059669" strokeDasharray="3 3" />
                <Scatter name="|IWRES|" data={res.cwresVsTime} fill="#e11d48" fillOpacity={0.7} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="mb-1 text-[11px] font-bold text-slate-700">
            GOF-3: η_CL 随机效应直方图（未加 $MIX 暴露左侧慢代谢次峰）
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={res.etaClHistogram} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="bin" fontSize={10} />
                <YAxis fontSize={10} />
                <Tooltip />
                <Bar dataKey="count" name="受试者数" fill={res.etaBimodalDetected ? '#f59e0b' : '#059669'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* FFEM Full Fixed Effect Covariate Forest Table */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
        <div className="mb-2 text-xs font-bold text-indigo-950">
          协变量森林图 · 固定教学示例，数据不随模型切换。分别阅读区间、示例 p 值和临床参考带。
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-indigo-200 text-[11px] text-indigo-900">
              <tr>
                <th className="py-1 pr-2">协变量 (Covariate)</th>
                <th className="py-1 pr-2">AUC GMR (90% CI)</th>
                <th className="py-1 pr-2">示例 p 值</th>
                <th className="py-1">区间与示例参考带的关系</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-100 font-mono text-[11px]">
              {res.ffemForestRows.map((row) => (
                <tr key={row.covariate}>
                  <td className="py-1.5 pr-2 font-sans font-semibold text-slate-800">{row.covariate}</td>
                  <td className="py-1.5 pr-2">
                    {row.gmr.toFixed(2)} [{row.ciLow.toFixed(2)}, {row.ciHigh.toFixed(2)}]
                  </td>
                  <td className="py-1.5 pr-2 text-slate-600">{row.pValue}</td>
                  <td className="py-1.5 font-sans">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        row.clinicallyRelevant
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {row.clinicallyRelevant ? '超出参考带 · 结合暴露反应评估' : '落在 [0.80,1.25] 内 · 仍需结合治疗窗'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 30. Whole-Body Hepatic-Gut PBPK + CYP3A4 TDI & Auto-Induction ODE Simulator
// ============================================================================
export const PbpkTdiAutoInductionSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [inhibitorConc, setInhibitorConc] = useState(() => p.num('inhibitorConc', 0.8));
  const [kinact, setKinact] = useState(() => p.num('kinact', 0.9));
  const [ki, setKi] = useState(() => p.num('ki', 1.2));
  const [emaxInd, setEmaxInd] = useState(() => p.num('emaxInd', 0.0));
  const [ec50Ind, setEc50Ind] = useState(() => p.num('ec50Ind', 1.5));
  const [cypT12, setCypT12] = useState(() => p.num('cypT12', 36));
  const [fm, setFm] = useState(() => p.num('fm', 0.85));
  const [fg0, setFg0] = useState(() => p.num('fg0', 0.55));

  const res = useMemo(
    () =>
      simulatePbpkTdiAutoInduction({
        inhibitorConc_uM: inhibitorConc,
        kinact_perHr: kinact,
        ki_uM: ki,
        emaxInduction: emaxInd,
        ec50Ind_uM: ec50Ind,
        cyp3a4HalfLife_hr: cypT12,
        victimFmCyp3a4: fm,
        victimFgBaseline: fg0,
      }),
    [inhibitorConc, kinact, ki, emaxInd, ec50Ind, cypT12, fm, fg0]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setInhibitorConc(0.8);
            setKinact(1.1);
            setKi(1.0);
            setEmaxInd(0);
          }}
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-800 hover:bg-rose-100"
        >
          预设 1：纯强 TDI（Ritonavir / Clarithromycin 型）
        </button>
        <button
          type="button"
          onClick={() => {
            setInhibitorConc(1.2);
            setKinact(0.0);
            setEmaxInd(8.0);
            setEc50Ind(1.0);
          }}
          className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800 hover:bg-sky-100"
        >
          预设 2：纯强诱导（Rifampin / Carbamazepine 型）
        </button>
        <button
          type="button"
          onClick={() => {
            setInhibitorConc(1.0);
            setKinact(0.5);
            setKi(1.5);
            setEmaxInd(6.0);
            setEc50Ind(1.2);
          }}
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
        >
          预设 3：TDI + 诱导混合净效应（先抑后诱博弈）
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <RangeSlider label="游离抑制/诱导浓度 I_u" value={inhibitorConc} min={0.05} max={4.0} step={0.05} unit=" µM" onChange={setInhibitorConc} />
        <RangeSlider label="TDI 最大灭活速率 k_inact" value={kinact} min={0} max={2.5} step={0.05} unit=" /h" onChange={setKinact} />
        <RangeSlider label="TDI 半数灭活常数 K_I" value={ki} min={0.2} max={8.0} step={0.2} unit=" µM" onChange={setKi} />
        <RangeSlider label="最大转录诱导倍数 E_max,ind" value={emaxInd} min={0} max={12} step={0.5} unit="×" onChange={setEmaxInd} />
        <RangeSlider label="诱导半数浓度 EC50,ind" value={ec50Ind} min={0.3} max={6.0} step={0.1} unit=" µM" onChange={setEc50Ind} />
        <RangeSlider label="肝 CYP3A4 酶周转 t1/2,deg" value={cypT12} min={18} max={72} step={2} unit=" h" onChange={setCypT12} />
        <RangeSlider label="底物肝 CYP3A4 占比 fm" value={fm} min={0.3} max={0.95} step={0.05} onChange={setFm} />
        <RangeSlider label="底物肠道基线透过率 Fg,0" value={fg0} min={0.3} max={0.95} step={0.05} onChange={setFg0} />
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <MetricTile
          label="Day 14 稳态底物 AUCR"
          value={`${res.day14Aucr}×`}
          tone={res.day14Aucr >= 5 || res.day14Aucr <= 0.25 ? 'bad' : res.day14Aucr >= 2 ? 'warn' : 'good'}
        />
        <MetricTile
          label="Day 14 肝/肠活性 CYP3A4"
          value={`${res.day14ActiveHepaticCypPct}% / ${res.day14ActiveGutCypPct}%`}
          tone="neutral"
        />
        <MetricTile
          label="停药 72h 后残余 AUCR (D17)"
          value={`${res.washoutDay3Aucr}×`}
          tone={res.washoutDay3Aucr >= 1.5 || res.washoutDay3Aucr <= 0.7 ? 'warn' : 'good'}
        />
        <MetricTile
          label="停药后酶活恢复至 80% 耗时"
          value={`${res.daysTo80PctRecovery} 天`}
          tone={res.daysTo80PctRecovery >= 4 ? 'warn' : 'good'}
        />
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={res.series} margin={{ top: 10, right: 20, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="day" unit="d" fontSize={11} />
            <YAxis yAxisId="left" unit="%" fontSize={11} />
            <YAxis yAxisId="right" orientation="right" unit="×" fontSize={11} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <ReferenceLine x={14} yAxisId="left" stroke="#64748b" strokeDasharray="4 4" label={{ value: 'Day 14 停药洗脱开始', position: 'insideTopRight', fontSize: 10 }} />
            <Line yAxisId="left" type="monotone" dataKey="hepaticCypPct" name="肝脏活性 CYP3A4 (%)" stroke="#0284c7" strokeWidth={2.4} dot={false} />
            <Line yAxisId="left" type="monotone" dataKey="gutCypPct" name="肠道活性 CYP3A4 (%)" stroke="#7c3aed" strokeDasharray="4 3" strokeWidth={2} dot={false} />
            <Line yAxisId="right" type="monotone" dataKey="victimAucr" name="底物实时 AUCR (×)" stroke="#e11d48" strokeWidth={2.6} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

// ============================================================================
// 31. Joint Longitudinal Biomarker–Survival Model & Immortal Time Bias
// ============================================================================
export const JointBiomarkerSurvivalSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [m0, setM0] = useState(() => p.num('m0', 35));
  const [kill, setKill] = useState(() => p.num('kill', 0.55));
  const [resRate, setResRate] = useState(() => p.num('resRate', 0.08));
  const [regrow, setRegrow] = useState(() => p.num('regrow', 0.14));
  const [alpha, setAlpha] = useState(() => p.num('alpha', 0.032));
  const [lmMo, setLmMo] = useState(() => p.num('lmMo', 6));

  const res = useMemo(
    () =>
      simulateJointBiomarkerSurvival({
        baselineMProtein_gL: m0,
        drugKillRate_perMo: kill,
        resistanceRate_perMo: resRate,
        regrowthRate_perMo: regrow,
        hazardAlphaLink: alpha,
        landmarkMonth: lmMo,
      }),
    [m0, kill, resRate, regrow, alpha, lmMo]
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <RangeSlider label="基线血清 M-蛋白 M0" value={m0} min={15} max={70} step={5} unit=" g/L" onChange={setM0} />
        <RangeSlider label="药物肿瘤杀伤速率 k_d" value={kill} min={0.15} max={1.0} step={0.05} unit=" /mo" onChange={setKill} />
        <RangeSlider label="耐药衰减速率 λ" value={resRate} min={0.02} max={0.2} step={0.01} unit=" /mo" onChange={setResRate} />
        <RangeSlider label="肿瘤自然再生速率 g" value={regrow} min={0.05} max={0.28} step={0.01} unit=" /mo" onChange={setRegrow} />
        <RangeSlider label="联合模型风险耦合系数 α" value={alpha} min={0.01} max={0.06} step={0.001} onChange={setAlpha} />
        <RangeSlider label="朴素应答者分类窗口 (永生偏倚)" value={lmMo} min={2} max={9} step={1} unit=" 月" onChange={setLmMo} />
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <MetricTile label="M-蛋白最低谷值 (Nadir)" value={`${res.nadirMProtein_gL} g/L`} tone={res.nadirMProtein_gL < 10 ? 'good' : 'warn'} />
        <MetricTile label="24 个月总生存率 (Joint OS)" value={`${res.month24OsPct}%`} tone={res.month24OsPct >= 60 ? 'good' : 'warn'} />
        <MetricTile label="联合模型无偏 HR (Joint)" value={`${res.jointUnbiasedHr}`} tone="good" />
        <MetricTile
          label="朴素应答者 HR (永生时间偏倚!)"
          value={`${res.naiveImmortalBiasHr} (虚夸 ${res.immortalBiasInflationPct}%)`}
          tone="bad"
        />
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={res.series} margin={{ top: 10, right: 20, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="month" unit="m" fontSize={11} />
            <YAxis yAxisId="left" domain={[0, 100]} unit="%" fontSize={11} />
            <YAxis yAxisId="right" orientation="right" unit="g/L" fontSize={11} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Line yAxisId="left" type="monotone" dataKey="jointOsPct" name="治疗组联合模型 OS (%)" stroke="#059669" strokeWidth={2.6} />
            <Line yAxisId="left" type="monotone" dataKey="controlOsPct" name="对照组 OS (%)" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={2} />
            <Line yAxisId="right" type="monotone" dataKey="mProtein_gL" name="纵向 M-蛋白轨迹 (g/L)" stroke="#0284c7" strokeWidth={2.2} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

// ============================================================================
// 32. FDA GDUFA Locally Acting Dermal PBPK & IVPT Virtual BE (VBE) Simulator
// ============================================================================
export const LocalPbbmIvptSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [visc, setVisc] = useState(() => p.num('visc', 1.15));
  const [sol, setSol] = useState(() => p.num('sol', 1.02));
  const [kp, setKp] = useState(() => p.num('kp', 0.002));
  const [cv, setCv] = useState(() => p.num('cv', 32));
  const [donors, setDonors] = useState(() => p.num('donors', 24));

  const res = useMemo(
    () =>
      simulateLocalPbbmIvptVbe({
        testViscosityRatio: visc,
        testSolubilityRatio: sol,
        stratumCorneumKp_cmHr: kp,
        ivptInterDonorCvPct: cv,
        nDonorsPerArm: donors,
      }),
    [visc, sol, kp, cv, donors]
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <RangeSlider label="Q3 黏度比 (Test/RLD)" value={visc} min={0.5} max={2.0} step={0.05} unit="×" onChange={setVisc} />
        <RangeSlider label="热力学活度/溶解度比" value={sol} min={0.7} max={1.4} step={0.02} unit="×" onChange={setSol} />
        <RangeSlider label="角质层渗透系数 K_p" value={kp} min={0.0005} max={0.005} step={0.0005} unit=" cm/h" onChange={setKp} />
        <RangeSlider label="离体人皮供体间变异 CV" value={cv} min={20} max={55} step={1} unit="%" onChange={setCv} />
        <RangeSlider label="配对供体样本量 N" value={donors} min={12} max={48} step={2} onChange={setDonors} />
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <MetricTile label="峰值透皮通量 J_max GMR" value={`${res.jmaxGmr}`} tone={res.jmaxGmr >= 0.85 && res.jmaxGmr <= 1.18 ? 'good' : 'bad'} />
        <MetricTile label="真皮层 AUC_dermis GMR" value={`${res.aucDermisGmr}`} tone={res.aucDermisGmr >= 0.85 && res.aucDermisGmr <= 1.18 ? 'good' : 'bad'} />
        <MetricTile label="配对 VBE 90% CI" value={`[${res.aucCiLow}, ${res.aucCiHigh}]`} tone={res.vbePass ? 'good' : 'bad'} />
        <MetricTile label="FDA GDUFA VBE 判定" value={res.vbePass ? 'PASS [0.80–1.25]' : 'FAIL 需调配方/扩N'} tone={res.vbePass ? 'good' : 'bad'} />
      </div>

      <div className={`rounded-xl border p-3 text-xs font-medium ${res.vbePass ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'}`}>
        {res.vbeVerdictZh}
      </div>

      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={res.fluxCurve} margin={{ top: 10, right: 20, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="hour" unit="h" fontSize={11} />
            <YAxis fontSize={11} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Line type="monotone" dataKey="rldFlux_ngCm2Hr" name="参比制剂 RLD 透皮通量 (ng/cm²/h)" stroke="#0f172a" strokeWidth={2.5} />
            <Line type="monotone" dataKey="testFlux_ngCm2Hr" name="受试制剂 Test 透皮通量 (ng/cm²/h)" stroke="#0284c7" strokeWidth={2.5} strokeDasharray="5 3" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

const TogglePair: React.FC<{
  label: string;
  value: string;
  options: Array<{ id: string; label: string }>;
  onChange: (val: string) => void;
}> = ({ label, value, options, onChange }) => (
  <div className="space-y-1">
    <div className="text-[11px] font-bold text-slate-700">{label}</div>
    <div className="grid grid-cols-2 gap-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
            value === o.id
              ? 'border-pharma-600 bg-pharma-700 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  </div>
);
