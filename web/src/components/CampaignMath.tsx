import type { CampaignAsset, CampaignEvidenceState, DoseArmSummary, Stage3PopPkOutcome } from '../engine/campaignEngine';
import { PHASE3_RULES, RAT_ALPHA_DOSIMETRY, STAGE3_RULES } from '../engine/campaignEngine';
import { useText } from '../i18n';
import { PlotMath } from './PlotMath';

export function ScalingMath({ asset }: { asset: CampaignAsset }) {
  const t = useText();
  const fit = asset.allometricPrediction;
  const rat = RAT_ALPHA_DOSIMETRY;
  return <PlotMath model="campaign-scaling" rows={[
    { latex: String.raw`x_i=\log_{10}\frac{W_i}{1\,\mathrm{kg}},\quad y_i=\log_{10}\frac{CL_i}{1\,\mathrm{L/h}}`,
      note: t('W 用 kg，CL 用 L/h。只用动物数据拟合。图上的 70 kg 人体点是外推值。', 'Use weight W in kg and clearance CL in L/h. Fit the animal observations only. The point at 70 kg is a human extrapolation.') },
    { latex: String.raw`\begin{aligned} S_{uv}&=\sum_i(u_i-\bar u)(v_i-\bar v)\\ b&=S_{xy}/\max(S_{xx},10^{-9}),\quad a=\bar y-b\bar x\\ \widehat{CL}_{70}&=10^a\,70^b\\R^2&=\min\!\left(1,\frac{S_{xy}^2}{\max(S_{xx}S_{yy},10^{-9})}\right)\end{aligned}`,
      note: t('在对数尺度上做普通最小二乘回归。表中以 L/h 表示的清除率用于拟合，绘图时才对坐标取两位小数。用未舍入的回归系数外推，70 kg 处的结果以 L/h 表示。', 'Fit by ordinary least squares on the log scale using clearance in L/h. Coordinates are rounded to two decimals for plotting. Extrapolate with unrounded coefficients to obtain clearance in L/h at 70 kg.') },
    asset.physics.archetype === 'ALPHA_RLT' ? {
      latex: String.raw`\begin{aligned}t_{1/2}&=(\ln 2)V_{ss}/CL\\D_j&=A\,c_j,\quad D_{j,\mathrm{RBE}}=D_j\,\mathrm{RBE}\end{aligned}`,
      note: t(`Vss 用 L，CL 为表观总清除率（L/h），半衰期用 h。大鼠单次给药活度 A 用 kBq/kg。肾脏、红骨髓、唾液腺的模拟剂量系数 c 分别为 ${rat.kidney}、${rat.redMarrow}、${rat.salivary} Gy/(kBq/kg)。吸收剂量 D 用 Gy，乘假定的 RBE ${rat.rbe} 得 Gy(RBE)。不能从血浆清除率直接换算器官剂量。`,
        `Use Vss in L and apparent total CL in L/h for half-life in hours. Rat activity A is in kBq/kg. The assumed dose coefficients c for kidneys, red marrow and salivary glands are ${rat.kidney}, ${rat.redMarrow} and ${rat.salivary} Gy/(kBq/kg). Multiply absorbed dose D in Gy by the assumed RBE of ${rat.rbe} for Gy(RBE). Plasma clearance alone cannot determine organ doses.`),
    } : { latex: String.raw`\begin{aligned}t_{1/2}&=(\ln 2)V_{ss}/CL\\ \mathrm{AUC}_{0-\infty}&=d\,W\,F\,s/CL\\ \mathrm{AUC}_{u,0-\infty}&=f_u\,\mathrm{AUC}_{0-\infty}\end{aligned}`,
      note: t('按一室、一级消除近似，Vss 用 L，半衰期用 h。单次给药 d（mg/kg），将 F 的百分数除以 100，s 是表中预设的暴露倍数。用未舍入的总 AUC 乘恒定游离分数 fᵤ。1 mg·h/L = 1 µg·h/mL。',
        'Assume one compartment and first-order loss. Enter Vss in L for a half-life in hours. For a single dose d (mg/kg), divide the displayed F percentage by 100 and apply the exposure multiplier s. Multiply unrounded total AUC by a constant fraction unbound fᵤ. 1 mg·h/L = 1 µg·h/mL.') },
    { latex: String.raw`\begin{aligned}D_M&=\max(0.08,0.12D_*)\quad\text{or }0.012D_*\ \text{(CD3 TCE)}\\D_N&=\max(0.1,0.16D_*)\\D_H&=\max(0.2,0.28D_*)\end{aligned}`,
      note: t(`D* 与各下限均用本局单位（${asset.physics.doseUnit}）。M、N、H 分别为 MABEL、NOAEL、HNSTD/STD10 取向的起始方案，均按隐藏参照值预设，不能从动物表直接推得。`,
        `D* and the floors use the scenario unit (${asset.physics.doseUnit}). M, N and H represent the MABEL, NOAEL and HNSTD/STD10 strategies. The exercise sets these options from a hidden reference value. They are not derived from the animal table.`) },
  ]} example={t(`拟合指数约为 ${fit.exponent}，70 kg 时预测清除率为 ${fit.predictedHumanCl_Lhr} L/h。`,
    `The fitted exponent is about ${fit.exponent}. Predicted clearance at 70 kg is ${fit.predictedHumanCl_Lhr} L/h.`)}
    scope={t('高 R² 不能排除种属差异。起始剂量和毒性等级为教学预设。用药前还需评估靶点相关性、暴露裕度和不确定性。', 'A high R² cannot rule out species differences. Starting doses and toxicity grades are scenario inputs. Consider target relevance, exposure margins and uncertainty separately.')} />;
}

