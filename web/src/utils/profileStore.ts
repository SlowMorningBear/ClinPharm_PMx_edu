import { createEmptyProfile, exportLearningProfileJson, importLearningProfileJson, type LearningProfile } from './learningProfile';

// Preserve the existing storage key so a V1 profile can be read in place.
export const PROFILE_KEY = 'pmx_edu_learning_profile_v1';
const PREVIOUS = 'pmx_edu_before_import';
const LEGACY = 'pmx_edu_completed_cases_v1';
type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface ProfileSnapshot {
  profile: LearningProfile;
  raw: string | null;
  error?: string;
  backup?: LearningProfile;
}
const unavailable = '浏览器限制了本地存储，或可用空间不足。请下载当前档案，恢复存储权限或清理空间后重试。';

export function readProfile(storage?: StoragePort): ProfileSnapshot {
  try {
    const db = storage ?? window.localStorage;
    const raw = db.getItem(PROFILE_KEY);
    const legacy = raw === null ? db.getItem(LEGACY) : null;
    let data = raw;
    if (legacy !== null) data = '{"completedCaseIds":' + legacy + '}';
    const profile = data === null ? createEmptyProfile() : importLearningProfileJson(data);
    if (!profile) return {
      profile: createEmptyProfile(), raw,
      error: '已保存的档案损坏或来自更高版本。已停止自动保存，原文件保持不变。',
    };
    const before = db.getItem(PREVIOUS);
    return { profile, raw, backup: before ? importLearningProfileJson(before) ?? undefined : undefined };
  } catch {
    return { profile: createEmptyProfile(), raw: null, error: unavailable };
  }
}

export function persistProfile(
  previous: ProfileSnapshot, next: LearningProfile, mode: 'save' | 'replace' | 'undo', storage?: StoragePort,
): ProfileSnapshot {
  // An import is transactional from the UI's point of view. Ordinary work
  // remains available for download/retry even if the device is full.
  const failure = (error: string) => ({
    ...previous, profile: mode === 'save' ? next : previous.profile, error,
  });
  if (previous.error && previous.error !== unavailable) return failure(previous.error);
  try {
    const db = storage ?? window.localStorage;
    if (db.getItem(PROFILE_KEY) !== previous.raw) {
      return failure('另一个页面已修改档案。请先下载本页记录，再刷新读取最新版本。');
    }
    const raw = JSON.stringify(next);
    if (!importLearningProfileJson(raw)) return failure('档案未通过校验，已保留原文件。');
    if (mode === 'replace') {
      // A quota failure on the second key must not discard the only pre-import copy.
      const before = db.getItem(PREVIOUS);
      const backup = JSON.stringify(previous.profile);
      db.setItem(PREVIOUS, backup);
      try {
        db.setItem(PROFILE_KEY, raw);
      } catch {
        try {
          if (db.getItem(PREVIOUS) !== backup) return failure('另一页面修改了备份，请刷新后核对档案。');
          if (before === null) db.removeItem(PREVIOUS);
          else db.setItem(PREVIOUS, before);
        } catch {
          return failure('替换未完成，无法还原旧备份。请先下载本页记录并核对存储权限。');
        }
        return failure(unavailable);
      }
    } else db.setItem(PROFILE_KEY, raw);
    return { profile: next, raw, backup: mode === 'replace' ? previous.profile : previous.backup };
  } catch {
    return failure(unavailable);
  }
}

export function downloadProfile(profile: LearningProfile | string) {
  const text = typeof profile === 'string' ? profile : exportLearningProfileJson(profile);
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = (typeof profile === 'string' ? 'pmx_original_' : 'pmx_profile_') + new Date().toISOString().slice(0, 10) + '.json';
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
