// The Pages origin is unchanged after the repository rename. Keep the previous
// namespace read-only, even for damaged profiles and old import backups.
export function legacyKey(key: string) {
  return key.replace(/^ClinPharm_PMx_edu_/, 'pmx_edu_');
}

export function readCourseItem(storage: Pick<Storage, 'getItem'>, key: string) {
  return storage.getItem(key) ?? storage.getItem(legacyKey(key));
}
