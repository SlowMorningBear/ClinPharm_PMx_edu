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
    modality: string;
    description: string;
  }> = [
    // FIH & Frontier
    { type: 'tce_mabel_sud', caseId: 'C01', category: 'FIH_NOVEL', title: t('CD3 双抗 MABEL/NOAEL & Step-Up IL-6 削峰', 'CD3 bispecifics · MABEL, NOAEL and step-up dosing'), modality: 'BsAb / TCE', description: t('对比食蟹猴 NOAEL 与体外人源 MABEL 起始剂量，演练三聚体钩状与 Cycle 1 阶梯脱敏。', 'Compare starting doses from the cynomolgus monkey NOAEL and human in vitro MABEL. Explore the trimer hook effect and cycle 1 step-up dosing.') },
    { type: 'protac_degrader_pkpd', caseId: 'C13', category: 'FIH_NOVEL', title: t('PROTAC 催化三元钩状效应与靶蛋白周转', 'PROTAC ternary complexes and target turnover'), modality: 'Small Molecule', description: t('7 天 QD 催化降解模型：高剂量钩状自抑制区与慢靶蛋白再合成解耦。', 'Explore the high-dose hook effect and slow target resynthesis in a 7-day, once-daily degradation model.') },
    { type: 'alpha_tat_recoil', caseId: 'C14', category: 'FIH_NOVEL', title: t('Ac-225 靶向 α 核药 RBE=5 与反冲子体剂量学', 'Actinium-225 · RBE of 5 and recoil dosimetry'), modality: 'Radiopharmaceutical', description: t('定量拆分母核与游离反冲子体（Fr-221/Bi-213）肾脏等效剂量与重度口干风险。', 'Separate renal equivalent doses from the parent and released daughters (Fr-221/Bi-213) and explore the risk of severe dry mouth.') },
    { type: 'cart_cellular_kinetics', caseId: 'C09', category: 'FIH_NOVEL', title: t('CAR-T 活细胞动力学（CK）与托珠单抗干预', 'CAR T-cell kinetics and tocilizumab'), modality: 'Cell & Gene Therapy', description: t('90 天扩增-收缩-记忆持久曲线，演练肿瘤抗原负荷、清淋与托珠单抗影响。', 'Explore antigen burden, lymphodepletion and tocilizumab during 90 days of expansion, contraction and memory cell persistence.') },
    { type: 'sirna_pkpd_decouple', caseId: 'C08', category: 'FIH_NOVEL', title: t('GalNAc-siRNA 血浆-肝脏解耦与 Q6M 耐久', 'GalNAc-siRNA · Plasma kinetics and hepatic effects'), modality: 'Oligonucleotide', description: t('360 天模拟 9 小时血浆清零 vs 肝内 RISC 半年长效抑制与 M3 负荷针。', 'Explore 360 days of LDL-C suppression driven by hepatic RISC despite a 9-hour plasma half-life. Test the month 3 loading dose.') },
    // Oncology & Dose Opt
    { type: 'optimus_er_tradeoff', caseId: 'C02', category: 'ONC_DOSE', title: t('Project Optimus 吸收饱和与 E-R 临床效用', 'Project Optimus · Saturable absorption and clinical utility'), modality: 'Small Molecule', description: t('模拟口服吸收饱和、疗效平台期、累积毒性与片剂负担权衡（含 C16/C27）。', 'Balance saturable absorption, efficacy plateaus, cumulative toxicity and pill burden in cases including C16 and C27.') },
    { type: 'tgi_os_joint', caseId: 'C25', category: 'ONC_DOSE', title: t('Claret/Bruno 肿瘤生长抑制-总生存（TGI-OS）', 'Tumor growth inhibition and overall survival'), modality: 'mAb', description: t('36 周肿瘤负荷动态与 Week 8 TSR 预测 III 期 OS 风险比（HR），指导 Go/No-Go。', 'Use 36-week tumor dynamics and the week 8 tumor size ratio to estimate a phase 3 OS hazard ratio and explore a go/no-go decision.') },
    { type: 'covalent_to_turnover', caseId: 'C26', category: 'ONC_DOSE', title: t('不可逆共价抑制剂靶点占有率与周转解耦', 'Irreversible inhibition and target turnover'), modality: 'Small Molecule', description: t('3 小时超短血浆半衰期 vs 24h 谷值 >85% 共价占据（BTK/KRAS/TYK2/Mavacamten）。', 'Explore how high covalent occupancy can persist at a 24-hour trough despite a 3-hour plasma half-life.') },
    { type: 'tmdd_qss_sink', caseId: 'C28', category: 'ONC_DOSE', title: t('TMDD 准稳态（QSS）非线性清除与抗原沉没', 'TMDD · Quasi-steady-state clearance and antigen sink'), modality: 'mAb', description: t('量化高肿瘤负荷抗原沉没对低剂量谷浓的吞噬与高负荷剂量饱和效应。', 'Explore the effect of high tumor burden on low-dose troughs and the potential for a larger loading dose to saturate the sink.') },
    // Bridging & Biopharmaceutics
    { type: 'food_formulation_rba', caseId: 'C17', category: 'BRIDGE_BIOPHARM', title: t('食物效应（低/高脂）与 FFP→商业片 rBA 桥接', 'Food effects and formulation bridging'), modality: 'Small Molecule', description: t('联合测算剂型相对生物利用度与餐食放大，决策空腹（Zytiga）或降剂随餐（Venclexta）。', 'Combine formulation and meal effects on exposure. Compare fasting and reduced-dose fed scenarios.') },
    { type: 'sc_rhuph20_ni_bridge', caseId: 'C15', category: 'BRIDGE_BIOPHARM', title: t('rHuPH20 皮下与生物类似药 PK 非劣效（≥0.80）', 'SC rHuPH20 and PK noninferiority'), modality: 'mAb', description: t('对标 CheckMate-67T / IMscin001，评估剂量、F_sc、CV% 与样本量对 90% CI 下限影响。', 'Explore how dose, SC bioavailability, variability and sample size affect the lower 90% confidence limit in a CheckMate-67T or IMscin001-style exercise.') },
    { type: 'mab_regimen_bridge', caseId: 'C05', category: 'BRIDGE_BIOPHARM', title: t('单抗二房室 PopPK 改频桥接（Q3W → Q6W）', 'Two-compartment mAb PopPK · Q3W to Q6W'), modality: 'mAb', description: t('24 周稳态暴露量匹配模拟（Cavg / Ctrough / Cmax 护栏）与极端体重压力测试。', 'Compare steady-state average, trough and peak exposure over 24 weeks and test extremes of body weight.') },
    { type: 'pediatric_allometry', caseId: 'C10', category: 'BRIDGE_BIOPHARM', title: t('ICH E11A 儿科异速缩放与体重分段暴露匹配', 'ICH E11A · Pediatric allometry and weight bands'), modality: 'mAb', description: t('仅用 200/300 mg 规格搭配 Q4W/Q2W，实现 15–90 kg 儿科 100% 落入成人暴露窗。', 'Test whether 200 or 300 mg every 2 or 4 weeks can match the adult exposure window across all modeled weights from 15 to 90 kg.') },
    { type: 'lai_flipflop_tail', caseId: 'C21', category: 'BRIDGE_BIOPHARM', title: t('长效注射剂 Flip-Flop 动力学与耐药长尾窗', 'Long-acting injections · Flip-flop kinetics and resistance'), modality: 'Small Molecule', description: t('模拟 Cabenuva/Sunlenca 储库吸收限速半衰期与停药后数月亚治疗耐药长尾。', 'Explore absorption-limited kinetics and low concentrations that can persist for months after stopping a depot injection.') },
    // Safety, DDI & Immunology
    { type: 'adc_multianalyte', caseId: 'C03', category: 'SAFETY_IMMUNO', title: t('ADC 三分析物 PK、载荷 DDI/UGT1A1 与 ILD 窗', 'ADC · Three analytes, payload interactions and ILD'), modality: 'ADC', description: t('3 周期 Q3W Intact ADC / Total Ab / Free Payload 耦合 ODE 与载荷清除影响。', 'Follow intact ADC, total antibody and free payload across three 3-week cycles. Test how payload clearance changes exposure.') },
    { type: 'rlt_dosimetry', caseId: 'C04', category: 'SAFETY_IMMUNO', title: t('Lu-177 核药有效半衰期与器官吸收剂量', 'Lu-177 · Effective half-life and organ dose'), modality: 'Radiopharmaceutical', description: t('校准 Pluvicto VISION，定量推演 CLcr 下降对肾脏、红骨髓、唾液腺 Gy 冲击。', 'Explore how lower creatinine clearance affects absorbed dose to kidneys, red marrow and salivary glands in a VISION-based exercise.') },
    { type: 'ddi_cqtc_lab', caseId: 'C06', category: 'SAFETY_IMMUNO', title: t('ICH M12 静态 DDI & ICH E14/S7B C-QTc 红线', 'ICH M12 static DDI and E14/S7B concentration–QTc'), modality: 'Small Molecule', description: t('一键测算 fm / AUCR / R1 / R1,gut 触发阈值与 ΔΔQTcF 90% CI <10 ms 豁免判定。', 'Check fm, AUCR, R1 and R1,gut triggers and compare the upper 90% CI for ΔΔQTcF with 10 ms.') },
    { type: 'organ_impairment_label', caseId: 'C12', category: 'SAFETY_IMMUNO', title: t('肝/肾损伤游离暴露（fu）漂移与 USPI 调量引擎', 'Organ impairment · Unbound exposure and labeling'), modality: 'Small Molecule', description: t('对比总暴露与游离暴露比（AUCu_ratio），自动输出匹配商业规格的 Section 2/8.6/8.7 建议。', 'Compare total and unbound AUC ratios and explore dose adjustments using available strengths for USPI sections 2, 8.6 and 8.7.') },
    { type: 'ada_clearance_impact', caseId: 'C11', category: 'SAFETY_IMMUNO', title: t('生物药 ADA/NAb 清除加速与药物耐受性盲区', 'Immunogenicity · ADA, NAb and drug tolerance'), modality: 'mAb', description: t('52 周纵向推演高滴度 NAb 引发的谷浓崩塌、药效衰减与低耐受假阴性陷阱。', 'Explore 52 weeks of declining troughs and efficacy with high NAb titers and false negatives due to low assay drug tolerance.') },
    { type: 'fcrn_igg_qsp', caseId: 'C37', category: 'SAFETY_IMMUNO', title: t('FcRn 拮抗剂内源性 IgG 清除 QSP 模型', 'FcRn antagonism · Endogenous IgG turnover'), modality: 'mAb', description: t('对比周期性 4QW vs 持续 Q2W 方案对致病性 IgG 深度压制（~65%）与谷值反弹。', 'Compare IgG suppression and rebound during cyclic courses of four weekly doses and continuous dosing every 2 weeks.') },
    // CNS, Infectious Disease & PMx Craft
    { type: 'cns_aria_sc_bridge', caseId: 'C07', category: 'CNS_ID_CRAFT', title: t('CNS 抗 Aβ 单抗 IV vs SC 解耦与 ARIA-E 风险', 'Anti-Aβ antibodies · IV vs SC and ARIA-E'), modality: 'mAb', description: t('对比 APOE ε4 基因型下 IV Q2W 与 SC QW 的 Cmax 削峰与淀粉样斑块清除。', 'Compare weekly SC and biweekly IV peak concentrations and amyloid plaque clearance across APOE ε4 genotypes.') },
    { type: 'cns_bbb_pet_ro', caseId: 'C46', category: 'CNS_ID_CRAFT', title: t('CNS 血脑屏障 Kp,uu 外排与 PET 受体占有率', 'Blood–brain barrier · Kp,uu and PET occupancy'), modality: 'Small Molecule', description: t('揭露 P-gp 外排下用 CSF 替代脑组织游离浓度严重高估 PET RO 的经典陷阱。', 'Explore how P-gp efflux can lead to overestimated PET receptor occupancy when CSF substitutes for unbound brain concentration.') },
    { type: 'antimicrobial_pta', caseId: 'C19', category: 'CNS_ID_CRAFT', title: t('抗感染蒙特卡洛 %fT>MIC 达标概率与 ICU ARC', 'Antimicrobials · Monte Carlo PTA and augmented clearance'), modality: 'Small Molecule', description: t('对比 0.5h 静滴 vs 3h 延长输注在重症 ICU 肾功能亢进（CLcr >150）中的 PTA 挽救。', 'Compare 0.5- and 3-hour infusions for %fT>MIC target attainment in ICU patients with augmented renal clearance (CLcr >150).') },
    { type: 'blq_m3_tvc_bias', caseId: 'C49', category: 'CNS_ID_CRAFT', title: t('高 BLQ M1 vs M3 偏倚与免疫治疗时变 CL 混杂', 'BLQ handling and time-varying clearance'), modality: 'Small Molecule', description: t('定量对比 M1 丢弃 BLQ 引发的半衰期高估与校正基线恶病质 CL 后消除假性 OS 斜率。', 'Compare half-life bias with M1 vs M3 and explore how adjusting for cachexia-related clearance affects apparent OS associations.') },
    { type: 'mbma_benchmark_pos', caseId: 'C55', category: 'CNS_ID_CRAFT', title: t('MBMA 竞品对标、TPP 差异化与 Phase 3 PoS', 'MBMA · Benchmarking and phase 3 success'), modality: 'Small Molecule', description: t('纵向模型荟萃分析整合异质性 τ 与抽样方差，定量预测 Phase 3 击败标杆 SOC/TPP 概率。', 'Combine heterogeneity and sampling variance to estimate the chance of exceeding a standard-of-care or target product profile benchmark.') },
    { type: 'friberg_myelosuppression', caseId: 'C56', category: 'ONC_DOSE', title: t('Friberg 5 室半机理骨髓抑制 PK/PD 与间隔优化', 'Friberg model · Myelosuppression and dosing interval'), modality: 'Small Molecule', description: t('RK4 实时求解 Prol→Tr1-3→Circ 反馈链，对比 Q14D/Q21D/Q28D 的 ANC 谷值与 Grade 4 风险。', 'Follow the five-compartment feedback model to compare ANC nadirs and grade 4 risk with dosing every 14, 21 or 28 days.') },
    { type: 'doptimal_fim_design', caseId: 'C57', category: 'CNS_ID_CRAFT', title: t('D-Optimal Fisher 信息矩阵（PopED/PFIM）采血优化', 'D-optimal sampling and Fisher information'), modality: 'Small Molecule', description: t('精确求逆 3×3 FIM 矩阵，对比 Naive 3 点 vs D-Optimal 4 点 vs 10 点密集的 CL/V/Ka RSE%。', 'Compare CL, V and Ka precision using the 3×3 information matrix for sparse, D-optimal and intensive sampling designs.') },
    { type: 'disease_prog_rtte', caseId: 'C58', category: 'CNS_ID_CRAFT', title: t('纵向疾病进展（延迟启动）与 RTTE 重复事件风险', 'Disease progression and recurrent events'), modality: 'mAb', description: t('直观拆解“疾病修饰斜率”与“对症偏移”在 M12 延迟启动后的收敛差异及 RTTE 风险比。', 'Compare sustained slope changes with symptom relief after a month 12 delayed start, and explore recurrent-event hazard ratios.') },
    { type: 'poppk_gof_diagnostics', caseId: 'C61', category: 'CNS_ID_CRAFT', title: t('PopPK 结构诊断排错实验室（GOF / $MIX / FFEM 森林图）', 'PopPK diagnostics · GOF, $MIX and FFEM'), modality: 'Small Molecule', description: t('亲手排查 1-CMT 微笑曲线、加和残差喇叭口、双峰 η_CL ($MIX) 并对比 SCM vs FFEM 临床相关区间。', 'Investigate curved and funnel-shaped residuals, bimodal η_CL and the clinical relevance of SCM versus FFEM estimates.') },
    { type: 'pbpk_tdi_autoinduction', caseId: 'C62', category: 'SAFETY_IMMUNO', title: t('肝肠动态 PBPK：CYP3A4 时间依赖灭活（TDI）与自诱导洗脱', 'PBPK · CYP3A4 inactivation and autoinduction'), modality: 'Small Molecule', description: t('24 天耦合 RK4 ODE 求解肝/肠 CYP3A4 酶周转、TDI 停药 72h 残余抑制与先抑后诱净效应。', 'Follow gut and hepatic enzyme turnover over 24 days, including residual inhibition 72 hours after stopping treatment and the shift toward induction.') },
    { type: 'joint_biomarker_survival', caseId: 'C63', category: 'ONC_DOSE', title: t('纵横联合模型（M-蛋白 → OS）与永生时间偏倚破局', 'M-protein, survival and immortal time bias'), modality: 'mAb', description: t('同步拟合纵向 M-蛋白轨迹与总生存风险，直观暴露朴素应答者分析的永生时间偏倚夸大。', 'Link M-protein trajectories to survival hazard and explore how immortal time bias can inflate apparent benefit in responders.') },
    { type: 'local_pbbm_ivpt', caseId: 'C64', category: 'BRIDGE_BIOPHARM', title: t('局部皮肤 PBPK 与离体透皮（IVPT）虚拟生物等效（VBE）', 'Dermal PBPK, IVPT and virtual bioequivalence'), modality: 'Small Molecule', description: t('对标 FDA GDUFA 双氯芬酸凝胶先例，测算 Q3 黏度/活度与供体变异对真皮层 AUC 90% CI 影响。', 'Explore how Q3 viscosity, activity and donor variability affect the 90% CI for dermal AUC in a diclofenac gel example.') },
    { type: 'mcp_mod_dose_finding', caseId: 'C65', category: 'CNS_ID_CRAFT', title: t('MCP-Mod Phase 2 设计情景', 'MCP-Mod · Phase 2 design scenarios'), modality: 'Small Molecule', description: t('从假设均值比较五臂对比信号，观察候选形状和网格剂量对结果的影响。', 'Compare five-arm contrast signals under assumed means and explore the effects of candidate curves and dose grids.') },
    { type: 'neonatal_ontogeny_pbpk', caseId: 'C66', category: 'BRIDGE_BIOPHARM', title: t('新生儿与婴幼儿发育成熟度（Rhodin GFR + CYP3A4）定标', 'Neonatal maturation · Rhodin GFR and CYP3A4'), modality: 'Small Molecule', description: t('对比朴素 WT^0.75 与 PMA 成熟度模型，防止早产儿 2.5–4.5× 清除率高估引发中毒。', 'Compare WT^0.75 scaling with a postmenstrual-age model and explore why naive scaling can overestimate clearance in preterm infants.') },
    { type: 'vaccine_immune_persistence', caseId: 'C67', category: 'SAFETY_IMMUNO', title: t('疫苗体液免疫衰减（SLPC/LLPC）与加强针情景', 'Vaccine immunity · Antibody decline and boosting'), modality: 'mAb', description: t('比较抗体衰减与变异株逃逸下，预防可检出感染和重症的两条保护曲线。', 'Compare protection against detectable infection and severe disease as antibodies wane and variants evade immunity.') },
    { type: 'pulmonary_oip_pbbm', caseId: 'C68', category: 'BRIDGE_BIOPHARM', title: t('经口吸入（OIP/DPI）区域肺部沉积、MCC 与活性炭阻断 PBBM', 'Inhaled products · Deposition, clearance and charcoal block'), modality: 'Small Molecule', description: t('6 室耦合 RK4 模拟 MMAD/PIFR 区域沉积、肺泡 vs 气道 MCC 溶出竞争与 Charcoal-Block 血浆 PK。', 'Explore particle size, inspiratory flow and regional deposition, then compare dissolution, mucociliary clearance and plasma PK with charcoal blockade.') },
    { type: 'fih_starting_dose_translator', caseId: 'C69', category: 'FIH_NOVEL', title: t('FIH 起始剂量三角互证（FDA 2005 NOAEL / ICH S9 / EMA MABEL）', 'FIH starting dose · NOAEL, ICH S9 and MABEL'), modality: 'Small Molecule', description: t('同屏对比 HED/NOAEL MRSD、肿瘤 1/10 STD10 或 1/6 HNSTD 与高敏靶点药理 MABEL 起始剂量。', 'Compare NOAEL-based MRSD, oncology approaches (1/10 STD10 or 1/6 HNSTD) and MABEL for sensitive targets.') },
    { type: 'human_pk_ivive_allometry', caseId: 'C70', category: 'FIH_NOVEL', title: t('临床前→人 PK 预测（Mahmood 指数法则 / 食蟹猴 fu / 肝细胞 IVIVE-AO）', 'Human PK · Allometry, monkey fu and IVIVE'), modality: 'Small Molecule', description: t('识别 b>1.0 垂直异速偏移（MLP/脑重校正）与非 CYP 醛氧化酶（AO）导致的人清除率低估陷阱。', 'Examine exponent-based adjustments using lifespan or brain weight, and how omitting aldehyde oxidase can underestimate human clearance.') },
    { type: 'fih_sad_mad_escalation', caseId: 'C74', category: 'FIH_NOVEL', title: t('FIH SAD/MAD 剂量爬坡、幂模型非线性（β）与 EMA 暴露封顶红线', 'FIH escalation · SAD/MAD, nonlinearity and exposure caps'), modality: 'Small Molecule', description: t('演练改良斐波那契/2×/ATD-BOIN 爬坡、超比例非线性暴增（BIA 10-2474 警示）与稳态蓄积 R_ac。', 'Compare modified Fibonacci, dose doubling and ATD-BOIN approaches. Explore more-than-proportional exposure and steady-state accumulation.') },
    { type: 'fih_safety_margin_mist', caseId: 'C75', category: 'FIH_NOVEL', title: t('Pre-IND hERG 安全边际（Redfern 30×）、种属 fu 漂移与 FDA MIST 核查', 'Pre-IND · hERG margin, protein binding and MIST'), modality: 'Small Molecule', description: t('实时校验游离 Cmax,u hERG 边际、人/动物蛋白结合漂移及 10% 人独有代谢物 MIST 独立毒理门槛。', 'Explore hERG margins using unbound Cmax, species differences in protein binding and the 10% metabolite exposure threshold.') },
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
