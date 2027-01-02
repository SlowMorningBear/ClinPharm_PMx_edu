import type { CaseModule } from './schema/schemas';

type Language = CaseModule['act3Quantitative']['codeSnippets'][number]['language'];
type Gap = 'bare-model' | 'missing-data-block' | 'missing-csv' | 'missing-object' | 'missing-df';
export type PythonPackage = 'numpy' | 'pandas' | 'scipy' | 'scikit-learn';

export interface CourseArtifact {
  language: Language;
  mode: 'browser' | 'local' | 'skeleton';
  fields: string[];
  expected: string;
  environment: string;
  packages: PythonPackage[];
  gap?: Gap;
  csv?: string;
  note?: string;
}

// Version targets for local tools are suggestions, not a claim of successful execution.
export const PYODIDE_VERSION = '0.26.4';
const pythonVersions: Record<PythonPackage, string> = {
  numpy: '1.26.4', pandas: '2.2.0', scipy: '1.12.0', 'scikit-learn': '1.4.2',
};

function python(fields: string, expected: string, packages: PythonPackage[] = []): CourseArtifact {
  const environment = [
    `Pyodide ${PYODIDE_VERSION} / Python 3.12.1`,
    ...packages.map(name => `${name} ${pythonVersions[name]}`),
  ].join(' · ');
  return { language: 'Python', mode: 'browser', fields: fields.split(' '), expected, environment, packages };
}

function r(fields: string, expected: string, dependencies = '', note?: string): CourseArtifact {
  return {
    language: 'R (nlme/lme4)', mode: 'local', fields: fields.split(' '),
    expected, environment: ['R 4.4', dependencies].filter(Boolean).join(' · '), packages: [],
    ...(note && { gap: 'missing-object' as const, note }),
  };
}

function mrg(fields: string, expected: string, wrapped = false): CourseArtifact {
  return {
    language: 'mrgsolve (R)', mode: wrapped ? 'local' : 'skeleton', fields: fields.split(' '),
    expected, environment: 'R 4.4 · mrgsolve 1.5.2 · C++ 编译器', packages: [],
    ...(!wrapped && { gap: 'bare-model' as const }),
  };
}

function nm(fields: string, expected: string, csv: string, originalGap: 'missing-csv' | 'missing-data-block' = 'missing-data-block'): CourseArtifact {
  return {
    language: 'NONMEM', mode: 'local', fields: fields.split(' '), expected, csv,
    environment: 'NONMEM 7.5（需许可）', packages: [], gap: originalGap,
  };
}

