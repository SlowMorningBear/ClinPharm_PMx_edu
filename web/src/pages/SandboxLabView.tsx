import type { Modality } from '@library/schema/schemas';
import { useText } from '@web/i18n';
import { CopyButton } from '@web/components/CopyButton';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, FlaskConical, Wrench } from 'lucide-react';
import type { SimulatorType } from '@library/schema/schemas';
import { CASE_SUMMARIES, LIBRARY_COUNTS } from '@web/data/libraryMeta';
import { SimulatorHost } from '@web/components/simulators/SimulatorHost';
import { PmxClinicWorkbench } from '@web/components/PmxClinicWorkbench';
import { useModeTabs } from '@web/components/useModeTabs';
import { ModalityPill } from '@web/components/Badges';
import { buildAbsoluteShareUrl } from '@web/utils/hashRouter';

type SimCategory = 'ALL' | 'FIH_NOVEL' | 'ONC_DOSE' | 'BRIDGE_BIOPHARM' | 'SAFETY_IMMUNO' | 'CNS_ID_CRAFT';

function labOptions(t: ReturnType<typeof useText>) {
  const SIM_CARDS: Array<{
    type: SimulatorType;
    caseId: string;
    category: Exclude<SimCategory, 'ALL'>;
    title: string;
    modality: Modality;
    description: string;
  }> = [
    // FIH & Frontier
    { type: 'tce_mabel_sud', caseId: 'C01', category: 'FIH_NOVEL', title: t('CD3 双抗起始剂量与阶梯给药', 'CD3 bispecifics · MABEL, NOAEL and step-up dosing'), modality: 'BsAb / TCE', description: t('比较 MABEL 与食蟹猴 NOAEL 推算的起始剂量，再单独比较不同给药方案下的 IL-6 峰值。', 'Compare MABEL and monkey NOAEL starting dose estimates. In a separate exercise, compare IL-6 peaks across schedules.') },
    { type: 'protac_degrader_pkpd', caseId: 'C13', category: 'FIH_NOVEL', title: t('PROTAC 三元复合物与靶蛋白周转', 'PROTAC ternary complexes and target turnover'), modality: 'Small Molecule', description: t('模拟每日一次、连续 7 天给药，观察高剂量下的钩状效应和靶蛋白再合成。', 'Explore the high-dose hook effect and slow target resynthesis in a 7-day, once-daily degradation model.') },
    { type: 'alpha_tat_recoil', caseId: 'C14', category: 'FIH_NOVEL', title: t('Ac-225 反冲子体与 RBE 加权剂量', 'Actinium-225 · Recoil and RBE-weighted dose'), modality: 'Radiopharmaceutical', description: t('改变子体再分布比例和 RBE，比较肾脏与唾液腺的加权剂量。', 'Vary daughter redistribution and RBE to compare weighted doses to kidneys and salivary glands.') },
    { type: 'cart_cellular_kinetics', caseId: 'C09', category: 'FIH_NOVEL', title: t('CAR-T 细胞动力学与托珠单抗', 'CAR T-cell kinetics and tocilizumab'), modality: 'Cell & Gene Therapy', description: t('观察 90 天内的扩增、收缩与记忆细胞存留。这里托珠单抗仅影响重度 CRS 风险估计。', 'Follow expansion, contraction and memory cells over 90 days. Tocilizumab affects only the modeled risk of severe CRS.') },
    { type: 'sirna_pkpd_decouple', caseId: 'C08', category: 'FIH_NOVEL', title: t('GalNAc-siRNA 血浆动力学与肝内效应', 'GalNAc-siRNA · Plasma kinetics and hepatic effects'), modality: 'Oligonucleotide', description: t('切换第 90 天的负荷针，比较短暂的血浆浓度峰与 360 天内的 LDL-C 变化。', 'Toggle the day 90 loading dose. Compare brief plasma peaks with changes in LDL-C over 360 days.') },
    // Oncology & Dose Opt
    { type: 'optimus_er_tradeoff', caseId: 'C02', category: 'ONC_DOSE', title: t('Project Optimus 吸收饱和与临床效用', 'Project Optimus · Saturable absorption and clinical utility'), modality: 'Small Molecule', description: t('比较十档剂量的客观缓解率与 ≥3 级不良事件风险。片数单独显示，不计入效用。', 'Compare response and grade ≥3 adverse event risk at ten doses. Tablet count is shown separately and does not enter utility.') },
    { type: 'tgi_os_joint', caseId: 'C25', category: 'ONC_DOSE', title: t('肿瘤生长抑制与总生存期（TGI-OS）', 'Tumor growth inhibition and overall survival'), modality: 'mAb', description: t('观察 36 周内的肿瘤变化，查看生长速率和第 8 周相对基线的肿瘤大小如何影响假设的 OS 风险比。', 'Follow tumors over 36 weeks. See how growth rates and week 8 size relative to baseline enter an illustrative OS hazard ratio.') },
    { type: 'covalent_to_turnover', caseId: 'C26', category: 'ONC_DOSE', title: t('不可逆共价抑制与靶点周转', 'Irreversible inhibition and target turnover'), modality: 'Small Molecule', description: t('改变血浆半衰期和靶点再合成半衰期，比较第 96 小时给药前的游离浓度与靶点占有率。', 'Vary plasma and target resynthesis half-lives. Compare free concentration and target occupancy just before the dose at 96 hours.') },
    { type: 'tmdd_qss_sink', caseId: 'C28', category: 'ONC_DOSE', title: t('TMDD 准稳态近似与抗原介导的清除', 'TMDD · Quasi-steady-state clearance and antigen sink'), modality: 'mAb', description: t('比较相同剂量下靶点介导与单纯线性清除的浓度曲线，查看第 14 天给药前谷浓度。', 'Compare target-mediated and linear clearance at the same dose. Check the trough before the second dose on day 14.') },
    // Bridging & Biopharmaceutics
    { type: 'food_formulation_rba', caseId: 'C17', category: 'BRIDGE_BIOPHARM', title: t('食物效应与制剂相对生物利用度桥接', 'Food effects and formulation bridging'), modality: 'Small Molecule', description: t('以空腹服用 FFP 胶囊为参照，比较空腹、低脂餐和高脂餐下的片剂暴露比。', 'Compare fasted, low-fat and high-fat tablet exposure using the fasted FFP capsule as the reference.') },
    { type: 'sc_rhuph20_ni_bridge', caseId: 'C15', category: 'BRIDGE_BIOPHARM', title: t('rHuPH20 皮下给药与 PK 非劣效性', 'SC rHuPH20 and PK noninferiority'), modality: 'mAb', description: t('改变皮下剂量、生物利用度、变异程度和样本量，比较两项 SC/IV 浓度比的 90% 置信区间下限。', 'Vary SC dose, bioavailability, variability and sample size. Compare the lower limits of the 90% CIs for the two SC/IV concentration ratios.') },
    { type: 'mab_regimen_bridge', caseId: 'C05', category: 'BRIDGE_BIOPHARM', title: t('单抗二房室模型与给药间隔桥接（每 3 周至每 6 周）', 'Two-compartment mAb model · From every 3 to every 6 weeks'), modality: 'mAb', description: t('比较理论稳态下的平均浓度比、谷浓度比和峰浓度比，再观察从首次给药开始的 24 周曲线。', 'Compare the ratios of mean, trough and peak concentrations at theoretical steady state. Then examine the first 24 weeks of dosing.') },
    { type: 'pediatric_allometry', caseId: 'C10', category: 'BRIDGE_BIOPHARM', title: t('儿科异速缩放与体重分段给药', 'Pediatric allometry and weight bands'), modality: 'mAb', description: t('调整三档剂量，查看 15–90 kg 的 12 个体重点中有多少落入假设的成人暴露范围。', 'Adjust three doses by weight band. Count how many of the 12 weights from 15 to 90 kg fall within the assumed adult exposure range.') },
    { type: 'lai_flipflop_tail', caseId: 'C21', category: 'BRIDGE_BIOPHARM', title: t('长效注射剂吸收限速与停药后浓度拖尾', 'Long-acting injections · Flip-flop kinetics and persistence'), modality: 'Small Molecule', description: t('改变储库释放半衰期，统计首次停针后 300 天内有多少次逐日读数落在指定浓度范围。', 'Change depot release half-life. Count daily values in the concentration band during the 300 days after the first omitted injection.') },
    // Safety, DDI & Immunology
    { type: 'adc_multianalyte', caseId: 'C03', category: 'SAFETY_IMMUNO', title: t('ADC 三种分析物、载荷清除与毒性', 'ADC · Three analytes, payload interactions and ILD'), modality: 'ADC', description: t('每 3 周给药一次，共 3 次。比较完整 ADC、总抗体和游离载荷，观察载荷清除率的影响。', 'Compare intact ADC, total antibody and free payload after three doses given 3 weeks apart. Explore how payload clearance affects exposure.') },
    { type: 'rlt_dosimetry', caseId: 'C04', category: 'SAFETY_IMMUNO', title: t('Lu-177 有效半衰期与器官吸收剂量', 'Lu-177 · Effective half-life and organ dose'), modality: 'Radiopharmaceutical', description: t('降低肌酐清除率，比较肾脏、红骨髓和唾液腺累积吸收剂量的变化。', 'Lower creatinine clearance and compare cumulative absorbed doses to kidneys, red marrow and salivary glands.') },
    { type: 'ddi_cqtc_lab', caseId: 'C06', category: 'SAFETY_IMMUNO', title: t('静态 DDI 筛查（ICH M12）与浓度–QTc 分析（E14/S7B）', 'Static DDI screening (ICH M12) and concentration–QTc analysis (E14/S7B)'), modality: 'Small Molecule', description: t('查看底物的 AUCR 和抑制剂的 R1、R1,gut。再将高暴露下 ΔΔQTcF 均值的 90% 置信区间上限与 10 ms 比较。', 'Examine the substrate AUCR and the inhibitor’s R1 and R1,gut. Then compare the upper bound of the 90% CI for mean ΔΔQTcF at high exposure with 10 ms.') },
    { type: 'organ_impairment_label', caseId: 'C12', category: 'SAFETY_IMMUNO', title: t('肝肾功能受损与游离暴露', 'Organ impairment · Unbound exposure and dose matching'), modality: 'Small Molecule', description: t('以正常功能为参照，比较总 AUC 和游离 AUC 比值，再查看四档剂量中落入游离暴露窗的最高一档。', 'Compare total and unbound AUC with normal function. Find the highest of four dose levels within the unbound exposure window.') },
    { type: 'ada_clearance_impact', caseId: 'C11', category: 'SAFETY_IMMUNO', title: t('免疫原性、抗药抗体与检测方法的药物耐受性', 'Immunogenicity · ADA, NAb and drug tolerance'), modality: 'mAb', description: t('比较 52 周内的谷浓度和药效，再用第 12 周 ADA 阴性组的谷浓度评估潜在检测干扰。', 'Follow troughs and effects over 52 weeks. Compare the week 12 ADA-negative trough with assay tolerance to assess possible interference.') },
    { type: 'fcrn_igg_qsp', caseId: 'C37', category: 'SAFETY_IMMUNO', title: t('FcRn 拮抗剂与内源性 IgG 周转', 'FcRn antagonism · Endogenous IgG turnover'), modality: 'mAb', description: t('比较两种给药方案下的总 IgG 降幅与反弹。每 8 周内连续 4 周每周给药一次，或持续每两周给药一次。', 'Compare IgG suppression and rebound with four weekly doses per 8-week cycle or continuous dosing every 2 weeks.') },
    // CNS, Infectious Disease & PMx Craft
    { type: 'cns_aria_sc_bridge', caseId: 'C07', category: 'CNS_ID_CRAFT', title: t('抗 Aβ 单抗给药途径与 ARIA-E 风险', 'Anti-Aβ antibodies · IV vs SC and ARIA-E'), modality: 'mAb', description: t('对比每两周静脉给药与每周皮下给药。切换 APOE ε4 基因型，观察 ARIA-E 风险与斑块降幅。', 'Compare IV dosing every two weeks with weekly SC dosing. Vary APOE ε4 genotype and check modeled ARIA-E risk and plaque reduction.') },
    { type: 'cns_bbb_pet_ro', caseId: 'C46', category: 'CNS_ID_CRAFT', title: t('血脑屏障、Kp,uu 与受体占有率', 'Blood–brain barrier · Kp,uu and receptor occupancy'), modality: 'Small Molecule', description: t('比较基于脑内与脑脊液浓度的占有率估计，判断替代估计的偏差方向。', 'Compare occupancy estimates from unbound brain and CSF concentrations. When does the CSF estimate run higher or lower?') },
    { type: 'antimicrobial_pta', caseId: 'C19', category: 'CNS_ID_CRAFT', title: t('抗感染药物达标概率与肾清除增强', 'Antimicrobials · Target attainment and augmented clearance'), modality: 'Small Molecule', description: t('在 99 个清除率分位点上比较输注 0.5 小时与 3 小时的 %fT>MIC 达标率。', 'Compare 0.5- and 3-hour infusions using 99 clearance quantiles to estimate attainment of the %fT>MIC target.') },
    { type: 'blq_m3_tvc_bias', caseId: 'C49', category: 'CNS_ID_CRAFT', title: t('低于定量下限的数据与清除率混杂', 'BLQ handling and clearance confounding'), modality: 'Small Molecule', description: t('用预设公式比较 M1 和 M3 半衰期偏倚，再观察清除率混杂对表观生存关联的影响。', 'Use assumed equations to compare M1 and M3 half-life bias and examine how clearance confounding changes an apparent survival association.') },
    { type: 'mbma_benchmark_pos', caseId: 'C55', category: 'CNS_ID_CRAFT', title: t('MBMA 对标与目标达成概率', 'MBMA · Benchmarking and target probabilities'), modality: 'Small Molecule', description: t('结合抽样变异和试验间异质性，估算应答率超过标准治疗或目标产品特征阈值的概率。', 'Combine sampling variation and between-trial heterogeneity to estimate the probability of exceeding standard care or a target product profile threshold.') },
    { type: 'friberg_myelosuppression', caseId: 'C56', category: 'ONC_DOSE', title: t('Friberg 骨髓抑制模型与给药间隔', 'Friberg model · Myelosuppression and dosing interval'), modality: 'Small Molecule', description: t('比较每 14、21 或 28 天给药一次时，两个周期内的 ANC 最低值和 4 级中性粒细胞减少风险。', 'Compare ANC nadirs and modeled grade 4 neutropenia risk over two cycles with dosing every 14, 21 or 28 days.') },
    { type: 'doptimal_fim_design', caseId: 'C57', category: 'CNS_ID_CRAFT', title: t('Fisher 信息矩阵与 D 最优采样示例', 'Fisher information and D-optimal sampling example'), modality: 'Small Molecule', description: t('使用局部信息矩阵，比较三种固定采样方案下 CL、V 和 Ka 的相对标准误。', 'Compare relative standard errors for CL, V and Ka across three fixed schedules using a local information matrix.') },
    { type: 'disease_prog_rtte', caseId: 'C58', category: 'CNS_ID_CRAFT', title: t('延迟治疗与重复事件率', 'Delayed treatment and recurrent event rates'), modality: 'mAb', description: t('比较第 12 个月延迟治疗后的组间差距，再单独查看恒定风险比下的年事件率。', 'Compare group differences after treatment starts at month 12 in the delayed group. Separately, explore annual event rates under a constant hazard ratio.') },
    { type: 'poppk_gof_diagnostics', caseId: 'C61', category: 'CNS_ID_CRAFT', title: t('PopPK 拟合优度、混合模型与 FFEM', 'PopPK diagnostics · GOF, $MIX and FFEM'), modality: 'Small Molecule', description: t('用相同的模拟观测比较残差与 η_CL 分布，再单独阅读固定的协变量森林图。', 'Compare residuals and η_CL distributions for the same simulated observations. Interpret a separate, fixed covariate forest plot.') },
    { type: 'pbpk_tdi_autoinduction', caseId: 'C62', category: 'SAFETY_IMMUNO', title: t('CYP3A4 时间依赖性失活、诱导与恢复', 'CYP3A4 inactivation, induction and recovery'), modality: 'Small Molecule', description: t('观察 14 天暴露及随后 10 天洗脱期间肝肠酶活性与底物 AUCR 的变化。', 'Follow liver and gut enzyme activity and substrate AUCR during 14 days of exposure and 10 days of washout.') },
    { type: 'joint_biomarker_survival', caseId: 'C63', category: 'ONC_DOSE', title: t('M 蛋白轨迹、总生存与不死时间偏倚', 'M-protein, survival and immortal time bias'), modality: 'mAb', description: t('观察 M 蛋白轨迹与模型生存率。改变分类窗口，查看假设偏倚对 36 个月累积风险函数比的影响。', 'Follow M-protein and modeled survival. Vary the classification window to see how assumed bias changes the ratio of cumulative hazards at 36 months.') },
    { type: 'local_pbbm_ivpt', caseId: 'C64', category: 'BRIDGE_BIOPHARM', title: t('皮肤通量、真皮 AUC 与虚拟生物等效性', 'Skin flux, dermal AUC and virtual bioequivalence'), modality: 'Small Molecule', description: t('改变制剂黏度与供体变异，比较峰值通量比和真皮 AUC 比的 90% 置信区间。', 'Vary viscosity and donor variability. Compare the peak flux ratio with the 90% CI for the dermal AUC ratio.') },
    { type: 'mcp_mod_dose_finding', caseId: 'C65', category: 'CNS_ID_CRAFT', title: t('MCP-Mod Phase 2 设计情景', 'MCP-Mod · Phase 2 design scenarios'), modality: 'Small Molecule', description: t('切换假设的剂量反应曲线，比较五个剂量组的对比信号，在固定网格上查找最低有效剂量。', 'Vary the assumed dose–response curve. Compare contrast signals across five arms and look for the minimum effective dose on a fixed grid.') },
    { type: 'neonatal_ontogeny_pbpk', caseId: 'C66', category: 'BRIDGE_BIOPHARM', title: t('新生儿与婴幼儿肾功能及 CYP3A4 发育', 'Neonatal maturation · Rhodin GFR and CYP3A4'), modality: 'Small Molecule', description: t('比较仅按体重异速缩放和纳入经后年龄成熟度的清除率估计，查看 24 小时暴露与成人参照值之比。', 'Compare weight-only scaling with a maturation model based on postmenstrual age. Check 24-hour exposure relative to the adult reference.') },
    { type: 'vaccine_immune_persistence', caseId: 'C67', category: 'SAFETY_IMMUNO', title: t('疫苗抗体衰减与加强针情景', 'Vaccine immunity · Antibody decline and boosting'), modality: 'mAb', description: t('改变抗体衰减和变异株逃逸程度，比较模型对可检出感染和重症的保护率估计。', 'Vary antibody decay and variant escape. Compare modeled protection against detectable infection and severe disease.') },
    { type: 'pulmonary_oip_pbbm', caseId: 'C68', category: 'BRIDGE_BIOPHARM', title: t('吸入制剂区域沉积、清除与活性炭阻断', 'Inhaled products · Deposition, clearance and charcoal block'), modality: 'Small Molecule', description: t('改变粒径、吸气流速和溶出速率，比较活性炭阻断胃肠吸收前后的 24 小时血浆暴露。', 'Vary particle size, inspiratory flow and dissolution rate. Compare 24-hour plasma exposure with and without charcoal blockade of GI absorption.') },
    { type: 'fih_starting_dose_translator', caseId: 'C69', category: 'FIH_NOVEL', title: t('首次人体试验起始剂量估算（NOAEL、ICH S9 与 MABEL）', 'FIH starting dose · NOAEL, ICH S9 and MABEL'), modality: 'Small Molecule', description: t('比较基于未观察到不良反应的剂量（NOAEL）、肿瘤药物毒理学指标（STD10 或 HNSTD）和最低预期生物效应水平（MABEL）的估算结果。', 'Compare estimates based on the no-observed-adverse-effect level (NOAEL), oncology toxicology endpoints (STD10 or HNSTD) and the minimal anticipated biological effect level (MABEL).') },
    { type: 'human_pk_ivive_allometry', caseId: 'C70', category: 'FIH_NOVEL', title: t('人体清除率预测、异速缩放与 IVIVE', 'Human clearance · Allometry, monkey fu and IVIVE'), modality: 'Small Molecule', description: t('比较寿命或脑重校正、按食蟹猴游离分数外推及考虑醛氧化酶的肝清除情景。', 'Compare lifespan or brain weight adjustments, extrapolation using monkey fu and a hepatic clearance scenario with aldehyde oxidase.') },
    { type: 'fih_sad_mad_escalation', caseId: 'C74', category: 'FIH_NOVEL', title: t('FIH 单次与多次递增给药、非线性与暴露上限', 'FIH escalation · SAD/MAD, nonlinearity and exposure caps'), modality: 'Small Molecule', description: t('比较三组预设剂量序列，查看剂量非线性和蓄积如何影响稳态间隔 AUC。', 'Compare three preset dose sequences. Explore how dose nonlinearity and accumulation affect steady-state interval AUC.') },
    { type: 'fih_safety_margin_mist', caseId: 'C75', category: 'FIH_NOVEL', title: t('hERG 安全边际、种属蛋白结合差异与 MIST', 'Pre-IND · hERG margin, protein binding and MIST'), modality: 'Small Molecule', description: t('以游离峰浓度计算 hERG 边际，再结合人体代谢物暴露占比和动物覆盖比进行 MIST 筛查练习。', 'Calculate the hERG margin from unbound peak concentration. Explore the MIST screen using both human metabolite share and animal coverage.') },
  ];

  const CATEGORIES: Array<{ id: SimCategory; label: string }> = [
    { id: 'ALL', label: t('全部模拟器 (', 'All simulators (') + SIM_CARDS.length + ')' },
    { id: 'FIH_NOVEL', label: t('Pre-IND / FIH 与前沿模态 (9)', 'Pre-IND, FIH and emerging modalities (9)') },
    { id: 'ONC_DOSE', label: t('肿瘤剂量/Friberg/联合OS (6)', 'Oncology dosing, Friberg and survival (6)') },
    { id: 'BRIDGE_BIOPHARM', label: t('桥接、发育、吸入与局部 VBE (8)', 'Bridging, maturation, inhaled and topical (8)') },
    { id: 'SAFETY_IMMUNO', label: t('DDI/TDI-PBPK、安全与疫苗免疫 (8)', 'DDI, PBPK, safety and vaccines (8)') },
    { id: 'CNS_ID_CRAFT', label: t('MCP-Mod、GOF/FFEM、MBMA 与核心 PMx (9)', 'MCP-Mod, diagnostics, MBMA and core PMx (9)') },
  ];
  return { SIM_CARDS, CATEGORIES };
}

