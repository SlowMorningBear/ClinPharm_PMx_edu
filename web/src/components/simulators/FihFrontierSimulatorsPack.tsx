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
  const [v1L, setV1L] = useState(() => p.num('v1L', 3));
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
        v1_L: v1L,
        mw_Da: mwDa,
      }, t),
    [modalityMode, toxSpecies, noael, sf, ec20, affinityRatio, clLhr, v1L, mwDa, t]
  );
  const largestDose = Math.max(...res.bars.map(bar => bar.dose_mg));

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
          {modalityMode === 'HIGH_RISK_BIOLOGIC'
            ? <SliderRow label={t('中央室容积 V₁', 'Central volume V₁')} value={v1L} {...sliderDomains.fih_starting_dose_translator.v1L} onChange={setV1L} />
            : <SliderRow label={t('预测人清除率 CL', 'Predicted human clearance CL')} value={clLhr} {...sliderDomains.fih_starting_dose_translator.clLhr} onChange={setClLhr} />}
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
              <div className="text-[10px] text-[#1967d2] [overflow-wrap:anywhere]">{res.governingRule === 'EMA_MABEL_PHARMACOLOGY' ? t('药理情景', 'Pharmacology scenario') : res.governingRule === 'ICH_S9_STD10_HNSTD' ? t('肿瘤毒理情景', 'Oncology toxicology') : t('NOAEL 换算情景', 'NOAEL conversion')}</div>
            </div>
          </div>

          <PlotMath
            model="fih_starting_dose_translator"
            rows={[
              {
                latex: String.raw`\begin{aligned}H&=60D\,K_m/37\\N&=H/\max(SF,1),\quad S=H/q\end{aligned}`,
                note: t('动物剂量 D（mg/kg）换算为 60 kg 成人等效量 H（mg）。大鼠、犬、食蟹猴和成人的体表面积换算系数 Km 分别为 6、20、12 和 37 kg/m²。NOAEL 情景 N 使用安全系数 SF。肿瘤情景 S 的除数 q 依物种而定，大鼠 STD10 取 10，非啮齿类 HNSTD 取 6。', 'Scale animal dose D (mg/kg) to the human equivalent H (mg) for 60 kg. Body surface area factors Km (kg/m²) are 6 for rats, 20 for dogs, 12 for monkeys and 37 for adults. The NOAEL bar N uses safety factor SF. The oncology bar S uses divisor q of 10 for rat STD10 or 6 for nonrodent HNSTD.'),
              },
              {
                latex: String.raw`\begin{aligned}C_*&=\frac{EC_{20}\,MW}{10^6},\quad P=3M\\M_{\rm bio}&=C_*V_1\\M_{\rm small,onc}&=24\,CL\,C_*\end{aligned}`,
                note: t('人源 EC20（nM）和分子量 MW（Da）给出 C*（mg/L）。高风险生物药以静脉推注后初始浓度为锚点，乘中央室容积 V₁（L）。其余模式算维持 C* 时 24 h 的清除量（CL 以 L/h 计）。第三、四柱为 3M 和 M（mg）。', 'Convert human EC20 (nM) and molecular weight (Da) to C* (mg/L). For a high-risk biologic, multiply by central volume V₁ (L) to model the initial concentration after an IV bolus. Other modes replace the amount cleared over 24 h at constant C* with CL in L/h. Bars 3 and 4 show 3M and M (mg).'),
              },
              {
                latex: String.raw`\begin{aligned}D_{\rm small}&=\begin{cases}P&M<N/4\\N&M\ge N/4\end{cases}\\D_{\rm onc}&=\begin{cases}\min(2M,S)&r\ge3\\S&r<3\end{cases}\\D_{\rm bio}&=\min(N,M)\end{aligned}`,
                note: t('r 为人相对动物的敏感性比值，仅用于种属相关性提示与肿瘤情景比较。人源 EC20 无需再次折算。r = 3 的分界和 2M、3M 等倍数均为教学假设。', 'The human-to-animal sensitivity ratio r informs species relevance and the oncology comparison only. Human EC20 is already species specific. The cutoff of 3 and the 2M and 3M multiples are teaching assumptions.'),
              },
            ]}
            scope={t('假设全量进入体循环且体外浓度可直接与血浆浓度比较。未模拟蛋白结合、输注或组织分布。24 h 补充量不能替代首剂负荷量，单一 EC20 不能确定 MABEL。毒理终点不可互换。', 'Assumes full systemic availability and direct comparability of in vitro and plasma concentrations. Binding, infusion and tissue distribution are omitted. A 24 h replacement amount cannot substitute for a loading dose. EC20 alone cannot establish MABEL. Toxicology endpoints are distinct.')}
            example={t(`按当前输入，NOAEL 换算的 MRSD 为 ${res.noaelMrsd_mg} mg，药理示例量 M 为 ${res.mabelDose_mg} mg，所选模式的比较值为 ${res.recommendedStartDose_mg} mg。`, `The NOAEL-based MRSD is ${res.noaelMrsd_mg} mg and the pharmacology proxy M is ${res.mabelDose_mg} mg. The selected mode gives ${res.recommendedStartDose_mg} mg.`)}
          />
          <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
            <div className="mb-3 text-[11px] font-medium text-[#5f6368]">{t('四个 FIH 剂量情景（mg）', 'Four first-in-human dose scenarios (mg)')}</div>
            {/* A dose can span less than a pixel on the common linear scale. Keep all four values readable. */}
            <dl data-fih-comparison className="space-y-3 text-xs text-[#1f1f1f]">
              {res.bars.map(({ method, dose_mg }) => (
                <div key={method} className="relative flex items-baseline justify-between gap-2 pb-2.5">
                  <dt>{method}</dt>
                  <dd className="whitespace-nowrap font-mono font-semibold">
                    {dose_mg} mg
                    <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1.5 rounded-full bg-[#e8eaed]">
                      <span className="block h-full rounded-full bg-[#1a73e8]" style={{ width: `${100 * dose_mg / largestDose}%` }} />
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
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

          <PlotMath
            model="human_pk_ivive_allometry"
            rows={[
              {
                latex: String.raw`\begin{aligned}C_i&=W_i c_i,\quad Y_i=C_i z_i\\\ln Y_i&\approx a_z+b_z\ln W_i\\L(z)&=0.06\,e^{a_z}70^{b_z}/z_{\rm human}\end{aligned}`,
                note: t('大鼠、食蟹猴、犬体重 W 分别为 0.25、5、10 kg。单位体重清除率 c（mL/min/kg）乘体重后再乘校正量 z。对数最小二乘拟合后外推至 70 kg，并将 mL/min 换算为 L/h。', 'Weights W for rat, monkey and dog are 0.25, 5 and 10 kg. Multiply clearance c (mL/min/kg) by weight and adjustment z. Fit by least squares on log scales, extrapolate to 70 kg and convert mL/min to L/h.'),
              },
              {
                latex: String.raw`\begin{aligned}CL_{\rm simple}&=L(1),\quad b=b_1\\CL_{\rm RoE}&=\begin{cases}L(1)&b\le0.71\\L(T)&0.71<b\le1\\L(B)&b>1\end{cases}\\CL_{\rm monkey}&=0.06\,C_{\rm monkey}\,14^{0.75}\frac{f_{u,h}}{f_{u,m}}\end{aligned}`,
                note: t('按大鼠、猴、犬、人的顺序，最大寿命 T 为 4.7、22、20、93.4 年，脑重 B 为 0.0018、0.065、0.075、1.4 kg。RoE 按朴素斜率选择校正量后重新拟合。猴单物种法使用人/猴游离分数比。', 'In rat, monkey, dog and human order, lifespan T is 4.7, 22, 20, 93.4 years and brain weight B is 0.0018, 0.065, 0.075, 1.4 kg. RoE selects the refit using the simple slope. Monkey scaling uses the human/monkey unbound fraction ratio.'),
              },
              {
                latex: String.raw`\begin{aligned}I&=10^{-6}\times60\times216000\,c_{\rm int,u}\\H(I)&=\frac{90(0.15I)}{90+0.15I}\\CL_{\rm IVIVE}&=H(I),\quad CL_{\rm AO}=H(I(1+2.2x))\end{aligned}`,
                note: t('肝细胞内在清除率（µL/min/10⁶ 个细胞）按 2160 亿个细胞换算为 I（L/h）。充分搅拌模型取肝血流 90 L/h、血液游离分数 0.15，x 为醛氧化酶（AO）情景系数，不能解释为清除占比。', 'Scale intrinsic clearance (µL/min per million hepatocytes) to I (L/h) using 216 billion cells. The well-stirred model assumes hepatic flow 90 L/h and unbound blood fraction 0.15. The aldehyde oxidase (AO) scenario uses x as a scaling parameter, independent of any measured clearance fraction.'),
              },
            ]}
            scope={t('仅 IVIVE 和 AO 两项限定为肝清除。猴法直接按血浆游离分数比缩放，适用于结合差异主导且低提取的假设情景。柱间差异不能用作预测区间。', 'IVIVE and AO estimate hepatic clearance only. Direct scaling by the plasma unbound fraction ratio assumes low extraction and binding-driven species differences. These scenarios do not define a prediction interval.')}
            example={t(`b = ${res.allometricExponentB}。从左到右，朴素异速、RoE、猴法、IVIVE 和 AO 预测值依次为 ${res.simpleAllometryCl_Lhr}、${res.roeCorrectedCl_Lhr}、${res.cynoFuScaledCl_Lhr}、${res.naiveIviveCl_Lhr} 和 ${res.aoAdjustedTrueCl_Lhr} L/h。`, `With b = ${res.allometricExponentB}, the bars for simple allometry, RoE, monkey scaling, IVIVE and AO give ${res.simpleAllometryCl_Lhr}, ${res.roeCorrectedCl_Lhr}, ${res.cynoFuScaledCl_Lhr}, ${res.naiveIviveCl_Lhr} and ${res.aoAdjustedTrueCl_Lhr} L/h, respectively.`)}
          />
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
            {t('FIH SAD/MAD 剂量递增策略与幂模型参数', 'FIH SAD/MAD escalation and dose nonlinearity')}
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
          <SliderRow label={t('NOAEL 情景暴露红线 Cap', 'Illustrative NOAEL exposure cap')} value={cap} {...sliderDomains.fih_sad_mad_escalation.cap} onChange={setCap} />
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

          <PlotMath
            model="fih_sad_mad_escalation"
            rows={[
              {
                latex: String.raw`\begin{aligned}D_j&=\operatorname{round}_{0.1}(D_1m_j)\\m_{\rm Fib}&=(1,2,3.3,5,7,9.3)\\m_{\rm double}&=(1,2,4,8,16,32)\\m_{\rm ATD}&=(1,2,4,6,9,13.5)\end{aligned}`,
                note: t('从起始剂量 D₁（mg）按所选固定倍数序列得到六个队列的剂量，四舍五入至 0.1 mg。横轴为队列序号。', 'Multiply the starting dose D₁ (mg) by each of the six fixed factors for the selected scheme and round to 0.1 mg. The horizontal axis gives cohort numbers.'),
              },
              {
                latex: String.raw`\begin{aligned}k&=\ln(2)/\max(t_{1/2},1)\\R_{\rm ac}&=(1-e^{-k\tau})^{-1}\\A_{\rm SAD}&=1.8(D_j/1\,\mathrm{mg})^\beta\\A_{\rm MAD}&=A_{\rm SAD}R_{\rm ac}\end{aligned}`,
                note: t('半衰期与给药间隔 τ 均以 h 计。首间隔和稳态间隔 AUC 单位为 µg·h/mL。固定剂量下假设每次给药后均按同一单指数衰减并线性叠加。稳态间隔 AUC 严格超过所选上限时标记超限。', 'Half-life and dosing interval τ are in h. First-interval and steady-state AUC are in µg·h/mL. At each fixed dose, the model adds identical monoexponential profiles at intervals of τ. Flag only steady-state interval AUC strictly above the cap.'),
              },
            ]}
            scope={t('β 描述剂量间的非比例性，不能预测时变清除。主图固定首间隔 AUC，改变 τ 会改变隐含的单次总暴露。仅 β = 1 时另列固定单次总暴露的对照。', 'β describes dose proportionality and cannot predict time-varying clearance. The plot fixes first-interval AUC, so changing τ changes implied total exposure. Only β = 1 includes a separate fixed-total reference.')}
            example={t(`第 4 队列 ${res.cohorts[3].dose_mg} mg，每 ${tau} h 给药一次，首间隔和稳态间隔 AUC 分别为 ${res.cohorts[3].sdAuc} 和 ${res.cohorts[3].madAucSs} µg·h/mL。`, `At ${res.cohorts[3].dose_mg} mg every ${tau} h in cohort 4, first-interval and steady-state AUC are ${res.cohorts[3].sdAuc} and ${res.cohorts[3].madAucSs} µg·h/mL.`)}
          />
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
                {t('第 1 队列的线性对照按 Q24H 校准。若剂量、F、CL 不变，稳态间隔 AUC 固定为', 'The linear reference for cohort 1 is calibrated to Q24H. Holding dose, F and CL constant fixes steady-state interval AUC at')} {reference.steadyIntervalAuc} µg·h/mL{t('。', '. At ')}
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
            {t('hERG、种属游离分数与 MIST 教学筛查', 'hERG, interspecies binding and MIST screening exercise')}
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

          <PlotMath
            model="fih_safety_margin_mist"
            rows={[
              {
                latex: String.raw`\begin{aligned}C_{\max,u}&=C_{\max,\rm total}f_{u,h}\\M&=IC_{50}/\max(C_{\max,u},10^{-6})\\R_u&=f_{u,h}/\max(f_{u,\rm tox},10^{-4})\end{aligned}`,
                note: t('总峰浓度、游离峰浓度与 hERG IC50 均以 µM 计。首图中 M 低于 30 倍时提示复核。人和动物游离分数比单独显示，超过 2 倍时提示复核。', 'Total and unbound peak concentrations and hERG IC50 are in µM. Margins M below 30-fold in the first plot trigger review. The separate human/animal unbound fraction ratio triggers review above twofold.'),
              },
              {
                latex: String.raw`\begin{aligned}(y_1,y_2,y_3)&=(M,p,100r)\\(b_1,b_2,b_3)&=(30,10,50)\\\mathrm{MIST}_{\rm flag}&=(p\ge10)\land(r<0.5)\end{aligned}`,
                note: t('蓝柱依次为边际倍数、人体代谢物 AUC 占总药物相关 AUC 的百分比 p、同一代谢物的动物/人 AUC 比 r 换算的百分比。灰柱为对应参考值。本例同时满足两个代谢物条件才提示复核。', 'Blue bars show the margin, metabolite AUC as a percentage p of total human drug-related AUC and the animal/human AUC ratio r for the same metabolite expressed as a percentage. Gray bars show references. This exercise flags a metabolite only if both conditions hold.'),
              },
            ]}
            scope={t('各指标与本组参考值比较。hERG 边际无法单独排除心律失常风险，动物覆盖比 0.5 也不是通用监管界限。', 'Compare each measure with its own reference. An hERG margin alone cannot exclude arrhythmia risk. The 0.5 coverage ratio applies only to this exercise.')}
            example={t(`人体游离峰浓度为 ${res.humanCmaxUnbound_uM} µM，hERG 边际为 ${res.hergSafetyMargin} 倍，人体代谢物占比为 ${metPct}%，动物覆盖率为 ${res.metrics[2].value}%。`, `Unbound human peak concentration is ${res.humanCmaxUnbound_uM} µM. The hERG margin is ${res.hergSafetyMargin}×, the human metabolite share is ${metPct}% and animal coverage is ${res.metrics[2].value}%.`)}
          />
          <div className="grid gap-3 rounded-2xl border border-[#dadce0] bg-white p-3 sm:grid-cols-2">
            {[
              { unit: '×', data: [{ ...res.metrics[0], item: t('hERG 边际', 'hERG margin') }] },
              { unit: '%', data: [
                { ...res.metrics[1], item: t('人体代谢物占比', 'Metabolite share') },
                { ...res.metrics[2], item: t('动物覆盖', 'Animal coverage') },
              ] },
            ].map(({ unit, data }) => (
              <div key={unit} className="h-48 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data} maxBarSize={48}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                    <XAxis dataKey="item" tick={{ fontSize: 10 }} interval={0} />
                    <YAxis tick={{ fontSize: 10 }} unit={unit} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="value" unit={unit} name={t('当前值', 'Current')} fill="#1a73e8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="threshold" unit={unit} name={t('课堂参考值', 'Reference')} fill="#dadce0" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] px-4 py-3 text-xs text-[#444746]">
            {res.verdictZh}
          </div>
        </div>
      </div>
    </div>
  );
};