export function ExposureMath({ asset }: { asset: CampaignAsset }) {
  const t = useText();
  const { scenarioBeta, points } = asset.sadMadData;
  const last = points[points.length - 1];
  return <PlotMath model="campaign-exposure" rows={[
    { latex: String.raw`m=D/D_\mathrm{ref}\in\{0.25,0.5,1,2,3\}`,
      note: t('横轴按剂量类别等距排列，倍数由舍入前的剂量确定。D 和参照剂量使用同一单位，m 为无量纲倍数。', 'The axis spaces dose categories equally. Use doses before rounding. Dose D and the reference dose have the same units, so the multiplier m is dimensionless.') },
    { latex: String.raw`\begin{aligned} A_\mathrm{linear}&=100m\\ A_\mathrm{sim}&=100m^\beta e^{0.04 Z},\quad Z\sim N(0,1) \end{aligned}`,
      note: t('折线给出正比参照，柱高为加入对数正态扰动的相对 AUC。每个剂量的随机数由种子固定。β 为预设参数。', 'The line is the proportional reference. Bars show relative AUC with lognormal noise. The seed fixes the draw at each dose. The generator specifies β.') },
  ]} example={t(`β = ${scenarioBeta}。在 ${last.doseLabel} 时，模拟值为 ${last.aucObserved}，正比参照为 ${last.aucLinearExpected}。`,
    `With β = ${scenarioBeta}, the simulated value at ${last.doseLabel} is ${last.aucObserved} versus ${last.aucLinearExpected} under proportionality.`)}
    scope={t('β = 1 表示暴露与剂量成正比。本关把 0.85–1.15 归为近似正比，仅为情景分组。试算中的拟合斜率不会改变预设 β。不能从图中判断蓄积是否达稳态或非线性的原因。', 'β = 1 gives dose proportionality. The 0.85–1.15 band is a scenario convention. Fitting a slope in the exercise leaves β unchanged. This plot establishes neither steady state nor the mechanism of nonlinearity.')} />;
}

