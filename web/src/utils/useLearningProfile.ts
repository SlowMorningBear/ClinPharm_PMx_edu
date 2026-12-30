import { useCallback, useRef, useState } from 'react';
import { persistProfile, readProfile } from './profileStore';
import type { LearningProfile } from './learningProfile';

export function useLearningProfile() {
  const [snapshot, setSnapshot] = useState(() => readProfile());
  const latest = useRef(snapshot);
  // Only explicit actions write. A mount, page reload or invalid link cannot
  // replace an unreadable profile with a fresh one.
  const save = useCallback((change: (p: LearningProfile) => LearningProfile, mode: 'save' | 'replace' | 'undo' = 'save') => {
    const previous = latest.current;
    const next = change(previous.profile);
    if (next === previous.profile && !previous.error) return true;
    const updated = persistProfile(previous, next, mode);
    latest.current = updated;
    setSnapshot(updated);
    return !updated.error;
  }, []);
  const replace = (next: LearningProfile) => save(() => next, 'replace');
  return { ...snapshot, save, replace };
}
