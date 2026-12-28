// ============================================================================
// PMx Hands-On Dirty-Data QC (NM-TRAN) & NONMEM .lst Troubleshooting Engine
// Computes real non-compartmental analysis (NCA: Cmax, Tmax, AUC0-t, t1/2, CL/F)
// dynamically before & after learner flags/fixes corrupted NM-TRAN rows.
// ============================================================================

export interface NmTranRow {
  rowId: number;
  id: number;
  time_hr: number;
  amt_mg: number;
  dv_ngMl: number;
  evid: 0 | 1;
  mdv: 0 | 1;
  cmt: 1 | 2;
  addl: number;
  ii_hr: number;
  blq: 0 | 1;
  site: string;
  unitLabel: string;
  note?: string;
  // Ground-truth defect metadata (never exposed before learner locks diagnosis!)
  isCorrupted?: boolean;
  fixedValues?: Partial<Pick<NmTranRow, 'time_hr' | 'dv_ngMl' | 'mdv' | 'cmt' | 'addl' | 'ii_hr' | 'blq' | 'unitLabel'>>;
}

export interface NcaMetrics {
  cmax_ngMl: number;
  tmax_hr: number;
  auc0t_ngHrMl: number;
  tHalf_hr: number;
  clOverF_Lhr: number;
  nObsUsed: number;
}

export interface DirtyDataFixOption {
  id: string;
  labelZh: string;
  descZh: string;
  isOptimal: boolean;
  critiqueZh: string;
}

export interface DirtyDataLabCase {
  id: string;
  code: string;
  titleZh: string;
  titleEn: string;
  difficulty: 'Intermediate' | 'Advanced' | 'Principal';
  scenarioZh: string;
  dose_mg: number;
  route: 'ORAL' | 'IV';
  expectedClOverF_Lhr: number;
  expectedTHalf_hr: number;
  rows: NmTranRow[];
  fixOptions: DirtyDataFixOption[];
  regulatoryImpactZh: string;
  pmxRuleTakeawayZh: string;
}

export function computeRowNca(rows: NmTranRow[], dose_mg: number): NcaMetrics {
  const obs = rows
    .filter((r) => r.evid === 0 && r.mdv === 0 && r.time_hr >= 0)
    .sort((a, b) => a.time_hr - b.time_hr);

  if (obs.length === 0) {
    return { cmax_ngMl: 0, tmax_hr: 0, auc0t_ngHrMl: 0, tHalf_hr: 0, clOverF_Lhr: 0, nObsUsed: 0 };
  }

  let cmax = -1;
  let tmax = 0;
  for (const r of obs) {
    if (r.dv_ngMl > cmax) {
      cmax = r.dv_ngMl;
      tmax = r.time_hr;
    }
  }

  // Linear-up / Log-down trapezoidal AUC0-t (industry standard!)
  let auc = 0;
  for (let i = 1; i < obs.length; i++) {
    const dt = obs[i].time_hr - obs[i - 1].time_hr;
    if (dt <= 0) continue;
    const c1 = obs[i - 1].dv_ngMl;
    const c2 = obs[i].dv_ngMl;
    if (c2 < c1 && c1 > 0 && c2 > 0) {
      auc += (dt * (c1 - c2)) / Math.log(c1 / c2);
    } else {
      auc += 0.5 * (c1 + c2) * dt;
    }
  }

  // Terminal slope lambda_z from last 3 positive post-Cmax points
  const postPeak = obs.filter((r) => r.time_hr >= tmax && r.dv_ngMl > 0);
  const tail = postPeak.slice(-Math.min(3, postPeak.length));
  let lambdaZ = 0.08;
  if (tail.length >= 2) {
    const xs = tail.map((r) => r.time_hr);
    const ys = tail.map((r) => Math.log(Math.max(r.dv_ngMl, 0.01)));
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let num = 0;
    let den = 0;
    for (let i = 0; i < xs.length; i++) {
      num += (xs[i] - mx) * (ys[i] - my);
      den += (xs[i] - mx) ** 2;
    }
    const slope = den > 0 ? num / den : -0.08;
    if (slope < -0.002) lambdaZ = -slope;
  }

  const tHalf = Math.log(2) / lambdaZ;
  const lastPos = obs[obs.length - 1];
  const aucInf = auc + (lastPos && lastPos.dv_ngMl > 0 ? lastPos.dv_ngMl / lambdaZ : 0);
  // Dose (mg) -> ng = dose_mg * 1e6; AUC (ng*hr/mL) -> CL (mL/hr) = Dose*1e6/AUC -> L/hr = Dose*1e3/AUC
  const clOverF = aucInf > 1 ? (dose_mg * 1000) / aucInf : 0;

  return {
    cmax_ngMl: Number(cmax.toFixed(1)),
    tmax_hr: Number(tmax.toFixed(2)),
    auc0t_ngHrMl: Number(auc.toFixed(1)),
    tHalf_hr: Number(tHalf.toFixed(1)),
    clOverF_Lhr: Number(clOverF.toFixed(2)),
    nObsUsed: obs.length,
  };
}

export function applyRowsRepair(rows: NmTranRow[], flaggedRowIds: number[]): NmTranRow[] {
  const flagged = new Set(flaggedRowIds);
  return rows.map((r) => {
    if (!flagged.has(r.rowId)) return r;
    if (r.isCorrupted && r.fixedValues) {
      return { ...r, ...r.fixedValues };
    }
    // If learner flags a clean row as excluded, set MDV=1 to show real impact of wrongly dropping clean data
    return { ...r, mdv: 1 };
  });
}

export interface DirtyDataEvaluation {
  trueCorruptedIds: number[];
  hits: number;
  falsePositives: number;
  missed: number;
  rowSelectionExact: boolean;
  fixOptimal: boolean;
  rawNca: NcaMetrics;
  repairedNca: NcaMetrics;
  score: number;
  feedbackZh: string;
}

export function evaluateDirtyDataLab(
  lab: DirtyDataLabCase,
  flaggedRowIds: number[],
  chosenFixId: string
): DirtyDataEvaluation {
  const trueCorruptedIds = lab.rows.filter((r) => r.isCorrupted).map((r) => r.rowId);
  const trueSet = new Set(trueCorruptedIds);
  const flagSet = new Set(flaggedRowIds);

  const hits = flaggedRowIds.filter((id) => trueSet.has(id)).length;
  const falsePositives = flaggedRowIds.filter((id) => !trueSet.has(id)).length;
  const missed = trueCorruptedIds.filter((id) => !flagSet.has(id)).length;
  const rowSelectionExact = hits === trueCorruptedIds.length && falsePositives === 0;

  const chosenFix = lab.fixOptions.find((o) => o.id === chosenFixId);
  const fixOptimal = Boolean(chosenFix?.isOptimal);

  const rawNca = computeRowNca(lab.rows, lab.dose_mg);
  const repairedRows = applyRowsRepair(lab.rows, flaggedRowIds);
  const repairedNca = computeRowNca(repairedRows, lab.dose_mg);

  const rowScore =
    trueCorruptedIds.length > 0
      ? Math.max(0, Math.round(((hits - falsePositives * 0.5) / trueCorruptedIds.length) * 60))
      : 0;
  const fixScore = fixOptimal ? 40 : 10;
  const score = Math.min(100, rowScore + fixScore);

  let feedbackZh = '';
  if (rowSelectionExact && fixOptimal) {
    feedbackZh = `精准排雷！全部命中 ${trueCorruptedIds.length} 行异常记录且零误杀，并选出最符合 CDISC/NM-TRAN 与 FDA PopPK 规范的处置策略。修复后 CL/F 由 ${rawNca.clOverF_Lhr} → ${repairedNca.clOverF_Lhr} L/h（目标真值 ~${lab.expectedClOverF_Lhr} L/h），t1/2 由 ${rawNca.tHalf_hr} → ${repairedNca.tHalf_hr} h！`;
  } else if (hits > 0) {
    feedbackZh = `定位到 ${hits}/${trueCorruptedIds.length} 行问题记录（漏选 ${missed} 行，误标 ${falsePositives} 行），处置策略${fixOptimal ? '正确' : '非最优'}。请核对高亮行的 EVID/MDV/TIME/UNIT/CMT 字段细节。`;
  } else {
    feedbackZh = `尚未定位到真实脏数据行（共 ${trueCorruptedIds.length} 行隐藏异常）。请结合半对数曲线突变点与 NM-TRAN 表格字段逐行排查！`;
  }

  return {
    trueCorruptedIds,
    hits,
    falsePositives,
    missed,
    rowSelectionExact,
    fixOptimal,
    rawNca,
    repairedNca,
    score,
    feedbackZh,
  };
}

