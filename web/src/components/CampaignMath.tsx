import type { CampaignAsset, CampaignEvidenceState, DoseArmSummary, Stage3PopPkOutcome } from '../engine/campaignEngine';
import { PHASE3_RULES, STAGE3_RULES } from '../engine/campaignEngine';
import { useText } from '../i18n';
import { PlotMath } from './PlotMath';

export function ScalingMath({ asset }: { asset: CampaignAsset }) {
  const t = useText();
  const fit = asset.allometricPrediction;
  return <PlotMath model="campaign-scaling" rows={[
    { latex: String.raw`x_i=\log_{10}(W_i),\quad y_i=\log_{10}(CL_i)`,
      note: t('W 用 kg，CL 用 L/h。只用动物数据拟合。图上的 70 kg 人体点是外推值。', 'Use weight W in kg and clearance CL in L/h. Fit the animal observations only. The point at 70 kg is a human extrapolation.') },
    { latex: String.raw`\begin{aligned} S_{uv}&=\sum_i(u_i-\bar u)(v_i-\bar v)\\ b&=S_{xy}/\max(S_{xx},10^{-9}),\quad a=\bar y-b\bar x\\ \widehat{CL}_{70}&=10^a\,70^b\\R^2_{\rm shown}&=\min\!\left(0.999,\frac{S_{xy}^2}{\max(S_{xx}S_{yy},10^{-9})}\right)\end{aligned}`,
      note: t('在对数尺度上做普通最小二乘回归。表中以 L/h 表示的清除率用于拟合，绘图时才对坐标取两位小数。模拟中 R² 的显示上限为 0.999。', 'Fit by ordinary least squares on the log scale using clearance in L/h. Coordinates are rounded to two decimals for plotting. The simulation caps the displayed R² at 0.999.') },
    { latex: String.raw`\mathrm{AUC}=\frac{d\,W\,F\,s}{CL},\quad \mathrm{AUC}_u=f_u\,\mathrm{AUC}`,
      note: t('毒代动力学表使用剂量 d（mg/kg）、生物利用度 F、情景倍数 s 和血浆游离分数 fᵤ。mg·h/L 与 µg·h/mL 数值相同。', 'The toxicokinetic table uses dose d (mg/kg), bioavailability F, a scenario multiplier s and plasma fraction unbound fᵤ. The numerical values in mg·h/L and µg·h/mL are equal.') },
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
      note: t('横轴按剂量类别等距排列。D 和参照剂量使用同一单位，m 为无量纲倍数。', 'The categories are equally spaced on the axis. Dose D and the reference dose have the same units, so the multiplier m is dimensionless.') },
    { latex: String.raw`\begin{aligned} A_\mathrm{linear}&=100m\\ A_\mathrm{sim}&=100m^\beta e^{0.04 Z},\quad Z\sim N(0,1) \end{aligned}`,
      note: t('折线给出正比参照，柱高为加入对数正态扰动的相对 AUC。每个剂量的随机数由种子固定。β 为预设参数。', 'The line is the proportional reference. Bars show relative AUC with lognormal noise. The seed fixes the draw at each dose. The generator specifies β.') },
  ]} example={t(`β = ${scenarioBeta}。在 ${last.doseLabel} 时，模拟值为 ${last.aucObserved}，正比参照为 ${last.aucLinearExpected}。`,
    `With β = ${scenarioBeta}, the simulated value at ${last.doseLabel} is ${last.aucObserved} versus ${last.aucLinearExpected} under proportionality.`)}
    scope={t('β = 1 表示暴露与剂量成正比。模拟点未用于重新估计 β。不能从图中判断蓄积是否达稳态或非线性的原因。', 'β = 1 gives dose proportionality. The chart does not refit β or establish steady state or a mechanism for nonlinearity.')} />;
}

