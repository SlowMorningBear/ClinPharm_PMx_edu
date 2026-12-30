// ============================================================================
// PMx Hands-On Dirty-Data QC (NM-TRAN) & NONMEM .lst Troubleshooting Engine
// Educational observation summaries. The fixed log vignettes do not run NONMEM.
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
  nominalTime_hr?: number;
  // Hidden answer key. It grades flags, but never selects the learner's action.
  isCorrupted?: boolean;
}

export interface NcaMetrics {
  cmax_ngMl: number | null;
  tmax_hr: number | null;
  aucFirstLast_ngHrMl: number | null;
  firstTime_hr: number | null;
  lastTime_hr: number | null;
  tHalf_hr: number | null;
  clOverF_Lhr: number | null;
  nObsUsed: number;
  noteZh: string;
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
  interval_hr?: number;
  expectedClOverF_Lhr: number;
  expectedTHalf_hr: number;
  rows: NmTranRow[];
  fixOptions: DirtyDataFixOption[];
  regulatoryImpactZh: string;
  pmxRuleTakeawayZh: string;
}

export function computeRowNca(rows: NmTranRow[], dose_mg: number, interval_hr?: number): NcaMetrics {
  // One subject per exercise. Doses are events, not concentration measurements.
  const obs = rows.filter((r) => r.evid === 0 && r.mdv === 0)
    .sort((a, b) => a.time_hr - b.time_hr);
  const unavailable = (noteZh: string): NcaMetrics => ({
    cmax_ngMl: null, tmax_hr: null, aucFirstLast_ngHrMl: null, firstTime_hr: null, lastTime_hr: null,
    tHalf_hr: null, clOverF_Lhr: null, nObsUsed: 0, noteZh,
  });
  if (!obs.length) return unavailable('没有可用观测，NCA 不可估。');
  if (obs.some(r => !Number.isFinite(r.dv_ngMl) || !Number.isFinite(r.time_hr) || r.dv_ngMl < 0 || r.time_hr < 0)) {
    return unavailable('出现负浓度、负观测时间或非有限值，请先核对记录。NCA 不可估。');
  }
  const first = obs[0];
  const last = obs[obs.length - 1];
  const peak = obs.reduce((a, b) => a.dv_ngMl >= b.dv_ngMl ? a : b);
  const notes: string[] = [];
  if (obs.some(r => r.unitLabel !== 'ng/mL')) notes.push('单位混用。仅演示把原始 DV 全当成 ng/mL 时的失真。');
  if (obs.some(r => r.blq)) notes.push('含 BLQ 行，按当前 DV 做敏感性演示。');

  // Linear-up/log-down over the observed window only, without inventing C(0).
  let auc = 0;
  for (let i = 1; i < obs.length; i++) {
    const dt = obs[i].time_hr - obs[i - 1].time_hr;
    if (dt === 0) return unavailable('同一时刻有多个观测，需先核对重复记录。NCA 不可估。');
    const c1 = obs[i - 1].dv_ngMl;
    const c2 = obs[i].dv_ngMl;
    auc += c2 < c1 && c2 > 0
      ? dt * (c1 - c2) / Math.log1p((c1 - c2) / c2)
      : dt * (c1 + c2) / 2;
  }
  if (obs.length < 2) notes.push('不足两个观测时间，面积不可估。');

  const tail = obs.filter(r => r.time_hr > peak.time_hr && r.dv_ngMl > 0).slice(-3);
  let lambda: number | null = null;
  if (tail.length === 3) {
    const meanTime = tail.reduce((sum, r) => sum + r.time_hr, 0) / 3;
    const meanLog = tail.reduce((sum, r) => sum + Math.log(r.dv_ngMl), 0) / 3;
    const xy = tail.reduce((sum, r) => sum + (r.time_hr - meanTime) * (Math.log(r.dv_ngMl) - meanLog), 0);
    const xx = tail.reduce((sum, r) => sum + (r.time_hr - meanTime) ** 2, 0);
    const slope = xy / xx;
    if (Number.isFinite(slope) && slope < 0 && tail.some(r => r.dv_ngMl !== tail[0].dv_ngMl)) {
      lambda = -slope;
    } else notes.push('末端对数斜率没有有效负值，半衰期不可估。');
  } else notes.push('峰后正浓度观测不足 3 个，半衰期不可估。');

  // A repeated-dose interval needs both boundaries. Never apply a single-dose
  // infinity extrapolation to an interval that contains residual exposure.
  let areaForClearance: number | null = null;
  if (interval_hr !== undefined) {
    // At steady state the measured full interval does not need tail extrapolation.
    if (interval_hr > 0 && first.time_hr === 0 && last.time_hr === interval_hr && auc > 0) areaForClearance = auc;
    else notes.push('未覆盖完整给药间隔或面积为零，清除率不可估。');
  } else if (lambda === null) {
    notes.push('缺少有效的末端斜率，单次给药清除率不可估。');
  } else if (last.dv_ngMl > 0) {
    areaForClearance = auc + last.dv_ngMl / lambda;
  } else notes.push('末次 DV 不为正，不作尾部外推，清除率不可估。');

  const clearance = areaForClearance && areaForClearance > 0 ? dose_mg * 1000 / areaForClearance : null;
  return {
    cmax_ngMl: peak.dv_ngMl,
    tmax_hr: peak.time_hr,
    aucFirstLast_ngHrMl: obs.length > 1 ? Number(auc.toFixed(1)) : null,
    firstTime_hr: first.time_hr,
    lastTime_hr: last.time_hr,
    tHalf_hr: lambda === null ? null : Number((Math.LN2 / lambda).toFixed(1)),
    clOverF_Lhr: clearance !== null && Number.isFinite(clearance) && clearance > 0 ? Number(clearance.toFixed(2)) : null,
    nObsUsed: obs.length,
    noteZh: notes.join(''),
  };
}

