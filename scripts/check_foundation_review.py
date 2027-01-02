"""Run both blind review pages offline with synthetic answers, then check the real comparison."""
import argparse
import csv
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def open_page(page, html, file_url):
    if file_url:
        page.goto(html.as_uri())
    else:
        page.goto('about:blank')
        page.set_content(html.read_text(encoding='utf-8'))
    expect(page.locator('#progress')).to_contain_text('0 / 40')


def download(page, button, dest):
    with page.expect_download() as event:
        page.locator(button).click()
    event.value.save_as(dest)


def check(page, packet, i, file_url, screenshots, lang):
    en = lang == 'en'
    code = '甲乙'[i-1]
    folder = packet / f'reviewer-{i}'
    html = folder / 'review.html'
    theme, width = ('light', 1200) if i == 1 else ('dark', 320)
    page.set_viewport_size({'width': width, 'height': 850})
    page.emulate_media(color_scheme=theme)
    open_page(page, html, file_url)
    expect(page.locator('html')).to_have_attribute('lang', 'en' if en else 'zh-CN')
    expect(page.locator('#save')).to_have_text('Export draft' if en else '导出草稿')
    expect(page.locator('#load')).to_have_text('Import draft' if en else '导入草稿')
    expect(page.locator('#missing')).to_have_text('First incomplete' if en else '首个未完成')
    payload = json.loads(page.locator('#data').text_content())
    assert set(payload) == {'packetId', 'reviewer', 'items'} and payload['reviewer'] == code
    expect(page.locator('#csv')).to_have_text('Export review CSV' if en else '导出评阅表 CSV')
    assert page.locator('#seen label').all_text_contents() == (['No', 'Yes', 'Unknown'] if en else ['否', '是', '未知'])
    items = payload['items']
    assert len(items) == 40 and sum(len(q['choices']) for q in items) == 128
    assert all(set(q) == {'number', 'promptZh', 'choices'} for q in items)
    pages = (folder / 'questions.md').read_text(encoding='utf-8').split('\n\n## ')[1:]
    assert len(pages) == 40
    if screenshots:
        page.screenshot(path=screenshots / f'review-{lang}-{theme}.png', full_page=True)

    page.locator('#csv').press('Enter')
    expect(page.locator('input[name=choice]').first).to_be_focused()
    page.keyboard.press('Space')
    page.locator('#reason').fill('=1+1,虚构依据\n"第二行"')
    page.locator('#seen input[value="否"]').check()
    draft = packet / f'draft-{i}.json'
    download(page, '#save', draft)
    open_page(page, html, file_url)
    if i == 2:
        page.locator('#file').set_input_files(packet / 'draft-1.json')
        expect(page.locator('#status')).to_contain_text('Draft not imported' if en else '未导入')
        expect(page.locator('#reason')).to_have_value('')
    page.locator('#file').set_input_files(draft)
    expect(page.locator('#status')).to_contain_text('Draft imported' if en else '已导入')
    expect(page.locator('input[name=choice]').first).to_be_checked()
    expect(page.locator('#reason')).to_have_value('=1+1,虚构依据\n"第二行"')
    page.locator('#missing').click()
    expect(page.locator('#number')).to_contain_text('Q02')
    page.locator('#prev').press('Enter')

    for j, (item, printed) in enumerate(zip(items, pages)):
        expect(page.locator('#number')).to_contain_text(item['number'])
        options = page.locator('#choice label').all_text_contents()
        assert bool(re.search(r'[\u4e00-\u9fff]', printed)) != en
        assert options[-1] == ('Needs review' if en else '待核') and len(options) == len(item['choices']) + 1
        assert printed.rstrip('\n') == '\n\n'.join(
            [item['number'], page.locator('#prompt').text_content(), '\n'.join(options[:-1])])
        if j:
            choice = '待核' if i == 1 and j == 1 else '2' if i == 2 and j == 2 else '1'
            page.locator(f'#choice input[value="{choice}"]').check()
            page.locator('#reason').fill('虚构判断依据')
            page.locator('#seen input[value="否"]').check()
            if choice == '待核':
                page.locator('#other input[value="2"]').check()
                page.locator('#gap').fill('仅用于演练')
        assert page.evaluate("""() => [document.documentElement, ...document.querySelectorAll(
            'article, section, fieldset, label, button, footer')].every(
              el => !el.getClientRects().length || el.scrollWidth <= el.clientWidth + 1)"""), (i, j)
        if j < len(items) - 1:
            page.locator('#next').press('Enter')
    expect(page.locator('#progress')).to_contain_text('40 / 40')
    expect(page.locator('#next')).to_be_disabled()
    sheet = folder / 'review.csv'
    download(page, '#csv', sheet)
    with sheet.open(encoding='utf-8-sig', newline='') as file:
        rows = list(csv.reader(file, strict=True))
    assert len(rows) == 41 and rows[1][4] == "'=1+1,虚构依据\r\n\"第二行\""
    assert all(r[:3] == [payload['packetId'], code, q['number']] for r, q in zip(rows[1:], items))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--file-url', action='store_true', help='Navigate to local files when permitted')
    cli.add_argument('--out', type=Path, help='Optional screenshots of a blank synthetic batch')
    args = cli.parse_args()
    if not __debug__:
        cli.error('Run without -O to enable assertions')
    if args.out:
        args.out.mkdir(mode=0o700)
    for lang in ('en', 'zh'):
        verify(lang, args)