export function DiagnosticMath({ out }: { out: Stage3PopPkOutcome }) {
  const t = useText();
  const bin = out.vpcBins[0];
  return <PlotMath model="campaign-diagnostics" rows={[
    { latex: String.raw`\begin{aligned} k&=CL/V,\quad a=\max(k_a,0.015)\\ C_\mathrm{IV}(t)&=(D/V)e^{-kt}\\ C_\mathrm{PO,SC}(t)&=\frac{DFa(e^{-kt}-e^{-at})}{V\max(|a-k|,0.005)}\\ P_0&=\operatorname{round}_{0.1}(\max(1,1000C(t)))\end{aligned}`,
      note: t('单次给药情景，时间用 h，CL 用 L/h，V 用 L，F 为生物利用度。D 取情景参照剂量，mg/kg 按 70 kg 换算，克换成毫克。放射性活度仅用作相对输入。口服和皮下公式仅模拟 a > k 的情形，分母和预测值设下限。', 'Single-dose scenario with time in h, CL in L/h, volume V in L and bioavailability F. D is the scenario reference dose. Use 70 kg for mg/kg and convert g to mg. Radioactivity is a relative input only. The oral and SC approximation assumes a > k and floors the denominator and prediction.') },
    { latex: String.raw`P_i=P_{0i}\,w_i\,m_i\,b_i,\qquad w_i=(W_i/70)^{-0.75}`,
      note: t('P₀ 为本局未校正的预测。启用体重项时按体重 W（kg）修正。m 为匹配情景因素后使用的队列倍数。未启用或未匹配的因子取 1。', 'Start with the scenario baseline prediction P₀. Use the weight factor w for W in kg if enabled. The cohort multiplier m applies when the selected factor matches the scenario. Other factors default to 1.') },
    { latex: String.raw`r_i=\frac{DV_i-P_i}{\max(0.28P_i,1)}`,
      note: t(`图 1 使用相同相对尺度的观测 DV 与预测 P。全体 BLQ 比例至少为 ${STAGE3_RULES.blqPct}% 且选择 M1 时，仅末时点乘 b = 1 + 0.24 × 0.35 = 1.084，否则 b = 1。虚线为 ±2。`,
        `Figure 1 uses observations DV and predictions P on the same relative scale. If ≥${STAGE3_RULES.blqPct}% of all observations are BLQ and M1 is selected, b = 1 + 0.24 × 0.35 = 1.084 at the final time only. Otherwise b = 1. The dashed lines mark ±2.`) },
    { latex: String.raw`\begin{aligned} s&=\sqrt{(\omega/100)^2+0.14^2}\\ M_t&=\operatorname{median}_{i:t_i=t}(P_i)\\ L_t,U_t&=M_t\exp(\mp1.645s)\end{aligned}`,
      note: t('图 2 对各时点的观测值和保留一位小数的预测值分别取中位数。ω 为本关的清除率变异指标（%）。上下界按对数正态近似计算。', 'Figure 2 takes separate time-bin medians of observed values and predictions rounded to one decimal. The bounds use a lognormal approximation with the stage clearance variability index ω (%).') },
    { latex: String.raw`\mathrm{Coverage}=\frac{100}{n}\sum_i\mathbf 1\{P_i e^{-1.645s}\le DV_i\le P_i e^{1.645s}\}`,
      note: t('覆盖率按每个观测对应的预测值（保留一位小数）判断。图中的带宽以预测中位数为中心。', 'Coverage uses the rounded prediction for each observation. The plotted bounds instead use the median prediction at each time.') },
  ]} example={t(`${bin.time_hr} h 的预测中位数为 ${bin.predP50}，上下界为 ${bin.predP05}–${bin.predP95}。共 ${out.inside90Count}/${out.observationCount} 个观测落在各自的区间内。`,
    `At ${bin.time_hr} h the median prediction is ${bin.predP50}, with bounds ${bin.predP05}–${bin.predP95}. ${out.inside90Count} of ${out.observationCount} observations fall within their individual intervals.`)}
    scope={t('本关保留所有模拟行，用简化规则演示 BLQ 处理。残差和区间用于比较情景，未运行 NONMEM 的条件加权残差计算、M3 似然拟合或重复模拟 VPC。', 'This exercise retains every simulated row and approximates BLQ handling with rules. Residuals and bounds illustrate sensitivity. The exercise does not compute NONMEM CWRES, fit an M3 likelihood or simulate replicate VPC datasets.')} />;
}

