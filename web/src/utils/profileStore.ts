import { readCourseItem } from './courseStorage';
import { hasUnknownVersion } from './profileCodec';
import { createEmptyProfile, exportLearningProfileJson, importLearningProfileJson, type LearningProfile } from './learningProfile';

// Read records written before the repository rename without rewriting them on load.
export const PROFILE_KEY = 'ClinPharm_PMx_edu_learning_profile_v1';
const PREVIOUS = 'ClinPharm_PMx_edu_before_import';
const LEGACY = 'ClinPharm_PMx_edu_completed_cases_v1';
type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface ProfileSnapshot {
  profile: LearningProfile;
  raw: string | null;
  error?: string;
  backup?: LearningProfile;
  backupRaw?: string | null;
  original?: string | null;
  unreadable?: 'corrupt' | 'protected';
}
const unavailable = '浏览器限制了本地存储，或可用空间不足。请下载当前档案，恢复存储权限或清理空间后重试。';
const conflict = '另一个页面已修改档案。请先下载本页记录，再刷新读取最新版本。';
const ORIGINAL = 'ClinPharm_PMx_edu_before_recovery';

export function readProfile(storage?: StoragePort): ProfileSnapshot {
  try {
    const db = storage ?? window.localStorage;
    const raw = readCourseItem(db, PROFILE_KEY);
    const backupRaw = readCourseItem(db, PREVIOUS);
    const backup = backupRaw ? importLearningProfileJson(backupRaw) ?? undefined : undefined;
    const original = readCourseItem(db, ORIGINAL);
    const legacy = raw === null ? readCourseItem(db, LEGACY) : null;
    const data = legacy === null ? raw : '{"completedCaseIds":' + legacy + '}';
    const profile = data === null ? createEmptyProfile() : importLearningProfileJson(data);
    const files = { raw, backupRaw, backup, original };
    if (profile) return { ...files, profile };
    if (raw === null || hasUnknownVersion(raw)) return {
      ...files, profile: createEmptyProfile(), unreadable: 'protected',
      error: '档案版本不兼容，已停止写入。请使用兼容版本打开原档案。',
    };
    return {
      ...files, profile: createEmptyProfile(), unreadable: 'corrupt',
      error: '档案损坏，已停止自动保存。请在概览的「六维练习记录」中恢复备份或导入档案。',
    };
  } catch {
    return { profile: createEmptyProfile(), raw: null, error: unavailable };
  }
}

export function persistProfile(
  previous: ProfileSnapshot, next: LearningProfile, mode: 'save' | 'replace' | 'undo', storage?: StoragePort,
): ProfileSnapshot {
  const failure = (error: string) => ({
    ...previous, profile: mode === 'save' ? next : previous.profile, error,
  });
  const recovering = previous.unreadable === 'corrupt' && mode === 'replace';
  if (previous.unreadable && !recovering) return failure(previous.error!);
  if (!recovering && previous.error && previous.error !== unavailable) return failure(previous.error);
  try {
    const db = storage ?? window.localStorage;
    const stale = () => readCourseItem(db, PROFILE_KEY) !== previous.raw
      || (recovering && readCourseItem(db, PREVIOUS) !== previous.backupRaw);
    if (stale()) return failure(conflict);
    const raw = JSON.stringify(next);
    if (!importLearningProfileJson(raw)) return failure('档案未通过校验，已保留原文件。');
    if (mode !== 'replace') {
      db.setItem(PROFILE_KEY, raw);
      return { ...previous, profile: next, raw, error: undefined };
    }

    // Keep the last valid backup intact during recovery. Archive the exact
    // unreadable string separately, including an empty or truncated file.
    const key = recovering ? ORIGINAL : PREVIOUS;
    const before = readCourseItem(db, key);
    // A second tab can change just the backup while the import preview is open.
    const expected = recovering ? previous.original : previous.backupRaw;
    if (before !== (expected ?? null)) return failure(conflict);
    const copy = recovering ? previous.raw! : JSON.stringify(previous.profile);
    db.setItem(key, copy);
    let changed = false;
    try {
      changed = stale();
      if (readCourseItem(db, key) !== copy) return failure(conflict);
      if (!changed) {
        db.setItem(PROFILE_KEY, raw);
        return {
          profile: next, raw,
          backup: recovering ? previous.backup : previous.profile,
          backupRaw: recovering ? previous.backupRaw : copy,
          original: recovering ? copy : previous.original,
        };
      }
    } catch {
      // Roll back only our own write, even if the final setItem exceeded quota.
    }
    try {
      if (readCourseItem(db, key) !== copy) return failure(conflict);
      if (before === null) db.removeItem(key);
      else db.setItem(key, before);
    } catch {
      return failure('替换未完成，无法还原旧备份。请先下载本页记录并核对存储权限。');
    }
    return failure(changed ? conflict : unavailable);
  } catch {
    return failure(unavailable);
  }
}

export function downloadProfile(profile: LearningProfile | string) {
  const text = typeof profile === 'string' ? profile : exportLearningProfileJson(profile);
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = (typeof profile === 'string' ? 'ClinPharm_PMx_edu_original_' : 'ClinPharm_PMx_edu_profile_') + new Date().toISOString().slice(0, 10) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function profileChanges(before: LearningProfile, after: LearningProfile) {
  const records = (p: LearningProfile) => {
    const entries = new Map<string, string>();
    for (const id of p.completedCaseIds) entries.set(id, 'done');
    for (const id of p.completedClinicIds ?? []) entries.set(id, 'done');
    for (const run of p.campaignRuns) entries.set('run/' + run.id, JSON.stringify(run));
    for (const [id, answers] of Object.entries(p.caseDecisions)) {
      if (answers.main) entries.set(id + '/main', JSON.stringify(answers.main));
      for (const [issue, answer] of Object.entries(answers.mini)) entries.set(issue, JSON.stringify(answer));
    }
    if (p.lastVisitedCaseId) entries.set('lastVisited', p.lastVisitedCaseId);
    return entries;
  };
  // Parse both using the same schema to normalize property order and V1 fields.
  const normalized = (p: LearningProfile) => records(importLearningProfileJson(JSON.stringify(p)) ?? p);
  const left = normalized(before);
  const right = normalized(after);
  return {
    added: [...right.keys()].filter(k => !left.has(k)).length,
    removed: [...left.keys()].filter(k => !right.has(k)).length,
    changed: [...right.keys()].filter(k => left.has(k) && left.get(k) !== right.get(k)).length,
  };
}