export const SandboxLabView: React.FC<{
  initialSimulator?: SimulatorType;
  initialMode?: 'SIMULATORS' | 'PMX_CLINIC';
  completedClinicIds?: string[];
  onSelectSimulator?: (sim: SimulatorType) => void;
  onModeChange?: (mode: 'SIMULATORS' | 'PMX_CLINIC', simulator: SimulatorType) => void;
  onCompleteClinicLab?: (labId: string) => void;
  onOpenCase: (caseId: string) => void;
}> = ({
  initialSimulator,
  initialMode = 'SIMULATORS',
  completedClinicIds = [],
  onSelectSimulator,
  onModeChange,
  onCompleteClinicLab,
  onOpenCase,
}) => {
  const t = useText();
  const { SIM_CARDS, CATEGORIES } = useMemo(() => labOptions(t), [t]);
  const [labMode, setLabMode] = useState<'SIMULATORS' | 'PMX_CLINIC'>(initialMode);
  const [cat, setCat] = useState<SimCategory>('ALL');
  const [active, setActive] = useState<SimulatorType>(initialSimulator ?? 'fih_starting_dose_translator');

  useEffect(() => {
    setLabMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialMode === 'SIMULATORS') setActive(initialSimulator ?? 'fih_starting_dose_translator');
  }, [initialMode, initialSimulator]);

  const handleModeSwitch = (nextMode: 'SIMULATORS' | 'PMX_CLINIC') => {
    setLabMode(nextMode);
    onModeChange?.(nextMode, active);
  };
  const { tabProps, panelProps } = useModeTabs(['SIMULATORS', 'PMX_CLINIC'], labMode, handleModeSwitch);

  const picker = React.useRef<HTMLDetailsElement>(null);
  const handleChoose = (sim: SimulatorType) => {
    if (picker.current) {
      picker.current.open = false;
      const summary = picker.current.querySelector('summary');
      summary?.focus({ preventScroll: true });
      summary?.scrollIntoView({ block: 'start' });
    }
    setActive(sim);
    onSelectSimulator?.(sim);
  };

  const visibleCards = useMemo(
    () => (cat === 'ALL' ? SIM_CARDS : SIM_CARDS.filter((s) => s.category === cat)),
    [cat, SIM_CARDS]
  );

  const current = SIM_CARDS.find((s) => s.type === active) ?? SIM_CARDS[0];
  const linkedCase = CASE_SUMMARIES.find((c) => c.id === current.caseId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dadce0] bg-white p-3 sm:p-5">
        <div>
          <h1 className="text-xl font-semibold">{t('定量实验室', 'Quantitative lab')}</h1>
          <p className="mt-1 text-xs text-[#5f6368]">
            {labMode === 'SIMULATORS'
              ? t('选择模型，调整一个参数，观察结果如何变化。', 'Choose a model and change one parameter to see how the results respond.')
              : t('先选质检或日志排错，再选一份模拟记录，判断如何处置。', 'Choose a quality check or a log review, then select a simulated record and decide how to proceed.')}
          </p>
        </div>
        <div className="grid w-full grid-cols-2 rounded-full bg-[#f0f4f9] p-1 sm:w-auto" role="tablist" aria-label={t('实验室模式', 'Lab mode')}>
          <button
            type="button"
            {...tabProps('SIMULATORS')}
            className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-full px-1 text-xs font-medium transition sm:px-4 ${
              labMode === 'SIMULATORS'
                ? 'bg-[#1a73e8] text-white shadow-sm'
                : 'text-[#444746] hover:text-[#1f1f1f]'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            {t('模拟器 (', 'Simulators (')}{LIBRARY_COUNTS.simulators})
          </button>
          <button
            type="button"
            {...tabProps('PMX_CLINIC')}
            className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-full px-1 text-xs font-medium transition sm:px-4 ${
              labMode === 'PMX_CLINIC'
                ? 'bg-[#1a73e8] text-white shadow-sm'
                : 'text-[#444746] hover:text-[#1f1f1f]'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            {t('排错工坊 (', 'Troubleshoot (')}{completedClinicIds.length}/{LIBRARY_COUNTS.clinic})
          </button>
        </div>
      </div>

      <div {...panelProps('PMX_CLINIC')}>
        {labMode === 'PMX_CLINIC' && (
          <PmxClinicWorkbench
            completedClinicIds={completedClinicIds}
            onCompleteLab={onCompleteClinicLab}
          />
        )}
      </div>
      <div {...panelProps('SIMULATORS')} className="space-y-6">
      {labMode === 'SIMULATORS' && (
        <>

      <details ref={picker} className="space-y-3 rounded-2xl border border-[#dadce0] bg-white p-3 sm:p-4">
        <summary className="cursor-pointer scroll-mt-24 py-1.5 text-sm font-semibold text-[#0b57d0]">
          {t('切换模拟器 ·', 'Switch simulator ·')} {LIBRARY_COUNTS.simulators} {t('个模型', 'models')}
        </summary>
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              aria-pressed={cat === c.id}
              onClick={() => setCat(c.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                cat === c.id
                  ? 'bg-[#d3e3fd] text-[#041e49]'
                  : 'border border-[#dadce0] bg-white text-[#444746] hover:bg-[#f0f4f9]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {visibleCards.map((card) => {
            const isSel = card.type === active;
            return (
              <button
                key={card.type}
                aria-pressed={isSel}
                onClick={() => handleChoose(card.type)}
                className={`rounded-2xl border p-4 text-left transition ${
                  isSel
                    ? 'border-[#1a73e8] bg-[#e8f0fe]/60 shadow-sm'
                    : 'border-[#dadce0] bg-white hover:border-[#a8c7fa] hover:shadow-m3-1'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#1967d2]">
                    {card.caseId}
                  </span>
                  <ModalityPill modality={card.modality} />
                </div>
                <div className="mt-2 text-xs font-semibold text-[#1f1f1f]">{card.title}</div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#5f6368]">{card.description}</p>
              </button>
            );
          })}
        </div>
      </details>
      <div className="rounded-2xl border border-[#dadce0] bg-white p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[#1f1f1f]">{current.title}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton link label={t('复制直达链接', 'Copy link')} success={t('已复制引擎链接', 'Simulator link copied')}
              text={buildAbsoluteShareUrl({ tab: 'sandbox', simulator: active })}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#444746] transition hover:bg-[#f0f4f9]" />
            {linkedCase && (
              <button
                onClick={() => onOpenCase(linkedCase.id)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f0fe] px-4 py-1.5 text-xs font-medium text-[#1967d2] transition hover:bg-[#d3e3fd]"
              >
                {t('查看案例', 'View case')} {linkedCase.id}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        <p className="mb-3 text-sm text-slate-600">{current.description}</p>
        <SimulatorHost type={active} />
        <p className="mt-4 text-xs text-slate-500">{t('教学模拟。全库', 'Teaching simulation. The')} {LIBRARY_COUNTS.numericalChecks} {t('项数值对照仅覆盖测试列出的条件。', 'numerical checks across the library cover only the tested conditions.')}</p>
      </div>
        </>
      )}
      </div>
    </div>
  );
};
