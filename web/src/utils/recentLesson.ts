import { readCourseItem, legacyKey } from './courseStorage';
import { buildHashUrl, parseHashRoute, type AppRouteState } from './hashRouter';

const KEY = 'ClinPharm_PMx_edu_lesson_position_v1';

// Keep only a validated course route in this tab. Never store parameters, answers or free text here.
export function recentLesson(): AppRouteState | undefined {
  try {
    const route = parseHashRoute(readCourseItem(window.sessionStorage, KEY) ?? '');
    if (route.tab === 'studio') return route;
  } catch {
    // Private browsing or a blocked storage policy: use in-memory navigation.
  }
}

export function rememberLesson(route?: AppRouteState) {
  try {
    if (!route) {
      window.sessionStorage.removeItem(KEY);
      window.sessionStorage.removeItem(legacyKey(KEY));
    }
    else if (route.tab === 'studio') window.sessionStorage.setItem(KEY, buildHashUrl(route));
  } catch {
    // The app can continue in this tab without reload recovery.
  }
}
