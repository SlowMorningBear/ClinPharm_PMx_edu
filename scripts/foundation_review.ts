import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { projectEnglish } from '../library/englishContent';
import { CaseModuleSchema, type CaseModule } from '../library/schema/schemas';
import { reviewPage } from './offline_foundation_review';
import { labels, offlineError, offlineLanguage, type OfflineLanguage } from './offline_language';
import { questionRevision, shuffledOptions, visibleOptionLabel } from '../web/src/utils/assessment';

const sourceDir = fileURLToPath(new URL('../library/cases/', import.meta.url));
const englishDir = fileURLToPath(new URL('../library/english/cases/', import.meta.url));
const digest = (text: string) => createHash('sha256').update(text).digest('hex');

function readQuestions(lang: OfflineLanguage) {
  const t = labels(lang);
  const files = readdirSync(sourceDir);
  return Array.from({ length: 8 }, (_, index) => 'C' + (105 + index)).flatMap(caseId => {
    const matches = files.filter(name => name.startsWith(caseId + '-') && name.endsWith('.json'));
    if (matches.length !== 1) throw new Error(caseId + t(' requires exactly one case file.', ' 必须恰有一个案例源文件'));
    const source = CaseModuleSchema.parse(JSON.parse(readFileSync(join(sourceDir, matches[0]), 'utf8')));
    const lesson = lang === 'en'
      ? projectEnglish(source, JSON.parse(readFileSync(join(englishDir, caseId + '.json'), 'utf8')).strings)
      : source;
    const issues = lesson.programDossier.lifecycleIssues;
    if (lesson.id !== caseId || issues.length !== 4 || new Set(issues.map(i => i.issueId)).size !== 4) {
      throw new Error(caseId + t(' has an invalid case ID or issue list.', ' 案例编号或议题清单异常'));
    }

    type Decision = CaseModule['act2Decision'] | typeof issues[number]['miniDecision'];
    function question(issueId: string | null, decision: Decision) {
      const { promptZh, options } = decision;
      if (options.length !== (issueId === null ? 4 : 3) ||
          new Set(options.map(o => o.id)).size !== options.length ||
          options.filter(o => o.verdict === 'OPTIMAL').length !== 1) {
        throw new Error(caseId + t(' has an invalid option count, ID or verdict.', ' 的选项数、标识或判定异常'));
      }
      // Only the main decision shows a summary before submission. Never copy whole source options.
      const choices = options.map(o => ({
        id: o.id, verdict: o.verdict,
        text: visibleOptionLabel(o.label) + ('summaryZh' in o ? t(' ', '　') + o.summaryZh : ''),
      }));
      for (const field of [promptZh, ...choices.map(c => c.text)]) {
        if (!field.trim() || /[\r\n]|OPT_[A-D]|OPTIMAL|HIGH_RISK|最优解|正确答案|方案\s*[A-D][:：]/.test(field)) {
          throw new Error(caseId + t(' contains a blank, line break or answer marker. Check the question and options.',
            ' 题干或可见选项含空白、换行或答案标记，请人工复核'));
        }
      }
      return { caseId, issueId, revision: questionRevision(caseId, issueId ?? 'main'), promptZh, choices };
    }
    return [question(null, lesson.act2Decision), ...issues.map(i => question(i.issueId, i.miniDecision))];
  });
}