export function DiagnosticMath({ asset, out }: { asset: CampaignAsset; out: Stage3PopPkOutcome }) {
  const t = useText();
  const bin = out.vpcBins[0];
  const p = asset.physics;
  const unit = p.doseUnit === 'MBq' ? 'Bq/mL' : 'ng/mL';
  const baseline = `D = ${p.referenceDose} ${p.doseUnit === 'MBq' ? 'MBq' : 'mg'}, CL = ${p.humanCl_Lhr} L/h, V = ${p.humanV_L} L` +
    (p.route === 'IV' ? ' (IV)' : `, F = ${p.humanF_ffp}, kₐ = ${p.humanKa_perHr} h⁻¹ (${p.route})`);
  return <PlotMath model="campaign-diagnostics" rows={[
    { latex: String.raw`\begin{aligned}k&=CL/V,\quad a=k_a\\ C_{\rm IV}(t)&=(D/V)e^{-kt}\\ C_{\rm PO,SC}(t)&=\frac{DF}{V}\begin{cases}
        a(e^{-kt}-e^{-at})/(a-k)&a\ne k\\ at e^{-kt}&a=k
      \end{cases}\\ P_0&=\operatorname{round}_{0.1}(\max(1,1000C(t)))\end{aligned}`,
      note: t(`本局基准值为 ${baseline}。单次给药，一室模型。t 用 h，CL 用 L/h，V 用 L，a 和 k 用 h⁻¹。静脉给药近似为推注。D 为每次总量，g 乘 1000 换成 mg，mg/kg 乘体重（基准 70 kg）。mg/L 乘 1000 得 ng/mL。放射性活度另用 MBq/L 乘 1000 得 Bq/mL，CL 表示总表观清除。基准 P₀ 的下限为 1 ${unit}。`,
        `Reference subject · ${baseline}. Single dose in one compartment. Use h for t, L/h for CL, L for V and h⁻¹ for a and k. Approximate IV dosing as a bolus. D is the amount per dose. Multiply g by 1000 or mg/kg by weight (reference 70 kg) to get mg. Multiply mg/L by 1000 for ng/mL. For radioactivity, multiply MBq/L by 1000 for Bq/mL and use apparent total clearance. The floor for P₀ is 1 ${unit}.`) },
    { latex: String.raw`\begin{aligned}u_i&=W_i/70,\quad CL_i=CL\,u_i^{0.75}e^{0.22Z_1}/m_{CL}\\V_i&=V u_i e^{0.16Z_2}\\ Y_i&=\max(1.2,\max(1,1000C_i)m_A(1+0.11Z_3))\\DV_i&=\operatorname{round}_{0.1}(Y_i),\quad\mathrm{BLQ}_i=\mathbf1\{Y_i<2.2\}\end{aligned}`,
      note: t('W 用 kg。生成观测时，Cᵢ 使用个体 CL、V 和剂量，制剂或进食效应按比例改变输入量。mCL、mA 分别为清除相关和测定偏移倍数，默认 1。标准正态扰动中，前两项按人抽取，第三项按观测抽取。舍入前判断 BLQ。',
        'Use W in kg. Generate Cᵢ with individual CL, V and dose. Formulation or food scales the input. The clearance-related and assay multipliers default to 1. Draw standard normal Z₁ and Z₂ per participant and Z₃ per observation. Classify BLQ before rounding.') },
    { latex: String.raw`\begin{aligned}\widehat{CL}_i&=CL\,w_i^{0.75}/m_{CL},\quad \widehat V_i=Vw_i\\
      \widehat D_i&=D\,m_F${p.doseUnit === 'mg/kg' ? 'w_i' : ''},\quad k_i=\widehat{CL}_i/\widehat V_i\\
      P_i&=b_i\,\operatorname{round}_{0.1}\!\left[m_A\max(1,1000\widehat C_i(t_i))\right]\end{aligned}`,
      note: t('按各时点用上面的一室公式重新计算典型浓度，随机效应取 0。勾选体重时 w = W/70，否则 w = 1。mg/kg 给药量也随 w 缩放。只对匹配的因素启用倍数，默认均为 1。制剂或进食改变输入量，测定偏倚作用于读数。清除率变化会改变曲线斜率。体重不能替代肾功能分层。这里的 TMDD 仅用固定的清除率差异近似。',
        'Recalculate typical concentrations at each time with the one-compartment equations above and zero random effects. Set w = W/70 with weight scaling and 1 otherwise. For mg/kg, scale dose by w too. Only matched factors change multipliers from 1. Formulation and food scale input, assay bias scales the reading and clearance alters the slope. Weight scaling does not capture the renal stratum. A fixed clearance shift approximates TMDD here.') },
    { latex: String.raw`\begin{aligned}x&=(a-k_i)t_i,\quad E=-\partial\ln C/\partial\ln CL\\
      E&=k_it_i\begin{cases}1 &\mathrm{IV}\\
        \frac{1}{1-e^{-x}}-\frac1x &\mathrm{PO,SC},\ x\ne0\\
        1/2 &\mathrm{PO,SC},\ x=0\end{cases}\\
      \sigma_i&=\max\!\left(\frac{1}{P_i},\sqrt{0.11^2+(0.22E)^2+[0.16(E-1)]^2}\right)\\
      r_i&=\ln(DV_i/P_i)/\sigma_i\end{aligned}`,
      note: t(`图 1 为教学用标准化对数残差，虚线为 ±2。用未截断的浓度计算敏感度，再用一阶近似合并观测、CL 和 V 的独立变异。对数标准差下限的分子为 1 ${unit}。若全体 BLQ 比例 ≥ ${STAGE3_RULES.blqPct}% 且选择 M1，仅末时点取 b = 1.084，其他情况 b = 1。`,
        `Figure 1 shows standardized log residuals for teaching, with guides at ±2. Use concentrations before flooring to compute sensitivity. Combine independent observation, CL and V variability to first order. The log SD floor has a numerator of 1 ${unit}. With ≥${STAGE3_RULES.blqPct}% BLQ and M1, b = 1.084 at the last time only. Otherwise b = 1.`) },
    { latex: String.raw`\begin{aligned}Q(P)&=\sum_i[\ln(\sigma_i^2)+r_i^2]\\\Delta Q&=R_2[Q(P)+3.8j-11.4M]-R_2[Q(P_0)]\\ \mathrm{rRMSE}(\%)&=100\sqrt{\frac1n\sum_i\left(\frac{DV_i-P_i}{\max(P_i,1)}\right)^2}\end{aligned}`,
      note: t(`两个模型用同一组对数观测值，变换的雅可比项在差值中抵消。R₂ 表示保留两位小数。j 为所选非体重项数超出预设原因种类数的部分（最小为 0）。仅 BLQ 达标且选择 M3 时 M = 1。ΔOFV 代理值 ≤ ${STAGE3_RULES.deltaOfv} 为教学规则。相对 RMSE 使用原始浓度尺度。`,
        `Both models use the same log observations, so the transformation Jacobian cancels in the difference. R₂ rounds to two decimals. j counts non-weight terms in excess of the number of distinct scenario causes (minimum 0). M = 1 only for M3 with high BLQ. The ΔOFV proxy cutoff of ≤ ${STAGE3_RULES.deltaOfv} is a teaching rule. Relative RMSE uses the original concentration scale.`) },
    { latex: String.raw`\omega=\max(18.5,44.5-9.5B-10.5C-4W^*-2M+6.5S+4.5J)`,
      note: t('本关变异指标 ω 用百分数表示。B、C 表示命中相应队列因素，W* 表示纳入体重，S 表示第 1 阶段 CL 相对标准误 ≥25%，J 表示第 2 阶段事件未解决。上述指标满足时取 1，否则取 0。条件数和收缩率也是规则估值。',
        'ω is a teaching variability index (%). Indicators equal 1 for matched cohort factors B and C, weight adjustment W*, stage 1 CL relative standard error ≥25% (S) and an unresolved stage 2 event (J). Otherwise they equal 0. Conditioning and shrinkage also use scenario rules.') },
    { latex: String.raw`\begin{aligned} s&=\sqrt{(\omega/100)^2+0.14^2}\\ M_t&=\operatorname{median}_{i:t_i=t}(P_i)\\ L_t,U_t&=M_t\exp(\mp1.645s)\end{aligned}`,
      note: t('图 2 的线段仅连接采样点。对各时点的观测值和保留一位小数的预测值分别取中位数。ω 为本关的清除率变异指标（%）。上下界按对数正态近似计算。', 'Lines in Figure 2 connect sample times only. Take separate time-bin medians of observed values and predictions rounded to one decimal. The bounds use a lognormal approximation with the stage clearance variability index ω (%).') },
    { latex: String.raw`\mathrm{Coverage}=\frac{100}{n}\sum_i\mathbf 1\{\widetilde P_i e^{-1.645s}\le DV_i\le \widetilde P_i e^{1.645s}\}`,
      note: t('覆盖率使用逐条舍入到一位小数的预测值 P̃ᵢ。图中的带宽以预测中位数为中心。', 'Coverage uses the rounded prediction P̃ᵢ for each observation. The plotted bounds instead use the median prediction at each time.') },
  ]} example={t(`${bin.time_hr} h 的预测中位数为 ${bin.predP50}，上下界为 ${bin.predP05}–${bin.predP95} ${unit}。共 ${out.inside90Count}/${out.observationCount} 个观测落在各自的区间内。`,
    `At ${bin.time_hr} h the median prediction is ${bin.predP50}, with bounds ${bin.predP05}–${bin.predP95} ${unit}. ${out.inside90Count} of ${out.observationCount} observations fall within their individual intervals.`)}
    scope={t('本关保留所有模拟行，用简化规则演示 BLQ 处理。残差和区间用于比较情景，未运行 NONMEM 的条件加权残差计算、M3 似然拟合或重复模拟 VPC。', 'This exercise retains every simulated row and approximates BLQ handling with rules. Residuals and bounds illustrate sensitivity. The exercise does not compute NONMEM CWRES, fit an M3 likelihood or simulate replicate VPC datasets.')} />;
}

