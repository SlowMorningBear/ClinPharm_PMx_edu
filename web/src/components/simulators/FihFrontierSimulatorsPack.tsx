import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import { useSliderLabel } from './useSliderLabel';
import {
  Bar,
  BarChart,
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
import {
  evaluateFihSafetyAndMist,
  evaluateFihStartingDose,
  simulateFihSadMadEscalation,
  simulateHumanPkPrediction,
  type FihEscalationScheme,
  type FihModalityMode,
  type FihToxSpecies,
} from '@web/engine/pkpdEngine';

const SliderRow: React.FC<{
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
      <span className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#444746]">{label}</span>
        <span aria-hidden="true" className="font-mono font-semibold text-[#1967d2]">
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
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer"
      />
    </label>
  );
};

// ============================================================================
// 37. Pre-IND FIH Starting Dose Triangulation (FDA 2005 / ICH S9 / EMA MABEL)
// ============================================================================
export const FihStartingDoseSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [modalityMode, setModalityMode] = useState<FihModalityMode>(() => p.str('modalityMode', 'NON_ONC_SMALL_MOL'));
  const [toxSpecies, setToxSpecies] = useState<FihToxSpecies>(() => p.str('toxSpecies', 'CYNO'));
  const [noael, setNoael] = useState(() => p.num('noael', 10));
  const [sf, setSf] = useState(() => p.num('sf', 10));
  const [ec20, setEc20] = useState(() => p.num('ec20', 2.0));
  const [affinityRatio, setAffinityRatio] = useState(() => p.num('affinityRatio', 4.0));
  const [clLhr, setClLhr] = useState(() => p.num('clLhr', 12));
  const [mwDa, setMwDa] = useState(() => p.num('mwDa', 500));

  const res = useMemo(
    () =>
      evaluateFihStartingDose({
        modalityMode,
        toxSpecies,
        noaelOrStd10_mgKg: noael,
        safetyFactor: sf,
        humanEc20_nM: ec20,
        humanVsToxAffinityRatio: affinityRatio,
        predHumanCl_Lhr: clLhr,
        mw_Da: mwDa,
      }),
    [modalityMode, toxSpecies, noael, sf, ec20, affinityRatio, clLhr, mwDa]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 lg:col-span-4">
          <div className="text-xs font-semibold text-[#1967d2]">
            FIH 起始剂量三角互证参数（FDA 2005 / ICH S9 / MABEL）
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['NON_ONC_SMALL_MOL', '非肿瘤小分子'],
                ['ONCOLOGY_ICH_S9', '肿瘤 ICH S9'],
                ['HIGH_RISK_BIOLOGIC', '高风险激动生物药'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                onClick={() => setModalityMode(id)}
                className={`rounded-full px-2 py-1.5 text-[11px] font-medium transition ${
                  modalityMode === id
                    ? 'bg-[#1a73e8] text-white'
                    : 'border border-[#dadce0] bg-white text-[#444746]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['RAT', '大鼠 (Km=6)'],
                ['DOG', '比格犬 (Km=20)'],
                ['CYNO', '食蟹猴 (Km=12)'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                onClick={() => setToxSpecies(id)}
                className={`rounded-full px-2 py-1 text-[11px] font-medium transition ${
                  toxSpecies === id
                    ? 'bg-[#d3e3fd] text-[#041e49]'
                    : 'border border-[#dadce0] bg-white text-[#444746]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <SliderRow label="动物 NOAEL / STD10 / HNSTD" value={noael} min={0.5} max={100} step={0.5} unit=" mg/kg" onChange={setNoael} />
          <SliderRow label="FDA 2005 安全系数 SF" value={sf} min={10} max={100} step={5} unit="×" onChange={setSf} />
          <SliderRow label="人源体外 MABEL EC20" value={ec20} min={0.05} max={50} step={0.05} unit=" nM" onChange={setEc20} />
          <SliderRow label="人/动物靶点亲和力敏化比" value={affinityRatio} min={0.5} max={25} step={0.5} unit="×" onChange={setAffinityRatio} />
          <SliderRow label="预测人清除率 CL" value={clLhr} min={0.01} max={60} step={0.001} unit=" L/hr" onChange={setClLhr} />
          <SliderRow label="分子量 MW" value={mwDa} min={300} max={150000} step={10} unit=" Da" onChange={setMwDa} />
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">人等效剂量 HED (60 kg)</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1f1f1f]">{res.hed_mg} mg</div>
              <div className="text-[10px] text-[#5f6368]">FDA 2005 BSA 缩放</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">NOAEL MRSD / ICH S9</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#1f1f1f]">
                {res.noaelMrsd_mg} / {res.ichS9Dose_mg} mg
              </div>
              <div className="text-[10px] text-[#5f6368]">毒理学上限基准</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">药理 MABEL (EC20)</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#b06000]">{res.mabelDose_mg} mg</div>
              <div className="text-[10px] text-[#5f6368]">MRSD/MABEL = {res.noaelToMabelFold}×</div>
            </div>
            <div className="rounded-2xl border border-[#a8c7fa] bg-[#e8f0fe]/60 p-3">
              <div className="text-[11px] text-[#0b57d0]">FIH 课堂比较值</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#041e49]">{res.recommendedStartDose_mg} mg</div>
              <div className="text-[10px] text-[#1967d2]">{res.governingRule}</div>
            </div>
          </div>

          <div className="h-56 rounded-2xl border border-[#dadce0] bg-white p-3">
            <div className="mb-1 text-[11px] font-medium text-[#5f6368]">四种 FIH 起始剂量方法对比（mg）</div>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart data={res.bars}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                <XAxis dataKey="method" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} unit=" mg" />
                <Tooltip />
                <Bar dataKey="dose_mg" name="估算起始剂量 (mg)" fill="#1a73e8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] px-4 py-3 text-xs text-[#444746]">
            {res.verdictZh}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 38. Preclinical-to-Human PK Prediction (Mahmood RoE / Cyno fu / IVIVE)
// ============================================================================
export const HumanPkPredictionSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [ratCl, setRatCl] = useState(() => p.num('ratCl', 25));
  const [dogCl, setDogCl] = useState(() => p.num('dogCl', 14));
  const [cynoCl, setCynoCl] = useState(() => p.num('cynoCl', 12));
  const [fuRatio, setFuRatio] = useState(() => p.num('fuRatio', 1.2));
  const [hepClint, setHepClint] = useState(() => p.num('hepClint', 18));
  const [aoFrac, setAoFrac] = useState(() => p.num('aoFrac', 0.0));

  const res = useMemo(
    () =>
      simulateHumanPkPrediction({
        ratCl_mLminKg: ratCl,
        dogCl_mLminKg: dogCl,
        cynoCl_mLminKg: cynoCl,
        fuHumanToCynoRatio: fuRatio,
        hepClint_uLmin1e6: hepClint,
        nonCypAoFraction: aoFrac,
      }),
    [ratCl, dogCl, cynoCl, fuRatio, hepClint, aoFrac]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 lg:col-span-4">
          <div className="text-xs font-semibold text-[#1967d2]">
            多物种异速缩放（Mahmood RoE）与肝细胞 IVIVE 参数
          </div>
          <SliderRow label="大鼠清除率 CL (0.25 kg)" value={ratCl} min={2} max={100} step={1} unit=" mL/min/kg" onChange={setRatCl} />
          <SliderRow label="食蟹猴清除率 CL (5 kg)" value={cynoCl} min={1} max={40} step={0.5} unit=" mL/min/kg" onChange={setCynoCl} />
          <SliderRow label="比格犬清除率 CL (10 kg)" value={dogCl} min={1} max={40} step={0.5} unit=" mL/min/kg" onChange={setDogCl} />
          <SliderRow label="血浆游离分数比 fu_人/fu_猴" value={fuRatio} min={0.2} max={5.0} step={0.1} unit="×" onChange={setFuRatio} />
          <SliderRow label="人肝细胞 CL_int,u" value={hepClint} min={1} max={150} step={1} unit=" µL/min/10^6" onChange={setHepClint} />
          <SliderRow label="非 CYP 醛氧化酶（AO）占比" value={aoFrac} min={0} max={0.8} step={0.05} onChange={setAoFrac} />
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className={`rounded-2xl border p-3 ${res.verticalAllometryAlert ? 'border-[#f28b82] bg-[#fce8e6]/60' : 'border-[#dadce0] bg-white'}`}>
              <div className="text-[11px] text-[#5f6368]">异速缩放指数 b</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1f1f1f]">{res.allometricExponentB}</div>
              <div className="text-[10px] text-[#5f6368]">{res.roeMethodUsed}</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">Mahmood RoE 预测 CL</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1967d2]">{res.roeCorrectedCl_Lhr} L/h</div>
              <div className="text-[10px] text-[#5f6368]">朴素缩放 {res.simpleAllometryCl_Lhr} L/h</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">食蟹猴 fu 校正 CL</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#137333]">{res.cynoFuScaledCl_Lhr} L/h</div>
              <div className="text-[10px] text-[#5f6368]">单物种外推</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">肝细胞 IVIVE vs AO 情景</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#b06000]">
                {res.naiveIviveCl_Lhr} / {res.aoAdjustedTrueCl_Lhr} L/h
              </div>
              <div className="text-[10px] text-[#5f6368]">Well-Stirred 肝脏模型</div>
            </div>
          </div>

          <div className="h-56 rounded-2xl border border-[#dadce0] bg-white p-3">
            <div className="mb-1 text-[11px] font-medium text-[#5f6368]">五种方法预测人全身清除率对比（L/hr）</div>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart data={res.comparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                <XAxis dataKey="method" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} unit=" L/h" />
                <Tooltip />
                <Bar dataKey="cl_Lhr" name="预测人 CL (L/hr)" fill="#007b83" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] px-4 py-3 text-xs text-[#444746]">
            {res.verdictZh}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 39. FIH SAD/MAD Escalation, Power Proportionality & Exposure Cap Simulator
// ============================================================================
export const FihSadMadEscalationSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [startDose, setStartDose] = useState(() => p.num('startDose', 10));
  const [scheme, setScheme] = useState<FihEscalationScheme>(() => p.str('scheme', 'TWO_FOLD_STANDARD'));
  const [beta, setBeta] = useState(() => p.num('beta', 1.35));
  const [halfLife, setHalfLife] = useState(() => p.num('halfLife', 24));
  const [tau, setTau] = useState(() => p.num('tau', 24));
  const [cap, setCap] = useState(() => p.num('cap', 350));

  const res = useMemo(
    () =>
      simulateFihSadMadEscalation({
        startDose_mg: startDose,
        escalationScheme: scheme,
        powerBeta: beta,
        halfLife_hr: halfLife,
        dosingInterval_hr: tau,
        noaelAucCap_ugHrMl: cap,
      }),
    [startDose, scheme, beta, halfLife, tau, cap]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 lg:col-span-4">
          <div className="text-xs font-semibold text-[#1967d2]">
            FIH SAD/MAD 爬坡策略与幂模型非线性参数
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['MODIFIED_FIBONACCI', '改良斐波那契'],
                ['TWO_FOLD_STANDARD', '2× 标准翻倍'],
                ['ATD_THEN_BOIN', 'ATD → BOIN'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                onClick={() => setScheme(id)}
                className={`rounded-full px-2 py-1.5 text-[11px] font-medium transition ${
                  scheme === id ? 'bg-[#1a73e8] text-white' : 'border border-[#dadce0] bg-white text-[#444746]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <SliderRow label="Cohort 1 起始剂量" value={startDose} min={1} max={50} step={1} unit=" mg" onChange={setStartDose} />
          <SliderRow label="剂量比例幂指数 β (1.0=线性)" value={beta} min={0.55} max={1.55} step={0.01} onChange={setBeta} />
          <SliderRow label="消除半衰期 t1/2" value={halfLife} min={4} max={144} step={1} unit=" hr" onChange={setHalfLife} />
          <SliderRow label="GLP NOAEL 暴露红线 Cap" value={cap} min={50} max={1000} step={5} unit=" µg·h/mL" onChange={setCap} />
          <div className="grid grid-cols-2 gap-1.5">
            {[12, 24, 168].map((t) => (
              <button
                key={t}
                aria-pressed={tau === t}
                onClick={() => setTau(t)}
                className={`rounded-full py-1.5 text-xs font-medium transition ${
                  tau === t ? 'bg-[#d3e3fd] text-[#041e49]' : 'border border-[#dadce0] bg-white text-[#444746]'
                }`}
              >
                MAD Q{t}H
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">MAD 理论蓄积比 R_ac</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1967d2]">{res.accumulationRatioRac}×</div>
              <div className="text-[10px] text-[#5f6368]">t1/2={halfLife}h, Q{tau}H</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">首个超限队列</div>
              <div className={`mt-1 font-mono text-lg font-semibold ${res.capStatus === 'ALL_WITHIN' ? 'text-[#137333]' : 'text-[#c5221f]'}`}>
                {res.stoppingCohortIndex === null ? '未超限' : `Cohort ${res.stoppingCohortIndex}`}
              </div>
              <div className="text-[10px] text-[#5f6368]">AUC &gt; {cap} µg·h/mL</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">未超限队列中的最高剂量</div>
              {res.maxSafeCohortDose_mg === null ? (
                <div className="mt-1 text-sm font-semibold text-[#c5221f]">无符合条件的队列</div>
              ) : (
                <div className="mt-1 font-mono text-lg font-semibold text-[#137333]">{res.maxSafeCohortDose_mg} mg</div>
              )}
              <div className="text-[10px] text-[#5f6368]">仅比较图中队列</div>
            </div>
          </div>

          <div className="h-56 rounded-2xl border border-[#dadce0] bg-white p-3">
            <div className="mb-1 text-[11px] font-medium text-[#5f6368]">Cohort 1–6 单次 SAD vs 稳态 MAD AUC 及 NOAEL 红线</div>
            <ResponsiveContainer width="100%" height="90%">
              <LineChart data={res.cohorts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                <XAxis dataKey="cohort" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReferenceLine y={cap} stroke="#c5221f" strokeDasharray="4 4" label={{ value: 'NOAEL Cap', fontSize: 10, fill: '#c5221f' }} />
                <Line type="monotone" dataKey="sdAuc" name="SAD 单次 AUC" stroke="#1a73e8" strokeWidth={2} />
                <Line type="monotone" dataKey="madAucSs" name="MAD 稳态 AUC_ss" stroke="#b06000" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div role="status" className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] px-4 py-3 text-xs text-[#444746]">
            <p>{res.verdictZh}</p>
            <p className="mt-1">图中以首个给药间隔的模拟 AUC 乘以理论蓄积比，按未舍入值比较上限。这个倍率不能直接用于单次 AUC₀–∞。各队列独立比较，模型未模拟个体内滴定或耐受性，不能据此判断实际用药安全。</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 40. Pre-IND Safety Margin (Redfern hERG 30x, Species fu Shift & FDA MIST)
// ============================================================================
export const FihSafetyMistSimulator: React.FC = () => {
  const p = useSimulatorPreset();
  const [herg, setHerg] = useState(() => p.num('herg', 8));
  const [cmax, setCmax] = useState(() => p.num('cmax', 3.5));
  const [fuH, setFuH] = useState(() => p.num('fuH', 0.12));
  const [fuA, setFuA] = useState(() => p.num('fuA', 0.04));
  const [metPct, setMetPct] = useState(() => p.num('metPct', 16));
  const [metCov, setMetCov] = useState(() => p.num('metCov', 0.25));

  const res = useMemo(
    () =>
      evaluateFihSafetyAndMist({
        hergIc50_uM: herg,
        humanCmaxTotal_uM: cmax,
        fuHuman: fuH,
        fuToxSpecies: fuA,
        metabolitePctHumanAuc: metPct,
        animalToHumanMetabRatio: metCov,
      }),
    [herg, cmax, fuH, fuA, metPct, metCov]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 lg:col-span-4">
          <div className="text-xs font-semibold text-[#1967d2]">
            Pre-IND hERG / 种属 fu 漂移 / FDA 2020 MIST 核查
          </div>
          <SliderRow label="体外 hERG IC50" value={herg} min={0.5} max={100} step={0.5} unit=" µM" onChange={setHerg} />
          <SliderRow label="预测人治疗总 Cmax" value={cmax} min={0.1} max={20} step={0.1} unit=" µM" onChange={setCmax} />
          <SliderRow label="人血浆游离分数 fu_human" value={fuH} min={0.01} max={0.5} step={0.01} onChange={setFuH} />
          <SliderRow label="毒理动物游离分数 fu_tox" value={fuA} min={0.01} max={0.5} step={0.01} onChange={setFuA} />
          <SliderRow label="人代谢物占总相关暴露 %" value={metPct} min={2} max={45} step={1} unit="%" onChange={setMetPct} />
          <SliderRow label="毒理动物/人代谢物覆盖比" value={metCov} min={0.05} max={2.0} step={0.05} unit="×" onChange={setMetCov} />
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className={`rounded-2xl border p-3 ${res.passesRedfern30x ? 'border-[#81c995] bg-[#e6f4ea]/60' : 'border-[#f28b82] bg-[#fce8e6]/60'}`}>
              <div className="text-[11px] text-[#5f6368]">Redfern hERG 边际</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1f1f1f]">{res.hergSafetyMargin}×</div>
              <div className="text-[10px] text-[#5f6368]">课堂参照 ≥ 30×</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">人游离峰浓 Cmax,u</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1967d2]">{res.humanCmaxUnbound_uM} µM</div>
              <div className="text-[10px] text-[#5f6368]">Cmax × fu_human</div>
            </div>
            <div className={`rounded-2xl border p-3 ${res.unboundShiftFactor > 2 ? 'border-[#fdd663] bg-[#fef7e0]/70' : 'border-[#dadce0] bg-white'}`}>
              <div className="text-[11px] text-[#5f6368]">种属 fu 漂移倍率</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1f1f1f]">{res.unboundShiftFactor}×</div>
              <div className="text-[10px] text-[#5f6368]">fu_human / fu_tox</div>
            </div>
            <div className={`rounded-2xl border p-3 ${res.mistTriggered ? 'border-[#f28b82] bg-[#fce8e6]/60' : 'border-[#81c995] bg-[#e6f4ea]/60'}`}>
              <div className="text-[11px] text-[#5f6368]">MIST 教学筛查</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#1f1f1f]">
                {res.mistTriggered ? '触发复核' : '未触发'}
              </div>
              <div className="text-[10px] text-[#5f6368]">≥10% 且覆盖&lt;50%</div>
            </div>
          </div>

          <div className="h-56 rounded-2xl border border-[#dadce0] bg-white p-3">
            <div className="mb-1 text-[11px] font-medium text-[#5f6368]">安全药理与 MIST 指标 vs 监管门槛</div>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart data={res.metrics}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                <XAxis dataKey="item" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="value" name="当前输入或计算值" fill="#1a73e8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="threshold" name="课堂比较阈值" fill="#dadce0" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] px-4 py-3 text-xs text-[#444746]">
            {res.verdictZh}
          </div>
        </div>
      </div>
    </div>
  );
};
