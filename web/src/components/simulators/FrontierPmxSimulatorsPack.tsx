import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import { PrecisionSlider as SliderRow } from './PrecisionSlider';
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
  evaluateMcpModDoseFinding,
  simulateNeonatalOntogeny,
  simulatePulmonaryOipPbbm,
  simulateVaccinePersistence,
  type McpTrueShape,
} from '@web/engine/pkpdEngine';



// ============================================================================
// 33. Phase 2 MCP-Mod Dose-Finding Simulator (Bretz 2005 / FDA Fit-for-Purpose)
// ============================================================================
export const McpModDoseFindingSimulator: React.FC = () => {
  const t = useText();
  const p = useSimulatorPreset();
  const [trueShape, setTrueShape] = useState<McpTrueShape>(() => p.str('trueShape', 'QUADRATIC_UMBRELLA'));
  const [emaxEffect, setEmaxEffect] = useState(() => p.num('emaxEffect', 12));
  const [ed50, setEd50] = useState(() => p.num('ed50', 35));
  const [nPerArm, setNPerArm] = useState(() => p.num('nPerArm', 45));
  const [residualSd, setResidualSd] = useState(() => p.num('residualSd', 24));
  const [targetDelta, setTargetDelta] = useState(() => p.num('targetDelta', 9));

  const res = useMemo(
    () =>
      evaluateMcpModDoseFinding({
        trueShape,
        emaxEffect,
        ed50_mg: ed50,
        nPerArm,
        residualSd,
        targetDelta,
      }, t),
    [trueShape, emaxEffect, ed50, nPerArm, residualSd, targetDelta, t]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="text-xs font-bold uppercase tracking-wider text-pharma-700">
            {t('MCP-Mod 设计情景与候选模型', 'MCP-Mod design and candidate models')}
          </div>
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-700">{t('假设的剂量反应形状', 'Assumed dose–response curve')}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['EMAX', t('经典 Emax', 'Classic Emax')],
                  ['SIGMOID_EMAX', t('陡峭 SigEmax', 'Steep sigmoid Emax')],
                  ['QUADRATIC_UMBRELLA', t('伞形折返', 'Umbrella')],
                  ['LINEAR', t('线性上升', 'Linear increase')],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  onClick={() => setTrueShape(id)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    trueShape === id
                      ? 'bg-pharma-700 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <SliderRow label={t('效应尺度', 'Effect scale')} value={emaxEffect} {...sliderDomains.mcp_mod_dose_finding.emaxEffect} onChange={setEmaxEffect} />
          {(trueShape === 'EMAX' || trueShape === 'SIGMOID_EMAX') && (
            <SliderRow label={t('设定 ED50', 'Assumed ED50')} value={ed50} {...sliderDomains.mcp_mod_dose_finding.ed50} onChange={setEd50} />
          )}
          <SliderRow label={t('每剂量臂样本量 N (5 臂)', 'Sample size per arm (5 arms)')} value={nPerArm} {...sliderDomains.mcp_mod_dose_finding.nPerArm} onChange={setNPerArm} />
          <SliderRow label={t('终点残差标准差 σ', 'Endpoint residual SD σ')} value={residualSd} {...sliderDomains.mcp_mod_dose_finding.residualSd} onChange={setResidualSd} />
          <SliderRow label={t('临床相关阈值 Δ (MED)', 'Target difference for MED (Δ)')} value={targetDelta} {...sliderDomains.mcp_mod_dose_finding.targetDelta} onChange={setTargetDelta} />
        </div>

        <div className="space-y-3 lg:col-span-8">
          <p className="rounded-xl bg-sky-50 p-3 text-xs leading-relaxed text-sky-950">
            {t('根据 0、10、30、100、300 mg 五臂的假设均值计算理论信号。 两条参考线仅用于演示，未按试验设计校准。本页没有使用样本观测，不能确认 PoC、计算把握度或执行样本量重估。', 'Signals use assumed means at 0, 10, 30, 100 and 300 mg. Both reference lines are illustrative and uncalibrated. Without sample observations, this exercise cannot establish proof of concept, estimate power or re-estimate sample size.')}
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('最大对比信号', 'Largest contrast signal')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{res.maxMcpTStat}</div>
              <div className="text-[10px] text-slate-500">{t('参考线', 'Reference')} {res.contrastReference} · {res.reachesReference ? t('达到', 'meets') : t('未达', 'Below')}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('最大成对信号', 'Largest pairwise signal')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{res.maxPairwiseTStat}</div>
              <div className="text-[10px] text-slate-500">{t('参考线', 'Reference')} {res.pairwiseReference.toFixed(2)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('信号最高的候选', 'Highest-signal candidate')}</div>
              <div className="mt-1 text-xs font-bold text-pharma-700">{res.winningCandidate}</div>
              <div className="text-[10px] text-slate-500">{t('按未舍入信号比较', 'Compared before rounding')}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('网格 MED', 'Grid MED')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-pharma-700">
                {res.estimatedMed_mg ? `${res.estimatedMed_mg} mg` : res.reachesReference ? t('网格内无解', 'No grid solution') : t('未搜索', 'No search')}
              </div>
              <div className="text-[10px] text-slate-500">{t('2–300 mg，步长 2 mg', '2–300 mg in 2 mg steps')}</div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="h-56 rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 text-[11px] font-semibold text-slate-600">{t('设定曲线与演示拟合', 'Assumed and illustrative dose–response curves')}</div>
              <ResponsiveContainer width="100%" height="90%">
                <LineChart data={res.doseCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 300]} dataKey="dose_mg" tick={{ fontSize: 10 }} unit="mg" />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <ReferenceLine y={targetDelta} stroke="#d97706" strokeDasharray="4 4" label={{ value: 'MED Δ', fontSize: 10, fill: '#b45309' }} />
                  <Line type="monotone" dataKey="trueResponse" name={t('设定均值', 'Assumed means')} stroke="#0f172a" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="modelAvgPred" name={res.reachesReference ? t('模型平均预测', 'Model average') : t('单一候选', 'Single candidate')} stroke="#0284c7" strokeWidth={2.5} strokeDasharray="5 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="h-56 rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 text-[11px] font-semibold text-slate-600">{t('四种候选形状的理论信号（参考线', 'Theoretical signals for four shapes (reference')} {res.contrastReference}{t('）', ')')}</div>
              <ResponsiveContainer width="100%" height="90%">
                <BarChart data={res.candidateStats} layout="vertical" margin={{ left: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={105} />
                  <Tooltip />
                  <ReferenceLine x={res.contrastReference} stroke="#dc2626" strokeDasharray="3 3" />
                  <Bar dataKey="tStat" name={t('对比信号', 'Contrast signal')} fill="#0369a1" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            {res.verdictZh}
            <p className="mt-1">{t('入选候选的启发式权重按 exp(0.85 × ΔT) 归一化，ΔT 为候选信号减最高信号。这里未计算 AIC。', 'Heuristic weights for selected models normalize exp(0.85 × ΔT), with ΔT equal to candidate signal minus the maximum. No AIC calculation is involved.')}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 34. Neonatal & Infant Developmental Ontogeny PopPK/PBPK Simulator
// ============================================================================
export const NeonatalOntogenySimulator: React.FC = () => {
  const t = useText();
  const p = useSimulatorPreset();
  const [pmaWk, setPmaWk] = useState(() => p.num('pmaWk', 34));
  const [weightKg, setWeightKg] = useState(() => p.num('weightKg', 2.1));
  const [fRenal, setFRenal] = useState(() => p.num('fRenal', 0.85));
  const [doseMgKg, setDoseMgKg] = useState(() => p.num('doseMgKg', 15));
  const [intervalHr, setIntervalHr] = useState(() => p.num('intervalHr', 12));

  const res = useMemo(
    () =>
      simulateNeonatalOntogeny({
        postmenstrualAge_wk: pmaWk,
        bodyWeight_kg: weightKg,
        fractionRenal: fRenal,
        proposedDose_mgKg: doseMgKg,
        dosingInterval_hr: intervalHr,
      }, t),
    [pmaWk, weightKg, fRenal, doseMgKg, intervalHr, t]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="text-xs font-bold uppercase tracking-wider text-pharma-700">
            {t('Rhodin 2009 肾脏 + CYP3A4 成熟度定标', 'Rhodin 2009 renal maturation and CYP3A4 ontogeny')}
          </div>
          <SliderRow label={t('月经后年龄（PMA，出生时胎龄加出生后年龄）', 'Postmenstrual age (PMA, gestational age at birth plus postnatal age)')} value={pmaWk} {...sliderDomains.neonatal_ontogeny_pbpk.pmaWk} onChange={setPmaWk} />
          <SliderRow label={t('新生儿/婴幼儿体重 WT', 'Neonatal/infant weight')} value={weightKg} {...sliderDomains.neonatal_ontogeny_pbpk.weightKg} onChange={setWeightKg} />
          <SliderRow label={t('肾脏清除占比 f_renal', 'Renal clearance fraction f_renal')} value={fRenal} {...sliderDomains.neonatal_ontogeny_pbpk.fRenal} onChange={setFRenal} />
          <SliderRow label={t('每次给药剂量', 'Dose per administration')} value={doseMgKg} {...sliderDomains.neonatal_ontogeny_pbpk.doseMgKg} onChange={setDoseMgKg} />
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-700">{t('给药间隔 τ', 'Dosing interval τ')}</div>
            <div className="grid grid-cols-4 gap-1.5">
              {[6, 8, 12, 24].map((tau) => (
                <button
                  key={tau}
                  onClick={() => setIntervalHr(tau)}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    intervalHr === tau
                      ? 'bg-pharma-700 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Q{tau}H
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('综合成熟度 F_mat', 'Overall maturation F_mat')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-pharma-700">{res.combinedMaturationPct}%</div>
              <div className="text-[10px] text-slate-500">{t('肾', 'Renal')} {res.fMatRenalPct}{t('% / 肝', '% / hepatic')} {res.fMatHepaticPct}%</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('仅按体重的 0.75 次方缩放时的清除率高估倍数', 'CL overestimate with WT^0.75 alone')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-800">{res.naiveOverpredictionFold}×</div>
              <div className="text-[10px] text-slate-500">{t('与含成熟度的模型对照', 'Relative to maturation model')}</div>
            </div>
            <div className={`rounded-xl border p-3 ${res.withinTeachingWindow ? 'border-emerald-200 bg-emerald-50/70' : 'border-rose-200 bg-rose-50/70'}`}>
              <div className="text-[11px] font-medium text-slate-600">{t('相对成人 AUC24 比值', 'AUC24 relative to the adult reference')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{res.exposureRatioVsAdult}×</div>
              <div className="text-[10px] text-slate-500">{res.predictedAuc24_mgHrL} vs {res.adultTargetAuc24_mgHrL}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('等暴露反算值', 'Exposure-matched estimate')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-700">{res.recommendedDose_mgKg} mg/kg</div>
              <div className="text-[10px] text-slate-500">{t('匹配 Q', 'Match Q')}{intervalHr}H</div>
            </div>
          </div>

          <div className="h-60 rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-[11px] font-semibold text-slate-600">
              {t('月经后年龄 26–92 周的肾小球滤过率与肝脏 CYP3A4 成熟度', 'Maturation of GFR and hepatic CYP3A4 from 26 to 92 weeks PMA')}
            </div>
            <ResponsiveContainer width="100%" height="90%">
              <LineChart data={res.maturationCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" domain={[26, 92]} dataKey="pma_wk" tick={{ fontSize: 10 }} unit="w" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReferenceLine x={pmaWk} stroke="#dc2626" strokeDasharray="3 3" label={{ value: t(`当前 ${pmaWk} 周`, `Current age ${pmaWk} wk`), fontSize: 10, fill: '#dc2626' }} />
                <ReferenceLine x={47.7} stroke="#64748b" strokeDasharray="2 4" label={{ value: 'TM50=47.7w', fontSize: 9, fill: '#475569' }} />
                <Line type="monotone" dataKey="renalMatPct" name={t('肾小球滤过率成熟度（%）', 'GFR maturation (%)')} stroke="#0284c7" strokeWidth={2} />
                <Line type="monotone" dataKey="hepaticMatPct" name={t('肝脏 CYP3A4 成熟度（%）', 'CYP3A4 maturation (%)')} stroke="#7c3aed" strokeWidth={2} />
                <Line type="monotone" dataKey="combinedPct" name={t('综合成熟度（%）', 'Overall maturation (%)')} stroke="#059669" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            {res.safetyVerdictZh}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 35. Vaccine Humoral Persistence & Correlate of Protection (Khoury 2021)
// ============================================================================
export const VaccinePersistenceSimulator: React.FC = () => {
  const t = useText();
  const p = useSimulatorPreset();
  const [peakTiter, setPeakTiter] = useState(() => p.num('peakTiter', 3.2));
  const [llpcFrac, setLlpcFrac] = useState(() => p.num('llpcFrac', 0.15));
  const [slpcT12, setSlpcT12] = useState(() => p.num('slpcT12', 55));
  const [llpcT12, setLlpcT12] = useState(() => p.num('llpcT12', 730));
  const [variantDrop, setVariantDrop] = useState(() => p.num('variantDrop', 3.5));
  const [boosterMonth, setBoosterMonth] = useState(() => p.num('boosterMonth', 12));

  const res = useMemo(
    () =>
      simulateVaccinePersistence({
        peakTiterRatioVsConv: peakTiter,
        llpcFraction: llpcFrac,
        slpcHalfLife_days: slpcT12,
        llpcHalfLife_days: llpcT12,
        variantFoldDrop: variantDrop,
        boosterMonth,
      }, t),
    [peakTiter, llpcFrac, slpcT12, llpcT12, variantDrop, boosterMonth, t]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="text-xs font-bold uppercase tracking-wider text-pharma-700">
            {t('双指数抗体衰减 + Khoury 2021 CoP 保护模型', 'Biexponential antibody decay and Khoury 2021 correlate of protection')}
          </div>
          <SliderRow label={t('初免峰值滴度 (相对康复者)', 'Primary peak titer relative to convalescent mean')} value={peakTiter} {...sliderDomains.vaccine_immune_persistence.peakTiter} onChange={setPeakTiter} />
          <SliderRow label={t('长寿浆细胞比例 f_LLPC', 'Long-lived plasma cell fraction')} value={llpcFrac} {...sliderDomains.vaccine_immune_persistence.llpcFrac} onChange={setLlpcFrac} />
          <SliderRow label={t('短寿命浆母细胞半衰期', 'Short-lived plasmablast half-life')} value={slpcT12} {...sliderDomains.vaccine_immune_persistence.slpcT12} onChange={setSlpcT12} />
          <SliderRow label={t('长寿命浆细胞半衰期', 'Long-lived plasma cell half-life')} value={llpcT12} {...sliderDomains.vaccine_immune_persistence.llpcT12} onChange={setLlpcT12} />
          <SliderRow label={t('变异株中和逃逸折损', 'Variant neutralization loss')} value={variantDrop} {...sliderDomains.vaccine_immune_persistence.variantDrop} onChange={setVariantDrop} />
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-700">{t('加强针接种时机', 'Booster timing')}</div>
            <div className="grid grid-cols-5 gap-1">
              {[0, 6, 9, 12, 18].map((m) => (
                <button
                  key={m}
                  onClick={() => setBoosterMonth(m)}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    boosterMonth === m
                      ? 'bg-pharma-700 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {m === 0 ? t('不加强', 'No booster') : `M${m}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('M6 防感染保护力', 'Month 6 protection against infection')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-pharma-700">{res.veInfectionMonth6Pct}%</div>
              <div className="text-[10px] text-slate-500">{t('IC50 = 20.2% 康复值', '50% protection at 20.2% of convalescent mean')}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('M12 防感染保护力', 'Month 12 protection against infection')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{res.veInfectionMonth12Pct}%</div>
              <div className="text-[10px] text-slate-500">{t('终点为可检出感染', 'Endpoint is detectable infection')}</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('M12 防重症保护力', 'Month 12 protection against severe disease')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-800">{res.veSevereMonth12Pct}%</div>
              <div className="text-[10px] text-slate-500">{t('IC50 = 3.0% 康复值', '50% protection at 3.0% of convalescent mean')}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('防感染 VE≥50% 观测点数', 'Months sampled with VE ≥50% against infection')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-indigo-700">{res.monthsAbove50PctInfection} {t('/ 25 点', '/ 25 readings')}</div>
              <div className="text-[10px] text-slate-500">{t('第 0–24 月，每月一次', 'Monthly from month 0 to 24')}</div>
            </div>
          </div>

          <div className="h-60 rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-[11px] font-semibold text-slate-600">
              {t('24 个月模型保护力（加强当月为加强后读数）', 'Predicted protection over 24 months. The reading in the booster month includes the booster effect.')}
            </div>
            <ResponsiveContainer width="100%" height="90%">
              <LineChart data={res.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} unit="m" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReferenceLine y={50} stroke="#dc2626" strokeDasharray="3 3" label={{ value: t('50% 演示线', '50% reference'), fontSize: 10, fill: '#dc2626' }} />
                <Line type="monotone" dataKey="veInfectionPct" name={t('防感染保护力 VE%', 'VE against infection (%)')} stroke="#0284c7" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="veSeverePct" name={t('防重症保护力 VE%', 'VE against severe disease (%)')} stroke="#059669" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            {res.boosterVerdictZh}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 36. Pulmonary / OIP Regional Lung Deposition, Dissolution & MCC PBBM
// ============================================================================
export const PulmonaryOipPbbmSimulator: React.FC = () => {
  const t = useText();
  const p = useSimulatorPreset();
  const [mmad, setMmad] = useState(() => p.num('mmad', 3.2));
  const [pifr, setPifr] = useState(() => p.num('pifr', 60));
  const [kDiss, setKDiss] = useState(() => p.num('kDiss', 0.35));
  const [kMcc, setKMcc] = useState(() => p.num('kMcc', 0.35));
  const [oralF, setOralF] = useState(() => p.num('oralF', 15));
  const [charcoalBlock, setCharcoalBlock] = useState(() => p.bool('charcoalBlock', true));

  const res = useMemo(
    () =>
      simulatePulmonaryOipPbbm({
        mmad_um: mmad,
        pifr_Lmin: pifr,
        dissolutionRate_perHr: kDiss,
        mccRate_perHr: kMcc,
        oralBioavailabilityPct: oralF,
        charcoalBlock,
      }, t),
    [mmad, pifr, kDiss, kMcc, oralF, charcoalBlock, t]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="text-xs font-bold uppercase tracking-wider text-pharma-700">
            {t('经口吸入 OIP 肺部区域 PBBM & 活性炭阻断', 'Regional lung absorption and charcoal blockade after inhalation')}
          </div>
          <SliderRow label={t('空气动力学粒径 MMAD', 'Mass median aerodynamic diameter (MMAD)')} value={mmad} {...sliderDomains.pulmonary_oip_pbbm.mmad} onChange={setMmad} />
          <SliderRow label={t('吸气峰流速 PIFR', 'Peak inspiratory flow rate')} value={pifr} {...sliderDomains.pulmonary_oip_pbbm.pifr} onChange={setPifr} />
          <SliderRow label={t('肺液溶出速率 k_diss', 'Dissolution in lung fluid k_diss')} value={kDiss} {...sliderDomains.pulmonary_oip_pbbm.kDiss} onChange={setKDiss} />
          <SliderRow label={t('中央气道纤毛清除 k_MCC', 'Central mucociliary clearance k_MCC')} value={kMcc} {...sliderDomains.pulmonary_oip_pbbm.kMcc} onChange={setKMcc} />
          <SliderRow label={t('吞咽胃肠口服生物利用度 F_oral', 'Oral bioavailability of swallowed drug')} value={oralF} {...sliderDomains.pulmonary_oip_pbbm.oralF} onChange={setOralF} />
          <button
            onClick={() => setCharcoalBlock((v) => !v)}
            className={`w-full rounded-lg px-3 py-2 text-xs font-bold transition ${
              charcoalBlock
                ? 'bg-emerald-700 text-white'
                : 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
            }`}
          >
            {charcoalBlock ? t('已启用 Charcoal Block（屏蔽胃肠吸收）', 'Charcoal on (GI absorption blocked)') : t('未启用 Charcoal Block（包含胃肠吸收）', 'Charcoal off (GI absorption included)')}
          </button>
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('区域沉积 (中央 / 肺泡)', 'Deposition (central / alveolar)')}</div>
              <div className="mt-1 font-mono text-base font-bold text-pharma-700">
                {res.centralDepositPct}% / {res.peripheralDepositPct}%
              </div>
              <div className="text-[10px] text-slate-500">C/P = {res.cpRatio}{t('；口咽吞咽', ', swallowed')} {res.swallowedPct}%</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('模型肺部吸收比例', 'Modeled pulmonary fraction')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-800">{res.lungBioavailablePct}%</div>
              <div className="text-[10px] text-slate-500">{t('最终经肺吸收量 / 吸入剂量', 'Fraction of inhaled dose ultimately absorbed via lungs')}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('血浆 Cmax / AUC24', 'Plasma Cmax / AUC24')}</div>
              <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                {res.cmax_pgML} / {res.auc24_pgHrML}
              </div>
              <div className="text-[10px] text-slate-500">pg/mL · pg·hr/mL</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('胃肠吸收贡献', 'GI contribution from swallowed drug')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-800">{res.giContributionPct}%</div>
              <div className="text-[10px] text-slate-500">{t('未阻断时占 AUC₀–₂₄', 'Share of unblocked AUC₀–₂₄')}</div>
            </div>
          </div>

          <div className="h-60 rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-[11px] font-semibold text-slate-600">
              {t('吸入 500 µg 后的 24 小时血浆浓度。蓝线为阻断胃肠吸收，橙线为未阻断。开关仅切换峰浓度和 AUC 读数。', 'Plasma PK for 24 h after a 500 µg DPI dose. Blue shows pulmonary exposure with charcoal, orange shows total exposure without it. The toggle selects the Cmax and AUC readings.')}
            </div>
            <ResponsiveContainer width="100%" height="90%">
              <LineChart data={res.pkSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hour" tick={{ fontSize: 10 }} unit="h" />
                <YAxis tick={{ fontSize: 10 }} unit=" pg/mL" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Line type="monotone" dataKey="blockedConc_pgML" name={t('Charcoal-Block 纯肺部 PK', 'Pulmonary PK with charcoal')} stroke="#0284c7" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="unblockedConc_pgML" name={t('未阻断总血浆 PK (含 GI)', 'Total PK including GI')} stroke="#d97706" strokeWidth={2} strokeDasharray="5 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            {res.beInsightZh}
          </div>
        </div>
      </div>
    </div>
  );
};
