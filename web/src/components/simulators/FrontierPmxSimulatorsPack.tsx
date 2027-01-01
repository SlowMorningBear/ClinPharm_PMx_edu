import { PlotMath } from '../PlotMath';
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
  const dose100 = res.doseCurve.find(row => row.dose_mg === 100)!;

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

          <PlotMath
            model="mcp_mod_dose_finding"
            rows={[
              {
                latex: String.raw`\begin{aligned}H(a,h)&=\frac{d^h}{a^h+d^h},\quad x=d/150\\U(c)&=\max(0,x-cx^2)\\\mu(d)/E&\in\{H(a,1),H(a,2.5),\\&\qquad 2.2U(0.55),d/300\}\end{aligned}`,
                note: t('折线图横轴为剂量 d（mg），纵轴为相对安慰剂的效应（分）。按按钮顺序选取均值 μ，前两种用 ED50 = a（mg）。效应尺度 E、标准差 σ 和目标 Δ 均以分计。', 'Plot effect versus placebo (points) against dose d (mg). Select mean μ in button order. Only the first two functions use ED50 a (mg). Effect scale E, SD σ and target Δ are in points.'),
              },
              {
                latex: String.raw`\begin{aligned}f_j(d)&\in\{H(30,1),H(60,3),U(0.52),d/300\}\\c_j&=\frac{f_j-\bar f_j}{\|f_j-\bar f_j\|_2}\\T_j&=\frac{\sqrt N}{\sigma}c_j^\top\mu\\T_{\rm pair}&=\frac{\max_i(\mu_i-\mu_0)}{\sigma\sqrt{2/N}}\end{aligned}`,
                note: t('四条候选曲线在 0、10、30、100、300 mg 处构成向量。每臂 N 人，横条表示有正负之分的标准化对比信号，最大成对信号（各剂量对安慰剂）另与 2.50 比较。T ≥ 2.18 的候选入选，若均未达标则仅显示最高者。', 'Evaluate each candidate at 0, 10, 30, 100 and 300 mg. Horizontal bars show standardized contrasts for N per arm. Compare the largest active–placebo signal separately with 2.50. Keep candidates with T ≥ 2.18. If none qualify, display only the strongest.'),
              },
              {
                latex: String.raw`\begin{aligned}w_j&=\frac{e^{0.85(T_j-T_{\max})}}{\sum_{k\in S}e^{0.85(T_k-T_{\max})}}\\\hat\mu(d)&=\sum_{j\in S}w_j\,\frac{f_j^\top\mu}{f_j^\top f_j}f_j(d)\end{aligned}`,
                note: t('在保留的集合 S 内，以零截距最小二乘估计振幅再加权。仅当有候选达标时，才从 2 到 300 mg 每隔 2 mg 查找预测值首次达到 Δ 的剂量。', 'For the retained set S, weight the zero-intercept least-squares fits. Only if a candidate qualifies, search 2 to 300 mg in 2 mg steps for the first prediction at or above Δ.'),
              },
            ]}
            scope={t('假设各臂独立、等样本量且方差相同。信号来自设定均值，未经多重性校准，网格 MED 不能确证疗效。', 'Arms are independent with equal size and variance. Signals use assumed means without multiplicity calibration. The grid MED cannot establish efficacy.')}
            example={t(`100 mg 时，设定均值为 ${dose100.trueResponse}，预测为 ${dose100.modelAvgPred}，目标为 ${targetDelta} 分。最大对比信号为 ${res.maxMcpTStat}。`, `At 100 mg the assumed mean is ${dose100.trueResponse}, the prediction is ${dose100.modelAvgPred} and the target is ${targetDelta} points. The largest contrast signal is ${res.maxMcpTStat}.`)}
          />
          <div className="grid gap-3 md:grid-cols-2">
            <div className="h-56 rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 text-[11px] font-semibold text-slate-600">{t('设定曲线与演示拟合', 'Assumed and illustrative dose–response curves')}</div>
              <ResponsiveContainer width="100%" height="90%">
                <LineChart data={res.doseCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 300]} dataKey="dose_mg" tick={{ fontSize: 10 }} unit="mg" />
                  <YAxis tick={{ fontSize: 10 }} unit={t('分', ' pt')} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <ReferenceLine y={targetDelta} ifOverflow="extendDomain" stroke="#d97706" strokeDasharray="4 4" label={{ value: 'MED Δ', fontSize: 10, fill: '#b45309' }} />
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
                  <ReferenceLine x={res.contrastReference} ifOverflow="extendDomain" stroke="#dc2626" strokeDasharray="3 3" />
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
          <SliderRow label={t('成人肾清除占比 f_renal', 'Adult renal clearance fraction f_renal')} value={fRenal} {...sliderDomains.neonatal_ontogeny_pbpk.fRenal} onChange={setFRenal} />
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

          <PlotMath
            model="neonatal_ontogeny_pbpk"
            rows={[
              {
                latex: String.raw`\begin{aligned}R(p)&=\frac{p^{3.4}}{47.7^{3.4}+p^{3.4}}\\u&=\max(p-24,0.5)\\H(p)&=0.08+0.92\frac{u^{2.6}}{20.5^{2.6}+u^{2.6}}\\M(p)&=f_{\rm renal}R(p)+(1-f_{\rm renal})H(p)\end{aligned}`,
                note: t('横轴为月经后年龄 p（周），纵轴为相对成人的成熟度（%）。47.7 周仅对应肾小球滤过率 R 达到 50%。H 为假设的 CYP3A4 成熟度。按成人清除途径占比加权得 M。', 'Plot maturation (% of adult) against postmenstrual age p (weeks). The 47.7-week midpoint applies only to GFR (R). H approximates CYP3A4 maturation. Adult clearance fractions weight R and H to give M.'),
              },
              {
                latex: String.raw`\begin{aligned}CL&=6(W/70)^{0.75}M(p)\\AUC_{24}&=\frac{24DW}{\tau\max(CL,10^{-6})}\\D_{\rm match}&=\frac{525\,CL\,\tau}{24W}\end{aligned}`,
                note: t('体重 W（kg）和 M 决定清除率（L/h）。用单次剂量 D（mg/kg）与间隔 τ（h）估算稳态日暴露。D_match 匹配 70 kg 成人每 8 h 给药 15 mg/kg 的 AUC₂₄（525 mg·h/L）。', 'Weight W (kg) and M determine clearance (L/h). Dose D (mg/kg) and interval τ (h) set the daily input. D_match targets the steady-state AUC₂₄ of 525 mg·h/L for a 70 kg adult receiving 15 mg/kg every 8 h.'),
              },
            ]}
            scope={t('假设生物利用度为 1、线性清除，非肾清除均按 CYP3A4 成熟度缩放。曲线连接 11 个年龄点，所选年龄单独计算。等暴露不能保证新生儿安全。', 'Assumes full bioavailability, linear clearance and CYP3A4 maturation for all nonrenal clearance. Lines connect 11 ages. The selected age is evaluated directly. Matching exposure cannot establish neonatal safety.')}
            example={t(`${pmaWk} 周时，肾、肝和综合成熟度分别为 ${res.fMatRenalPct}%、${res.fMatHepaticPct}% 和 ${res.combinedMaturationPct}%，AUC₂₄ 为 ${res.predictedAuc24_mgHrL} mg·h/L。`, `At ${pmaWk} weeks, renal, hepatic and overall maturation are ${res.fMatRenalPct}%, ${res.fMatHepaticPct}% and ${res.combinedMaturationPct}%. AUC₂₄ is ${res.predictedAuc24_mgHrL} mg·h/L.`)}
          />
          <div className="h-60 rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-[11px] font-semibold text-slate-600">
              {t('月经后年龄 26–92 周的肾小球滤过率与肝脏 CYP3A4 成熟度', 'Maturation of GFR and hepatic CYP3A4 from 26 to 92 weeks PMA')}
            </div>
            <ResponsiveContainer width="100%" height="90%">
              <LineChart data={res.maturationCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" domain={[26, 92]} dataKey="pma_wk" tick={{ fontSize: 10 }} unit={t('周', ' wk')} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReferenceLine x={pmaWk} stroke="#dc2626" strokeDasharray="3 3" label={{ value: t(`当前 ${pmaWk} 周`, `Current age ${pmaWk} wk`), position: pmaWk < 60 ? 'insideTopLeft' : 'insideTopRight', fontSize: 10, fill: '#dc2626' }} />
                <ReferenceLine x={47.7} stroke="#64748b" strokeDasharray="2 4" label={{ value: 'GFR 50%', position: 'insideBottomRight', fontSize: 9, fill: '#475569' }} />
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
            {t('双指数抗体衰减与保护力示例（参考 Khoury 2021）', 'Antibody decay and illustrative protection model (after Khoury 2021)')}
          </div>
          <SliderRow label={t('初免峰值滴度 (相对康复者)', 'Primary peak titer relative to convalescent mean')} value={peakTiter} {...sliderDomains.vaccine_immune_persistence.peakTiter} onChange={setPeakTiter} />
          <SliderRow label={t('长寿命成分的峰值滴度占比 f_LLPC', 'Long-lived share of peak titer')} value={llpcFrac} {...sliderDomains.vaccine_immune_persistence.llpcFrac} onChange={setLlpcFrac} />
          <SliderRow label={t('短寿命成分半衰期', 'Short component half-life')} value={slpcT12} {...sliderDomains.vaccine_immune_persistence.slpcT12} onChange={setSlpcT12} />
          <SliderRow label={t('长寿命成分半衰期', 'Long component half-life')} value={llpcT12} {...sliderDomains.vaccine_immune_persistence.llpcT12} onChange={setLlpcT12} />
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
              <div className="text-[10px] text-slate-500">{t('康复者均值的 20.2% 对应 50% 保护力', '50% protection at 20.2% of convalescent mean')}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('M12 防感染保护力', 'Month 12 protection against infection')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">{res.veInfectionMonth12Pct}%</div>
              <div className="text-[10px] text-slate-500">{t('终点为可检出感染', 'Endpoint is detectable infection')}</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('M12 防重症保护力', 'Month 12 protection against severe disease')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-800">{res.veSevereMonth12Pct}%</div>
              <div className="text-[10px] text-slate-500">{t('康复者均值的 3.0% 对应 50% 保护力', '50% protection at 3.0% of convalescent mean')}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-medium text-slate-600">{t('防感染 VE≥50% 观测点数', 'Months sampled with VE ≥50% against infection')}</div>
              <div className="mt-1 font-mono text-lg font-bold text-indigo-700">{res.monthsAbove50PctInfection} {t('/ 25 点', '/ 25 readings')}</div>
              <div className="text-[10px] text-slate-500">{t('第 0–24 月，每月一次', 'Monthly from month 0 to 24')}</div>
            </div>
          </div>

          <PlotMath
            model="vaccine_immune_persistence"
            rows={[
              {
                latex: String.raw`D(m,f)=(1-f)2^{-30m/h_s}+f\,2^{-30m/h_l}`,
                note: t('从初免峰值起计，第 m 月按 30m 天计算。f 为长寿命成分对初免峰值滴度的贡献比例，短、长寿成分的半衰期分别为 hₛ、hₗ（天，下限分别为 10 和 180 天）。', 'Month m is 30m days from the primary peak. f is the long-lived share of primary peak titer. Short and long half-lives in days have respective floors of 10 and 180 days.'),
              },
              {
                latex: String.raw`\begin{aligned}f_b&=\min(0.55,1.5f)\\B_m&=\begin{cases}1.6D(m-b,f_b)&0<b\le m\\0&b=0\ \lor\ m<b\end{cases}\\T_m&=\frac{P[D(m,f)+B_m]}{\max(F,0.5)}\end{aligned}`,
                note: t('P 是初免峰值相对康复者均值的倍数，F 为变异株折损倍数。加强月 b 为 0 表示不加强，否则从当月起叠加第二次应答。', 'P is the primary peak relative to the convalescent mean and F the variant fold drop. Booster month b = 0 means no booster. Otherwise the added response begins in month b.'),
              },
              {
                latex: String.raw`\mathrm{VE}_m(c)=\frac{100}{1+\exp[-3\log_{10}(\max(T_m,10^{-6})/c)]}`,
                note: t('有效滴度为 c 时保护力为 50%。可检出感染取 c = 0.202，重症取 c = 0.030。', 'Protection is 50% at effective titer c. Use c = 0.202 for detectable infection and 0.030 for severe disease.'),
              },
            ]}
            scope={t('用单一滴度估计群体保护力，不能判定个人免疫状态。阶梯线保留每月读数至下个观测点。加强效应在加强月瞬时出现，达标点数不代表持续月数。', 'A single titer approximates population protection and cannot establish individual immunity. Steps hold each monthly reading until the next. Boosting is instantaneous. Counts at or above 50% do not measure duration.')}
            example={t(`第 12 月有效滴度为康复者均值的 ${res.series[12].effTiter} 倍，防感染和防重症保护力分别为 ${res.veInfectionMonth12Pct}% 和 ${res.veSevereMonth12Pct}%。`, `At month 12, effective titer is ${res.series[12].effTiter} times the convalescent mean. Protection is ${res.veInfectionMonth12Pct}% against infection and ${res.veSevereMonth12Pct}% against severe disease.`)}
          />
          <div className="h-60 rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-1 text-[11px] font-semibold text-slate-600">
              {t('24 个月模型保护力（加强当月为加强后读数）', 'Predicted protection over 24 months. The reading in the booster month includes the booster effect.')}
            </div>
            <ResponsiveContainer width="100%" height="90%">
              <LineChart data={res.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} unit={t('月', ' mo')} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReferenceLine y={50} stroke="#dc2626" strokeDasharray="3 3" label={{ value: t('50% 演示线', '50% reference'), fontSize: 10, fill: '#dc2626' }} />
                <Line type="stepAfter" dataKey="veInfectionPct" name={t('防感染保护力 VE%', 'VE against infection (%)')} stroke="#0284c7" strokeWidth={2.5} dot={false} />
                <Line type="stepAfter" dataKey="veSeverePct" name={t('防重症保护力 VE%', 'VE against severe disease (%)')} stroke="#059669" strokeWidth={2.5} dot={false} />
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
  const hour2 = res.pkSeries.find(row => row.hour === 2)!;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="text-xs font-bold uppercase tracking-wider text-pharma-700">
            {t('经口吸入 OIP 肺部区域 PBBM & 活性炭阻断', 'Regional lung absorption and charcoal blockade after inhalation')}
          </div>
          <SliderRow label={t('质量中位空气动力学直径 MMAD', 'Mass median aerodynamic diameter (MMAD)')} value={mmad} {...sliderDomains.pulmonary_oip_pbbm.mmad} onChange={setMmad} />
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

          <PlotMath
            model="pulmonary_oip_pbbm"
            rows={[
              {
                latex: String.raw`\begin{aligned}z&=d^2Q\\s&=\mathrm{clip}_{0.20}^{0.85}(0.25+0.55z/(z+950))\\l&=\max(0.05,0.92-s)\\c&=\mathrm{clip}_{0.22}^{0.82}(0.22+0.14(d-1.5))\end{aligned}`,
                note: t('MMAD d（μm）与吸气峰流速 Q（L/min）决定吞咽份额 s 和肺沉积份额 l，另有 8% 呼出。c 为肺沉积中的中央气道占比。clip 将结果限制在上下界内。', 'MMAD d (μm) and peak inspiratory flow Q (L/min) determine swallowed and lung fractions s and l, with 8% exhaled. c is the central share of lung deposition. The clip function limits values to the stated bounds.'),
              },
              {
                latex: String.raw`\begin{aligned}(S_c,S_p,G)_0&=500(lc,l(1-c),s)\\\dot S_c&=-(k_d+k_m)S_c\\\dot S_p&=-k_dS_p\\\dot D_i&=k_d S_i-a_iD_i,\quad i=c,p\\\dot G&=k_mS_c-k_gG\end{aligned}`,
                note: t('单次吸入 500 µg。S 和 D 分别为中央及外周的固体量和溶解量，G 为胃肠道药量（µg）。初始溶解量和全身药量均为 0。溶出和纤毛清除速率分别为 k_d 和 k_m（h⁻¹）。', 'One 500 µg inhalation. S and D are solid and dissolved masses in central and peripheral lung, G is gut mass (µg). Dissolved and systemic masses start at zero. Rates k_d and k_m (h⁻¹) describe dissolution and mucociliary clearance.'),
              },
              {
                latex: String.raw`\begin{aligned}\dot A&=a_cD_c+a_pD_p+F k_gG-(55/120)A\\(a_c,a_p,k_g)&=(1.8,3.2,1.0)\ \mathrm{h}^{-1}\\C&=1000A/120\end{aligned}`,
                note: t('全身药量 A（µg）除以分布容积 120 L 并换算得血浆浓度（pg/mL）。消除速率常数为 55 L/h 除以 120 L。活性炭阻断时 F = 0，否则用口服生物利用度百分数除以 100。', 'Divide systemic mass A (µg) by 120 L and convert to pg/mL for plasma concentration. Elimination rate constant = 55 L/h divided by 120 L. Oral availability F is zero with charcoal or the entered percentage divided by 100 without charcoal.'),
              },
            ]}
            scope={t('沉积比例为经验估计。四阶龙格–库塔法每 0.01 h 更新药量和 AUC，每小时绘图，图上最高点可能低于计算峰值。两条线均为血浆浓度，无法直接推算局部等效性。', 'Deposition is empirical. Fourth-order Runge–Kutta steps of 0.01 h update masses and AUC. Hourly points may miss the peak. Both curves show plasma concentrations and cannot establish local equivalence.')}
            example={t(`吸入后 2 h，阻断和未阻断时的浓度分别为 ${hour2.blockedConc_pgML} 和 ${hour2.unblockedConc_pgML} pg/mL。`, `At 2 h, plasma concentration is ${hour2.blockedConc_pgML} pg/mL with charcoal and ${hour2.unblockedConc_pgML} pg/mL without.`)}
          />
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
                <Line type="monotone" dataKey="blockedConc_pgML" name={t('阻断后血浆浓度（仅肺吸收）', 'Plasma with charcoal (lung input only)')} stroke="#0284c7" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="unblockedConc_pgML" name={t('未阻断血浆浓度（肺和胃肠吸收）', 'Plasma without charcoal (lung and GI)')} stroke="#d97706" strokeWidth={2} strokeDasharray="5 3" dot={false} />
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
