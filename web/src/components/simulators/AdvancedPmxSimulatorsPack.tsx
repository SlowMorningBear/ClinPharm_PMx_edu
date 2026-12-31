import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import { PrecisionSlider as RangeSlider } from './PrecisionSlider';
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
    <div className={`min-w-0 rounded-xl border p-3 ${cls}`}>
      <div className="text-[11px] font-medium opacity-75">{label}</div>
      <div className="mt-0.5 font-mono text-base font-extrabold">{value}</div>
    </div>
  );
};

// ============================================================================
// 29. Interactive PopPK GOF Diagnostics, $MIX Subpop & SCM vs FFEM Forest Lab
// ============================================================================
export const PopPkGofDiagnosticsSimulator: React.FC = () => {
  const t = useText();
  const p = useSimulatorPreset();
  const [spec, setSpec] = useState<PopPkGofInput>(() => p.merge(BASE_POPPK_GOF));

  const res = useMemo(() => evaluatePopPkGofDiagnostics(spec), [spec]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div className="text-xs font-bold text-slate-900">
          {t('交互式 PopPK 结构与残差排错台 · 切换模型假设，比较同一批模拟观测上的残差与目标函数。', 'Compare residuals and objective function values for different PopPK assumptions using the same simulated observations.')}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <TogglePair
            label={t('1. 房室结构 (Compartment)', '1. Compartments')}
            value={spec.structuralModel}
            options={[
              { id: 'ONE_CMT', label: t('1-CMT（欠拟合）', 'One (underfit)') },
              { id: 'TWO_CMT', label: t('2-CMT（双指数）', 'Two (biexponential)') },
            ]}
            onChange={(v) => setSpec((p) => ({ ...p, structuralModel: v as PopPkGofInput['structuralModel'] }))}
          />
          <TogglePair
            label={t('2. 吸收模型 (Absorption)', '2. Absorption')}
            value={spec.absorptionModel}
            options={[
              { id: 'FIRST_ORDER', label: t('普通一阶 Ka', 'First-order Ka') },
              { id: 'ALAG_TRANSIT', label: 'ALAG / Transit' },
            ]}
            onChange={(v) => setSpec((p) => ({ ...p, absorptionModel: v as PopPkGofInput['absorptionModel'] }))}
          />
          <TogglePair
            label={t('3. 残差模型 (Residual Error)', '3. Residual error')}
            value={spec.residualModel}
            options={[
              { id: 'ADDITIVE', label: t('纯加和 (Additive)', 'Additive') },
              { id: 'PROPORTIONAL_COMBINED', label: t('比例+加和 (Prop)', 'Proportional + additive') },
            ]}
            onChange={(v) => setSpec((p) => ({ ...p, residualModel: v as PopPkGofInput['residualModel'] }))}
          />
          <TogglePair
            label={t('4. 亚群分布 ($MIX)', '4. Subpopulations ($MIX)')}
            value={spec.subpopModel}
            options={[
              { id: 'UNIMODAL', label: t('单峰正态 η', 'Unimodal normal η') },
              { id: 'MIXTURE_PM', label: t('$MIX 慢代谢亚群', '$MIX with a slow-metabolizer subgroup') },
            ]}
            onChange={(v) => setSpec((p) => ({ ...p, subpopModel: v as PopPkGofInput['subpopModel'] }))}
          />
        </div>
      </div>

      <p className="text-xs leading-relaxed text-slate-600">
        {t('基准 OFV', 'Reference OFV')} {res.baseOfv}{t('（1-CMT、普通一阶吸收、纯加和残差、单峰 η）。两个模型对同一组 240 条模拟观测计算条件高斯目标函数， ΔOFV 按未舍入值相减。ALAG / Transit 仅设 0.8 h 滞后。CWRES 用群体预测和假设方差近似， 喇叭口比为 IPRED >110 组的 |IWRES| 均值除以 IPRED <45 组的均值，分母下限为 0.12。参数预设，未拟合群体模型。', ' (one compartment, first-order absorption, additive error and unimodal η). Both models use a conditional Gaussian objective on the same 240 simulated observations. ΔOFV is calculated before rounding. ALAG / Transit adds only a 0.8 h lag. CWRES uses population predictions and an assumed variance. The funnel ratio divides mean |IWRES| at IPRED >110 by mean |IWRES| at IPRED <45, with a denominator floor of 0.12. The parameters are fixed. No population model was fitted.')}
      </p>
      <div className="grid gap-3 sm:grid-cols-4">
        <MetricTile
          label={t('OFV / ΔOFV（当前减基准）', 'OFV / ΔOFV (current − reference)')}
          value={`${res.ofv} (${res.deltaOfvVsBase > 0 ? '+' : ''}${res.deltaOfvVsBase})`}
          tone={res.allDiagnosticsClean ? 'good' : 'warn'}
        />
        <MetricTile
          label={t('近似 CWRES 均值差 (24h−6h)', 'Approx. mean CWRES difference (24 h − 6 h)')}
          value={`${res.cwresSmileBias > 0 ? '+' : ''}${res.cwresSmileBias}`}
          tone={Math.abs(res.cwresSmileBias) < 0.45 ? 'good' : 'bad'}
        />
        <MetricTile
          label={t('|IWRES| 喇叭口比 (高/低)', '|IWRES| funnel ratio (high/low)')}
          value={`${res.iwresFunnelRatio}×`}
          tone={res.iwresFunnelRatio < 1.6 ? 'good' : 'bad'}
        />
        <MetricTile
          label={t('η_CL 提示与条件数 κ（规则示意）', 'η_CL and condition number κ (illustrative)')}
          value={t(`${res.etaBimodalDetected ? '提示检查双峰' : '已设混合模型'} · κ=${res.conditionNumber}`, `${res.etaBimodalDetected ? 'Check for bimodality' : 'Mixture model selected'} · κ=${res.conditionNumber}`)}
          tone={!res.etaBimodalDetected ? 'good' : 'bad'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="mb-1 text-[11px] font-bold text-slate-700">
            {t('GOF-1 · 近似 CWRES 随时间的变化', 'GOF 1 · Approximate CWRES over time')}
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
            {t('GOF-2 · |IWRES| 与个体预测值 IPRED', 'GOF 2 · |IWRES| vs individual predictions (IPRED)')}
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
            {t('GOF-3 · η_CL 直方图（横轴为分组下界）', 'GOF 3 · η_CL histogram (lower bin edges)')}
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={res.etaClHistogram} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="bin" fontSize={10} />
                <YAxis fontSize={10} />
                <Tooltip />
                <Bar dataKey="count" name={t('受试者数', 'Participants')} fill={res.etaBimodalDetected ? '#f59e0b' : '#059669'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* FFEM Full Fixed Effect Covariate Forest Table */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
        <div className="mb-2 text-xs font-bold text-indigo-950">
          {t('协变量森林图 · 固定教学示例，数据不随模型切换。分别阅读区间、示例 p 值和临床参考带。', 'This illustrative forest plot stays fixed as you change models. Compare each interval with the clinical reference band and consider p-values separately.')}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-indigo-200 text-[11px] text-indigo-900">
              <tr>
                <th className="py-1 pr-2">{t('协变量 (Covariate)', 'Covariate')}</th>
                <th className="py-1 pr-2">AUC GMR (90% CI)</th>
                <th className="py-1 pr-2">{t('示例 p 值', 'Example p-value')}</th>
                <th className="py-1">{t('区间与示例参考带的关系', 'Interval vs reference band')}</th>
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
                      {row.clinicallyRelevant ? t('超出参考带 · 结合暴露反应评估', 'Outside band · Assess exposure–response') : t('落在 [0.80,1.25] 内 · 仍需结合治疗窗', 'Within [0.80, 1.25] · Consider the therapeutic window')}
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
  const t = useText();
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
          {t('预设 1 · 仅 TDI', '1 · TDI alone')}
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
          {t('预设 2 · 仅诱导', '2 · Induction alone')}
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
          {t('预设 3 · TDI 与诱导并存', '3 · TDI and induction')}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <RangeSlider label={t('游离抑制/诱导浓度 I_u', 'Unbound inhibitor/inducer concentration I_u')} value={inhibitorConc} {...sliderDomains.pbpk_tdi_autoinduction.inhibitorConc} onChange={setInhibitorConc} />
        <RangeSlider label={t('TDI 最大灭活速率 k_inact', 'Maximum inactivation rate k_inact')} value={kinact} {...sliderDomains.pbpk_tdi_autoinduction.kinact} onChange={setKinact} />
        <RangeSlider label={t('TDI 半数灭活常数 K_I', 'Half-maximal inactivation constant K_I')} value={ki} {...sliderDomains.pbpk_tdi_autoinduction.ki} onChange={setKi} />
        <RangeSlider label={t('最大诱导增量 E_max,ind', 'Maximum induction increment E_max,ind')} value={emaxInd} {...sliderDomains.pbpk_tdi_autoinduction.emaxInd} onChange={setEmaxInd} />
        <RangeSlider label={t('诱导半数浓度 EC50,ind', 'Half-maximal induction concentration EC50,ind')} value={ec50Ind} {...sliderDomains.pbpk_tdi_autoinduction.ec50Ind} onChange={setEc50Ind} />
        <RangeSlider label={t('肝 CYP3A4 酶周转 t1/2,deg', 'Hepatic CYP3A4 turnover half-life')} value={cypT12} {...sliderDomains.pbpk_tdi_autoinduction.cypT12} onChange={setCypT12} />
        <RangeSlider label={t('底物肝 CYP3A4 占比 fm', 'Hepatic fraction metabolized by CYP3A4 (fm)')} value={fm} {...sliderDomains.pbpk_tdi_autoinduction.fm} onChange={setFm} />
        <RangeSlider label={t('底物肠道基线透过率 Fg,0', 'Baseline gut availability Fg,0')} value={fg0} {...sliderDomains.pbpk_tdi_autoinduction.fg0} onChange={setFg0} />
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <MetricTile
          label={t('Day 14 底物 AUCR', 'Day 14 substrate AUCR')}
          value={`${res.day14Aucr}×`}
          tone={res.netRegime === 'STRONG_INHIBITION' ? 'bad' : res.netRegime === 'NET_NEUTRAL' ? 'neutral' : 'warn'}
        />
        <MetricTile
          label={t('Day 14 肝/肠活性 CYP3A4', 'Day 14 active CYP3A4 (liver/gut)')}
          value={`${res.day14ActiveHepaticCypPct}% / ${res.day14ActiveGutCypPct}%`}
          tone="neutral"
        />
        <MetricTile
          label={t('停药 72h 后残余 AUCR (D17)', 'Residual AUCR 72 h after withdrawal (day 17)')}
          value={`${res.washoutDay3Aucr}×`}
          tone={res.washoutDay3Aucr >= 1.5 || res.washoutDay3Aucr <= 0.7 ? 'warn' : 'good'}
        />
        <MetricTile
          label={t('停药后肝酶活回到 80%–125% 耗时', 'Time for hepatic activity to return to 80–125%')}
          value={t(`${res.daysTo80PctRecovery} 天`, `${res.daysTo80PctRecovery} days`)}
          tone={res.daysTo80PctRecovery >= 4 ? 'warn' : 'good'}
        />
      </div>

      <p className="text-xs text-slate-600">
        {t('假设肝、肠浓度分别恒为 I_u 和 4 × I_u，停药时降为零。AUCR 是酶活对应的瞬时估算值。 停药后绘图 10 天，按指数恢复模型计算的耗时，可超过图示范围。', 'Hepatic and intestinal concentrations remain at I_u and 4 × I_u until withdrawal, then fall to zero. AUCR is estimated from enzyme activity at each time point. Recovery can extend beyond the 10-day washout shown.')}
      </p>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={res.series} margin={{ top: 10, right: 20, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="day" unit="d" fontSize={11} />
            <YAxis yAxisId="left" unit="%" fontSize={11} />
            <YAxis yAxisId="right" orientation="right" unit="×" fontSize={11} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <ReferenceLine x={14} yAxisId="left" stroke="#64748b" strokeDasharray="4 4" label={{ value: t('Day 14 停药洗脱开始', 'Washout starts on day 14'), position: 'insideTopRight', fontSize: 10 }} />
            <Line yAxisId="left" type="monotone" dataKey="hepaticCypPct" name={t('肝脏活性 CYP3A4 (%)', 'Hepatic CYP3A4 activity (%)')} stroke="#0284c7" strokeWidth={2.4} dot={false} />
            <Line yAxisId="left" type="monotone" dataKey="gutCypPct" name={t('肠道活性 CYP3A4 (%)', 'Gut CYP3A4 activity (%)')} stroke="#7c3aed" strokeDasharray="4 3" strokeWidth={2} dot={false} />
            <Line yAxisId="right" type="monotone" dataKey="victimAucr" name={t('底物实时 AUCR (×)', 'Instantaneous substrate AUCR (×)')} stroke="#e11d48" strokeWidth={2.6} dot={false} />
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
  const t = useText();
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
        <RangeSlider label={t('基线血清 M-蛋白 M0', 'Baseline serum M-protein M0')} value={m0} {...sliderDomains.joint_biomarker_survival.m0} onChange={setM0} />
        <RangeSlider label={t('药物肿瘤杀伤速率 k_d', 'Drug-induced tumor kill rate k_d')} value={kill} {...sliderDomains.joint_biomarker_survival.kill} onChange={setKill} />
        <RangeSlider label={t('药效随耐药衰减的速率 λ', 'Rate of loss of drug effect (λ)')} value={resRate} {...sliderDomains.joint_biomarker_survival.resRate} onChange={setResRate} />
        <RangeSlider label={t('肿瘤自然再生速率 g', 'Natural tumor regrowth rate g')} value={regrow} {...sliderDomains.joint_biomarker_survival.regrow} onChange={setRegrow} />
        <RangeSlider label={t('风险耦合系数 α (L/g)', 'Hazard coupling coefficient α (L/g)')} value={alpha} {...sliderDomains.joint_biomarker_survival.alpha} onChange={setAlpha} />
        <RangeSlider label={t('分类窗口（偏倚情景）', 'Classification window (bias scenario)')} value={lmMo} {...sliderDomains.joint_biomarker_survival.lmMo} onChange={setLmMo} />
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <MetricTile label={t('治疗组 0–36 个月 M 蛋白最低值', 'Treatment M-protein nadir over months 0–36')} value={`${res.nadirMProtein_gL} g/L`} tone={res.nadirMProtein_gL < 10 ? 'good' : 'warn'} />
        <MetricTile label={t('治疗组第 24 个月总生存率', 'Treatment survival at 24 months')} value={`${res.month24OsPct}%`} tone={res.month24OsPct >= 60 ? 'good' : 'warn'} />
        <MetricTile label={t('36 月累积风险函数比 H治疗/H对照', 'Ratio of cumulative hazards at 36 months (treatment/control)')} value={`${res.jointUnbiasedHr}`} />
        <MetricTile
          label={t('假设分类偏倚下的累积风险函数比', 'Cumulative hazard ratio with assumed classification bias')}
          value={t(`${res.naiveImmortalBiasHr} (降低 ${res.immortalBiasInflationPct}%)`, `${res.naiveImmortalBiasHr} (${res.immortalBiasInflationPct}% lower)`)}
          tone="warn"
        />
      </div>
      <p className="text-xs text-slate-600">
        {t('对照组杀伤速率设为治疗组的 45%，M-蛋白上限为 120 g/L。两组分别积分得到 H(t)，生存率为 exp(−H)。 窗口只将比值乘以 exp(−0.075 × 月数)，用于演示潜在偏差。未按应答分组或拟合联合模型，不能解释为无偏 HR。', 'The control kill rate is 45% of the treatment rate. M-protein is capped at 120 g/L. Integrating each arm’s hazard gives H(t) and survival exp(−H). Multiplying the ratio by exp(−0.075 × months) illustrates potential bias. The model neither groups by response nor fits a joint model. The adjusted ratio cannot establish an unbiased HR.')}
      </p>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={res.series} margin={{ top: 10, right: 20, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="month" unit="m" fontSize={11} />
            <YAxis yAxisId="left" domain={[0, 100]} unit="%" fontSize={11} />
            <YAxis yAxisId="right" orientation="right" unit="g/L" fontSize={11} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Line yAxisId="left" type="monotone" dataKey="jointOsPct" name={t('治疗组 OS (%)', 'Treatment OS (%)')} stroke="#059669" strokeWidth={2.6} />
            <Line yAxisId="left" type="monotone" dataKey="controlOsPct" name={t('对照组 OS (%)', 'Control OS (%)')} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={2} />
            <Line yAxisId="right" type="monotone" dataKey="mProtein_gL" name={t('纵向 M-蛋白轨迹 (g/L)', 'M-protein over time (g/L)')} stroke="#0284c7" strokeWidth={2.2} />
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
  const t = useText();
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
      }, t),
    [visc, sol, kp, cv, donors, t]
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <RangeSlider label={t('Q3 黏度比 (Test/RLD)', 'Q3 viscosity ratio (test/RLD)')} value={visc} {...sliderDomains.local_pbbm_ivpt.visc} onChange={setVisc} />
        <RangeSlider label={t('热力学活度/溶解度比', 'Thermodynamic activity/solubility ratio')} value={sol} {...sliderDomains.local_pbbm_ivpt.sol} onChange={setSol} />
        <RangeSlider label={t('角质层渗透系数 K_p', 'Stratum corneum permeability K_p')} value={kp} {...sliderDomains.local_pbbm_ivpt.kp} onChange={setKp} />
        <RangeSlider label={t('离体人皮供体间变异 CV', 'Ex vivo variability across skin donors (CV)')} value={cv} {...sliderDomains.local_pbbm_ivpt.cv} onChange={setCv} />
        <RangeSlider label={t('配对供体样本量 N', 'Number of paired donors')} value={donors} {...sliderDomains.local_pbbm_ivpt.donors} onChange={setDonors} />
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <MetricTile label={t('峰值透皮通量 J_max GMR', 'Peak skin flux (Jmax) GMR')} value={`${res.jmaxGmr}`} tone={res.jmaxPass ? 'good' : 'bad'} />
        <MetricTile label={t('真皮层 AUC_dermis GMR', 'Dermal AUC GMR')} value={`${res.aucDermisGmr}`} tone="neutral" />
        <MetricTile label={t('配对真皮 AUC 比的 90% CI', '90% CI for paired dermal AUC ratio')} value={`[${res.aucCiLow}, ${res.aucCiHigh}]`} tone={res.aucCiPass ? 'good' : 'bad'} />
        <MetricTile label={t('VBE 课堂联合判定', 'Combined VBE exercise result')} value={res.vbePass ? t('符合两项标准', 'Both criteria met') : t('未同时符合', 'One or both criteria missed')} tone={res.vbePass ? 'good' : 'bad'} />
      </div>

      <div className={`rounded-xl border p-3 text-xs font-medium ${res.vbePass ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'}`}>
        {res.vbeVerdictZh} {t('配对供体的对数 AUC 相关系数假设为 0.45。真皮 AUC 单独按经验式计算，与图中透皮通量的积分不同。', 'The CI assumes a within-donor correlation of 0.45 for log AUC. Dermal AUC uses a separate empirical equation. Integrating the plotted skin flux gives a different quantity.')}
      </div>

      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={res.fluxCurve} margin={{ top: 10, right: 20, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="hour" unit="h" fontSize={11} />
            <YAxis fontSize={11} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Line type="monotone" dataKey="rldFlux_ngCm2Hr" name={t('参比制剂 RLD 透皮通量 (ng/cm²/h)', 'Reference flux (ng/cm²/h)')} stroke="#0f172a" strokeWidth={2.5} />
            <Line type="monotone" dataKey="testFlux_ngCm2Hr" name={t('受试制剂 Test 透皮通量 (ng/cm²/h)', 'Test flux (ng/cm²/h)')} stroke="#0284c7" strokeWidth={2.5} strokeDasharray="5 3" />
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
          aria-pressed={value === o.id}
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
