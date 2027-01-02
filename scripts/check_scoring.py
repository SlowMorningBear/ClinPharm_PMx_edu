"""Return two anonymous score sheets through offline Chromium and verify the day 14 report."""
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
REASON = '=1+1,"虚构判断依据"\n第二行'


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)


def read_csv(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.reader(stream, strict=True))


def check(page, packet, i, file_url, screenshots, lang):
    en = lang == 'en'
    folder = packet / f'reviewer-{i}'
    html = folder / 'scores.html'
    theme, width = ('light', 1200) if i == 1 else ('dark', 320)
    page.set_viewport_size({'width': width, 'height': 850})
    page.emulate_media(color_scheme=theme)

    def open_page():
        if file_url:
            page.goto(html.as_uri())
        else:
            page.goto('about:blank')
            page.set_content(html.read_text(encoding='utf-8'))
        expect(page.locator('#progress')).to_contain_text('0 / 3')

    def download(button, dest):
        with page.expect_download() as event:
            page.locator(button).click()
        event.value.save_as(dest)

    open_page()
    expect(page.locator('html')).to_have_attribute('lang', 'en' if en else 'zh-CN')
    expect(page.locator('#save')).to_have_text('Export draft' if en else '导出草稿')
    expect(page.locator('#load')).to_have_text('Import draft' if en else '导入草稿')
    expect(page.locator('#missing')).to_have_text('First incomplete' if en else '首个未完成')
    payload = json.loads(page.locator('#data').text_content())
    code = '甲乙'[i-1]
    assert set(payload) == {'packet', 'reviewer', 'title', 'phases', 'dimensions'}
    assert payload['reviewer'] == code and ('Fictional demo' if en else '虚构演练') in payload['title']
    expect(page.locator('#csv')).to_have_text('Export scores CSV' if en else '导出评分表 CSV')
    assert page.locator('#major label').all_text_contents() == (['Yes', 'No'] if en else ['是', '否'])
    source = (folder / 'works.txt').read_text(encoding='utf-8')
    empty = read_csv(folder / 'scores.csv')
    cases = []
    for phase in payload['phases']:
        assert set(phase) == {'label', 'brief', 'table', 'prompts', 'reference', 'works'}
        for entry in phase['works']:
            assert set(entry) == {'work', 'answers'} and ('Submission ' if en else '作品 ') + entry['work'] in source
            assert all(json.dumps(s, ensure_ascii=False) in source for s in entry['answers'])
            cases.append((phase, entry))
    assert [entry['work'] for _, entry in cases] == [r[2] for r in empty[1:]]
    assert len(cases) == 3 and [len(p['works']) for p in payload['phases']] == [2, 1]
    assert not any(t in html.read_text(encoding='utf-8') for t in ('P001', 'A-main.json', 'submittedAt', 'hinted'))

    zero = page.locator('input[name=d0][value="0"]')
    zero.press('Space')
    page.locator('#csv').press('Enter')
    expect(page.locator('#number')).to_be_focused()
    expect(page.locator('#status')).to_contain_text('incomplete' if en else '未完成')
    page.locator('#reason').fill(REASON)
    draft = packet / f'draft-{i}.json'
    download('#save', draft)
    open_page()
    if i == 2:
        page.locator('#file').set_input_files(packet / 'draft-1.json')
        expect(page.locator('#status')).to_contain_text('Draft not imported' if en else '未导入')
        expect(page.locator('#reason')).to_have_value('')
    page.locator('#file').set_input_files(draft)
    expect(page.locator('#status')).to_contain_text('Draft imported' if en else '已导入')
    expect(zero).to_be_checked()
    expect(page.locator('#reason')).to_have_value(REASON)
    for j, (phase, entry) in enumerate(cases):
        expect(page.locator('#number')).to_contain_text(entry['work'])
        assert page.locator('#brief').text_content() == phase['brief']
        assert page.locator('.answer').all_text_contents() == entry['answers']
        assert page.locator('aside').all_text_contents() == [
            ('Scoring guide · ' if en else '评阅要点　') + s for s in phase['reference']]
        assert bool(re.search(r'[\u4e00-\u9fff]', page.locator('#questions').inner_text())) != en
        assert page.locator('fieldset').count() == 5
        scores = [0, 1, 2, 0] if j < 2 else ([2, 1, 2, 0] if i == 1 else [1, 2, 2, 0])
        for k, score in enumerate(scores):
            page.locator(f'input[name=d{k}][value="{score}"]').check()
        page.locator('input[name=major][value="否"]').check()
        page.locator('#reason').fill(REASON)
        expect(page.locator('#progress')).to_contain_text(f'{j + 1} / 3')
        assert page.evaluate("""() => [document.documentElement, ...document.querySelectorAll(
          'article, header, section, fieldset, button, footer, .row')].every(
            el => el.scrollWidth <= el.clientWidth + 1)"""), (i, j)
        if j == 0:
            page.locator('#missing').press('Enter')
            expect(page.locator('#number')).to_contain_text(cases[1][1]['work'])
            page.locator('#prev').click()
            expect(zero).to_be_checked()
        if j < 2:
            page.locator('#next').press('Enter')
    expect(page.locator('#missing')).to_be_disabled()
    expect(page.locator('#next')).to_be_disabled()
    if screenshots:
        page.screenshot(path=screenshots / f'scoring-{lang}-{theme}.png', full_page=True)
    sheet = folder / 'scores.csv'
    download('#csv', sheet)
    expect(page.locator('#exportInfo')).to_contain_text('Check your downloads for scores.csv' if en else '请确认 scores.csv')
    actual = read_csv(sheet)
    assert len(actual) == len(empty) and actual[0] == empty[0]
    assert all(r[:3] == e[:3] and r[-1] == "'" + REASON.replace('\n', '\r\n')
               for r, e in zip(actual[1:], empty[1:]))


