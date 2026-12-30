// Small index used by the route cards. Tasks and keys are loaded only in Act 5.
export const assignmentCatalog = {
  C105: ['观测范围与外推', '积分复算记录'],
  C70: ['清除率单位与外推', '假设审阅表'],
  C01: ['虚构会议与公开文件', '出处核对单'],
  C90: ['有限随访与理论极限', '模型对照表'],
  C104: ['局部与全身指标的分母', '方法适用性说明'],
  C02: ['同一结果中的获益与代价', '双视角简报'],
  C113: ['食物效应与边界判读', '决策备忘录'],
  C06: ['区间上限与不确定性', '统计复核记录'],
  C38: ['文件版本与二手解读', '来源更正单'],
  C117: ['设备事件与服药历史', '敏感性分析记录'],
  C47: ['上市后报告与分母', '风险沟通简报'],
  C52: ['分组验证与泄漏', '模型验证审阅单'],
  C61: ['从事件行到模型诊断', '跨专题排错表'],
} as const;

export type AssignmentId = keyof typeof assignmentCatalog;
export function hasAssignment(id: string): id is AssignmentId {
  return Object.hasOwn(assignmentCatalog, id);
}
export const dimensions = ['数据判断', '定量推理', '证据使用', '决策沟通'] as const;
export type Four = [string, string, string, string];
export interface Problem {
  brief: string;
  // Row 0 contains column labels and units. All data cells are authored locally.
  table: (string | number)[][];
  prompts: Four;
  reference: Four;
}
export interface Assignment {
  version: number;
  main: Problem;
  transfer: Problem;
}

export const goals: Record<AssignmentId, string> = {
  C105: '从时间序列重算两种面积，判断缺失数据允许报告到哪一刻。',
  C70: '统一单位和分母后比较清除率，指出外推还需的证据。',
  C01: '追溯书目来源，识别虚构对话和重复引文。',
  C90: '对照有限时点和长期极限，检验递推所需的假设。',
  C104: '选择与问题匹配的分母，检验局部暴露能否由全身数据识别。',
  C02: '分开计算获益与事件比例，说明未评价者如何影响结论。',
  C113: '用未舍入读数核对闭区间，识别缺少不确定性信息的结论。',
  C06: '核对误差类型和严格不等式，说明区间何时无法复算。',
  C38: '核实文件标识、年份与归属，识别重复来源。',
  C117: '区分设备事件和实际服药，比较不同缺失假设。',
  C47: '核对重复报告和暴露分母，限制风险解释。',
  C52: '识别受试者泄漏并比较不同加权方法的误差。',
  C61: '分开记录问题与模型偏差，在相同观测集合上比较预测。',
};
