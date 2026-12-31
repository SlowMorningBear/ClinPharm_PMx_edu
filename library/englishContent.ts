/**
 * Only authored text leaves may change. The IDs, ordering, numbers, executable
 * code and non-text branches come from the same objects in both languages.
 */
export interface EnglishOverlay {
  sourceHash: string;
  strings: Record<string, string>;
}

export function projectEnglish<T>(
  source: T,
  strings: EnglishOverlay['strings'],
  register?: (source: object, translation: object) => void,
): T {
  function visit(node: unknown, path: string): unknown {
    if (typeof node === 'string') return strings[path] ?? node;
    if (!node || typeof node !== 'object') return node;
    let result = node;
    for (const [key, child] of Object.entries(node)) {
      const localized = visit(child, path ? path + '.' + key : key);
      if (localized === child) continue;
      if (result === node) result = Array.isArray(node) ? node.slice() : { ...node };
      (result as Record<string, unknown>)[key] = localized;
    }
    if (node !== result) register?.(node, result);
    return result;
  }
  return visit(source, '') as T;
}
