import { assignmentCatalog, dimensions, englishCatalog, englishDimensions, englishGoals, goals, type Assignment, type AssignmentId } from '@library/assignments/catalog';

export type Mode = 'main' | 'transfer';
export const modes: Record<Mode, string> = { main: '主作业', transfer: '迁移题' };

export const englishModes: Record<Mode, string> = { main: 'Main assignment', transfer: 'Transfer task' };

export function displayTable(id: string, mode: Mode, assignment: Assignment) {
  return assignment[mode].table.map(row => row.map((cell, i) =>
    id === 'C113' && typeof cell === 'number' ? cell.toFixed(i === 1 ? 2 : 1) : String(cell)));
}

// CSV contains authored cells only. Free text is kept in JSON to preserve line breaks and quoting.
export function observationsCsv(rows: string[][]) {
  return '\uFEFF' + rows.map(row => row.map(cell => {
    const escaped = /^[\s]*[=+@-]/.test(cell) && !Number.isFinite(Number(cell)) ? "'" + cell : cell;
    return '"' + escaped.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n') + '\r\n';
}

export function submitWork(id: AssignmentId, mode: Mode, assignment: Assignment, answers: string[], confidence: string, language: 'en' | 'zh' = 'zh') {
  const [title, format] = (language === 'en' ? englishCatalog : assignmentCatalog)[id];
  const { brief, prompts } = assignment[mode];
  return snapshot({ id, mode, version: assignment.version, title, format, goal: (language === 'en' ? englishGoals : goals)[id], brief,
    table: displayTable(id, mode, assignment), prompts }, answers, confidence, language);
}

export interface Worksheet {
  id: string;
  mode: Mode;
  version: number;
  title: string;
  format: string;
  goal: string;
  brief: string;
  table: string[][];
  prompts: string[];
}

export function snapshot(sheet: Worksheet, answers: string[], confidence: string, language: 'en' | 'zh' = 'zh') {
  if (answers.length !== dimensions.length || answers.some(a => !a.trim()) || !/^[1-5]$/.test(confidence)) return null;
  const { id, mode, version, title, format, goal, brief, table, prompts } = sheet;
  // Explicit allowlist so reference answers and self-ratings never enter the work sent to a reviewer.
  return {
    id, mode, version, title, format, goal, brief, table, confidence: Number(confidence), submittedAt: new Date().toISOString(),
    responses: (language === 'en' ? englishDimensions : dimensions).map((dimension, i) => ({ dimension, prompt: prompts[i], answer: answers[i].trim() })),
  };
}