// One entry per source snippet. Do not infer readiness or dependencies from the language label.
export const courseArtifacts: Record<string, CourseArtifact> = {
  C01: mrg('CL V EC50 HILL KDEP KREC KPROD KEL_IL6 BASE_IL6', 'CONC'),
  C02: r('dose_mg auc_ss ecog prior', '预测概率及逐点 95% 区间、AIC'),
  C03: nm('ID TIME AMT DV MDV EVID CMT DVID WT DDIFLG MODRI', '分分析物的 IPRED 与 Y', 'C03_synthetic.csv'),
  C04: r('clcr activity_gbq cycles', '有效半衰期、D_total_Gy、BED_Gy'),
  C05: nm('ID TIME AMT DV MDV EVID WT ALB', '连续时变清除率下的 IPRED', 'C05_synthetic.csv'),
  C06: r('dQTcF CONC TRT TIME BASE_C SUBJID', 'ΔΔQTcF 与 90% Wald 区间', 'nlme 3.1-166',
    '虚构 cqtc_df。时间按分类处理，800 ng/mL 是练习设定。'),
  C07: r('route apoe4 cavg cmax', '分层预测概率 pred_grid'),
  C08: mrg('KPLASMA KUP KRISC KOUT EMAX ED50 F_HEPATIC', 'INHIB_PCT'),
  C09: nm('ID TIME DV LD_ADEQ TUMOR_BURDEN MED_TB', '原尺度 IPRED 与对数尺度 Y', 'C09_synthetic.csv'),
  C10: r('wt_min wt_max dose_mg tau_days', '成人分位数、组中位数是否入窗、个体入窗人数与比例'),
  C11: nm('ID TIME AMT DV MDV EVID WT ADA_HIGH ADA_LOW', '分层参数与 IPRED', 'C11_synthetic.csv'),
  C12: r('log_diff se_diff df', '总量与游离 GMR、各自的 90% 区间及课堂分档'),
  C13: mrg('KA KEL VF FU FOOD KDT KDE3 KDEG KCAT ALPHA', 'CONC_U TERN'),
  C14: r('act_MBq cycles recoil_kidney_pct rbe', '肾脏累积剂量与课堂参照值比较'),
  C15: r('gmr_true cv_pct n_per_arm n_sim', '非劣性与等效性模拟把握度'),
  C16: r('arm auc p_dlt_c1 p_red_c1_6 p_orr', '四分位 ORR、首周期 DLT、六个月减量率和减量 OR'),
  C17: nm('ID TIME AMT DV MDV EVID FORM FOOD', 'F1、KA 与 IPRED', 'C17_synthetic.csv'),
  C18: r('region ugt_pm wt_kg sn38_auc', '地区与弱代谢表型分组比例、校正前后回归'),
  C19: nm('ID TIME AMT RATE DV MDV EVID WT CRCL ICU', '协变量调整后的 IPRED', 'C19_synthetic.csv'),
  C20: mrg('KA KEL VF FU MW KINACT KI KDEG', 'IU_UM AUCR_TAC'),
  C21: nm('ID TIME AMT DV MDV EVID BMI SEX N2IN WT', '吸收参数与 IPRED', 'C21_synthetic.csv'),
  C22: mrg('WT0 GAIN_KG_DAY KA F_IM CL_REF V_REF CPB_DAY CPB_LOSS', 'WT_T CONC_UGML'),
  C23: r('auc_milk_24h_ng_h_mL auc_plasma_24h_ng_h_mL', '两档摄入量的 EID、RID_pct，配对时另给 MP_Ratio'),
  C24: mrg('KGE_BASE KEL VF F_ABS DELAY_FAC F_DROP', 'CONC_PGML'),
  C25: nm('ID TIME DV EVID MDV AMT DVID TRT FLAG', '连续观测预测与生存似然项', 'C25_synthetic.csv'),
  C26: mrg('KA KEL VF FU MW KINACT KI KDEG_PBMC KDEG_LN', 'CU_NM TO_PBMC_PCT TO_LN_PCT'),
  C27: r('ORR AUC_KRS AUC_SHP ECOG BASE_SLD G3_ALT G3_PLT', '两自由度似然比检验与两组回归系数', '',
    '虚构 phase2b_df。三个组均含两项暴露，不能把零暴露直接代入对数。'),
  C28: nm('ID TIME AMT DV MDV EVID WT IGG_TYPE', '时变消除项与 IPRED', 'C28_synthetic.csv'),
  C29: mrg('adc_code ev_q3w', '两种情景的载荷峰值', true),
  C30: mrg('KA KEL VF CIRC0 MTT GAMMA SLOPE_ANC SLOPE_QT', 'CONC DDQTCF_MS'),
  C31: mrg('KA CL0 VC FM3A FU MW KDEG_H KDEG_G KINACT KIU EMAX EC50U FG0', 'CU_H FG CL'),
  C32: r('cpi_df f_oatp', 'AUCR、90% 区间及下界', 'dplyr 1.1.4'),
  C33: r('gfr f_sec cu_uM ki_uM', '真实值、表观 eGFR 和肌酐比值'),
  C34: r('d_bar se_d df_d s_wr df_wr', 'CI90、缩放界值与判定'),
  C35: python('t_diss ref_med new_site', 'f₂ 与 Cmax、AUC₀–₃₆ 模型点比值的独立筛查', ['numpy']),
  C36: mrg('ocular_code amt cmt', '两组模拟末次抑制率', true),
  C37: mrg('KA FSC CL VC VMAX KM KCAT FSALV IC50_FCRN IGG0 COMAB_CL0', 'CDRUG BLOCK'),
  C38: r('n_arm cv gmr_t_us gmr_t_eu', '两种批次假设下的联合把握度'),
  C39: nm('ID TIME AMT DV MDV EVID WT ALB CRP0 MAYO3 ADA', '协变量与时变 IPRED', 'C39_synthetic.csv'),
  C40: mrg('CL0 VC NAB_CL_FOLD NAB_INH NAB_ONSET KSYN_S KDEG0 EMAX EC50', 'CENZ AEFF'),
  C41: r('dose_mg ddi_m1_fold', '不同情景的平均及最大抑制率'),
  C42: mrg('RHO FLD KB DELTA_E KKILL KDEG_B BMEM0 BNAIVE0', 'BTOT'),
  C43: nm('ID TIME AMT DV MDV EVID CMT DVID', 'CSF 浓度与 NfL 基线百分比', 'C43_synthetic.csv'),
  C44: mrg('WT CL_LNP V_LIVER_70 KEDIT EC50_L KDEG_P', 'C_LIV'),
  C45: mrg('lnp_abc_code ev_q2w', '两组模拟的 ENZ_PD 峰值', true),
  C46: r('RO_pct Cu_nM SUBJID', '表观 EC50 与两个目标对应的游离浓度', 'nlme 3.1-166',
    '虚构 pet_df。按个体建模，反推的是典型曲线上的浓度。'),
  C47: mrg('myo_code ev_5mg', '末次 CP_ngmL 和 LVEF_pct', true),
  C48: python('mean_F iov_cv dose_mg vd_L', '分情景平均稳态浓度和相对变化', ['numpy']),
  C49: nm('ID TIME AMT DV MDV EVID BLQ', '口服浓度、左删失概率与似然标记', 'C49_synthetic.csv'),
  C50: nm('ID TIME AMT DV MDV EVID WT ALB LDH', '连续时变清除率下的 IPRED', 'C50_synthetic.csv'),
  C51: r('os_days death treat age baseline_severity organ_score prior_lines cavg_ss albumin', '对照有效样本量、加权 HR、近似 E-value 与组内关联', 'survival 3.7-0',
    '虚构 trial_arm、eca_raw 和 trial_pkpd。结局生成时未设置暴露效应，仍可能观察到统计关联。'),
  C52: {
    ...python('SUBJID STUDYID WT ALB BILI AST ALT EGFR AGE GENOMIC_SCORE LOG_CL_EBE',
      '受试者级折外 R²、留出研究 R² 和 MAE', ['numpy', 'pandas', 'scikit-learn']),
    gap: 'missing-df',
    note: '已补内置虚构 df。三个研究各 50 个编号，每个编号两行，前两组用于分组交叉验证，第三组留出。八项特征均为无单位模拟分值，LOG_CL_EBE 为人工生成的回归目标。',
  },
  C53: r('wt_mean wt_sd dose_fn cl_ref exp_wt', '分组 AUC 分位数与中位数比'),
  C54: r('conc_rep conc_init state AUC_inf treatment SUBJID RUNID', '重复测定通过比例及三组 GMR 和 90% Wald 区间', 'lme4 1.1-35.5',
    '虚构 isr_df 与 58 个分析批次。预先指定 6 个批次仅作敏感性分析，不能据此剔除真实数据。'),
  C55: r('theta_hat vcov_mat tau_trial n_sim', '分组均值和成功概率', 'nlme 3.1-166 · MASS 7.3-61'),
  C56: nm('ID TIME AMT DV MDV EVID CMT', '循环室 IPRED 与 Y', 'C56_synthetic.csv'),
  C57: r('cl v ka dose', '参数相对标准误与 D 效率'),
  C58: nm('ID TIME DV TRT TSW PETCL', '分组轨迹与个体预测', 'C58_synthetic.csv', 'missing-csv'),
  C59: nm('ID TIME DV EVID MDV AMT CMT', '事件强度与随访末生存因子', 'C59_synthetic.csv', 'missing-csv'),
  C60: r('n_per_arm n_trials p_soc delta_hat', '固定效应设计把握度与模拟成功概率'),
  C61: nm('ID TIME DV AMT EVID MDV WT EGFR AGE SEX', '混合模型预测和标准化残差', 'C61_synthetic.csv', 'missing-csv'),
  C62: python('i_u k_inact k_i emax_ind ec50_ind', '各时间点的酶活性和暴露比'),
  C63: nm('ID TIME DV EVID MDV AMT DVID BASEM', '纵向预测与生存似然项', 'C63_synthetic.csv', 'missing-csv'),
  C64: r('visc_ratio sol_ratio cv_pct n_donors', 'Jmax 和 AUC 比值、区间及指示列'),
  C65: r('doses n_arm sigma cand_shapes effect target', '设计假设下的对比信号、两两比较与网格 MED'),
  C66: nm('ID TIME AMT RATE DV MDV EVID WT PMA PNA GA SCR', '成熟度因子和 IPRED', 'C66_synthetic.csv', 'missing-csv'),
  C67: python('peak f_llpc t12_s t12_l variant_drop', '随时间变化的滴度和模型效应百分比'),
  C68: mrg('KDISS KMCC KABSC KABSP KGUT FORAL CHARCOAL CL VD', 'CP_PGML'),
  C69: r('km_map noael_cyno_mgkg sf_default affinity_ratio', '各外推方法的示例计算及比较'),
  C70: r('sp', '指数、校正方法、清除率及与 90 L/h 的比较'),
  C71: python('QH_Lhr fub hpgl cyt_mg_g liver_wt_g', '清除率、F 和模型间倍数'),
  C72: python('species_data human_qd human_bid herg_ic50_uM', '游离暴露及 hERG 裕度表'),
  C73: r('doses_pic auc_pic target_auc safety_cap', '幂模型及各情景的 AUC 表'),
  C74: python('doses_obs aucs_obs t12_obs tau_hr', '拟合斜率及不同情景的预测 AUC', ['numpy']),
  C75: {
    ...r('SUBJID TRT TIME dQTcF BL_QTcF CONC_uM', '默认只打印游离浓度、裕度和结合率比较', 'nlme 3.1-166'),
    note: 'fit_cqtc 只定义未调用。另行拟合需自行准备列出的 dat 字段，TIME 为分类变量。',
  },
  C76: python('times_h auc_parent_h auc_m4_h auc_other_h', '时间权重与代谢物暴露占比', ['numpy']),
  C77: r('sad_dat cap_auc', '暴露幂指数、95% 区间及预测比较'),
  C78: mrg('code KA CL_NONCYP CL_CYP0 V FU MW', '分时间窗的 AUC 倍数', true),
  C79: python('clint_hep_uL f_gut_ces2 fu_b qh_Lhr', '提取率与各组分占比'),
  C80: python('k_turn days inhib_frac stop_day', '按周列出的两条模拟曲线值', ['numpy']),
  C81: r('W_human Km_human rat_std10 dog_hnstd dog_noael', '方法间外推值与情景比较表'),
  C82: r('phi phi1 phi2 n_vec doses auc_sd', '决策边界、拟合斜率和累积倍数'),
  C83: mrg('code CL_adc V_adc k_dec DAR0', '两组载荷峰值', true),
  C84: r('MW_kDa V1_L MABEL_EC10_nM M_mask leak_grid', '分情景计算表'),
  C85: r('f_kidney_init T_biol_hr', '有效半衰期与器官累积量比较'),
  C86: r('doses D50_abs AUC_max EC50_eff beta_gi', '按情景列出的 CUI 表'),
  C87: r('bw_human_kg v1_L mw_kDa noael_cyno_mgkg', '各假设下的外推比较表'),
  C88: nm('ID TIME AMT DV MDV EVID WT', '游离浓度与占有率', 'C88_synthetic.csv', 'missing-csv'),
  C89: r('v1_L v2_L cl_Ld q_Ld mw_kDa', '峰值与末次浓度、抑制率比较'),
  C90: r('t_half_grid vss_L dose_mg f_bio eval_days', '按半衰期与时间点列出的浓度'),
  C91: r('cl_sys_Ld vss_L tau_days f_sc_grid', '生物利用度情景和谷浓度比较'),
  C92: mrg('code amt cmt', '时间、游离浓度、总靶点倍数与抑制率', true),
  C93: r('Ki_nM true_kpuu cu_plasma obs_ro', '拟合 EC50、分配系数和反算值'),
  C94: python('kd_ratio_cyno_to_human ec50_retic_cyno_ugMl doses_mgKg', '情景峰值与相对下降百分比', ['numpy']),
  C95: r('n_sim fu tau mic target_ft', '两种情景的目标达成概率'),
  C96: python('kinact_over_Ki fu cl_f_Lhr mw_Da', '不同模拟情景的占有率', ['numpy']),
  C97: r('k_el k_tol F_bio days', '两组末次浓度与峰值偏差'),
  C98: python('cl_adult_Lhr target_auc_ngHrMl tm50_pma_wk cohorts', '分组成熟度、清除率与预测 AUC', ['numpy']),
  C99: python('BW_human liver_human_g F_liver k_load', '峰值及指定时点的响应百分比', ['numpy', 'scipy']),
  C100: r('cyno_noael_mg cyno_loael_drg_mg ratios t_half', '各期相对累积倍数'),
  C101: python('scenarios', '分情景的模型指标对照表', ['numpy']),
  C102: r('configs', '峰值、区间面积及模型事件比例'),
  C103: python('dose_mg_kg inf_min interval_days', '情景指标与相对变化序列', ['numpy']),
  C104: python('oip_species human_lung_g ivt_species human_vit_ml', '不同归一化方法的比较'),
  C105: r('time_full conc_full', '报告复算，另比较独立曲线的积分、半衰期与外推比例'),
  C106: r('CL V1 Q V2 dose tau', '分布与消除相、首周期和稳态指标'),
  C107: r('doses auc_A auc_B', '两个幂模型的斜率与区间'),
  C108: r('n_single severe auc_300 orr_300 tox_300', '生成斜率、估计与 95% 区间、随机组均值'),
  C109: nm('ID TIME AMT DV MDV EVID WT AGE SEX', '个体预测和清除率', 'C109_synthetic.csv', 'missing-csv'),
  C110: python('dose_mg mw_g_mol cmax_total_ng_ml fu_plasma low_fu_verified fm_cyp3a4 ki_u_uM', '不同 fm 的 AUCR、系统和肠道筛查结果'),
  C111: r('gmr cv_intra n_total f_rel', '常规 ABE 的 90% 区间、模拟把握度和三餐入窗判定'),
  C112: python('scr_mgdl age wt_kg female bsa', '肾功能估计值和总量、游离量比值'),
  C113: python('P_passive P_oatp_max Tsi_s Rsi_cm', '吸收分数与随时间变化的比值', ['numpy']),
  C114: python('R_inf k_fast k_slow dose_po_mg dose_iv_ug', '模拟回收率、首次达标日、清除率和提取率', ['numpy']),
  C115: python('n_isr orig ada_pos repeat', '重复测定通过率、偏差与 Deming 斜率', ['numpy']),
  C116: r('n_sim alpha n1 n2_init delta sd', '四个情景的误拒率、模拟标准误、正确拒绝率和扩样比例'),
  C117: python('N CL_pop V_pop ka_pop ss_doses', '模拟峰谷浓度与越界比例', ['numpy']),
  C118: python('N scenarios kg kd_base ild_rate rdi_mean', '第 12 周 TSR、模拟停药率与风险评分几何均值比', ['numpy']),
};
