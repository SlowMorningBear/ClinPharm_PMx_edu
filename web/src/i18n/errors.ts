import type { Language } from '../i18n';

const english: Record<string, string> = {
  "路径过长或参数重复。": "This link is too long or repeats a parameter.",
  "未找到该案例，请在案例库中核对编号。": "Case not found. Check the ID in the case library.",
  "案例幕次或参数无效，请选择第一至第五幕。": "Choose a valid case link and a step from 1 to 5.",
  "该决策题不属于当前案例的第二幕。": "This question does not belong to step 2 of this case.",
  "未识别的案例筛选条件。": "Unknown case filter.",
  "未找到该模拟器，请从定量实验室重新选择。": "Simulator not found. Choose a model in the lab.",
  "模拟盘原型、难度、开局或组合模式无效。": "The campaign type, difficulty, start or portfolio is invalid.",
  "模拟种子必须为可精确表示的非负整数。": "Use a nonnegative integer seed that the browser can represent exactly.",
  "资料库没有此栏目。": "This reference tab does not exist.",
  "无法识别链接中的路径或参数。": "Unknown link or query parameter.",
  "浏览器限制了本地存储，或可用空间不足。请下载当前档案，恢复存储权限或清理空间后重试。": "Storage is blocked or full. Download your record, then allow storage or free up space before retrying.",
  "另一个页面已修改档案。请先下载本页记录，再刷新读取最新版本。": "Another tab changed the record. Download your work before reloading the current version.",
  "档案版本不兼容，已停止写入。请使用兼容版本打开原档案。": "This record was saved with an incompatible version. Open it with a compatible version to avoid overwriting it.",
  "档案损坏，已停止自动保存。请在概览的「六维练习记录」中恢复备份或导入档案。": "This record could not be read. Saving is paused. Restore a backup or import your record under Progress on the home page.",
  "档案未通过校验，已保留原文件。": "Validation failed. Your original file is unchanged.",
  "替换未完成，无法还原旧备份。请先下载本页记录并核对存储权限。": "The import failed and the previous backup could not be restored. Download your work and check storage permissions."
};

export function errorText(message: string, language: Language) {
  return language === 'zh' ? message : english[message] ?? 'Check the link and your browser storage settings.';
}