export function phase3Formula(t: ReturnType<typeof useText>) {
  return { latex: String.raw`\begin{aligned} p&=\operatorname{clip}(I/100,0.08,0.95),\quad c=0.34\\ SE&=100\sqrt{\frac{p(1-p)+c(1-c)}{N/2}}\\ \Delta&=I-34,\quad s^2=4^2+\max(2.5,0.28(\omega-14))^2\\ \mathrm{Power}(\%)&=100\Phi(\Delta/SE-1.96)\\ \mathrm{Assurance}(\%)&=100\Phi\!\left(\frac{\Delta-1.96SE}{\sqrt{SE^2+s^2}}\right)\end{aligned}`,
      note: t(`I 是调整退出影响后的试验组应答率（%），ω 为综合不确定性指标（%）。N 是两组等分的总样本量。仅计算标准误时截断应答率。Δ、SE 和额外不确定性 s 用百分点表示，Φ 为标准正态分布函数。按正态近似计算有利方向的拒绝概率。在 ${PHASE3_RULES.minTotalN} 至 ${PHASE3_RULES.maxTotalN} 间以 ${PHASE3_RULES.step} 人为步长，寻找预测成功概率至少为 ${PHASE3_RULES.targetPct}% 的最小网格值。`,
        `I is the dropout-adjusted response (%) and ω is the overall uncertainty index (%). Split N equally between arms. Clip the response only for SE. Δ, SE and extra uncertainty s are in percentage points. Φ is the standard normal CDF. These normal approximations count rejection in the favorable direction. Search from ${PHASE3_RULES.minTotalN} to ${PHASE3_RULES.maxTotalN} in steps of ${PHASE3_RULES.step} for the first total N with assurance ≥${PHASE3_RULES.targetPct}%.`) };
}

