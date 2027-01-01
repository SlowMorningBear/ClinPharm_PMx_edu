import { readCourseItem } from './utils/courseStorage';
import { createContext, useContext } from 'react';

export type Language = 'en' | 'zh';
export const LANGUAGE_KEY = 'ClinPharm_PMx_edu_language_v1';
// Outside the application provider, use the original source text for standalone
// lesson renderers. The browser entry point always supplies the saved preference.
export const LanguageContext = createContext<Language>('zh');
export const useLanguage = () => useContext(LanguageContext);
export const pick = (language: Language, zh: string, en: string) => language === 'en' ? en : zh;

const english = (_zh: string, en: string) => en;
const chinese = (zh: string, _en: string) => zh;
export const useText = () => useLanguage() === 'en' ? english : chinese;

export function initialLanguage(): Language {
  try {
    return readCourseItem(localStorage, LANGUAGE_KEY) === 'zh' ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}
