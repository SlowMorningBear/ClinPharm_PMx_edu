#!/usr/bin/env python3
"""Exercise the map's assignment links and actual browser downloads in a local build.

Run python3 scripts/check_assignments.py dist with Python Playwright and Chromium.
No learner data or network services are needed. Only synthetic responses are used.
"""
import argparse
import csv
import io
import json
import os
import shutil
import sys
from datetime import datetime
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
from measure_routes import serve

EXPECTED = set('C105 C70 C01 C90 C104 C02 C113 C06 C38 C117 C47 C52 C61'.split())
MODES = {'main': '主作业', 'transfer': '迁移题'}

# Dispatch native edits for React's controlled fields, allowing a render between
# actions. Downloads, map navigation and mode changes use Playwright directly.
SUBMIT = r"""
async (sheet, mode) => {
  const check = (ok, msg) => { if (!ok) throw new Error(sheet.id + ' ' + msg); };
  const all = s => [...sheet.querySelectorAll(s)];
  const click = async e => { e.click(); await Promise.resolve(); };
  const edit = async (e, text) => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, text);
    e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    await Promise.resolve();
  };
  const fields = all('textarea'), confidence = sheet.querySelector('form select');
  const submit = sheet.querySelector('button[type=submit]');
  const review = () => sheet.querySelector('section[aria-label="参考答案与自评"]');
  const button = label => all('button').find(e => e.textContent === label);
  const fits = el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth + 1;
  const layout = () => check([document.documentElement, document.querySelector('#assignment'),
    sheet, ...all('form, textarea, p, button, section')].every(fits), 'horizontal overflow');
  const reject = async field => {
    await click(submit);
    check(sheet.querySelector('[role=alert]') && document.activeElement === field &&
      field.getAttribute('aria-invalid') === 'true' && !button('下载作品 JSON') && !review(), 'invalid work accepted');
  };
  check(fields.length === 4 && fields.every(f => !f.value && !f.readOnly)
    && !confidence.value && !review() && !button('查看参考答案与自评'), 'dirty initial state');
  layout();
  await reject(fields[0]);
  const responses = [];
  for (const [i, field] of fields.entries()) {
    const label = field.labels[0], dimension = label.querySelector('strong').textContent.split(' · ')[1];
    const answer = '=' + sheet.id + ',' + i + '\n"复核"';
    responses.push({ dimension, prompt: label.lastChild.textContent.trim(), answer });
    await edit(field, '  ' + answer + '  ');
  }
  await reject(confidence);
  const level = mode === 'main' ? '1' : '5';
  await edit(confidence, level);
  await edit(fields[2], ' \n  ');
  await reject(fields[2]);
  await edit(fields[2], responses[2].answer);
  await click(submit);
  check(fields.every(f => f.readOnly) && confidence.disabled && !submit.isConnected
    && !review() && !sheet.querySelector('[role=alert]'), 'submit did not lock');
  await click(button('查看参考答案与自评'));
  const scores = [...review().querySelectorAll('select')], marks = mode === 'main' ? [0, 0, 0, 0] : [0, 1, 2, 2];
  check(scores.length === 4 && scores.every(s => !s.value) &&
    [...review().querySelectorAll('p strong')].every(e => e.parentElement.textContent.length > e.textContent.length),
    'missing reference or scores');
  for (const [i, field] of scores.entries()) {
    check(!review().textContent.includes('自评合计'), 'premature total');
    await edit(field, String(marks[i]));
  }
  const total = '自评合计 ' + marks.reduce((a, b) => a + b) + ' / 8';
  check(review().textContent.includes(total), 'zero or mixed ratings not counted');
  await click(button('收起参考答案与自评'));
  check(!review(), 'review not collapsed');
  await click(button('查看参考答案与自评'));
  check(review().textContent.includes(total), 'ratings lost');
  layout();
  return { responses, total, confidence: Number(level), brief: sheet.querySelector('p').textContent,
    table: all('table tr').map(row => [...row.cells].map(cell => cell.textContent)) };
}
"""


def button(root, label):
    return root.get_by_role('button', name=label, exact=True)


def download(page, sheet, label, suffix):
    with page.expect_download() as event:
        button(sheet, label).click()
    file = event.value
    assert file.suggested_filename == sheet.get_attribute('id') + suffix
    return file.path().read_text(encoding='utf-8-sig')