export function DoseMath({ asset, evidence, arm }: {
  asset: CampaignAsset; evidence: CampaignEvidenceState; arm: DoseArmSummary;
}) {
  const t = useText();
  const p = asset.physics;
  const dose = `${p.referenceDose} ${p.doseUnit === 'MBq' ? 'MBq' : 'mg'}`;
  const reference = `${dose} × ${p.humanF_ffp} / (${p.humanCl_Lhr} L/h) ≈ ${Number(p.referenceExposure.toPrecision(5))} ${p.exposureUnit}`;
  return <PlotMath model="campaign-dose" rows={[
    { latex: String.raw`\begin{aligned}
      B&=R_1\!\left[B_4+35\!\sum_{j\in\mathrm{missed}}(m_j-1)\right]\\
      \omega&=\operatorname{clip}(\max(15,\omega_3+4J+L)+8K,15,75)
      \end{aligned}`,
      note: t('B₄ 为未桥接时的有符号偏倚，等于 100 ×（相对暴露 − 1）取整，其余情况取 0。遗漏的队列因素按 35% 权重叠加，B 保留一位小数。ω₃ 已含稀疏采样和未解决事件的影响。未解决事件 J 再加 4 个百分点。未补充入组、补充低剂量 PD、扩大队列时 L 分别为 5.5、−4.5、0。第 4 阶段 η 收缩率超过 25% 时 K = 1。直接从本关开始时 B = 0，ω = 30。',
        'For an unbridged switch, B₄ is 100 × (relative exposure − 1) rounded to an integer. Otherwise B₄ = 0. Weight missed cohort effects by 35% and round B to one decimal. The stage 3 index already includes sparse sampling and unresolved events. An unresolved event J adds another 4 points. L is 5.5 for no backfill, −4.5 for lower-dose PD data or 0 for expansion. K = 1 if stage 4 η shrinkage exceeds 25%. Starting here gives B = 0 and ω = 30.') },
    { latex: String.raw`A_* = D_* F/CL,\qquad A_{\rm proxy}=A_*\,x`,
      note: t(`参照方案按单次给药换算，mg/kg 乘 70 kg，g 乘 1000 转为 mg。A* = ${reference}。当前相对暴露 x ≈ ${arm.exposureIndex.toFixed(3)}，指标值约 ${Number(arm.exposureProxy.toPrecision(5))} ${p.exposureUnit}。放射性活度不能直接换算为质量或器官吸收剂量。`,
        `Use one reference administration. Multiply mg/kg by 70 kg or g by 1000 for mg. A* = ${reference}. Relative exposure x ≈ ${arm.exposureIndex.toFixed(3)} gives a proxy of about ${Number(arm.exposureProxy.toPrecision(5))} ${p.exposureUnit}. Activity alone cannot determine mass or organ absorbed dose.`) },
    { latex: String.raw`\begin{aligned} r&=D/\max(D_\mathrm{ref},0.01)\\ x&=r^p\,\operatorname{clip}(1+B/100,0.45,1.85)\end{aligned}`,
      note: t(`本方案 D = ${arm.doseValue} ${p.doseUnit}，参照值为 ${p.trueOptimalDose_mg} ${p.doseUnit}。调整方案沿用其预设的比较剂量。B 为有符号偏倚（%）。仅高剂量组且 β < 0.85 时 p = β，其余 p = 1。clip 将数值限制在上下界内。`, `D = ${arm.doseValue} ${p.doseUnit} vs. a reference of ${p.trueOptimalDose_mg} ${p.doseUnit}. B is the signed upstream exposure bias (%). Modified regimens use their assigned comparison dose. Use p = β only for the high dose with β < 0.85. Otherwise p = 1. Clip limits the multiplier to the stated range.`) },
    { latex: String.raw`\begin{aligned} E&=\min\left(95,\frac{68 x^{1.45} h g}{0.55^{1.45}+x^{1.45}}\right)\\ T&=\min\left(78,\frac{100q}{1+e^{2.25-2.15(x-0.58)}}\right)\end{aligned}`,
      note: t('两组柱分别表示疗效应答 E 和 3 级毒性 T（%）。仅 PROTAC 高剂量组 h = 0.78。调整方案取 g = 1.04、q = 0.62。其余系数为 1。', 'Bars show efficacy response E and grade 3 toxicity T (%). Only the high-dose PROTAC arm uses h = 0.78. The modified regimen uses g = 1.04 and q = 0.62. All other multipliers are 1.') },
    { latex: String.raw`\begin{aligned} U&=E-0.85T-0.22\min(72,1.12T)\\ S&=48+0.92U+A-0.45\max(0,\omega-25)-H\\ \mathrm{PTRS}&=\operatorname{round}(\operatorname{clip}(S,10,94))\end{aligned}`,
      note: t('U 为净效用。低剂量补充证据强、中、弱时 A 分别为 5、0、−7。高剂量 H = 18，其他为 0。ω 为综合不确定性（%）。计算用未舍入的 E 和 T。', 'U is net utility. Strong, moderate and deficient backfill evidence gives A = 5, 0 and −7. H is 18 at the high dose and zero otherwise. ω is overall uncertainty (%). Calculations use unrounded E and T.') },
    { latex: String.raw`d=\operatorname{round}_{0.1}\!\left(\min(48,0.42T)\right),\quad I=E(1-0.35d/100)`,
      note: t('d 是预期因不良事件退出的百分比。样本量计算使用调整后的意向治疗应答率 I（%）。退出影响系数 0.35 为预设。', 'd is the percentage expected to discontinue because of adverse events. The sample size calculation uses the adjusted intention-to-treat response I (%). The dropout impact coefficient of 0.35 is assumed.') },
    phase3Formula(t),
  ]} example={t(`${arm.doseLabel} 的模拟应答率为 ${arm.efficacyPct}%，3 级毒性为 ${arm.grade3ToxPct}%，PTRS 为 ${arm.ptrsPct} 分。B = ${evidence.signedExposureBiasPct}%，β = ${asset.sadMadData.scenarioBeta}，ω = ${evidence.effectiveUncertaintyOmegaPct}%。`,
    `At ${arm.doseLabel}, simulated response is ${arm.efficacyPct}%, grade 3 toxicity is ${arm.grade3ToxPct}% and PTRS is ${arm.ptrsPct} points. B = ${evidence.signedExposureBiasPct}%, β = ${asset.sadMadData.scenarioBeta}, ω = ${evidence.effectiveUncertaintyOmegaPct}%.`)}
    scope={t(`各方案是离散类别，x 未模拟改变给药途径、间隔或输注时间后的实际 AUC。PTRS 折线显示规则分数，不能当作临床成功率。III 期另按对照应答率 ${PHASE3_RULES.comparatorPct}% 计算。`,
      `Regimens are discrete categories. The index x does not simulate actual AUC after a change in route, interval or infusion duration. The PTRS line shows a teaching score and has no calibrated probability interpretation. The separate phase 3 calculation assumes a ${PHASE3_RULES.comparatorPct}% control response.`)} />;
}