export interface ClinicDisposition {
  rows: NmTranRow[];
  changes: string[];
  explanationZh: string;
}

const trackedFields = {
  time_hr: 'TIME', dv_ngMl: 'DV', mdv: 'MDV', unitLabel: 'UNIT', cmt: 'CMT',
} as const;

function describeChanges(before: NmTranRow[], after: NmTranRow[]) {
  const changes: string[] = [];
  for (const row of before) {
    const next = after.find(r => r.rowId === row.rowId);
    if (!next) {
      changes.push(`行 ${row.rowId} · 排除${row.evid ? '事件' : '观测'}（${row.time_hr} h）`);
      continue;
    }
    const fields = (Object.keys(trackedFields) as Array<keyof typeof trackedFields>)
      .filter(key => next[key] !== row[key])
      .map(key => `${trackedFields[key]} ${row[key]} → ${next[key]}`);
    if (fields.length) changes.push(`行 ${row.rowId} · ${fields.join('，')}`);
  }
  const added = after.filter(r => !before.some(b => b.rowId === r.rowId));
  if (added.length) changes.push(`补入 ${added.length} 条历史给药事件（EVID=1，MDV=1），详见时间轴。`);
  return changes;
}

// Each action has its own scope. Dataset-wide exclusions and nominal-time
// substitution intentionally affect more than the rows the learner flagged.
export function applyClinicDisposition(lab: DirtyDataLabCase, flaggedRowIds: number[], fixId: string): ClinicDisposition {
  const flags = new Set(flaggedRowIds);
  const selected = (r: NmTranRow) => flags.has(r.rowId);
  const obs = (r: NmTranRow) => selected(r) && r.evid === 0;
  let rows = lab.rows.map(r => ({ ...r }));
  let reason: string;
  if (!rows.some(selected) || !lab.fixOptions.some(o => o.id === fixId)) {
    return { rows, changes: [], explanationZh: '未选择有效记录和本题处置，原始行保持不变。' };
  }

  switch (fixId) {
    case 'RECONCILE_UNIT_QUERY':
      for (const r of rows.filter(obs)) {
        if (r.unitLabel === 'µg/mL') {
          r.dv_ngMl *= 1000;
          r.unitLabel = 'ng/mL';
        }
      }
      reason = '仅换算勾选且原单位为 µg/mL 的观测，已统一的行保留。';
      break;
    case 'DROP_SUBJECT_OUTLIER':
    case 'SPLIT_SEPARATE_MODELS':
      rows = [];
      reason = fixId === 'DROP_SUBJECT_OUTLIER'
        ? '整例排除后，题内唯一受试者的事件和观测均不再可用。'
        : '题内只有 IV 记录。排除 IV 组后，不能从空表估计口服参数。';
      break;
    case 'ADD_SITE_COVARIATE':
    case 'FIT_THREE_COMPARTMENT':
    case 'MODEL_ENTEROHEPATIC':
    case 'SET_F1_EQUAL_1':
      reason = '所选方案只改变模型假设。这里不执行拟合，未改动事件或观测，NCA 保持不变。';
      break;
    case 'KEEP_DV_ZERO':
      reason = '保留原始零值和 MDV=0，零值参与面积计算，但不能取对数。NCA 保持不变。';
      break;
    case 'FLAG_MDV1_OR_M3':
    case 'IMPUTE_LLOQ_FULL':
      for (const r of rows.filter(obs)) {
        if (!r.blq) continue;
        if (fixId === 'FLAG_MDV1_OR_M3') r.mdv = 1;
        else r.dv_ngMl = 5;
      }
      reason = fixId === 'FLAG_MDV1_OR_M3'
        ? '勾选的 BLQ 行设为 MDV=1，保留原始记录，排除出观测汇总。此处没有运行 M3。'
        : '勾选的 BLQ 行保留来源标志，按 LLOQ 满值填入 DV。连续相同值会形成平台。';
      break;
    case 'DELETE_PREDOSE_ONLY':
      rows = rows.filter(r => r.evid === 1 || r.time_hr !== 0);
      reason = '仅排除本期给药前观测，记录不再覆盖完整 24 h 周期，历史剂量仍缺失。';
      break;
    case 'SUBTRACT_310_BASELINE':
      for (const r of rows) if (r.evid === 0) r.dv_ngMl -= 310;
      reason = '所有观测统一扣减 310，末点变成负值。保留异常供检查，不截成零。';
      break;
    case 'RECONSTRUCT_EX_ADDL': {
      const dose = rows.find(r => selected(r) && r.evid === 1 && r.time_hr === 0);
      if (dose) {
        const maxId = Math.max(...rows.map(r => r.rowId));
        const history = Array.from({ length: 13 }, (_, i): NmTranRow => ({
          ...dose, rowId: maxId + i + 1, time_hr: (i - 13) * 24,
          note: `Day ${i + 1}`, isCorrupted: false,
        }));
        rows = [...history, ...rows];
      }
      reason = dose
        ? '按日志逐日补齐前 13 次给药。只补事件，不改变当日观测，观测 NCA 不变。'
        : '未勾选第 14 天给药事件，无法定位历史起点。观测 NCA 不变。';
      break;
    }
    case 'EXCLUDE_SINGLE_CONTAM_WITH_SENS':
      for (const r of rows.filter(obs)) r.mdv = 1;
      reason = '勾选的观测以 MDV=1 排除，原始列可作保留该点的敏感性对照。';
      break;
    case 'CAP_AT_5000':
      for (const r of rows.filter(obs)) r.dv_ngMl = Math.min(r.dv_ngMl, 5000);
      reason = '勾选的高值被截到 5000。这是人为替换的演示，不能视为核实后的浓度。';
      break;
    case 'USE_NOMINAL_FOR_ALL':
      for (const r of rows) if (r.nominalTime_hr !== undefined) r.time_hr = r.nominalTime_hr;
      reason = '整表改用计划时间，连原本记录正确的实际延迟也会丢失。';
      break;
    case 'QUERY_SOURCE_TIMESTAMP':
      for (const r of rows.filter(obs)) if (r.time_hr === 14) r.time_hr = 2;
      reason = '按题内源记录，仅纠正勾选且确认有误的 14 h 时间戳，保留其余实际时间。';
      break;
    case 'MAP_IV_TO_CMT2':
      for (const r of rows.filter(selected)) if (r.evid === 1) r.cmt = 2;
      reason = '仅调整勾选的给药事件入室编号。NCA 读取观测，未使用 CMT，故不变。';
      break;
    default:
      throw new Error(`Unknown clinic action: ${fixId}`);
  }
  if (fixId === 'QUERY_SOURCE_TIMESTAMP' || fixId === 'USE_NOMINAL_FOR_ALL') {
    rows.sort((a, b) => a.time_hr - b.time_hr || a.evid - b.evid);
  }
  return { rows, changes: describeChanges(lab.rows, rows), explanationZh: reason };
}

