// Pin revisions to the edited question sets. Reorganising tracks must not re-version answers.
const revisionTwo = new Set(['C38', 'C65', 'C105', 'C106', 'C107', 'C108', 'C109', 'C110', 'C111', 'C112', 'C116']);
export function questionRevision(caseId: string) {
  return revisionTwo.has(caseId) ? 2 : 1;
}

export function visibleOptionLabel(label: string) {
  return label.replace(/^方案\s*[A-D][:：]\s*/, '').replace(/[（(]最优解[）)]/g, '').trim();
}

// The display order must never replace the option ID in a saved answer.
export function shuffledOptions<T>(options: readonly T[], random = Math.random): T[] {
  const copy = [...options];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