export const DIRTY_DATA_LABS: DirtyDataLabCase[] = [
  {
    id: 'LAB_D1_UNIT_DRIFT',
    code: 'QC-01',
    titleZh: '区域 CRO 单位混用（µg/mL vs ng/mL 1000× 断崖偏移）',
    titleEn: 'Regional CRO Unit Mix-Up (1000x µg/mL vs ng/mL Drift)',
    difficulty: 'Intermediate',
    scenarioZh:
      '口服小分子 100 mg 单剂一期研究汇总入库时，发现受试者 ID=209（来自新入网中心 Site-07）估算清除率 CL/F 暴增至 >10,000 L/h，导致全组 ω_CL 爆表至 165%。请审查其 NM-TRAN 记录行并找出根因与合规修复方式。',
    dose_mg: 100,
    route: 'ORAL',
    expectedClOverF_Lhr: 10.8,
    expectedTHalf_hr: 8.6,
    rows: [
      { rowId: 1, id: 209, time_hr: 0, amt_mg: 100, dv_ngMl: 0, evid: 1, mdv: 1, cmt: 1, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'mg' },
      { rowId: 2, id: 209, time_hr: 0.5, amt_mg: 0, dv_ngMl: 340, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'ng/mL' },
      { rowId: 3, id: 209, time_hr: 1.5, amt_mg: 0, dv_ngMl: 0.78, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'µg/mL', isCorrupted: true, fixedValues: { dv_ngMl: 780, unitLabel: 'ng/mL' } },
      { rowId: 4, id: 209, time_hr: 3.0, amt_mg: 0, dv_ngMl: 0.69, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'µg/mL', isCorrupted: true, fixedValues: { dv_ngMl: 690, unitLabel: 'ng/mL' } },
      { rowId: 5, id: 209, time_hr: 6.0, amt_mg: 0, dv_ngMl: 0.54, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'µg/mL', isCorrupted: true, fixedValues: { dv_ngMl: 540, unitLabel: 'ng/mL' } },
      { rowId: 6, id: 209, time_hr: 12.0, amt_mg: 0, dv_ngMl: 332, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'ng/mL' },
      { rowId: 7, id: 209, time_hr: 24.0, amt_mg: 0, dv_ngMl: 126, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'ng/mL' },
    ],
    fixOptions: [
      {
        id: 'RECONCILE_UNIT_QUERY',
        labelZh: '向 DM/生物分析发正式 Data Query 核实原始 LIMS 报告，在编程脚本中统一 ×1000 换算至 ng/mL 并保留审计追踪',
        descZh: '不直接手工改原始 CSV，由可复现 R/SAS 数据组装脚本执行单位标准化并记录 SDTM PCSTRESU。',
        isOptimal: true,
        critiqueZh: '完全符合 21 CFR Part 11 与 FDA 2022 PopPK 指南数据溯源规范：核实原始实验室单位后用可审计脚本换算。',
      },
      {
        id: 'DROP_SUBJECT_OUTLIER',
        labelZh: '判定 ID=209 为“极端快代谢离群值”，直接从 PopPK 数据集整例删除',
        descZh: '剔除异常受试者使 ω_CL 恢复正常，避免继续追查实验室接口。',
        isOptimal: false,
        critiqueZh: '无科学依据整例剔除在 FDA 审评中极易触发数据操纵质疑，且掩盖了整个 Site-07 的系统性传输缺陷。',
      },
      {
        id: 'ADD_SITE_COVARIATE',
        labelZh: '保留原数值不变，在 PopPK 模型中新增 THETA(SITE07) 中心协变量强行拟合',
        descZh: '用统计协变量吸收 1000× 差距，维持原库数值不动。',
        isOptimal: false,
        critiqueZh: '用模型协变量吸收明显的数据单位错误属于经典“垃圾进垃圾出”，会严重污染残差与外推模拟。',
      },
    ],
    regulatoryImpactZh: 'SDTM PC 域中 PCORRESU 与 PCSTRESU 不一致是 FDA PopPK 数据集审评最高频发补项之一，需保留脚本换算日志。',
    pmxRuleTakeawayZh: '每次合并多批次/多中心 PK 数据前，务必按中心+批次绘制 log(DV) 箱线图并强制校验 unit 字段唯一性。',
  },
  {
    id: 'LAB_D2_BLQ_MDV_TRAP',
    code: 'QC-02',
    titleZh: '终末相 BLQ 未设 MDV=1（DV=0 直接参与回归的半衰期坍塌）',
    titleEn: 'Unflagged Terminal BLQ (DV=0, MDV=0) Distorting Lambda-z & OFV',
    difficulty: 'Intermediate',
    scenarioZh:
      '口服药物 80 mg 单剂 PK 采血至 48 小时（LLOQ = 5 ng/mL），数据管理员把最后 3 个低于定量下限的样本编码为 DV=0、MDV=0 直接喂给非房室/PopPK 脚本，导致 AUC 低估且半衰期偏离真实值（~7.5 h）。请标出问题行并选择正确处理方案。',
    dose_mg: 80,
    route: 'ORAL',
    expectedClOverF_Lhr: 14.5,
    expectedTHalf_hr: 7.5,
    rows: [
      { rowId: 1, id: 312, time_hr: 0, amt_mg: 80, dv_ngMl: 0, evid: 1, mdv: 1, cmt: 1, addl: 0, ii_hr: 0, blq: 0, site: 'Site-02', unitLabel: 'mg' },
      { rowId: 2, id: 312, time_hr: 1.0, amt_mg: 0, dv_ngMl: 420, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-02', unitLabel: 'ng/mL' },
      { rowId: 3, id: 312, time_hr: 2.0, amt_mg: 0, dv_ngMl: 510, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-02', unitLabel: 'ng/mL' },
      { rowId: 4, id: 312, time_hr: 6.0, amt_mg: 0, dv_ngMl: 345, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-02', unitLabel: 'ng/mL' },
      { rowId: 5, id: 312, time_hr: 12.0, amt_mg: 0, dv_ngMl: 198, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-02', unitLabel: 'ng/mL' },
      { rowId: 6, id: 312, time_hr: 18.0, amt_mg: 0, dv_ngMl: 114, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-02', unitLabel: 'ng/mL' },
      { rowId: 7, id: 312, time_hr: 24.0, amt_mg: 0, dv_ngMl: 0, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 1, site: 'Site-02', unitLabel: 'ng/mL', note: 'BLQ (<5)', isCorrupted: true, fixedValues: { mdv: 1 } },
      { rowId: 8, id: 312, time_hr: 36.0, amt_mg: 0, dv_ngMl: 0, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 1, site: 'Site-02', unitLabel: 'ng/mL', note: 'BLQ (<5)', isCorrupted: true, fixedValues: { mdv: 1 } },
      { rowId: 9, id: 312, time_hr: 48.0, amt_mg: 0, dv_ngMl: 0, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 1, site: 'Site-02', unitLabel: 'ng/mL', note: 'BLQ (<5)', isCorrupted: true, fixedValues: { mdv: 1 } },
    ],
    fixOptions: [
      {
        id: 'FLAG_MDV1_OR_M3',
        labelZh: '为 BLQ=1 行标定 MDV=1（NCA/低占比）或保留 BLQ=1 + LLOQ 在 NONMEM 中启用 Beal M3 似然（BLQ≥10–15%）',
        descZh: '杜绝将未检出的删失观测当作精确 0 浓度强行拉低拟合曲线。',
        isOptimal: true,
        critiqueZh: '精准合规！BLQ 属于左删失数据而非“真实零浓度”，低比例设 MDV=1、高比例用 Beal M3 似然法。',
      },
      {
        id: 'KEEP_DV_ZERO',
        labelZh: '维持 DV=0、MDV=0 不变，认为 0 最能体现终末完全清除',
        descZh: '保留全部时间点以增加数据量，不做任何标记。',
        isOptimal: false,
        critiqueZh: '将 BLQ 当作 DV=0 会把比例残差与对数线性回归拉崩，导致严重的半衰期与尾部预测偏倚。',
      },
      {
        id: 'IMPUTE_LLOQ_FULL',
        labelZh: '将全部 3 个 BLQ 时间点均替换为 LLOQ 满值（5.0 ng/mL）并设 MDV=0',
        descZh: '保守填充以防低估尾部暴露。',
        isOptimal: false,
        critiqueZh: '在 24/36/48 h 全部填入常数 5.0 ng/mL 会人为制造“水平尾巴”，严重高估终末半衰期！',
      },
    ],
    regulatoryImpactZh: 'FDA PopPK 指南明确要求报告各剂量组 BLQ 比例并在 ≥10–15% 时评估 Beal M3 敏感性分析。',
    pmxRuleTakeawayZh: '在 NM-TRAN 中，只要 BLQ=1 且未启用 M3 (F_FLAG=1)，必须强制 MDV=1，切忌让 DV=0 混入普通观测！',
  },
  {
    id: 'LAB_D3_MISSING_ADDL',
    code: 'QC-03',
    titleZh: '稳态 Day 14 漏录 ADDL/II 既往给药史（Predose 谷浓变“无源悬崖”）',
    titleEn: 'Missing Steady-State ADDL/II Dosing History at Day 14',
    difficulty: 'Advanced',
    scenarioZh:
      '患者 ID=405 每日一次口服 200 mg 连续 14 天，采集 Day 14 稳态密集 PK。数据组装员只写入了 Day 14 当日单次给药记录（ADDL=0, II=0），导致 TIME=0.01 h 的稳态谷浓（310 ng/mL）在模型中显示为“从未服过药却凭空测出 310 ng/mL”，CWRES 爆表 +18。请定位问题行并修复。',
    dose_mg: 200,
    route: 'ORAL',
    expectedClOverF_Lhr: 17.6,
    expectedTHalf_hr: 14.5,
    rows: [
      { rowId: 1, id: 405, time_hr: 0, amt_mg: 200, dv_ngMl: 0, evid: 1, mdv: 1, cmt: 1, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'mg', note: 'Day 14 dose (missing prior 13d!)', isCorrupted: true, fixedValues: { addl: 13, ii_hr: 24 } },
      { rowId: 2, id: 405, time_hr: 0.05, amt_mg: 0, dv_ngMl: 310, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL', note: 'Day 14 predose trough' },
      { rowId: 3, id: 405, time_hr: 2.0, amt_mg: 0, dv_ngMl: 760, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL' },
      { rowId: 4, id: 405, time_hr: 4.0, amt_mg: 0, dv_ngMl: 690, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL' },
      { rowId: 5, id: 405, time_hr: 8.0, amt_mg: 0, dv_ngMl: 570, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL' },
      { rowId: 6, id: 405, time_hr: 12.0, amt_mg: 0, dv_ngMl: 472, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL' },
      { rowId: 7, id: 405, time_hr: 24.0, amt_mg: 0, dv_ngMl: 305, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL' },
    ],
    fixOptions: [
      {
        id: 'RECONSTRUCT_EX_ADDL',
        labelZh: '回溯 SDTM EX 域实际服药日志，重建 Day 1–14 完整给药史（或按规范设置 SS=1 / ADDL=13, II=24）',
        descZh: '确保稳态蓄积状态在 Day 14 采血前已被 ODE 求解器准确积分。',
        isOptimal: true,
        critiqueZh: '完美解决！只有真实重建前序给药史或稳态 SS=1/II=24，模型才能准确解释 310 ng/mL 的谷浓并区分蓄积与单剂清除率。',
      },
      {
        id: 'DELETE_PREDOSE_ONLY',
        labelZh: '仅删除 TIME=0.05 h 的谷浓行，保留其余 2–24 h 数据当单剂拟合',
        descZh: '消除 CWRES=+18 报错点，节省整理 EX 域的时间。',
        isOptimal: false,
        critiqueZh: '致命错误！Day 14 的 2–24 h 血药浓度本身已经包含约 2× 的稳态蓄积，当单剂拟合会导致 CL/F 被系统性低估 50%！',
      },
      {
        id: 'SUBTRACT_310_BASELINE',
        labelZh: '将所有观测值减去 310 ng/mL 后按单剂拟合',
        descZh: '把谷浓当成“内源性基线”扣除。',
        isOptimal: false,
        critiqueZh: '错把药物蓄积当恒定基线扣除违背药代叠加原理（前序残余药量会随时间继续指数衰减）。',
      },
    ],
    regulatoryImpactZh: '未正确构建稳态给药史是新药申报中造成 MAD vs SAD 清除率人为矛盾（看似时间依赖蓄积）的头号数据 bug。',
    pmxRuleTakeawayZh: '凡见 Predose 存在显著药物浓度，第一步永远检查 EVID=1 的给药起点、SS 与 ADDL/II 字段！',
  },
  {
    id: 'LAB_D4_IV_ARM_CONTAM',
    code: 'QC-04',
    titleZh: '静注同侧采血臂污染（0.5 h 假性 25× 超高 Cmax 尖峰）',
    titleEn: 'IV Infusion Line Sampling-Arm Contamination Spike',
    difficulty: 'Intermediate',
    scenarioZh:
      '生物药/小分子 150 mg 0.5h IV 输注试验中，受试者 ID=508 在输注刚结束（0.5 h）的血药浓度高达 48,500 ng/mL，随后 1 h 瞬间暴跌至 1,810 ng/mL 并呈平稳单指数衰减。怀疑护士误从正在输注药物的同侧留置针采血！请标出污染行并正确处理。',
    dose_mg: 150,
    route: 'IV',
    expectedClOverF_Lhr: 6.2,
    expectedTHalf_hr: 11.2,
    rows: [
      { rowId: 1, id: 508, time_hr: 0, amt_mg: 150, dv_ngMl: 0, evid: 1, mdv: 1, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'mg' },
      { rowId: 2, id: 508, time_hr: 0.5, amt_mg: 0, dv_ngMl: 48500, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL', note: 'EOI sample (same arm?)', isCorrupted: true, fixedValues: { mdv: 1 } },
      { rowId: 3, id: 508, time_hr: 1.0, amt_mg: 0, dv_ngMl: 1810, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL' },
      { rowId: 4, id: 508, time_hr: 2.0, amt_mg: 0, dv_ngMl: 1690, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL' },
      { rowId: 5, id: 508, time_hr: 6.0, amt_mg: 0, dv_ngMl: 1320, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL' },
      { rowId: 6, id: 508, time_hr: 12.0, amt_mg: 0, dv_ngMl: 910, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL' },
      { rowId: 7, id: 508, time_hr: 24.0, amt_mg: 0, dv_ngMl: 432, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL' },
    ],
    fixOptions: [
      {
        id: 'EXCLUDE_SINGLE_CONTAM_WITH_SENS',
        labelZh: '向中心核实同侧采血方案偏离记录，仅对该单点设 MDV=1（保留其余 6 点），并在报告中附带敏感性对比',
        descZh: '既消除不可能的生理学尖峰对 V1/Cmax 的毁灭性拉偏，又完整保留该受试者的清除相信息。',
        isOptimal: true,
        critiqueZh: '教科书级处置！0.5h→1.0h 出现 26× 骤降（表观分布容积 <3 L，远低于血浆容积）违背质量守恒，核查方案偏离后单点排除并记录于 PopPK 剔除表。',
      },
      {
        id: 'FIT_THREE_COMPARTMENT',
        labelZh: '保留 48,500 ng/mL 不动，将结构模型强行升级为极快分布相的三房室模型',
        descZh: '假设存在半衰期 5 分钟的超级快分布相以拟合该尖峰。',
        isOptimal: false,
        critiqueZh: '150 mg 静注要产生 48,500 ng/mL 要求表观初始容积仅 3.0 L（小于人体循环血容量）且随后 30 分钟跌去 96%，完全违背生理学！',
      },
      {
        id: 'CAP_AT_5000',
        labelZh: '手工把 48,500 截断修改为 5,000 ng/mL（Winsorize）后继续拟合',
        descZh: '温和缩尾既不删点又压低方差。',
        isOptimal: false,
        critiqueZh: '严禁凭主观捏造或篡改实测浓度数值！要么合规排除并说明理由，绝不能篡改 DV。',
      },
    ],
    regulatoryImpactZh: 'FDA 审评要求在 PopPK 报告附录列出每一个被排除的观测点（ID、TIME、DV 及明确临床/生理学依据）。',
    pmxRuleTakeawayZh: '快速物理 sanity check：IV 给药最大理论 Cmax 不可能显著高于 Dose / 血浆容积（~3 L）；若瞬间暴跌 >10×，首选排查同侧采血污染！',
  },
  {
    id: 'LAB_D5_TIME_INVERSION',
    code: 'QC-05',
    titleZh: 'AM/PM 时钟错录导致采血时间倒挂（实际 2 h 峰浓错记为 14 h）',
    titleEn: '12-Hour AM/PM Clock Entry Error Causing Time Inversion',
    difficulty: 'Advanced',
    scenarioZh:
      '受试者 ID=104 于早上 08:00 口服 120 mg，护士在 eCRF 录入 10:00（给药后 2 h）样本时误选为 PM（22:00，即 TIME=14.0 h），导致原本平滑的 PK 曲线在 14 h 突然窜回 640 ng/mL 高峰，不仅破坏 Cmax/Tmax，还把终末半衰期拉偏至不合理水平。请找出错误时间行并选出合规方案。',
    dose_mg: 120,
    route: 'ORAL',
    expectedClOverF_Lhr: 15.6,
    expectedTHalf_hr: 7.2,
    rows: [
      { rowId: 1, id: 104, time_hr: 0, amt_mg: 120, dv_ngMl: 0, evid: 1, mdv: 1, cmt: 1, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'mg' },
      { rowId: 2, id: 104, time_hr: 0.5, amt_mg: 0, dv_ngMl: 310, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL' },
      { rowId: 3, id: 104, time_hr: 14.0, amt_mg: 0, dv_ngMl: 640, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL', note: 'Logged 22:00 PM (2h nominal)', isCorrupted: true, fixedValues: { time_hr: 2.0 } },
      { rowId: 4, id: 104, time_hr: 4.0, amt_mg: 0, dv_ngMl: 525, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL' },
      { rowId: 5, id: 104, time_hr: 8.0, amt_mg: 0, dv_ngMl: 358, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL' },
      { rowId: 6, id: 104, time_hr: 12.0, amt_mg: 0, dv_ngMl: 244, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL' },
      { rowId: 7, id: 104, time_hr: 24.0, amt_mg: 0, dv_ngMl: 78, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL' },
    ],
    fixOptions: [
      {
        id: 'QUERY_SOURCE_TIMESTAMP',
        labelZh: '向中心发起 Data Query 核对原始纸质采血单与离心管条码时间，确认 12h AM/PM 录入错误后修正为 TIME=2.0 h',
        descZh: '对照名义采血点（2 h）与源记录修正时钟偏移，再按时间升序重排 NM-TRAN 表格。',
        isOptimal: true,
        critiqueZh: '精准规范！在锁定数据库前通过正式 Data Query 修正源时间错误，可同时挽救 Cmax、Tmax 与终末 λz。',
      },
      {
        id: 'MODEL_ENTEROHEPATIC',
        labelZh: '保留 TIME=14.0 h，在结构模型中加入肠肝循环（EHC）双峰模块解释 14 h 反弹',
        descZh: '用复杂机理模型拟合该受试者的双峰形态。',
        isOptimal: false,
        critiqueZh: '切忌用复杂药理机理过度拟合单个受试者的 AM/PM 录入笔误（尤其原定 2 h 采样恰好缺失）！',
      },
      {
        id: 'USE_NOMINAL_FOR_ALL',
        labelZh: '放弃所有受试者的实际采血时间，全研究改用计划时间（Nominal Time）',
        descZh: '一刀切规避所有时钟录入差错。',
        isOptimal: false,
        critiqueZh: '舍弃全部真实时间戳会大幅拉高 η-Shrinkage 并系统偏倚吸收相参数估计。',
      },
    ],
    regulatoryImpactZh: 'NONMEM 严格要求同一 ID 内 TIME 单调非递减；出现 12h 整数倍偏移且对应名义时间缺口时应优先排查 AM/PM 录入错误。',
    pmxRuleTakeawayZh: '在数据组装脚本中内建规则：自动预警 |Actual Time − Nominal Time| > 4 h 且呈 ±12 h / ±24 h 整数倍的记录！',
  },
  {
    id: 'LAB_D6_CMT_MISASSIGN',
    code: 'QC-06',
    titleZh: 'IV 桥接剂型误编入 CMT=1 口服吸收室（绝对生物利用度 F1 畸变）',
    titleEn: 'IV Dose Misassigned to Oral Depot CMT=1 in Bridging Dataset',
    difficulty: 'Principal',
    scenarioZh:
      '绝对生物利用度（IV vs Oral）交叉研究中，受试者 ID=611 接受 50 mg IV 推注，但 NM-TRAN 组装脚本将所有给药行一律硬编码为 CMT=1（口服胃肠吸收室），导致 IV 给药也被强行乘上了口服生物利用度 F1=0.35 并经历 Ka 吸收延迟，使该受试者预测浓度仅为实测值的 1/3！请定位给药行并修正。',
    dose_mg: 50,
    route: 'IV',
    expectedClOverF_Lhr: 8.5,
    expectedTHalf_hr: 6.4,
    rows: [
      { rowId: 1, id: 611, time_hr: 0, amt_mg: 50, dv_ngMl: 0, evid: 1, mdv: 1, cmt: 1, addl: 0, ii_hr: 0, blq: 0, site: 'Site-01', unitLabel: 'mg', note: 'IV bolus coded CMT=1!', isCorrupted: true, fixedValues: { cmt: 2 } },
      { rowId: 2, id: 611, time_hr: 0.25, amt_mg: 0, dv_ngMl: 635, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-01', unitLabel: 'ng/mL' },
      { rowId: 3, id: 611, time_hr: 1.0, amt_mg: 0, dv_ngMl: 585, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-01', unitLabel: 'ng/mL' },
      { rowId: 4, id: 611, time_hr: 3.0, amt_mg: 0, dv_ngMl: 472, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-01', unitLabel: 'ng/mL' },
      { rowId: 5, id: 611, time_hr: 6.0, amt_mg: 0, dv_ngMl: 341, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-01', unitLabel: 'ng/mL' },
      { rowId: 6, id: 611, time_hr: 12.0, amt_mg: 0, dv_ngMl: 178, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-01', unitLabel: 'ng/mL' },
      { rowId: 7, id: 611, time_hr: 24.0, amt_mg: 0, dv_ngMl: 48, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-01', unitLabel: 'ng/mL' },
    ],
    fixOptions: [
      {
        id: 'MAP_IV_TO_CMT2',
        labelZh: '依据 EXROUTE="INTRAVENOUS" 将 IV 给药行映射至中央室 CMT=2（绕过 F1/Ka），仅口服给药走 CMT=1',
        descZh: '联合建模中 IV 与 PO 精确区分入室编号，方可无偏解耦绝对生物利用度 F1 与真实系统清除率 CL。',
        isOptimal: true,
        critiqueZh: '精准无误！在 ADVAN2/ADVAN4 联合 IV+PO 建模中，CMT=1 是吸收室（受 F1/Ka 调控），CMT=2 是中央室（F2=1）。',
      },
      {
        id: 'SET_F1_EQUAL_1',
        labelZh: '保留 CMT=1，在 $PK 中把全部受试者的 F1 固定为 1.0',
        descZh: '强制取消 F1 缩放让 IV 拟合提升。',
        isOptimal: false,
        critiqueZh: '依然会强迫 IV 给药经历不存在的 Ka 吸收延迟（0.25h 实测峰浓会被严重低估），同时破坏 PO 组绝对生物利用度估计。',
      },
      {
        id: 'SPLIT_SEPARATE_MODELS',
        labelZh: '不修正 CMT，直接把 IV 数据扔掉只建口服 CL/F 模型',
        descZh: '避开多途径 CMT 映射复杂性。',
        isOptimal: false,
        critiqueZh: '丢弃宝贵的 IV 桥接数据会彻底丧失拆分 CL 与 F 的唯一机会，直接损害 PBPK/绝对生物利用度审评论证。',
      },
    ],
    regulatoryImpactZh: '联合 IV+PO / SC 桥接模型（如 rHuPH20 或绝对生物利用度）若 CMT 映射错误，会直接导致 CTD 2.7.2 核心 F 与 CL 参数失真。',
    pmxRuleTakeawayZh: '多给药途径数据集构建完毕后，务必交叉制表检查 `table(EXROUTE, EVID, CMT)` 确保 IV=2、PO/SC=1 零错配！',
  },
];

// ============================================================================
// Module 2: NONMEM .lst / Control Stream Troubleshooting Clinic (6 Cases)
// ============================================================================

export interface NonmemClinicOption {
  id: string;
  labelZh: string;
  codeFixSnippet: string;
  isOptimal: boolean;
  resultingOfv: number;
  resultingKappa: number;
  covStepStatus: 'SUCCESSFUL' | 'FAILED_SINGULAR' | 'TERMINATED';
  critiqueZh: string;
}

export interface NonmemClinicCase {
  id: string;
  code: string;
  titleZh: string;
  titleEn: string;
  difficulty: 'Intermediate' | 'Advanced' | 'Principal';
  controlStreamExcerpt: string;
  lstDiagnosticOutput: string;
  baselineOfv: number;
  baselineKappa: number;
  promptZh: string;
  options: NonmemClinicOption[];
  takeawayZh: string;
}

export const NONMEM_CLINIC_CASES: NonmemClinicCase[] = [
  {
    id: 'NM_01_ZERO_GRADIENT_ALAG',
    code: 'LST-01',
    titleZh: 'ERROR=134 舍入终止 + 稀疏 Phase 2 数据中 ALAG1 零梯度（Zero Gradient）',
    titleEn: 'MINIMIZATION TERMINATED (ERROR=134) & Zero Gradient on Unidentifiable ALAG1',
    difficulty: 'Intermediate',
    baselineOfv: 1842.6,
    baselineKappa: 3920,
    controlStreamExcerpt: `$SUBROUTINE ADVAN4 TRANS4
$PK
  TVCL  = THETA(1)
  TVV2  = THETA(2)
  TVKA  = THETA(3)
  ALAG1 = THETA(4)  ; Sparse Phase 2: earliest sample is 2 hr post-dose!
  CL    = TVCL * EXP(ETA(1))
  V2    = TVV2 * EXP(ETA(2))
  KA    = TVKA * EXP(ETA(3))
$THETA
  (0, 12.5)  ; CL
  (0, 85.0)  ; V2
  (0, 1.4)   ; KA
  (0, 0.35)  ; ALAG1
$EST METHOD=1 INTERACTION MAXEVAL=9999 PRINT=5`,
    lstDiagnosticOutput: `0MINIMIZATION TERMINATED
 DUE TO ROUNDING ERRORS (ERROR=134)
 NO. OF FUNCTION EVALUATIONS USED:  612
 NO. OF SIG. DIGITS UNREPORTABLE

 ITERATION NO.:  35    OBJECTIVE VALUE:  1842.614
 PARAMETER:  1.12E-01  9.84E-02  2.41E-01  1.00E-01
 GRADIENT:   4.12E-02 -1.89E-02  3.05E-01  0.00E+00  <-- ZERO GRADIENT ON THETA(4)!
0COVARIANCE STEP ABORTED`,
    promptZh:
      '该模型仅纳入 Phase 2 稀疏采样（最早采血点为给药后 2 h），结果报 ERROR=134 且 THETA(4) 梯度全程为 0.00E+00。下一步最科学的排障修复是？',
    options: [
      {
        id: 'FIX_ALAG_OR_PRIOR',
        labelZh: '移除不可辨识的自由参数 ALAG1（或按 Phase 1 密集采样结果将其 FIX / 加 $PRIOR），重跑 FOCE-I',
        codeFixSnippet: `$PK
  TVCL  = THETA(1)
  TVV2  = THETA(2)
  TVKA  = THETA(3)
  ALAG1 = 0.25 FIX ; Informed by Phase 1 rich absorption data (or drop ALAG1)
  CL    = TVCL * EXP(ETA(1))
  V2    = TVV2 * EXP(ETA(2))
  KA    = TVKA * EXP(ETA(3))`,
        isOptimal: true,
        resultingOfv: 1842.9,
        resultingKappa: 46,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '精准定位！2 h 之前零样本使得 0.35 h 滞后时间完全无信息支持（零梯度），移除或用 Phase 1 先验固定后收敛干净、条件数 κ 从 3920 骤降至 46 且 $COV 顺利通过！',
      },
      {
        id: 'FORCE_SIGL_ONLY',
        labelZh: '保留全部参数不动，仅调高 SIGDIGITS=6 和 MAXEVAL=99999 硬算',
        codeFixSnippet: `$EST METHOD=1 INTERACTION SIGDIGITS=6 MAXEVAL=99999`,
        isOptimal: false,
        resultingOfv: 1842.6,
        resultingKappa: 3920,
        covStepStatus: 'TERMINATED',
        critiqueZh: '提高数值精度无法凭空创造 0–2 h 的吸收期数据信息，零梯度参数仍会导致 Hess 矩阵奇异与 $COV 失败。',
      },
      {
        id: 'SWITCH_FO_METHOD',
        labelZh: '退回旧版一阶近似 METHOD=0 (FO) 以换取表面收敛',
        codeFixSnippet: `$EST METHOD=0 MAXEVAL=9999`,
        isOptimal: false,
        resultingOfv: 1915.2,
        resultingKappa: 1850,
        covStepStatus: 'FAILED_SINGULAR',
        critiqueZh: '退回 FO 方法不仅引入严重一阶线性化偏差，也未解决根本的参数不可辨识问题。',
      },
    ],
    takeawayZh: '看到 GRADIENT = 0.00E+00 时，第一时间对照采血时间设计检查该参数在当前数据集是否结构可辨识！',
  },
  {
    id: 'NM_02_COLLINEAR_KAPPA',
    code: 'LST-02',
    titleZh: '$COV R-Matrix 奇异 + 条件数 κ = 4,820（体重/BSA/瘦体重共线性过参数化）',
    titleEn: 'R-Matrix Singular & Condition Number κ=4,820 From Collinear Covariates',
    difficulty: 'Intermediate',
    baselineOfv: 2410.4,
    baselineKappa: 4820,
    controlStreamExcerpt: `$PK
  ; Simultaneously estimating WT, BSA, AND LBW exponents on CL!
  CL_WT  = (WT/70)**THETA(4)
  CL_BSA = (BSA/1.73)**THETA(5)
  CL_LBW = (LBW/55)**THETA(6)
  TVCL   = THETA(1) * CL_WT * CL_BSA * CL_LBW`,
    lstDiagnosticOutput: `0MINIMIZATION SUCCESSFUL
0R MATRIX ALGORITHMICALLY SINGULAR
0COVARIANCE STEP UNSUCCESSFUL
 EIGENVALUES OF COR MATRIX OF ESTIMATE:
   1.42E-03  2.18E-01  8.95E-01  1.45E+00  2.61E+00  6.85E+00
 CONDITION NUMBER (MAX/MIN) = 4823.9   <-- SEVERE ILL-CONDITIONING (>1000)!
 CORR(THETA4, THETA5) = -0.986  |  CORR(THETA4, THETA6) = -0.971`,
    promptZh:
      '尽管最小化显示成功，但特征值比（条件数 κ）高达 4,824 且 THETA(4)/THETA(5)/THETA(6) 相关系数接近 -0.99。应如何重构？',
    options: [
      {
        id: 'KEEP_SINGLE_ALLOMETRY',
        labelZh: '删除高度共线的 BSA 与 LBW 冗余指数，保留单一标准体重异速缩放 (WT/70)**0.75（或单一估测指数）',
        codeFixSnippet: `$PK
  ; Standard parsimonious body-size scaling (single biologically grounded descriptor)
  TVCL = THETA(1) * (WT/70)**0.75
  TVV  = THETA(2) * (WT/70)**1.00`,
        isOptimal: true,
        resultingOfv: 2411.1,
        resultingKappa: 34,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '满分修复！WT、BSA 与 LBW 高度共线（r>0.95），去掉冗余项后 OFV 几乎零变化（+0.7），条件数 κ 从 4,824 暴降至 34，$COV 成功输出可靠 RSE！',
      },
      {
        id: 'ADD_MATRIX_S',
        labelZh: '保留全部三个共线协变量，仅把 $COV 改成 MATRIX=S 强行绕过 R 矩阵报错',
        codeFixSnippet: `$COV MATRIX=S UNCONDITIONAL`,
        isOptimal: false,
        resultingOfv: 2410.4,
        resultingKappa: 4820,
        covStepStatus: 'FAILED_SINGULAR',
        critiqueZh: 'MATRIX=S 只是掩耳盗铃，共线参数的 RSE 仍超过 300% 且外推预测完全不可信，FDA OCP 审评必退回。',
      },
      {
        id: 'DROP_ALL_BODY_SIZE',
        labelZh: '把体重、BSA、LBW 全部删光，彻底不做任何体型缩放',
        codeFixSnippet: `$PK
  TVCL = THETA(1)
  TVV  = THETA(2)`,
        isOptimal: false,
        resultingOfv: 2468.9,
        resultingKappa: 22,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '矫枉过正：删除唯一有效的体型缩放使 OFV 恶化 +58.5，丢掉了真实存在的体重清除率关系。',
      },
    ],
    takeawayZh: '条件数 κ > 1,000 且参数相关性 |r| > 0.95 几乎总是过参数化或协变量共线性所致——先查相关矩阵再减枝！',
  },
  {
    id: 'NM_03_OMEGA_BOUNDARY_SHRINKAGE',
    code: 'LST-03',
    titleZh: 'OMEGA(V2) 撞 0 边界 + η-Shrinkage 68%（过度设置随机效应）',
    titleEn: 'OMEGA Boundary Collapse & 68% η-Shrinkage on Peripheral Volume',
    difficulty: 'Advanced',
    baselineOfv: 3108.2,
    baselineKappa: 1480,
    controlStreamExcerpt: `$PK
  CL = THETA(1) * EXP(ETA(1))
  V1 = THETA(2) * EXP(ETA(2))
  Q  = THETA(3) * EXP(ETA(3))
  V2 = THETA(4) * EXP(ETA(4))
$OMEGA
  0.09  ; IIV_CL
  0.09  ; IIV_V1
  0.09  ; IIV_Q
  0.09  ; IIV_V2`,
    lstDiagnosticOutput: `0MINIMIZATION SUCCESSFUL
 HOWEVER, PROBLEMS OCCURRED WITH THE MINIMIZATION.
 PARAMETER ESTIMATE IS NEAR ITS BOUNDARY
 FINAL ESTIMATE:
   OMEGA(1,1) = 0.084 (CV 29.6%)   ETASHRINK(%) = 11.2%
   OMEGA(2,2) = 0.062 (CV 25.3%)   ETASHRINK(%) = 18.5%
   OMEGA(3,3) = 1.00E-06  <-- BOUNDARY HIT!  ETASHRINK(%) = 74.1%
   OMEGA(4,4) = 2.40E-05  <-- BOUNDARY HIT!  ETASHRINK(%) = 68.3%`,
    promptZh:
      '稀疏采样下强制在 Q 和 V2 上估计个体间变异导致 OMEGA 坍塌至 1E-6、η-Shrinkage 高达 68–74% 并触发边界警告。最优处置为？',
    options: [
      {
        id: 'PRUNE_UNSUPPORTED_IIV',
        labelZh: '移除数据不支持的 Q 与 V2 随机效应（仅保留 CL 与 V1 的 IIV，并评估 $OMEGA BLOCK(2) 相关性）',
        codeFixSnippet: `$PK
  CL = THETA(1) * EXP(ETA(1))
  V1 = THETA(2) * EXP(ETA(2))
  Q  = THETA(3)
  V2 = THETA(4)
$OMEGA BLOCK(2)
  0.09       ; IIV_CL
  0.04 0.07  ; COV(CL,V1), IIV_V1`,
        isOptimal: true,
        resultingOfv: 3108.5,
        resultingKappa: 42,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '标准精简建模原则！去除无信息支撑的 IIV_Q/IIV_V2 几乎零损失 OFV（+0.3），瞬间消除边界告警、大幅降低 κ 并确保 EBE 诊断无偏！',
      },
      {
        id: 'FIX_OMEGA_AT_0_09',
        labelZh: '强行把 OMEGA(3,3) 和 OMEGA(4,4) 设为 0.09 FIX 防止撞边界',
        codeFixSnippet: `$OMEGA 0.09 0.09 0.09 FIX 0.09 FIX`,
        isOptimal: false,
        resultingOfv: 3129.4,
        resultingKappa: 210,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '凭空强行固定 30% IIV 会人为放大 VPC 仿真区间并恶化 OFV (+21.2)，缺乏科学依据。',
      },
      {
        id: 'KEEP_BOUNDARY_MODEL',
        labelZh: '忽略边界警告，直接用 ETA(3)/ETA(4) 绘制协变量散点图筛选 Q/V2 协变量',
        codeFixSnippet: `; No change - plot ETA(3) vs CRCL`,
        isOptimal: false,
        resultingOfv: 3108.2,
        resultingKappa: 1480,
        covStepStatus: 'FAILED_SINGULAR',
        critiqueZh: 'Savic & Karlsson (2009) 已证明 η-Shrinkage >30% 时 EBE 散点图严重向 0 坍缩，据此筛协变量会产生大量假阴性或假关联！',
      },
    ],
    takeawayZh: '稀疏数据上切忌给每个房室参数都挂 ETA；遵循 Savic & Karlsson 原则，当 η-Shrinkage >30% 时警惕 EBE 诊断失真并精简随机效应结构。',
  },
  {
    id: 'NM_04_BLQ_M3_LAPLACIAN',
    code: 'LST-04',
    titleZh: '高比例终末相 BLQ (28%) 导致 VPC 尾部系统性高估 → Beal M3 切换',
    titleEn: '28% Terminal BLQ Misspecification Fixed via Beal M3 Likelihood',
    difficulty: 'Principal',
    baselineOfv: 1495.0,
    baselineKappa: 68,
    controlStreamExcerpt: `$DATA pk_data.csv IGNORE=@ IGNORE=(BLQ.EQ.1) ; M1 Drop!
$ERROR
  IPRED = F
  Y = IPRED * (1 + EPS(1)) + EPS(2)
$EST METHOD=1 INTERACTION MAXEVAL=9999`,
    lstDiagnosticOutput: `DIAGNOSTIC SUMMARY (28.4% TERMINAL SAMPLES BLQ < 2 ng/mL):
  VPC 48-72h OBS MEDIAN : 3.8 ng/mL  |  PRED MEDIAN : 6.4 ng/mL (+68% OVERPREDICTION!)
  OBSERVED BLQ% AT 72h  : 64%        |  SIMULATED BLQ% : 21%  <-- SEVERE TAIL MISSPECIFICATION!
  ESTIMATED TERMINAL t1/2 = 24.8 hr (TRUE HIGH-DOSE NCA t1/2 = 17.5 hr)`,
    promptZh:
      '该口服药低剂量队列有 28.4% 终末相 BLQ，采用 M1 丢弃法后 72h 预测中位浓度系统性高估 +68% 且半衰期偏长 42%。如何改造 NONMEM 控制流？',
    options: [
      {
        id: 'IMPLEMENT_BEAL_M3',
        labelZh: '保留 BLQ=1 数据行，在 $ERROR 用 F_FLAG=1 + PHI((LLOQ-IPRED)/SD) 实现 Beal M3 似然并启用 LAPLACIAN / SAEM',
        codeFixSnippet: `$DATA pk_data.csv IGNORE=@ ; Keep BLQ=1 rows!
$ERROR
  IPRED = F
  SD    = SQRT((IPRED*SIGMA(1,1))**2 + SIGMA(2,2))
  IF (BLQ.EQ.0) THEN
    F_FLAG = 0
    Y = IPRED + SD * EPS(1)
  ELSE
    F_FLAG = 1
    Y = PHI((LLOQ - IPRED) / SD)
  ENDIF
$EST METHOD=COND LAPLACIAN INTERACTION MAXEVAL=9999`,
        isOptimal: true,
        resultingOfv: 1441.2,
        resultingKappa: 54,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '工业界金标准！Beal M3 将删失概率纳入似然函数，72h 模拟 BLQ 比例精确吻合实测 64%，终末半衰期回归无偏真值 17.6 h！',
      },
      {
        id: 'M5_LLOQ_OVER_2',
        labelZh: '改用 M5 法把全部 28% BLQ 替换为 LLOQ/2 = 1.0 ng/mL 继续跑 FOCE-I',
        codeFixSnippet: `; Replace all BLQ=1 DV with 1.0 ng/mL, MDV=0`,
        isOptimal: false,
        resultingOfv: 1522.4,
        resultingKappa: 135,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '在 >15% 高比例删失下，全部固定填 LLOQ/2 会制造人为低位平台，仍显著扭曲半衰期与残差分布。',
      },
      {
        id: 'DROP_LOW_DOSE_COHORT',
        labelZh: '直接剔除整个低剂量队列，只用高剂量组拟合 PopPK',
        codeFixSnippet: `$DATA pk_data.csv IGNORE=@ IGNORE=(DOSE.LT.100)`,
        isOptimal: false,
        resultingOfv: 980.0,
        resultingKappa: 89,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '直接删除低剂量组会破坏剂量比例性与非线性 TMDD/饱和评估，且无法支持儿科或减量患者外推！',
      },
    ],
    takeawayZh: 'Beal (2001) M3 方法只需 8 行 $ERROR 代码 + LAPLACIAN/SAEM，即可根治高 BLQ 比例下的尾相 VPC 失配与半衰期高估。',
  },
  {
    id: 'NM_05_STIFF_TMDD_ADVAN13',
    code: 'LST-05',
    titleZh: 'ADVAN13 刚性 TMDD ODE 积分崩溃（DLSODA / TOL=3 步长溢出）',
    titleEn: 'ADVAN13 Stiff TMDD ODE Integration Failure (TOL=3 Overflow)',
    difficulty: 'Principal',
    baselineOfv: 4920.0,
    baselineKappa: 9999,
    controlStreamExcerpt: `$SUBROUTINE ADVAN13 TOL=3
$DES
  ; Full TMDD with ultra-fast kon/koff (10^3 scale difference vs kint/kel!)
  DADT(1) = -KEL*A(1) - KON*A(1)*A(3)/V1 + KOFF*A(4) - K12*A(1) + K21*A(2)
  DADT(2) =  K12*A(1) - K21*A(2)
  DADT(3) =  KSYN - KDEG*A(3) - KON*A(1)*A(3)/V1 + KOFF*A(4)
  DADT(4) =  KON*A(1)*A(3)/V1 - (KOFF + KINT)*A(4)`,
    lstDiagnosticOutput: `0PRED EXIT CODE = 1
0INDIVIDUAL NO.    14   ID= 1.01400000E+03
0NUMERICAL DIFFICULTIES WITH INTEGRATION ROUTINE.
 MAXIMUM NO. OF EVALUATIONS OF DIFFERENTIAL EQUATIONS, 1000000, EXCEEDED.
 DLSODA: AT T = 0.0412, STEP SIZE H TOO SMALL FOR MACHINE PRECISION`,
    promptZh:
      '全机理 TMDD 模型因结合/解离速率（kon/koff）比消除速率快 4 个数量级引发刚性 ODE 崩溃。最稳健的工业界解法是？',
    options: [
      {
        id: 'QSS_APPROX_AND_TOL9',
        labelZh: '重构为准稳态近似（Gibiansky QSS / Wagner 近似，以 KSS 替代快平衡 kon/koff）并设 ADVAN13 TOL=9, ATOL=9',
        codeFixSnippet: `$SUBROUTINE ADVAN13 TOL=9 ATOL=9
$DES
  CTOT = A(1)/V1
  RTOT = A(3)
  CFREE = 0.5*((CTOT - RTOT - KSS) + SQRT((CTOT - RTOT - KSS)**2 + 4*KSS*CTOT))
  DADT(1) = -KEL*CFREE*V1 - KINT*RTOT*CFREE*V1/(KSS + CFREE) - K12*CFREE*V1 + K21*A(2)
  DADT(2) =  K12*CFREE*V1 - K21*A(2)
  DADT(3) =  KSYN - KDEG*RTOT - (KINT - KDEG)*RTOT*CFREE/(KSS + CFREE)`,
        isOptimal: true,
        resultingOfv: 2184.3,
        resultingKappa: 62,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: 'Principal 级经典操作！QSS 近似消除了毫秒级快结合刚性（计算提速 >20×），且无总/游离靶点高频采血时本身就只能辨识 KSS 而非独立 kon/koff！',
      },
      {
        id: 'SWITCH_ADVAN6_TOL3',
        labelZh: '保持全 TMDD 方程不变，从 ADVAN13 改为非刚性求解器 ADVAN6 TOL=3',
        codeFixSnippet: `$SUBROUTINE ADVAN6 TOL=3`,
        isOptimal: false,
        resultingOfv: 4920.0,
        resultingKappa: 9999,
        covStepStatus: 'TERMINATED',
        critiqueZh: 'ADVAN6 是非刚性求解器，遇到刚性 TMDD 方程反而比 ADVAN13 更快崩溃！',
      },
      {
        id: 'LINEARIZE_DROP_TMDD',
        labelZh: '彻底删掉 TMDD 非线性项，直接退回线性二房室模型 ADVAN4',
        codeFixSnippet: `$SUBROUTINE ADVAN4 TRANS4`,
        isOptimal: false,
        resultingOfv: 2690.5,
        resultingKappa: 31,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '虽能跑通，但低剂量组抗原沉没谷浓会被严重高估（OFV 暴涨 +506），丧失 FIH 与低剂量外推能力。',
      },
    ],
    takeawayZh: '临床稀疏 PK 数据极少能同时辨识 kon 与 koff；采用 Gibiansky QSS 近似 + TOL=9/ATOL=9 兼顾数值稳定性、速度与生理精度。',
  },
  {
    id: 'NM_06_LOG_TRANSFORM_ZERO_F',
    code: 'LST-06',
    titleZh: '对数变换两侧模型（LTBS）在 F=0 处触发 LOG(0) 崩溃',
    titleEn: 'Transform-Both-Sides (LTBS) Crash at F=0 (PRED EXIT CODE 1)',
    difficulty: 'Intermediate',
    baselineOfv: 0,
    baselineKappa: 9999,
    controlStreamExcerpt: `$ERROR
  ; Log-Transform Both Sides (DV already log-transformed in dataset)
  IPRED = LOG(F)
  Y     = IPRED + EPS(1)
$SIGMA 0.04`,
    lstDiagnosticOutput: `0PRED EXIT CODE = 1
0INDIVIDUAL NO.     1   ID= 1.00100000E+03
0MESSAGE ISSUED FROM ESTIMATION STEP:
 AT INITIAL OBJ. EVALUATION: NUMERICAL ERROR IN $ERROR
 FLOATING POINT EXCEPTION: LOG(0.00000000) AT TIME = 0.000`,
    promptZh:
      '采用对数变换两侧建模（LTBS）拟合高动态范围 PK 数据时，刚启动就在 ID=1001 TIME=0 处报 LOG(0) 浮点崩溃。最佳防御写法是？',
    options: [
      {
        id: 'GUARD_FLAG_POSITIVE_F',
        labelZh: '在 $ERROR 中加入正值保护（DEL=0; IF(F.EQ.0) DEL=1; IPRED=LOG(F+DEL)），并对给药行确保 MDV=1',
        codeFixSnippet: `$ERROR
  DEL = 0
  IF (F.LE.1E-12) DEL = 1
  IPRED = LOG(F + DEL)
  W     = THETA(5) ; Additive on log-scale ≈ proportional CV
  Y     = IPRED + W * EPS(1)`,
        isOptimal: true,
        resultingOfv: -412.6,
        resultingKappa: 29,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '最经典、最稳健的 NONMEM LTBS 惯用写法！给药瞬间 F=0 时通过 DEL=1（且该行 MDV=1 不入似然）彻底杜绝 LOG(0) 浮点异常！',
      },
      {
        id: 'ADD_CONSTANT_10_TO_F',
        labelZh: '把 IPRED 改为 LOG(F + 10) 全局平移所有预测值',
        codeFixSnippet: `$ERROR
  IPRED = LOG(F + 10)
  Y     = IPRED + EPS(1)`,
        isOptimal: false,
        resultingOfv: -120.4,
        resultingKappa: 410,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '全局加常数 10 会严重扭曲低浓度尾相（<50 ng/mL）的对数预测与残差，破坏终末消除估测！',
      },
      {
        id: 'REMOVE_TIME_ZERO_DOSE',
        labelZh: '从 CSV 中删掉 TIME=0 的给药行以防 F=0',
        codeFixSnippet: `; Delete EVID=1 rows at TIME=0`,
        isOptimal: false,
        resultingOfv: 0,
        resultingKappa: 9999,
        covStepStatus: 'TERMINATED',
        critiqueZh: '删掉给药行整个模型就没有药物进入房室，所有时间点 F 永远为 0！',
      },
    ],
    takeawayZh: '在 NONMEM $ERROR 中对 F 取对数或作分母（如 1/F）时，永远记得给 F=0（给药瞬间/滞后期内）写安全保护哨兵变量！',
  },
];