def check_files(page, sheet, expected, cid, mode, title):
    # Export after marking. The CSV must contain only the visible input rows.
    data = download(page, sheet, '下载原始表格 CSV', '.csv')
    assert list(csv.reader(io.StringIO(data))) == expected['table']
    work = json.loads(download(page, sheet, '下载作品 JSON', '.json'))
    assert set(work) == {'id', 'mode', 'version', 'title', 'format', 'goal', 'brief',
                         'table', 'confidence', 'submittedAt', 'responses'}
    assert (work['id'], work['mode'], work['title']) == (cid, mode, title)
    assert sheet.get_attribute('id') == f"{cid}-{mode}-v{work['version']}"
    assert datetime.fromisoformat(work['submittedAt'].replace('Z', '+00:00')).tzinfo
    intro = page.locator('#assignment > p').nth(1).text_content()
    assert work['goal'] in intro and work['format'] in intro
    for key in ('brief', 'table', 'confidence', 'responses'):
        assert work[key] == expected[key], (cid, mode, key)


def exercise(page, cid, title):
    studio = page.locator('#assignment')
    studio.locator('h2').wait_for()
    assert page.url.endswith(f'#/case/{cid}/act5') and studio.locator('h2').inner_text() == title

    def choose(mode):
        toggle = button(studio, MODES[mode])
        toggle.click()
        assert toggle.get_attribute('aria-pressed') == 'true'
        sheet = studio.locator(f'div[id^="{cid}-{mode}-v"]')
        assert sheet.is_visible() and studio.locator('form:visible').count() == 1
        return sheet

    saved = {}
    for mode in MODES:
        sheet = choose(mode)
        saved[mode] = sheet.evaluate(SUBMIT, mode)
        check_files(page, sheet, saved[mode], cid, mode, title)
    assert saved['main']['table'] != saved['transfer']['table']
    # Reset the main worksheet before revisiting the transfer submission.
    for mode, expected in saved.items():
        sheet = choose(mode)
        assert [s.strip() for s in sheet.locator('textarea').evaluate_all('xs => xs.map(x => x.value)')] == [
            r['answer'] for r in expected['responses']]
        assert expected['total'] in sheet.inner_text()
        button(sheet, '重做本题').click()
        button(sheet, '取消').click()
        assert expected['total'] in sheet.inner_text()
        button(sheet, '重做本题').click()
        button(sheet, '确认清除').click()
        assert sheet.locator('textarea, select').evaluate_all(
            'xs => xs.length === 5 && xs.every(x => !x.value && !x.disabled && !x.readOnly)')
        assert button(sheet, '在本页提交并锁定').is_visible() and not sheet.locator('section').count()
        assert not button(sheet, '下载作品 JSON').count()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dist', type=Path)
    args = cli.parse_args()
    if not __debug__ or not (args.dist / 'index.html').is_file():
        cli.error('Use normal Python assertions and a built site directory.')
    with serve(args.dist.resolve()) as origin, sync_playwright() as pw:
        binary = os.environ.get('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        browser = pw.chromium.launch(executable_path=binary)
        page = browser.new_page(viewport={'width': 360, 'height': 820}, reduced_motion='reduce')
        page.set_default_timeout(10000)
        errors = []
        page.on('pageerror', lambda error: errors.append(f'{page.url}: {error}'))
        page.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(content_type='text/css', body=''))
        completed = []
        for index in range(len(EXPECTED)):
            page.goto(origin + '#/map', wait_until='domcontentloaded')
            menu = page.locator('#assignments')
            menu.locator('summary').click()
            links = menu.locator('button')
            assert links.count() == len(EXPECTED)
            link = links.nth(index)
            cid, title = link.locator('strong').inner_text().split(' · ', 1)
            assert cid in EXPECTED and cid not in completed
            print(f'Checking {cid}', file=sys.stderr, flush=True)
            link.click()
            exercise(page, cid, title)
            completed.append(cid)
        assert not errors, errors
        print(json.dumps(dict(chromium=browser.version, width=360, entries=completed,
                              worksheets=len(completed) * len(MODES), errors=errors)))
        browser.close()


if __name__ == '__main__':
    main()
