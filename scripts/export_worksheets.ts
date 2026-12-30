import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { renderWorksheet } from './offline_worksheet';
import { editionFor, loadBank, worksheet } from './review_material';

// The instructor's bank never belongs in the web app, the output, or the two participant folders.
export function exportWorksheets(bankFile: string, dest: string) {
  const bank = loadBank(bankFile);
  mkdirSync(dest, { mode: 0o700 });
  for (const mode of ['main', 'transfer'] as const) {
    mkdirSync(join(dest, mode), { mode: 0o700 });
    for (const item of Object.values(bank)) {
      const sheet = worksheet(item, mode);
      writeFileSync(join(dest, mode, item.id + '-v' + item.version + '.html'),
        renderWorksheet(sheet, editionFor(item)), { mode: 0o600, flag: 'wx' });
    }
  }
  return Object.keys(bank).length;
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values: { bank, out } } = parseArgs({ options: {
      bank: { type: 'string' }, out: { type: 'string' },
    } });
    if (!bank || !out) throw new Error('请指定 --bank 本地题库.json 和 --out 新目录');
    const count = exportWorksheets(bank, out);
    console.log('首测与迁移材料各 ' + count + ' 份，请分两次发放对应目录。');
  } catch (err) {
    console.error(err instanceof SyntaxError ? '题库 JSON 无效' : (err as NodeJS.ErrnoException).code === 'EEXIST'
      ? '目标已存在，拒绝覆盖。' : (err as Error).message);
    process.exitCode = 1;
  }
}