function buildPacket(seed: string, lang: OfflineLanguage) {
  const t = labels(lang);
  const source = readQuestions(lang);
  // Reuse the UI's Fisher-Yates shuffle with a repeatable sequence, independent of the verdicts.
  let draw = 0;
  const random = () => createHash('sha256').update(JSON.stringify([seed, draw++])).digest().readUInt32BE() / 2 ** 32;
  const items: Parameters<typeof reviewPage>[2] = [];
  const questions = shuffledOptions(source, random).map((q, index) => {
    const number = 'Q' + String(index + 1).padStart(2, '0');
    const choices = shuffledOptions(q.choices, random);
    items.push({ number, promptZh: q.promptZh, choices: choices.map(c => c.text) });
    return {
      number, caseId: q.caseId, issueId: q.issueId, revision: q.revision,
      choices: choices.map((c, i) => ({
        position: i + 1, optionId: c.id, verdict: c.verdict, correct: c.verdict === 'OPTIMAL',
      })),
    };
  });

  const body = items.map(({ number, promptZh, choices }) => [
    '## ' + number, promptZh, choices.map((text, i) => (i + 1) + '. ' + text).join('\n'),
  ].join('\n\n')).join('\n\n');
  const sourceSha256 = digest(JSON.stringify(source));
  const bookletSha256 = digest(body);
  // Fixed field order shared with compare_foundation_reviews.py, independent of JSON key order.
  const mapping = questions.map(q => [q.number, q.caseId, q.issueId, q.revision,
    q.choices.map(c => [c.position, c.optionId, c.verdict, c.correct])]);
  const packetId = 'R-' + digest(JSON.stringify([bookletSha256, sourceSha256, mapping])).slice(0, 16);
  const booklet = [
    t('# Foundations · Independent review', '# 定量药理基础课 · 独立评阅题册'),
    t('Packet ' + packetId + ' · ' + questions.length + ' questions', '册号 ' + packetId + '　共 ' + questions.length + ' 题'),
    t('Work independently without consulting the course or other reviewers.',
      '本册仅供教学评阅。请独立阅读题干与选项，不查阅原课或与另一位评阅人讨论。'),
    t('In review.csv, keep columns A–C unchanged. In D enter one option number or 待核 (Needs review) if information is missing, several options fit or none fits. Explain your choice in E. Use F–H for other plausible numbers, missing information and suggested wording. In I record prior exposure as 是 (Yes), 否 (No) or 未知 (Unknown).',
      '在随附表格中按题号填写本册的选项序号和判断依据。若信息不足、多项可成立或无合适选项，请填「待核」，列出相关序号、缺失信息和改写建议。见过原题请如实标记。'),
    body,
  ].join('\n\n') + '\n';
  const form = (reviewer: string) => '\uFEFF' + [
    '册号,评阅代号,题号,所选序号或待核,判断依据,其他可能成立的序号,缺失信息或歧义,改写建议,是否见过原题',
    ...questions.map(q => [packetId, reviewer, q.number, '', '', '', '', '', ''].join(',')),
  ].join('\r\n') + '\r\n';
  const html = ['甲', '乙'].map(code => reviewPage(packetId, code, items, lang));
  const key = {
    formatVersion: 2, reviewStatus: 'pending', seed, packetId, sourceSha256, bookletSha256, questions,
    htmlSha256: html.map(digest),
  };
  return { booklet, form, html, key };
}

let lang: OfflineLanguage = 'en';
try {
  const { values } = parseArgs({ options: {
    out: { type: 'string' }, seed: { type: 'string' }, lang: { type: 'string' }, help: { type: 'boolean' },
  } });
  lang = offlineLanguage(values.lang);
  const t = labels(lang);
  const usage = t('Usage  npx tsx scripts/foundation_review.ts --out <new-directory> --seed <private-seed>',
    '用法  npx tsx scripts/foundation_review.ts --out <新目录> --seed <负责人保留的种子>') + ' [--lang en|zh]';
  if (values.help) {
    console.log(usage);
    process.exit(0);
  }
  if (!values.out?.trim() || !values.seed?.trim()) throw new Error(usage);
  const dest = resolve(values.out);
  const { booklet, form, html, key } = buildPacket(values.seed, lang);

  // Claim a new directory atomically. Never merge into an existing folder or follow an existing symlink.
  mkdirSync(dest, { mode: 0o700 });
  const write = (file: string, content: string) => writeFileSync(join(dest, file), content, { flag: 'wx', mode: 0o600 });
  mkdirSync(join(dest, 'owner'), { mode: 0o700 });
  write('owner/key.json', JSON.stringify(key, null, 2) + '\n');
  for (const [index, code] of ['甲', '乙'].entries()) {
    const name = 'reviewer-' + (index + 1);
    mkdirSync(join(dest, name), { mode: 0o700 });
    write(name + '/review.html', html[index]);
    write(name + '/questions.md', booklet);
    write(name + '/review.csv', form(code));
  }
  console.log(t('Created review packet ' + key.packetId + ' in ' + dest, '已生成待评材料 ' + key.packetId + '，目录 ' + dest));
  console.log(t('Send each reviewer only their own folder. Keep the owner key private. Independent review is pending.',
    '仅分别交付对应的 reviewer 目录。owner 含评分映射，仅供负责人保管。尚未开展独立盲审。'));
} catch (error) {
  console.error(offlineError(error, lang));
  process.exitCode = 1;
}
