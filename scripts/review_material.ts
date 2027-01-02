import { createHash } from 'node:crypto';
// This module is for offline instructors. No bank is read by Vite or copied to dist.
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { assignmentCatalog, goals, hasAssignment, type Assignment } from '../library/assignments/catalog';
import { assignments } from '../library/assignments/tasks';
import { assignmentSchema } from '../library/assignments/validate';
import { displayTable, type Mode } from '../web/src/utils/assignmentWork';
import { labels, type OfflineLanguage } from './offline_language';

export type Material = Assignment & { id: string; title: string; format: string; goal: string };

const text = z.string().trim().min(1);
const bankSchema = z.record(z.string().regex(/^F[0-9]{2,3}$/), assignmentSchema.safeExtend({
  title: text, format: text, goal: text,
})).refine(bank => Object.keys(bank).length > 0);

export function loadBank(file: string, lang: OfflineLanguage = 'zh'): Record<string, Material> {
  const result = bankSchema.safeParse(JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')));
  if (!result.success) throw new Error(labels(lang)('Invalid bank. Check F identifiers, versions, tables, prompts and scoring guides.',
    '离线题库无效，请核对 F 编号、题版、表格、问题及评分依据。'));
  return Object.fromEntries(Object.entries(result.data).map(([id, data]) => [id, { id, ...data }]));
}

export function materialFor(id: string, bankFile?: string, lang: OfflineLanguage = 'zh'): Material {
  const t = labels(lang);
  if (bankFile) {
    const bank = loadBank(bankFile, lang);
    if (!Object.hasOwn(bank, id)) throw new Error(t('Assignment missing from the private bank.', '离线题库没有该题目'));
    return bank[id];
  }
  if (!hasAssignment(id)) throw new Error(t('Unknown assignment. Supply --bank for private worksheets.', '未知作业，离线题请另指定 --bank'));
  const [title, format] = assignmentCatalog[id];
  return { ...assignments[id], id, title, format, goal: goals[id] };
}

// Bind both handouts to the exact instructor material, including the private rubric.
// No answer text or other-stage content is serialized into a student's worksheet.
export function editionFor(item: Material) {
  if (!item.id.startsWith('F')) return undefined;
  const { id, version, title, format, goal } = item;
  const parts = [item.main, item.transfer].map(p => [p.brief, p.table, p.prompts, p.reference]);
  return createHash('sha256').update(JSON.stringify([id, version, title, format, goal, parts])).digest('hex');
}

export function worksheet(item: Material, mode: Mode) {
  const { id, title, format, goal, version } = item;
  return { id, mode, version, title, format, goal, brief: item[mode].brief,
    table: displayTable(id, mode, item), prompts: item[mode].prompts };
}