def verify_dispute(root, packet):
    report = [sys.executable, '-I', 'scripts/report_assignment_review.py', packet]
    before, after = root / 'before', root / 'after'
    run(*report, '--out', before)
    summary = (before / 'summary.md').read_text(encoding='utf-8')
    assert '有两份定稿可配对 0' in summary and '| 尚待裁决 | 1/2 |' in summary
    rows = read_csv(before / 'decisions.csv')
    assert len(rows) == 2 and rows[1][2:4] == ['2/1/2/0/否', '1/2/2/0/否']
    rows[1][5:] = ['2', '1', '2', '0', '否', '演练裁决依据', 'R1', '是']
    decisions = root / 'decisions.csv'
    with decisions.open('x', encoding='utf-8-sig', newline='') as stream:
        csv.writer(stream).writerows(rows)
    run(*report, '--out', after, '--decisions', decisions)
    summary = (after / 'summary.md').read_text(encoding='utf-8')
    assert '有两份定稿可配对 1' in summary and '差值分布　2 共 1 份' in summary
    assert '建议修订量表 1/1' in summary and '虚构判断依据' not in summary and '演练裁决依据' not in summary
    assert len(read_csv(after / 'decisions.csv')) == len(read_csv(after / 'pending.csv')) == 1


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--file-url', action='store_true', help='Navigate to local files when permitted')
    cli.add_argument('--out', type=Path, help='Optional screenshots of the synthetic batch')
    args = cli.parse_args()
    if not __debug__:
        cli.error('Run without -O to enable assertions')
    if args.out:
        args.out.mkdir(mode=0o700)
    for lang in ('en', 'zh'):
        verify(lang, args)


def verify(lang, args):
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        root = Path(tmp)
        packet = root / 'packet'
        prepare = ['node', '--import', 'tsx', 'scripts/prepare_assignment_review.ts']
        if lang == 'zh':
            prepare.extend(['--lang', lang])
        run(*prepare, '--demo', 'C105', '--out', root / 'input')
        run(*prepare, '--input', root / 'input/batch.json', '--out', packet)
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
        verify_dispute(root, packet)
        print(f'Offline scoring ({lang}): 2 reviewers, 3 synthetic works, 2 drafts, 2 CSV returns, 1 dispute, 1 day 14 pair.')


if __name__ == '__main__':
    main()
