// Numeric checks and standalone callers keep the source language by default.
// The UI supplies a selector for labels and messages only. Legacy result keys
// ending in Zh are retained for compatibility with published exercises.
export const sourceText = (zh: string, _en: string) => zh;
