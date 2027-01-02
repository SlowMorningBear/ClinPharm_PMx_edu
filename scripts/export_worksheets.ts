import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { renderWorksheet } from './offline_worksheet';
import { labels, offlineError, offlineLanguage, type OfflineLanguage } from './offline_language';
import { editionFor, loadBank, worksheet } from './review_material';

// The instructor's bank never belongs in the web app, the output, or the two participant folders.
export function exportWorksheets(bankFile: string, dest: string, lang: OfflineLanguage = 'zh') {
  const bank = loadBank(bankFile, lang);
  mkdirSync(dest, { mode: 0o700 });
  for (const mode of ['main', 'transfer'] as const) {
    mkdirSync(join(dest, mode), { mode: 0o700 });
    for (const item of Object.values(bank)) {
      const sheet = worksheet(item, mode);
      writeFileSync(join(dest, mode, item.id + '-v' + item.version + '.html'),
        renderWorksheet(sheet, editionFor(item), lang), { mode: 0o600, flag: 'wx' });
    }
  }
  return Object.keys(bank).length;
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let lang: OfflineLanguage = 'en';
  try {
    const { values: { bank, out, lang: requested } } = parseArgs({ options: {
      bank: { type: 'string' }, out: { type: 'string' }, lang: { type: 'string' },
    } });
    lang = offlineLanguage(requested);
    const t = labels(lang);
    if (!bank || !out) throw new Error(t('Supply --bank bank.json and --out <new-directory>.', '请指定 --bank 本地题库.json 和 --out 新目录') + ' [--lang en|zh]');
    const count = exportWorksheets(bank, out, lang);
    console.log(t('Created ' + count + ' worksheet pairs. Distribute the main and transfer folders separately.',
      '首测与迁移材料各 ' + count + ' 份，请分两次发放对应目录。'));
  } catch (err) {
    console.error(offlineError(err, lang));
    process.exitCode = 1;
  }
}
