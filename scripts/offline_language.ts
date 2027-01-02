// CLI output defaults to English. Existing programmatic callers can still
// render the original Chinese forms without changing their arguments.
export type OfflineLanguage = 'en' | 'zh';

export function offlineLanguage(value = 'en'): OfflineLanguage {
  if (value === 'en' || value === 'zh') return value;
  throw new Error('Use --lang en or --lang zh.');
}

export function labels(lang: OfflineLanguage) {
  return (english: string, chinese: string) => lang === 'en' ? english : chinese;
}

export function offlineError(error: unknown, lang: OfflineLanguage) {
  const t = labels(lang);
  if (error instanceof SyntaxError) return t('Invalid JSON.', 'JSON 格式不正确');
  if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
    return t('Destination already exists. Choose a new directory.', '目标已存在，拒绝覆盖。请指定新目录。');
  }
  return error instanceof Error ? error.message : String(error);
}