export function evaluateDirtyDataLab(lab: DirtyDataLabCase, flaggedRowIds: number[], chosenFixId: string) {
  const trueCorruptedIds = lab.rows.filter(r => r.isCorrupted).map(r => r.rowId);
  const flagged = [...new Set(flaggedRowIds)];
  const hits = flagged.filter(id => trueCorruptedIds.includes(id)).length;
  const falsePositives = flagged.length - hits;
  const missed = trueCorruptedIds.length - hits;
  const rowSelectionExact = missed === 0 && falsePositives === 0;
  const reference = lab.fixOptions.find(o => o.isOptimal)!;
  const fixOptimal = reference.id === chosenFixId;

  const learner = applyClinicDisposition(lab, flagged, chosenFixId);
  const standard = applyClinicDisposition(lab, trueCorruptedIds, reference.id);
  const nca = (rows: NmTranRow[]) => computeRowNca(rows, lab.dose_mg, lab.interval_hr);
  const rowScore = Math.max(0, Math.round(((hits - falsePositives * 0.5) / trueCorruptedIds.length) * 60));
  const score = rowScore + (fixOptimal ? 40 : lab.fixOptions.some(opt => opt.id === chosenFixId) ? 10 : 0);
  const feedbackZh = `命中 ${hits}/${trueCorruptedIds.length}，漏选 ${missed} 行，误标 ${falsePositives} 行。` +
    `处置${fixOptimal ? '符合' : '不符合'}本题参考。定位最高 60 分，参考处置 40 分，其余有效选择 10 分。得分不衡量参数与设定值的接近程度。`;
  return {
    trueCorruptedIds, hits, falsePositives, missed, rowSelectionExact, fixOptimal, learner, standard,
    rawNca: nca(lab.rows), repairedNca: nca(learner.rows), standardNca: nca(standard.rows), score, feedbackZh,
  };
}

export type DirtyDataEvaluation = ReturnType<typeof evaluateDirtyDataLab>;

