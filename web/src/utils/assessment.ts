// Pin revisions to the edited question sets. Reorganising tracks must not re-version answers.
const revisionTwo = new Set(['C38', 'C65', 'C105', 'C106', 'C107', 'C108', 'C109', 'C110', 'C111', 'C112', 'C116']);
// This review changed only some questions within each case. Keep the
// original edition for untouched siblings, including in portable records.
const revisedMain = new Set([
  'C03', 'C05', 'C06', 'C09', 'C11', 'C15', 'C18', 'C19', 'C20', 'C21', 'C25',
  'C26', 'C27', 'C28', 'C30', 'C32', 'C33', 'C36', 'C39', 'C41', 'C42', 'C44',
  'C45', 'C46', 'C47', 'C49', 'C50', 'C51', 'C55', 'C56', 'C57', 'C59', 'C60',
  'C61', 'C62', 'C63', 'C64', 'C66', 'C67', 'C68', 'C69', 'C70', 'C71', 'C72',
  'C73', 'C74', 'C75', 'C76', 'C77', 'C78', 'C79', 'C81', 'C82', 'C83', 'C84',
  'C85', 'C86', 'C87', 'C88', 'C89', 'C90', 'C91', 'C92', 'C93', 'C94', 'C95',
  'C96', 'C98', 'C99', 'C100', 'C101', 'C102', 'C103', 'C104', 'C113', 'C114', 'C115',
  'C117', 'C118',
]);
const revisedMini = new Set([
  'C03-ISS-3', 'C21-ISS-01', 'C22-ISS-02', 'C23-ISS-01', 'C46-ISS-1', 'C49-ISS-1', 'C58-ISS-1', 'C62-ISS-1', 'C65-ISS-3', 'C67-ISS-3', 'C105-ISS-4',
  'C114-ISS-4',
]);
// The clinical review changed 19 main prompts and five follow-up decisions.
const clinicalMain = new Set([
  'C31', 'C33', 'C43', 'C44', 'C45', 'C46', 'C47', 'C48', 'C49', 'C50',
  'C51', 'C52', 'C53', 'C54', 'C55', 'C56', 'C57', 'C58', 'C59',
]);
const clinicalMini = new Set(['C58-ISS-1', 'C59-ISS-1', 'C59-ISS-2', 'C59-ISS-3', 'C59-ISS-4']);

// C80 and C97 changed decisions without a revision in the source review.
// C109-ISS-2 only reversed the OFV subtraction convention and its sign,
// and C109-ISS-4 condensed the same IIV vs CI question. Both retain v2.
const auditQuestions = new Set([
  'C06/main', 'C06/C06-ISS-3', 'C10/main', 'C23/main', 'C110/C110-ISS-1', 'C118/main', 'C118/C118-ISS-2',
  'C80/main', 'C80/C80-ISS-2', 'C80/C80-ISS-4',
  'C97/main', 'C97/C97-ISS-1', 'C97/C97-ISS-2', 'C97/C97-ISS-3', 'C97/C97-ISS-4',
]);

// Include corrected numerical feedback even where the short prompt is unchanged.
const scienceQuestions = new Set([
  'C01/C01-ISS-3', 'C01/C01-ISS-4', 'C06/C06-ISS-2', 'C07/main',
  'C17/main', 'C17/C17-ISS-1', 'C17/C17-ISS-3', 'C22/main', 'C22/C22-ISS-01',
  'C54/main', 'C54/C54-ISS-1', 'C54/C54-ISS-3',
  'C73/main', 'C73/C73-ISS-1', 'C73/C73-ISS-3', 'C73/C73-ISS-4', 'C76/main',
  'C91/main', 'C91/C91-ISS-1', 'C114/main', 'C115/C115-ISS-3',
]);

export function questionRevision(caseId: string, question = 'main') {
  const prior = revisionTwo.has(caseId) ? 2 : 1;
  const main = question === 'main';
  return prior + Number(main ? revisedMain.has(caseId) : revisedMini.has(question))
    + Number(main ? clinicalMain.has(caseId) : clinicalMini.has(question))
    + Number(auditQuestions.has(caseId + '/' + question))
    + Number(scienceQuestions.has(caseId + '/' + question));
}

export function visibleOptionLabel(label: string) {
  return label.replace(/^(?:方案|Option|Plan|Choice)\s*[A-D]\s*[:：.—–-]\s*/i, '')
    .replace(/[（(]\s*(?:最优解|optimal (?:answer|choice|solution)|best answer)\s*[）)]/gi, '').trim();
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
