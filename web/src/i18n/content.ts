import { useMemo } from 'react';
import { projectEnglish, type EnglishOverlay } from '@library/englishContent';
import catalog from '../data/vault/englishCatalog.json';
import { useLanguage, type Language } from '../i18n';
import { tracks } from './tracks';

const projections = new WeakMap<object, object>();

// Register each lesson or reference bundle before exposing it to the UI.
// Child entries remain addressable after filtering by ID in the studio.
export function registerEnglish<T extends object>(source: T, overlay: EnglishOverlay): T {
  if (!projections.has(source)) {
    projectEnglish(source, overlay.strings, (item, en) => projections.set(item, en));
  }
  return source;
}

// Only use with immutable library items. In particular, do not localize learner input.
export function localizeContent<T>(value: T, language: Language): T {
  if (language === 'zh' || !value || typeof value !== 'object') return value;
  const cached = projections.get(value);
  if (cached) return cached as T;
  let translated: object;
  if (Array.isArray(value)) {
    translated = value.map(v => localizeContent(v, language));
  } else if ('id' in value && 'issueIds' in value) {
    translated = { ...value, ...catalog[value.id as keyof typeof catalog] };
  } else if ('id' in value && 'caseIds' in value) {
    translated = { ...value, ...tracks[value.id as keyof typeof tracks] };
  } else {
    return value;
  }
  projections.set(value, translated);
  return translated as T;
}

export function useLocalized<T>(value: T): T {
  const language = useLanguage();
  return useMemo(() => localizeContent(value, language), [value, language]);
}