export const DIRTY_DATA_LABS: DirtyDataLabCase[] = [
  {
    id: 'LAB_D1_UNIT_DRIFT',
    code: 'QC-01',
    titleZh: '区域 CRO 单位混用（µg/mL vs ng/mL 1000× 断崖偏移）',
    titleEn: 'Regional CRO Unit Mix-Up (1000x µg/mL vs ng/mL Drift)',
    difficulty: 'Intermediate',
    scenarioZh:
      '汇总单剂模拟记录时，ID=209 的部分观测突然偏低。请比较同一受试者的原始单位和数值，判断哪些行需要核实。',
    dose_mg: 100,
    route: 'ORAL',
    expectedClOverF_Lhr: 10.8,
    expectedTHalf_hr: 8.6,
    rows: [
      { rowId: 1, id: 209, time_hr: 0, amt_mg: 100, dv_ngMl: 0, evid: 1, mdv: 1, cmt: 1, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'mg' },
      { rowId: 2, id: 209, time_hr: 0.5, amt_mg: 0, dv_ngMl: 340, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'ng/mL' },
      { rowId: 3, id: 209, time_hr: 1.5, amt_mg: 0, dv_ngMl: 0.78, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'µg/mL', isCorrupted: true },
      { rowId: 4, id: 209, time_hr: 3.0, amt_mg: 0, dv_ngMl: 0.69, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'µg/mL', isCorrupted: true },
      { rowId: 5, id: 209, time_hr: 6.0, amt_mg: 0, dv_ngMl: 0.54, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'µg/mL', isCorrupted: true },
      { rowId: 6, id: 209, time_hr: 12.0, amt_mg: 0, dv_ngMl: 332, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'ng/mL' },
      { rowId: 7, id: 209, time_hr: 24.0, amt_mg: 0, dv_ngMl: 126, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-07', unitLabel: 'ng/mL' },
    ],
    fixOptions: [
      {
        id: 'RECONCILE_UNIT_QUERY',
        labelZh: '向 DM/生物分析发正式 Data Query 核实原始 LIMS 报告，在编程脚本中统一 ×1000 换算至 ng/mL 并保留审计追踪',
        descZh: '不直接手工改原始 CSV，由可复现 R/SAS 数据组装脚本执行单位标准化并记录 SDTM PCSTRESU。',
        isOptimal: true,
        critiqueZh: '核对原始单位后以脚本转换，同时保留原始字段与核对记录。',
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
    regulatoryImpactZh: '原始单位与标准单位可不同。报告中应能追溯两者之间的转换。',
    pmxRuleTakeawayZh: '每次合并多批次/多中心 PK 数据前，务必按中心+批次绘制 log(DV) 箱线图并强制校验 unit 字段唯一性。',
  },
  {
    id: 'LAB_D2_BLQ_MDV_TRAP',
    code: 'QC-02',
    titleZh: '终末 BLQ 当作零值时，哪些 NCA 指标会改变？',
    titleEn: 'Terminal BLQ and the Observed AUC Window',
    difficulty: 'Intermediate',
    scenarioZh:
      '本题定量下限为 5 ng/mL。末三条记录带有 BLQ 标志，却被记作可用的零浓度。比较零值、排除和填入定量下限三种处理对观测窗、面积和末端斜率的影响。',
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
      { rowId: 7, id: 312, time_hr: 24.0, amt_mg: 0, dv_ngMl: 0, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 1, site: 'Site-02', unitLabel: 'ng/mL', note: 'BLQ (<5)', isCorrupted: true },
      { rowId: 8, id: 312, time_hr: 36.0, amt_mg: 0, dv_ngMl: 0, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 1, site: 'Site-02', unitLabel: 'ng/mL', note: 'BLQ (<5)', isCorrupted: true },
      { rowId: 9, id: 312, time_hr: 48.0, amt_mg: 0, dv_ngMl: 0, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 1, site: 'Site-02', unitLabel: 'ng/mL', note: 'BLQ (<5)', isCorrupted: true },
    ],
    fixOptions: [
      {
        id: 'KEEP_DV_ZERO',
        labelZh: '维持 DV=0、MDV=0 不变，认为 0 最能体现终末完全清除',
        descZh: '保留全部时间点以增加数据量，不做任何标记。',
        isOptimal: false,
        critiqueZh: '零值会改变观测窗及面积。此处对数回归仅取正值，不能声称零值直接改变了回归斜率。',
      },
      {
        id: 'FLAG_MDV1_OR_M3',
        labelZh: '对选中的 BLQ 行设 MDV=1，NCA 汇总中排除这些行并保留 BLQ 标记',
        descZh: '杜绝将未检出的删失观测当作精确 0 浓度强行拉低拟合曲线。',
        isOptimal: true,
        critiqueZh: '本题仅计算可定量点的观测摘要。若做删失似然建模，还需核对下限、残差假设和输入字段。',
      },
      {
        id: 'IMPUTE_LLOQ_FULL',
        labelZh: '将全部 3 个 BLQ 时间点均替换为 LLOQ 满值（5.0 ng/mL）并设 MDV=0',
        descZh: '保守填充以防低估尾部暴露。',
        isOptimal: false,
        critiqueZh: '三次填入相同值会创造水平末段，无法据此得到有效的负斜率。',
      },
    ],
    regulatoryImpactZh: '报告各时段的 BLQ 数量、分母和处理方法，并比较不同处理下的敏感性。',
    pmxRuleTakeawayZh: '区分原始 BLQ 标记、NCA 纳入条件和拟合所需的删失信息。',
  },
  {
    id: 'LAB_D3_MISSING_ADDL',
    code: 'QC-03',
    titleZh: 'Day 14 的既往给药史缺失与给药前观测',
    titleEn: 'Missing Dose History Before the Day 14 Pre-dose Sample',
    difficulty: 'Advanced',
    scenarioZh:
      '源日志记录连续 14 天每日一次，第 14 天给药前先采样，再记录本次给药，两行按此顺序记为 TIME=0 h。当前表只有当天的给药事件。请勾选应向前核对历史的给药行，比较修复事件史与改动观测的差别。',
    dose_mg: 200,
    route: 'ORAL',
    interval_hr: 24,
    expectedClOverF_Lhr: 17.6,
    expectedTHalf_hr: 14.5,
    rows: [
      { rowId: 2, id: 405, time_hr: 0, amt_mg: 0, dv_ngMl: 310, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL', note: 'Day 14 predose trough' },
      { rowId: 1, id: 405, time_hr: 0, amt_mg: 200, dv_ngMl: 0, evid: 1, mdv: 1, cmt: 1, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'mg', note: 'Day 14 dose', isCorrupted: true },
      { rowId: 3, id: 405, time_hr: 2.0, amt_mg: 0, dv_ngMl: 760, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL' },
      { rowId: 4, id: 405, time_hr: 4.0, amt_mg: 0, dv_ngMl: 690, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL' },
      { rowId: 5, id: 405, time_hr: 8.0, amt_mg: 0, dv_ngMl: 570, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL' },
      { rowId: 6, id: 405, time_hr: 12.0, amt_mg: 0, dv_ngMl: 472, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL' },
      { rowId: 7, id: 405, time_hr: 24.0, amt_mg: 0, dv_ngMl: 305, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-04', unitLabel: 'ng/mL' },
    ],
    fixOptions: [
      {
        id: 'DELETE_PREDOSE_ONLY',
        labelZh: '仅删除 TIME=0 h 的给药前观测，保留其余 2–24 h 数据当单剂分析',
        descZh: '尝试通过删除首个观测消除非零起点。',
        isOptimal: false,
        critiqueZh: '删掉首个观测不能消除前序输入对本期观测的贡献，也会造成周期积分区间不完整。',
      },
      {
        id: 'SUBTRACT_310_BASELINE',
        labelZh: '将所有观测值减去 310 ng/mL 后按单剂拟合',
        descZh: '把谷浓当成“内源性基线”扣除。',
        isOptimal: false,
        critiqueZh: '错把药物蓄积当恒定基线扣除违背药代叠加原理（前序残余药量会随时间继续指数衰减）。',
      },
      {
        id: 'RECONSTRUCT_EX_ADDL',
        labelZh: '核对 EX 日志，在第 14 天事件之前逐条补回第 1–13 天给药记录',
        descZh: '按日志时间排序，同刻先保留给药前观测，再记录当天给药。',
        isOptimal: true,
        critiqueZh: 'ADDL 只能从给药行向后展开。在第 14 天增加 ADDL 无法补齐历史。显式补入的每条事件均设 ADDL=0，不再重复展开。',
      },
    ],
    regulatoryImpactZh: '观察窗前的输入可能影响后续模型预测。不能仅凭观察窗中的浓度验证给药史。',
    pmxRuleTakeawayZh: '有给药前浓度时，先核对既往输入、时间原点和同刻事件的顺序。',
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
      { rowId: 2, id: 508, time_hr: 0.5, amt_mg: 0, dv_ngMl: 48500, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL', note: 'EOI sample (same arm?)', isCorrupted: true },
      { rowId: 3, id: 508, time_hr: 1.0, amt_mg: 0, dv_ngMl: 1810, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL' },
      { rowId: 4, id: 508, time_hr: 2.0, amt_mg: 0, dv_ngMl: 1690, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL' },
      { rowId: 5, id: 508, time_hr: 6.0, amt_mg: 0, dv_ngMl: 1320, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL' },
      { rowId: 6, id: 508, time_hr: 12.0, amt_mg: 0, dv_ngMl: 910, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL' },
      { rowId: 7, id: 508, time_hr: 24.0, amt_mg: 0, dv_ngMl: 432, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-09', unitLabel: 'ng/mL' },
    ],
    fixOptions: [
      {
        id: 'FIT_THREE_COMPARTMENT',
        labelZh: '保留 48,500 ng/mL 不动，将结构模型强行升级为极快分布相的三房室模型',
        descZh: '假设存在半衰期 5 分钟的超级快分布相以拟合该尖峰。',
        isOptimal: false,
        critiqueZh: '仅凭一个高值无法区分污染、分布和录入错误，添加房室不能替代源数据核查。',
      },
      {
        id: 'EXCLUDE_SINGLE_CONTAM_WITH_SENS',
        labelZh: '核对题内偏离记录后，仅对确认的异常观测设 MDV=1，保留原始值作敏感性对照',
        descZh: '排除该点后，统计其余五个可用观测，并核对积分窗口变化。',
        isOptimal: true,
        critiqueZh: '本题假定复核后确认了采样偏离。保留原值和两列结果便于追溯，仅凭曲线突变无法确认污染。',
      },
      {
        id: 'CAP_AT_5000',
        labelZh: '手工把 48,500 截断修改为 5,000 ng/mL（Winsorize）后继续拟合',
        descZh: '温和缩尾既不删点又压低方差。',
        isOptimal: false,
        critiqueZh: '严禁凭主观捏造或篡改实测浓度数值！要么合规排除并说明理由，绝不能篡改 DV。',
      },
    ],
    regulatoryImpactZh: '记录排除原因、原始 DV、样本编号和对结果的影响。',
    pmxRuleTakeawayZh: '先查来源、单位与时间，再讨论分布模型。不能从一个峰值直接判定采样污染。',
  },
  {
    id: 'LAB_D5_TIME_INVERSION',
    code: 'QC-05',
    titleZh: 'AM/PM 时钟错录导致采血时间倒挂（实际 2 h 峰浓错记为 14 h）',
    titleEn: '12-Hour AM/PM Clock Entry Error Causing Time Inversion',
    difficulty: 'Advanced',
    scenarioZh:
      '对照模拟采集日志，计划 2 h 的样本确在 2 h 取得，但录入时混淆了上午与下午。另有计划 3.5 h 的样本实际在 4 h 取得且记录正确。区分需要更正的时间和真实延迟。',
    dose_mg: 120,
    route: 'ORAL',
    expectedClOverF_Lhr: 15.6,
    expectedTHalf_hr: 7.2,
    rows: [
      { rowId: 1, id: 104, time_hr: 0, amt_mg: 120, dv_ngMl: 0, evid: 1, mdv: 1, cmt: 1, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'mg' },
      { rowId: 2, id: 104, time_hr: 0.5, nominalTime_hr: 0.5, amt_mg: 0, dv_ngMl: 310, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL' },
      { rowId: 3, id: 104, time_hr: 14.0, nominalTime_hr: 2, amt_mg: 0, dv_ngMl: 640, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL', note: 'Logged 22:00 PM (2h nominal)', isCorrupted: true },
      { rowId: 4, id: 104, time_hr: 4.0, nominalTime_hr: 3.5, amt_mg: 0, dv_ngMl: 525, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL' },
      { rowId: 5, id: 104, time_hr: 8.0, nominalTime_hr: 8, amt_mg: 0, dv_ngMl: 358, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL' },
      { rowId: 6, id: 104, time_hr: 12.0, nominalTime_hr: 12, amt_mg: 0, dv_ngMl: 244, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL' },
      { rowId: 7, id: 104, time_hr: 24.0, nominalTime_hr: 24, amt_mg: 0, dv_ngMl: 78, evid: 0, mdv: 0, cmt: 2, addl: 0, ii_hr: 0, blq: 0, site: 'Site-03', unitLabel: 'ng/mL' },
    ],
    fixOptions: [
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
        critiqueZh: '用计划时间替代实际时间会掩盖已核实的半小时延迟，改变相邻积分区间。',
      },
      {
        id: 'QUERY_SOURCE_TIMESTAMP',
        labelZh: '向中心发起 Data Query 核对原始纸质采血单与离心管条码时间，确认 12h AM/PM 录入错误后修正为 TIME=2.0 h',
        descZh: '对照名义采血点（2 h）与源记录修正时钟偏移，再按时间升序重排 NM-TRAN 表格。',
        isOptimal: true,
        critiqueZh: '按记录更正后，峰值的时间和可用末端点数改变。仅更正时间不会改变峰值本身。',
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
      { rowId: 1, id: 611, time_hr: 0, amt_mg: 50, dv_ngMl: 0, evid: 1, mdv: 1, cmt: 1, addl: 0, ii_hr: 0, blq: 0, site: 'Site-01', unitLabel: 'mg', note: 'IV bolus coded CMT=1!', isCorrupted: true },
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
        descZh: '按本题的房室定义核对给药途径和吸收过程。',
        isOptimal: true,
        critiqueZh: '本题定义 CMT=1 为吸收室，CMT=2 为中央室。更改给药室影响模型输入，不改观测浓度。',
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
    pmxRuleTakeawayZh: '按当前模型的房室定义核对途径、EVID 和 CMT。不同模型的编号可能不同。',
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
  resultingOfv: number | null;
  resultingKappa: number | null;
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
  baselineOfv: number | null;
  baselineKappa: number | null;
  promptZh: string;
  options: NonmemClinicOption[];
  evidenceZh: string;
  alternativeZh: string;
  recheckZh: string;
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
      '最早观测在给药后 2 h。第 35 次迭代报出的 THETA(4) 梯度为零，且最终因舍入终止。核对参数接线后，可优先尝试哪项诊断？',
    options: [
      {
        id: 'FORCE_SIGL_ONLY',
        labelZh: '保留全部参数不动，仅调高 SIGDIGITS=6 和 MAXEVAL=99999 硬算',
        codeFixSnippet: `$EST METHOD=1 INTERACTION SIGDIGITS=6 MAXEVAL=99999`,
        isOptimal: false,
        resultingOfv: 1842.6,
        resultingKappa: 3920,
        covStepStatus: 'TERMINATED',
        critiqueZh: '增加迭代次数没有解决潜在的信息不足，需要检查梯度随参数扰动的变化。',
      },
      {
        id: 'FIX_ALAG_OR_PRIOR',
        labelZh: '移除不可辨识的自由参数 ALAG1（或按 Phase 1 密集采样结果将其 FIX / 加 $PRIOR），重跑 FOCE-I',
        codeFixSnippet: `$PK
  TVCL  = THETA(1)
  TVV2  = THETA(2)
  TVKA  = THETA(3)
  ALAG1 = 0.25 ; illustration only, remove free THETA(4) in $THETA
  CL    = TVCL * EXP(ETA(1))
  V2    = TVV2 * EXP(ETA(2))
  KA    = TVKA * EXP(ETA(3))`,
        isOptimal: true,
        resultingOfv: 1842.9,
        resultingKappa: 46,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '题设固定 ALAG1 后条件数较低。固定值需要独立依据，不能仅从此条日志推出。',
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
    evidenceZh: '第 35 次迭代中 THETA(4) 的梯度为 0.00E+00，ALAG1 对应这项参数，最早观测在 2 h。',
    alternativeZh: '单行零梯度也可能源于参数未接入预测、事件入室错误或舍入。若扰动 ALAG1 会改变预测，便不能断言它无影响。',
    recheckZh: '检查给药室和参数映射。比较多个初值下的预测与目标函数，再比较固定和自由估计。若仍终止，检查其他梯度与数值尺度。',
    takeawayZh: '先定位不敏感的参数，再判断是否有独立信息支持固定值。',
  },
  {
    id: 'NM_02_COLLINEAR_KAPPA',
    code: 'LST-02',
    titleZh: '$COV 步骤失败与体型协变量的相关性',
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
 SUPPLEMENTARY TEACHING DIAGNOSTIC (SCALED SENSITIVITY):
 APPROXIMATE CONDITION NUMBER = 4820
 ESTIMATED PARAMETER CORRELATIONS (ILLUSTRATIVE):
 CORR(THETA4, THETA5) = -0.986  |  CORR(THETA4, THETA6) = -0.971`,
    promptZh:
      '最小化显示成功，但协方差步失败，补充诊断显示数个体型指数高度相关。可先比较哪一种简化方案？',
    options: [
      {
        id: 'ADD_MATRIX_S',
        labelZh: '保留全部三个共线协变量，仅把 $COV 改成 MATRIX=S 强行绕过 R 矩阵报错',
        codeFixSnippet: `$COV MATRIX=S UNCONDITIONAL`,
        isOptimal: false,
        resultingOfv: 2410.4,
        resultingKappa: 4820,
        covStepStatus: 'FAILED_SINGULAR',
        critiqueZh: '更换矩阵计算方法并未减少冗余参数，仍需检查相关性与估计精度。',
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
        critiqueZh: '题设精简后 OFV 增加 0.7，条件数下降。原始变量相关性与估计参数相关性仍需分别检查。',
      },
    ],
    evidenceZh: '日志同时给出 R MATRIX ALGORITHMICALLY SINGULAR 和 THETA4、THETA5 的相关系数 −0.986。三个体型项同时作用于 CL。',
    alternativeZh: '若保留单个体型项仍出现奇异矩阵，就需排查参数尺度、平坦方向或冗余随机效应。',
    recheckZh: '先看原始体型变量的相关性，再用同一批数据逐项精简。若仍有警告，核对矩阵谱、标准误及预测稳定性。',
    takeawayZh: '最小化成功和协方差步成功是两件事。较小的条件数也不能单独证明模型合适。',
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
      'Q、V2 的个体间方差接近边界，收缩率约为 68%–74%。可先采用哪个模型作精简对照？',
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
        critiqueZh: '题设简化后 OFV 增加 0.3，条件数下降。仍需检查预测和保留的随机项是否稳定。',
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
        critiqueZh: '高收缩使个体估计集中，依据这些散点直接筛选协变量可能遗漏真实关联。',
      },
    ],
    evidenceZh: 'OMEGA(3,3) 为 1.00E-06，OMEGA(4,4) 为 2.40E-05，相关收缩率分别为 74.1% 与 68.3%。',
    alternativeZh: '高收缩可能来自个体信息不足。若更有信息的子集能稳定估计方差，不能据此断言总体变异为零。',
    recheckZh: '分别去掉 Q 或 V2 上的随机项，比较边界告警及分层预测。若仍不稳定，检查残差结构、初值和其他方差项。',
    takeawayZh: '方差贴近边界时先检查信息量，谨慎解释个体后验估计的散点图。',
  },
  {
    id: 'NM_04_BLQ_M3_LAPLACIAN',
    code: 'LST-04',
    titleZh: '终末相删失与 VPC 尾部失配的鉴别',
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
  ESTIMATED TERMINAL t1/2 = 24.8 hr (HIGH-DOSE NCA COMPARATOR t1/2 = 17.5 hr)`,
    promptZh:
      '终末相 BLQ 占 28.4%，48–72 h 的预测中位数高于题内观测摘要。哪种对照能直接利用删失信息？',
    options: [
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
      {
        id: 'IMPLEMENT_BEAL_M3',
        labelZh: '保留 BLQ=1 数据行，在 $ERROR 用 F_FLAG=1 + PHI((LLOQ-IPRED)/SD) 实现 Beal M3 似然并启用 LAPLACIAN / SAEM',
        codeFixSnippet: `$DATA pk_data.csv IGNORE=@ ; Keep BLQ=1 rows!
$ERROR
  IPRED = F
  SD    = SQRT(IPRED**2 * SIGMA(1,1) + SIGMA(2,2)) ; independent errors
  IF (BLQ.EQ.0) THEN
    F_FLAG = 0
    Y = IPRED * (1 + EPS(1)) + EPS(2)
  ELSE
    F_FLAG = 1
    Y = PHI((LLOQ - IPRED) / SD)
  ENDIF
$EST METHOD=COND LAPLACIAN INTERACTION MAXEVAL=9999`,
        isOptimal: true,
        resultingOfv: 1441.2,
        resultingKappa: 54,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: 'M3 将低于下限的概率纳入似然。需重新检查预测，不保证尾部偏差消失。',
      },
    ],
    evidenceZh: '72 h 观测 BLQ 比例 64%，模拟为 21%。控制流用 IGNORE 排除了 BLQ 行。',
    alternativeZh: '若高浓度组也存在相同方向的尾部偏差，结构模型或采样时间错误也值得核查。',
    recheckZh: '核对 LLOQ 单位和删失标记，按时间与组别同时比较 BLQ 比例和可定量值的预测区间。若仍失配，再查结构和残差模型。',
    takeawayZh: '删失观测提供概率信息。改变观测集合或似然后，不能直接用 OFV 差排序。',
  },
  {
    id: 'NM_05_STIFF_TMDD_ADVAN13',
    code: 'LST-05',
    titleZh: 'ADVAN13 刚性 TMDD ODE 积分崩溃（DLSODA / TOL=3 步长溢出）',
    titleEn: 'ADVAN13 Stiff TMDD ODE Integration Failure (TOL=3 Overflow)',
    difficulty: 'Principal',
    baselineOfv: null,
    baselineKappa: null,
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
      '这段日志显示积分超限。若已排查单位和事件，且确认结合过程远快于消除过程，可以比较哪项简化？',
    options: [
      {
        id: 'QSS_APPROX_AND_TOL9',
        labelZh: '重构为准稳态近似（Gibiansky QSS / Wagner 近似，以 KSS 替代快平衡 kon/koff）并设 ADVAN13 TOL=9, ATOL=9',
        codeFixSnippet: `$SUBROUTINE ADVAN13 TOL=9 ATOL=9
$DES
  CTOT = A(1)/V1
  RTOT = A(3) ; total target concentration
  CFREE = 0.5*((CTOT - RTOT - KSS) + SQRT((CTOT - RTOT - KSS)**2 + 4*KSS*CTOT))
  DADT(1) = -KEL*CFREE*V1 - KINT*RTOT*CFREE*V1/(KSS + CFREE) - K12*CFREE*V1 + K21*A(2)
  DADT(2) =  K12*CFREE*V1 - K21*A(2)
  DADT(3) =  KSYN - KDEG*RTOT - (KINT - KDEG)*RTOT*CFREE/(KSS + CFREE)`,
        isOptimal: true,
        resultingOfv: 2184.3,
        resultingKappa: 62,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '准稳态近似可减少快变量。片段假定 RTOT 为浓度，合成速率与之同量纲。精度与计算开销需另行验证。',
      },
      {
        id: 'SWITCH_ADVAN6_TOL3',
        labelZh: '保持全 TMDD 方程不变，从 ADVAN13 改为非刚性求解器 ADVAN6 TOL=3',
        codeFixSnippet: `$SUBROUTINE ADVAN6 TOL=3`,
        isOptimal: false,
        resultingOfv: null,
        resultingKappa: null,
        covStepStatus: 'TERMINATED',
        critiqueZh: '仅切换求解器并未解释失败原因。若系统刚性明显，非刚性求解器也可能难以推进。',
      },
      {
        id: 'LINEARIZE_DROP_TMDD',
        labelZh: '彻底删掉 TMDD 非线性项，直接退回线性二房室模型 ADVAN4',
        codeFixSnippet: `$SUBROUTINE ADVAN4 TRANS4`,
        isOptimal: false,
        resultingOfv: 2690.5,
        resultingKappa: 31,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '线性模型去除了饱和过程。题设中可计算，但需要检查它是否重现各组的浓度变化。',
      },
    ],
    evidenceZh: 'ID 1014 在 T = 0.0412 附近出现 STEP SIZE H TOO SMALL，且求值次数达到上限。',
    alternativeZh: '状态量单位不一致、事件错序或非法初值也会使积分失败。若只修正单位便恢复，日志就不足以证明刚性是主因。',
    recheckZh: '先核对该个体的事件、量纲和初值。再检查数值容差敏感性。用完整模型能稳定计算的区间检查近似误差，若偏差过大就放弃近似。',
    takeawayZh: '求解器失败只提供排查起点。准稳态近似还需验证快慢时间尺度和适用范围。',
  },
  {
    id: 'NM_06_LOG_TRANSFORM_ZERO_F',
    code: 'LST-06',
    titleZh: '对数变换两侧模型（LTBS）在 F=0 处触发 LOG(0) 崩溃',
    titleEn: 'Transform-Both-Sides (LTBS) Crash at F=0 (PRED EXIT CODE 1)',
    difficulty: 'Intermediate',
    baselineOfv: null,
    baselineKappa: null,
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
      'ID=1001 在 TIME=0 报 LOG(0)。题设核对后该行是 MDV=1 的给药事件。如何保留事件，同时避免计算无意义的对数？',
    options: [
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
        id: 'GUARD_FLAG_POSITIVE_F',
        labelZh: '保留给药事件，跳过非观测行的对数变换，单独核查有效观测对应的 F 是否为正',
        codeFixSnippet: `$ERROR
  IF (MDV.EQ.1) THEN
    Y = 0 ; unused on non-observation rows
  ELSE ; prerequisite: F > 0 on every included observation
    Y = LOG(F) + EPS(1)
  ENDIF`,
        isOptimal: true,
        resultingOfv: -412.6,
        resultingKappa: 29,
        covStepStatus: 'SUCCESSFUL',
        critiqueZh: '题内保护分支只处理非观测行。若有效观测对应 F≤0，不应人为平移或用占位值让计算继续。',
      },
      {
        id: 'REMOVE_TIME_ZERO_DOSE',
        labelZh: '从 CSV 中删掉 TIME=0 的给药行以防 F=0',
        codeFixSnippet: `; Delete EVID=1 rows at TIME=0`,
        isOptimal: false,
        resultingOfv: null,
        resultingKappa: null,
        covStepStatus: 'TERMINATED',
        critiqueZh: '删除该行会丢失本次输入，改变后续预测，不能代替数值域检查。',
      },
    ],
    evidenceZh: '初始目标函数在 TIME = 0.000 报 LOG(0.00000000)，$ERROR 段直接对 F 取对数。',
    alternativeZh: '若失败行是 MDV=0 的有效观测，跳过给药行仍会报错。此时应检查零预测来源及观测的变换尺度。',
    recheckZh: '按 ID、TIME、EVID、MDV 排查首个失败行。保留输入事件，再检查所有参与似然的预测是否为正。若仍失败，核对滞后期、单位和 BLQ 编码。',
    takeawayZh: '仅跳过不参与似然的行。有效观测对应非正预测时，应定位原因并停止解释该次结果。',
  },
];
