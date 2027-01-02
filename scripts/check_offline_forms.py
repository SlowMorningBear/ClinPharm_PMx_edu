"""Exercise exported local HTML, downloads and reviewer intake without persisting learner data."""
import argparse
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def run(*args):
    subprocess.run(['node', '--import', 'tsx', *args], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)


def check(page, base, directory, key, revision, file_url, lang):
    for mode, width in [('main', 360), ('transfer', 1024)]:
        page.set_viewport_size({'width': width, 'height': 840})
        html = base / mode / f'{key}-v{revision}.html'
        if file_url:
            page.goto(html.as_uri())
        else:
            page.goto('about:blank')
            page.set_content(html.read_text(encoding='utf-8'))
        payload = json.loads(page.locator('#data').text_content())
        assert set(payload) == {'id', 'mode', 'version', 'edition', 'title', 'format', 'goal', 'brief', 'table', 'questions'}
        assert re.fullmatch('[a-f0-9]{64}', payload['edition'])
        if mode == 'main':
            edition = payload['edition']
        else:
            assert payload['edition'] == edition
        assert (payload['id'], payload['mode']) == (key, mode)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        submit = page.locator('#save')
        expect(page.locator('html')).to_have_attribute('lang', 'en' if lang == 'en' else 'zh-CN')
        expect(submit).to_have_text('Lock and download JSON' if lang == 'en' else '锁定并下载作品 JSON')
        expect(page.locator('#dimension0')).to_have_text('Data interpretation' if lang == 'en' else '数据判断')
        submit.click()
        assert page.locator('textarea:focus').count() == 1
        for i in range(4):
            page.locator(f'#answer{i}').fill(f'虚构回答 {i}\n"引号"与,逗号')
        page.locator('#confidence').select_option('4')
        with page.expect_download() as download:
            submit.click()
        file = directory / (mode + '.json')
        download.value.save_as(file)
        assert page.locator('textarea[readonly]').count() == 4
        with page.expect_download() as again:
            submit.click()
        assert again.value.path().read_bytes() == file.read_bytes()
    entry = dict(seen=False, hinted=False)
    manifest = dict(caseId=key, version=revision, cohort='demo', declined=0, withdrawn=0,
                    people=[dict(code='P001', consent=True, main=dict(file='main.json', **entry),
                                 transfer=dict(file='transfer.json', day=14, **entry))])
    (directory / 'batch.json').write_text(json.dumps(manifest), encoding='utf-8')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--bank', type=Path, help='External instructor bank. Omit to test with a public fixture.')
    cli.add_argument('--file-url', action='store_true', help='Use file URLs on machines that permit local navigation.')
    args = cli.parse_args()
    if not __debug__:
        cli.error('Run without -O to enable assertions')
    for lang in ('en', 'zh'):
        verify(lang, args)


def verify(lang, args):
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        root = Path(tmp)
        bank = args.bank.resolve() if args.bank else root / 'fixture.json'
        if not args.bank:
            run('--input-type=module', '-e', """
              import { writeFileSync } from 'node:fs';
              import { assignments } from './library/assignments/tasks.ts';
              const task = { ...assignments.C105, title:'演练', format:'教学记录', goal:'核对导出' };
              writeFileSync(process.argv[1], JSON.stringify({ F99: task }));
            """, bank)
        pages = root / 'pages'
        options = ['--lang', 'zh'] if lang == 'zh' else []
        run('scripts/export_worksheets.ts', '--bank', bank, '--out', pages, *options)
        data = json.loads(bank.read_text(encoding='utf-8-sig'))
        binary = os.getenv('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        browser = pw.chromium.launch(executable_path=binary)
        page = browser.new_page(offline=True)
        page.set_default_timeout(10000)
        failures = []
        page.on('pageerror', lambda _: failures.append('runtime'))
        page.on('request', lambda r: None if r.url.startswith(('blob:', 'file:')) else failures.append('network'))
        for key, item in data.items():
            dest = root / key
            dest.mkdir()
            check(page, pages, dest, key, item['version'], args.file_url, lang)
            run('scripts/prepare_assignment_review.ts', '--input', dest / 'batch.json', '--bank', bank,
                '--out', dest / 'packet', *options)
        browser.close()
        assert not failures, failures
        print(f'Offline files ({lang}): {len(data) * 2} pages, {len(data) * 4} downloads, {len(data)} pairs imported.')


if __name__ == '__main__':
    main()
