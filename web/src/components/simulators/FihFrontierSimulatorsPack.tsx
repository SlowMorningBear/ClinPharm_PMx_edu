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
  evaluateFihSafetyAndMist,
  evaluateFihStartingDose,
  simulateFihSadMadEscalation,
  simulateHumanPkPrediction,
  type FihEscalationScheme,
  type FihModalityMode,
  type FihToxSpecies,
} from '@web/engine/pkpdEngine';



// ============================================================================
// 37. Pre-IND FIH Starting Dose Triangulation (FDA 2005 / ICH S9 / EMA MABEL)
// ============================================================================
export const FihStartingDoseSimulator: React.FC = () => {
  const t = useText();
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
      }, t),
    [modalityMode, toxSpecies, noael, sf, ec20, affinityRatio, clLhr, mwDa, t]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 lg:col-span-4">
          <div className="text-xs font-semibold text-[#1967d2]">
            {t('FIH 起始剂量估算参数（FDA 2005 / ICH S9 / MABEL）', 'First-in-human starting dose (FDA 2005 / ICH S9 / MABEL)')}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['NON_ONC_SMALL_MOL', t('非肿瘤小分子', 'Non-oncology small molecule')],
                ['ONCOLOGY_ICH_S9', t('肿瘤 ICH S9', 'Oncology (ICH S9)')],
                ['HIGH_RISK_BIOLOGIC', t('高风险激动生物药', 'High-risk biologic agonist')],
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
                ['RAT', t('大鼠 (Km=6)', 'Rat (Km=6)')],
                ['DOG', t('比格犬 (Km=20)', 'Beagle (Km=20)')],
                ['CYNO', t('食蟹猴 (Km=12)', 'Cynomolgus monkey (Km=12)')],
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
          <SliderRow label={t('动物 NOAEL / STD10 / HNSTD', 'Animal NOAEL / STD10 / HNSTD')} value={noael} {...sliderDomains.fih_starting_dose_translator.noael} onChange={setNoael} />
          <SliderRow label={t('FDA 2005 安全系数 SF', 'FDA 2005 safety factor SF')} value={sf} {...sliderDomains.fih_starting_dose_translator.sf} onChange={setSf} />
          <SliderRow label={t('人源体外 MABEL EC20', 'Human in vitro EC20 for MABEL')} value={ec20} {...sliderDomains.fih_starting_dose_translator.ec20} onChange={setEc20} />
          <SliderRow label={t('人/动物靶点亲和力敏化比', 'Human-to-animal sensitivity ratio')} value={affinityRatio} {...sliderDomains.fih_starting_dose_translator.affinityRatio} onChange={setAffinityRatio} />
          <SliderRow label={t('预测人清除率 CL', 'Predicted human clearance CL')} value={clLhr} {...sliderDomains.fih_starting_dose_translator.clLhr} onChange={setClLhr} />
          <SliderRow label={t('分子量 MW', 'Molecular weight MW')} value={mwDa} {...sliderDomains.fih_starting_dose_translator.mwDa} onChange={setMwDa} />
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">{t('人等效剂量 HED (60 kg)', 'Human equivalent dose (60 kg)')}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1f1f1f]">{res.hed_mg} mg</div>
              <div className="text-[10px] text-[#5f6368]">{t('FDA 2005 BSA 缩放', 'FDA 2005 BSA scaling')}</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">NOAEL MRSD / ICH S9</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#1f1f1f]">
                {res.noaelMrsd_mg} / {res.ichS9Dose_mg} mg
              </div>
              <div className="text-[10px] text-[#5f6368]">{t('同一输入的两种换算假设', 'Two assumptions for the same input')}</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">{t('MABEL 课堂估算 (EC20)', 'Illustrative MABEL (EC20)')}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#b06000]">{res.mabelDose_mg} mg</div>
              <div className="text-[10px] text-[#5f6368]">MRSD/MABEL = {res.noaelToMabelFold}×</div>
            </div>
            <div className="rounded-2xl border border-[#a8c7fa] bg-[#e8f0fe]/60 p-3">
              <div className="text-[11px] text-[#0b57d0]">{t('FIH 课堂比较值', 'FIH comparison value')}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#041e49]">{res.recommendedStartDose_mg} mg</div>
              <div className="text-[10px] text-[#1967d2] [overflow-wrap:anywhere]">{res.governingRule}</div>
            </div>
          </div>

          <div className="h-56 rounded-2xl border border-[#dadce0] bg-white p-3">
            <div className="mb-1 text-[11px] font-medium text-[#5f6368]">{t('四个 FIH 剂量情景（mg）', 'Four first-in-human dose scenarios (mg)')}</div>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart data={res.bars}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                <XAxis dataKey="method" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} unit=" mg" />
                <Tooltip />
                <Bar dataKey="dose_mg" name={t('情景换算量 (mg)', 'Scenario estimate (mg)')} fill="#1a73e8" radius={[6, 6, 0, 0]} />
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
  const t = useText();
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
      }, t),
    [ratCl, dogCl, cynoCl, fuRatio, hepClint, aoFrac, t]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 lg:col-span-4">
          <div className="text-xs font-semibold text-[#1967d2]">
            {t('多物种异速缩放（Mahmood RoE）与肝细胞 IVIVE 参数', 'Multispecies allometry (Mahmood’s rule of exponents) and hepatocyte IVIVE')}
          </div>
          <SliderRow label={t('大鼠清除率 CL (0.25 kg)', 'Rat clearance (0.25 kg)')} value={ratCl} {...sliderDomains.human_pk_ivive_allometry.ratCl} onChange={setRatCl} />
          <SliderRow label={t('食蟹猴清除率 CL (5 kg)', 'Cynomolgus clearance (5 kg)')} value={cynoCl} {...sliderDomains.human_pk_ivive_allometry.cynoCl} onChange={setCynoCl} />
          <SliderRow label={t('比格犬清除率 CL (10 kg)', 'Beagle clearance (10 kg)')} value={dogCl} {...sliderDomains.human_pk_ivive_allometry.dogCl} onChange={setDogCl} />
          <SliderRow label={t('血浆游离分数比 fu_人/fu_猴', 'Unbound fraction ratio (human/monkey)')} value={fuRatio} {...sliderDomains.human_pk_ivive_allometry.fuRatio} onChange={setFuRatio} />
          <SliderRow label={t('人肝细胞 CL_int,u', 'Human hepatocyte CL_int,u')} value={hepClint} {...sliderDomains.human_pk_ivive_allometry.hepClint} onChange={setHepClint} />
          <SliderRow label={t('醛氧化酶（AO）情景系数 x（CL_int 乘以 1 + 2.2x）', 'AO scenario input x (CL_int multiplier = 1 + 2.2x)')} value={aoFrac} {...sliderDomains.human_pk_ivive_allometry.aoFrac} onChange={setAoFrac} />
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className={`rounded-2xl border p-3 ${res.verticalAllometryAlert ? 'border-[#f28b82] bg-[#fce8e6]/60' : 'border-[#dadce0] bg-white'}`}>
              <div className="text-[11px] text-[#5f6368]">{t('异速缩放指数 b', 'Allometric exponent b')}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1f1f1f]">{res.allometricExponentB}</div>
              <div className="text-[10px] text-[#5f6368]">
                {{ SIMPLE_ALLOMETRY: t('朴素缩放 · b ≤ 0.71', 'Simple scaling · b ≤ 0.71'), MLP_CORRECTION: t('MLP 校正 · 0.71 < b ≤ 1', 'MLP adjustment · 0.71 < b ≤ 1'),
                   BRAIN_WEIGHT_CORRECTION: t('脑重校正 · b > 1', 'Brain weight adjustment · b > 1') }[res.roeMethodUsed]}
              </div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">{t('Mahmood RoE 预测 CL', 'Mahmood RoE clearance')}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1967d2]">{res.roeCorrectedCl_Lhr} L/h</div>
              <div className="text-[10px] text-[#5f6368]">{t('朴素缩放', 'Simple scaling')} {res.simpleAllometryCl_Lhr} L/h</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">{t('食蟹猴 fu 校正 CL', 'Cynomolgus fu-adjusted CL')}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#137333]">{res.cynoFuScaledCl_Lhr} L/h</div>
              <div className="text-[10px] text-[#5f6368]">{t('单物种外推', 'Single-species extrapolation')}</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">{t('肝细胞 IVIVE vs AO 情景', 'Hepatocyte IVIVE vs AO scenario')}</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#b06000]">
                {res.naiveIviveCl_Lhr} / {res.aoAdjustedTrueCl_Lhr} L/h
              </div>
              <div className="text-[10px] text-[#5f6368]">{t('Well-Stirred 肝脏模型', 'Well-stirred liver model')}</div>
            </div>
          </div>

          <div className="h-56 rounded-2xl border border-[#dadce0] bg-white p-3">
            <div className="mb-1 text-[11px] font-medium text-[#5f6368]">{t('人清除率情景比较（L/h，IVIVE 仅估计肝清除）', 'Predicted human clearance (L/h). IVIVE estimates hepatic clearance only.')}</div>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart data={res.comparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                <XAxis dataKey="method" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} unit=" L/h" />
                <Tooltip />
                <Bar dataKey="cl_Lhr" name={t('预测人 CL (L/hr)', 'Human CL (L/h)')} fill="#007b83" radius={[6, 6, 0, 0]} />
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
  const t = useText();
  const p = useSimulatorPreset();
  const [startDose, setStartDose] = useState(() => p.num('startDose', 10));
  const [scheme, setScheme] = useState<FihEscalationScheme>(() => p.str('scheme', 'TWO_FOLD_STANDARD'));
  const [beta, setBeta] = useState(() => p.num('beta', 1.35));
  const [halfLife, setHalfLife] = useState(() => p.num('halfLife', 24));
  const [tau, setTau] = useState(() => p.num('tau', 24));
  const [cap, setCap] = useState(() => p.num('cap', 350));
  const metricCard = 'grid grid-cols-[1fr_auto] items-center gap-x-2 rounded-2xl border border-[#dadce0] bg-white p-3 sm:block';

  const res = useMemo(
    () =>
      simulateFihSadMadEscalation({
        startDose_mg: startDose,
        escalationScheme: scheme,
        powerBeta: beta,
        halfLife_hr: halfLife,
        dosingInterval_hr: tau,
        noaelAucCap_ugHrMl: cap,
      }, t),
    [startDose, scheme, beta, halfLife, tau, cap, t]
  );
  const reference = res.cohorts[0].fixedTotalReference;
  const intervalNoteId = React.useId();

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 lg:col-span-4">
          <div className="text-xs font-semibold text-[#1967d2]">
            {t('FIH SAD/MAD 爬坡策略与幂模型非线性参数', 'FIH SAD/MAD escalation and dose nonlinearity')}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['MODIFIED_FIBONACCI', t('改良斐波那契', 'Modified Fibonacci')],
                ['TWO_FOLD_STANDARD', t('剂量逐次加倍', 'Double the dose at each step')],
                ['ATD_THEN_BOIN', t('ATD → BOIN 示意', 'ATD → BOIN example')],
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
          <SliderRow label={t('Cohort 1 起始剂量', 'Cohort 1 starting dose')} value={startDose} {...sliderDomains.fih_sad_mad_escalation.startDose} onChange={setStartDose} />
          <SliderRow label={t('剂量比例幂指数 β (1.0=线性)', 'Power exponent β (1.0 = linear)')} value={beta} {...sliderDomains.fih_sad_mad_escalation.beta} onChange={setBeta} />
          <SliderRow label={t('消除半衰期 t1/2', 'Elimination half-life t1/2')} value={halfLife} {...sliderDomains.fih_sad_mad_escalation.halfLife} onChange={setHalfLife} />
          <SliderRow label={t('GLP NOAEL 暴露红线 Cap', 'GLP NOAEL exposure cap')} value={cap} {...sliderDomains.fih_sad_mad_escalation.cap} onChange={setCap} />
          <div className="grid grid-cols-3 gap-1.5">
            {[12, 24, 168].map((t) => (
              <button
                key={t}
                aria-pressed={tau === t}
                aria-describedby={intervalNoteId}
                onClick={() => setTau(t)}
                className={`rounded-full py-1.5 text-xs font-medium transition ${
                  tau === t ? 'bg-[#d3e3fd] text-[#041e49]' : 'border border-[#dadce0] bg-white text-[#444746]'
                }`}
              >
                MAD Q{t}H
              </button>
            ))}
          </div>
          <p id={intervalNoteId} className="text-xs text-[#444746]">
            {t('图中改变半衰期或给药间隔时固定首间隔 AUC，隐含的单次总 AUC 随之改变，不能当作同一药物仅改间隔。', 'Changing half-life or dosing interval holds first-interval AUC fixed and changes the implied total single-dose AUC. The graph does not isolate the effect of interval alone.')}
          </p>
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className={metricCard}>
              <div className="text-[11px] text-[#5f6368]">{t('MAD 理论蓄积比 R_ac', 'Theoretical MAD accumulation R_ac')}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1967d2]">{res.accumulationRatioRac}×</div>
              <div className="col-span-2 text-[10px] text-[#5f6368]">t1/2={halfLife}h, Q{tau}H</div>
            </div>
            <div className={metricCard}>
              <div className="text-[11px] text-[#5f6368]">{t('首个超限队列', 'First cohort above cap')}</div>
              <div className={`mt-1 font-mono text-lg font-semibold ${res.capStatus === 'ALL_WITHIN' ? 'text-[#137333]' : 'text-[#c5221f]'}`}>
                {res.stoppingCohortIndex === null ? t('未超限', 'None above cap') : `Cohort ${res.stoppingCohortIndex}`}
              </div>
              <div className="col-span-2 text-[10px] text-[#5f6368]">AUC &gt; {cap} µg·h/mL</div>
            </div>
            <div className={metricCard}>
              <div className="text-[11px] text-[#5f6368]">{t('未超限队列中的最高剂量', 'Highest dose within cap')}</div>
              {res.maxSafeCohortDose_mg === null ? (
                <div className="mt-1 text-sm font-semibold text-[#c5221f]">{t('无符合条件的队列', 'No eligible cohort')}</div>
              ) : (
                <div className="mt-1 font-mono text-lg font-semibold text-[#137333]">{res.maxSafeCohortDose_mg} mg</div>
              )}
              <div className="col-span-2 text-[10px] text-[#5f6368]">{t('仅比较图中队列', 'Among plotted cohorts')}</div>
            </div>
          </div>

          <figure className="flex h-64 flex-col rounded-2xl border border-[#dadce0] bg-white p-3">
            <figcaption className="mb-1 text-xs font-medium text-[#5f6368]">
              {t('Cohort 1–6 · 首间隔与稳态间隔 AUC', 'Cohorts 1–6 · First-interval and steady-state AUC')}
              <span className="block text-red-800">{t('虚线为 NOAEL 上限', 'Dashed line at NOAEL cap')} {cap} µg·h/mL</span>
            </figcaption>
            <div className="min-h-0 flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.cohorts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                  <XAxis dataKey="cohort" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <ReferenceLine y={cap} ifOverflow="extendDomain" className="text-red-800" stroke="currentColor" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="sdAuc" name={t('SAD 首间隔 AUC', 'SAD first-interval AUC')} stroke="#1a73e8" strokeWidth={2} />
                  <Line type="monotone" dataKey="madAucSs" name={t('MAD 稳态间隔 AUC', 'MAD steady-state interval AUC')} stroke="#b06000" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </figure>

          <div role="status" className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] px-4 py-3 text-xs text-[#444746]">
            <p>{res.verdictZh}</p>
            <p className="mt-1">{t('图中用首间隔 AUC × R_ac 与上限比较，计算前不舍入。单次 AUC₀–∞ 不能再乘 R_ac。固定阶梯未模拟 BOIN 决策、个体滴定或耐受性。', 'Compare the unrounded product of first-interval AUC and R_ac with the cap. Applying R_ac to single-dose AUC₀–∞ would double-count the tail. The fixed sequence omits BOIN decisions, individual titration and tolerability.')}</p>
            {reference && (
              <p className="mt-1">
                {t('第 1 队列的线性对照按 Q24H 校准。若剂量、F、CL 不变，稳态间隔 AUC 固定为', 'The linear reference for cohort 1 is calibrated to Q24H. Holding dose, F and CL constant fixes steady-state interval AUC at')} {reference.steadyIntervalAuc} µg·h/mL{t('。', '. At')}
                Q{tau}{t('H 时首间隔 AUC 为', 'H, first-interval AUC is')} {reference.firstIntervalAuc} {t('µg·h/mL，稳态平均浓度为', 'µg·h/mL and mean steady-state concentration is')} {reference.averageConc} µg/mL{t('。', '.')}
              </p>
            )}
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
  const t = useText();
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
      }, t),
    [herg, cmax, fuH, fuA, metPct, metCov, t]
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 lg:col-span-4">
          <div className="text-xs font-semibold text-[#1967d2]">
            {t('Pre-IND hERG / 种属 fu 漂移 / FDA 2020 MIST 核查', 'Pre-IND hERG, species differences in fu and MIST (FDA 2020)')}
          </div>
          <SliderRow label={t('体外 hERG IC50', 'In vitro hERG IC50')} value={herg} {...sliderDomains.fih_safety_margin_mist.herg} onChange={setHerg} />
          <SliderRow label={t('预测人治疗总 Cmax', 'Predicted human total therapeutic Cmax')} value={cmax} {...sliderDomains.fih_safety_margin_mist.cmax} onChange={setCmax} />
          <SliderRow label={t('人血浆游离分数 fu_human', 'Human plasma unbound fraction')} value={fuH} {...sliderDomains.fih_safety_margin_mist.fuH} onChange={setFuH} />
          <SliderRow label={t('毒理动物游离分数 fu_tox', 'Toxicology species unbound fraction')} value={fuA} {...sliderDomains.fih_safety_margin_mist.fuA} onChange={setFuA} />
          <SliderRow label={t('人代谢物占总相关暴露 %', 'Metabolite share of human drug-related exposure')} value={metPct} {...sliderDomains.fih_safety_margin_mist.metPct} onChange={setMetPct} />
          <SliderRow label={t('毒理动物/人代谢物覆盖比', 'Animal/human metabolite coverage')} value={metCov} {...sliderDomains.fih_safety_margin_mist.metCov} onChange={setMetCov} />
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className={`rounded-2xl border p-3 ${res.passesRedfern30x ? 'border-[#81c995] bg-[#e6f4ea]/60' : 'border-[#f28b82] bg-[#fce8e6]/60'}`}>
              <div className="text-[11px] text-[#5f6368]">{t('Redfern hERG 边际', 'Redfern hERG margin')}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1f1f1f]">{res.hergSafetyMargin}×</div>
              <div className="text-[10px] text-[#5f6368]">{t('课堂参照 ≥ 30×', 'Exercise reference ≥30×')}</div>
            </div>
            <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
              <div className="text-[11px] text-[#5f6368]">{t('人游离峰浓 Cmax,u', 'Human unbound peak Cmax,u')}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1967d2]">{res.humanCmaxUnbound_uM} µM</div>
              <div className="text-[10px] text-[#5f6368]">Cmax × fu_human</div>
            </div>
            <div className={`rounded-2xl border p-3 ${res.unboundShiftFactor > 2 ? 'border-[#fdd663] bg-[#fef7e0]/70' : 'border-[#dadce0] bg-white'}`}>
              <div className="text-[11px] text-[#5f6368]">{t('种属 fu 漂移倍率', 'Interspecies fu ratio')}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#1f1f1f]">{res.unboundShiftFactor}×</div>
              <div className="text-[10px] text-[#5f6368]">fu_human / fu_tox</div>
            </div>
            <div className={`rounded-2xl border p-3 ${res.mistTriggered ? 'border-[#f28b82] bg-[#fce8e6]/60' : 'border-[#81c995] bg-[#e6f4ea]/60'}`}>
              <div className="text-[11px] text-[#5f6368]">{t('MIST 教学筛查', 'MIST screening exercise')}</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#1f1f1f]">
                {res.mistTriggered ? t('触发复核', 'Review triggered') : t('未触发', 'No trigger')}
              </div>
              <div className="text-[10px] text-[#5f6368]">{t('人体占比 ≥10% 且动物覆盖比 <0.5×', 'Human share ≥10% and animal coverage <0.5×')}</div>
            </div>
          </div>

          <div className="h-56 rounded-2xl border border-[#dadce0] bg-white p-3">
            <div className="mb-1 text-[11px] font-medium text-[#5f6368]">{t('安全药理与 MIST 课堂阈值（倍数或百分比）', 'Safety pharmacology and MIST exercise thresholds (ratios or percentages)')}</div>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart data={res.metrics}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                <XAxis dataKey="item" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="value" name={t('当前输入或计算值', 'Input or estimate')} fill="#1a73e8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="threshold" name={t('课堂比较阈值', 'Exercise threshold')} fill="#dadce0" radius={[6, 6, 0, 0]} />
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