export function DoseMath({ asset, evidence, arm }: {
  asset: CampaignAsset; evidence: CampaignEvidenceState; arm: DoseArmSummary;
}) {
  const t = useText();
  return <PlotMath model="campaign-dose" rows={[
    { latex: String.raw`\begin{aligned} r&=D/\max(D_\mathrm{ref},0.01)\\ x&=r^p\,\operatorname{clip}(1+B/100,0.45,1.85)\end{aligned}`,
      note: t('B 是前序带符号的暴露偏倚（%）。D 与情景目标剂量同单位。仅高剂量组且 β < 0.85 时 p = β，其余 p = 1。clip 将数值限制在上下界内。', 'B is the signed upstream exposure bias (%). Dose D and the scenario target use the same units. Use p = β only for the high dose with β < 0.85. Otherwise p = 1. Clip limits the multiplier to the stated range.') },
    { latex: String.raw`\begin{aligned} E&=\min\left(95,\frac{68 x^{1.45} h g}{0.55^{1.45}+x^{1.45}}\right)\\ T&=\min\left(78,\frac{100q}{1+e^{2.25-2.15(x-0.58)}}\right)\end{aligned}`,
      note: t('两组柱分别表示疗效应答 E 和 3 级毒性 T（%）。仅 PROTAC 高剂量组 h = 0.78。调整方案取 g = 1.04、q = 0.62。其余系数为 1。', 'Bars show efficacy response E and grade 3 toxicity T (%). Only the high-dose PROTAC arm uses h = 0.78. The modified regimen uses g = 1.04 and q = 0.62. All other multipliers are 1.') },
    { latex: String.raw`\begin{aligned} U&=E-0.85T-0.22\min(72,1.12T)\\ S&=48+0.92U+A-0.45\max(0,\omega-25)-H\\ \mathrm{PTRS}&=\operatorname{round}(\operatorname{clip}(S,10,94))\end{aligned}`,
      note: t('U 为净效用。低剂量补充证据强、中、弱时 A 分别为 5、0、−7。高剂量 H = 18，其他为 0。ω 为综合不确定性（%）。计算用未舍入的 E 和 T。', 'U is net utility. Strong, moderate and deficient backfill evidence gives A = 5, 0 and −7. H is 18 at the high dose and zero otherwise. ω is overall uncertainty (%). Calculations use unrounded E and T.') },
    { latex: String.raw`d=\operatorname{round}_{0.1}\!\left(\min(48,0.42T)\right),\quad I=E(1-0.35d/100)`,
      note: t('d 是预期因不良事件退出的百分比。样本量计算使用调整后的意向治疗应答率 I（%）。', 'd is the percentage expected to discontinue because of adverse events. The sample size calculation uses the adjusted intention-to-treat response I (%).') },
    { latex: String.raw`\begin{aligned} p&=\operatorname{clip}(I/100,0.08,0.95),\quad c=0.34\\ SE&=100\sqrt{\frac{p(1-p)+c(1-c)}{N/2}}\\ \Delta&=I-34,\quad s^2=4^2+\max(2.5,0.28(\omega-14))^2\\ \mathrm{Power}&=\Phi(\Delta/SE-1.96)\\ \mathrm{Assurance}&=\Phi\!\left(\frac{\Delta-1.96SE}{\sqrt{SE^2+s^2}}\right)\end{aligned}`,
      note: t(`N 是两组等分的总样本量。仅计算标准误时截断应答率。Δ、SE 和额外不确定性 s 用百分点表示，Φ 为标准正态分布函数。按正态近似计算有利方向的拒绝概率。在 ${PHASE3_RULES.minTotalN} 至 ${PHASE3_RULES.maxTotalN} 间以 ${PHASE3_RULES.step} 人为步长，寻找预测成功概率至少为 ${PHASE3_RULES.targetPct}% 的最小网格值。`,
        `N is split equally between arms. Clip the response only for SE. Δ, SE and extra uncertainty s are in percentage points. Φ is the standard normal CDF. These normal approximations count rejection in the favorable direction. Search from ${PHASE3_RULES.minTotalN} to ${PHASE3_RULES.maxTotalN} in steps of ${PHASE3_RULES.step} for the first total N with assurance ≥${PHASE3_RULES.targetPct}%.`) },
  ]} example={t(`${arm.doseLabel} 的模拟应答率为 ${arm.efficacyPct}%，3 级毒性为 ${arm.grade3ToxPct}%，PTRS 为 ${arm.ptrsPct} 分。β = ${asset.sadMadData.scenarioBeta}，ω = ${evidence.effectiveUncertaintyOmegaPct}%。`,
    `At ${arm.doseLabel}, simulated response is ${arm.efficacyPct}%, grade 3 toxicity is ${arm.grade3ToxPct}% and PTRS is ${arm.ptrsPct} points. β = ${asset.sadMadData.scenarioBeta}, ω = ${evidence.effectiveUncertaintyOmegaPct}%.`)}
    scope={t(`各方案是离散类别。PTRS 折线显示规则分数，不能当作临床成功率。III 期另按对照应答率 ${PHASE3_RULES.comparatorPct}% 计算。`,
      `Regimens are discrete categories. The PTRS line shows a teaching score and has no calibrated probability interpretation. The separate phase 3 calculation assumes a ${PHASE3_RULES.comparatorPct}% control response.`)} />;
}
