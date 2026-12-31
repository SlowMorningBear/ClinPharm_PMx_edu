import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { projectEnglish, type EnglishOverlay } from '../library/englishContent';

const han = /[\u3400-\u9fff]/u;

// A translated paragraph must be revisited if its source, array position or
// field name changes. Pinned source text includes neither profile nor app data.
export function verifyEnglish<T>(source: T, { strings, sourceHash }: EnglishOverlay, name: string): T {
  const entries: [string, string][] = [];
  function visit(value: unknown, path: string) {
    if (typeof value === 'string' && han.test(value)) {
      const text = strings[path];
      if (typeof text !== 'string' || !text.trim() || han.test(text) || /\uFFFD|\bTBD_TRANSLATION\b|Pending translation\./.test(text)) {
        throw new Error(name + ': incomplete English for ' + path);
      }
      entries.push([path, value]);
    } else if (value && typeof value === 'object') {
      for (const [k, child] of Object.entries(value)) visit(child, path ? path + '.' + k : k);
    }
  }
  visit(source, '');
  if (entries.length !== Object.keys(strings).length) throw new Error(name + ': unexpected English fields');
  entries.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const hash = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
  if (sourceHash !== hash) throw new Error(name + ': stale English, review changed source before updating sourceHash to ' + hash);
  return projectEnglish(source, strings);
}

export function compileEnglish<T>(source: T, name: string): T {
  const overlay = JSON.parse(readFileSync('library/english/' + name + '.json', 'utf8'));
  return verifyEnglish(source, overlay, name);
}