def verify(lang, args):
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        packet = Path(tmp) / 'packet'
        subprocess.run(['node', '--import', 'tsx', 'scripts/foundation_review.ts', '--seed', 'public-fixture',
                        '--out', packet, *([] if lang == 'en' else ['--lang', lang])],
                       cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
        binary = os.getenv('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        browser = pw.chromium.launch(executable_path=binary)
        failures = []
        for i in (1, 2):
            page = browser.new_page(offline=True)
            page.set_default_timeout(7000)
            page.on('pageerror', lambda _: failures.append('runtime'))
            page.on('request', lambda r: None if r.url.startswith(('blob:', 'file:')) else failures.append('network'))
            check(page, packet, i, args.file_url, args.out, lang)
            page.close()
        browser.close()
        assert not failures, failures
        subprocess.run([sys.executable, '-I', 'scripts/compare_foundation_reviews.py', packet],
                       cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
        summary = (packet / 'owner/comparison/summary.md').read_text(encoding='utf-8')
        assert '| 双方都选序号 | 39/40 | 38/39 | 1/39 |' in summary
        assert '任一人待核 1/40' in summary and '虚构' not in summary
        comparison = packet / 'owner/comparison'
        with (comparison / 'differences.csv').open(encoding='utf-8-sig', newline='') as stream:
            rows = list(csv.reader(stream, strict=True))
        assert '甲待核' in rows[2][12] and '核查分歧' in rows[3][12]
        rows[2][-4:] = ['虚构证据', '虚构结论', '虚构理由', 'v1']
        follow_up = packet / 'owner/follow-up.csv'
        with follow_up.open('x', encoding='utf-8-sig', newline='') as stream:
            csv.writer(stream).writerows(rows)
        checked = packet / 'owner/checked'
        subprocess.run([sys.executable, '-I', 'scripts/compare_foundation_reviews.py', packet,
                        '--follow-up', follow_up, '--out', checked],
                       cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
        report = (checked / 'summary.md').read_text(encoding='utf-8')
        assert '全册已登记 1/40' in report and '虚构' not in report
        assert 'Q03' in report.split('尚待登记的标记题')[-1]
        print(f'Blind review ({lang}): 2 offline pages, 80 questions, 2 drafts, 2 CSV returns, 39 pairs, 1 follow-up.')


if __name__ == '__main__':
    main()
