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

from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
from measure_routes import local_only, serve

EXPECTED = set('C105 C70 C01 C90 C104 C02 C113 C06 C38 C117 C47 C52 C61'.split())
MODES = {'main': '主作业', 'transfer': '迁移题'}

def check_layout(sheet):
    assert sheet.evaluate("""s => [document.documentElement, document.querySelector('#assignment'),
      s, ...s.querySelectorAll('form, textarea, p, button, section, summary')]
      .filter(el => !el.closest('details:not([open]) > :not(summary)')).every(
      el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth + 1)"""), 'horizontal overflow'


def submit(sheet, mode):
    fields = sheet.locator('textarea')
    confidence = sheet.locator('form select')
    submit_button = button(sheet, '在本页提交并锁定')
    review = sheet.get_by_role('region', name='参考答案与自评')
    error = sheet.locator('p[id$="-error"]')

    def reject(field):
        submit_button.press('Enter')
        expect(field).to_be_focused()
        expect(field).to_have_attribute('aria-invalid', 'true')
        expect(field).to_be_in_viewport()
        expect(error).to_be_in_viewport()
        expect(error).to_have_text('请选择作答信心。' if field is confidence else '请填写这一项，不能只写空格。')
        expect(field).to_have_accessible_description(error.inner_text())
        assert not sheet.get_by_role('alert').count(), 'Duplicate feedback on focus'
        assert not button(sheet, '下载作品 JSON').count() and not review.count()

    assert fields.count() == 4 and not confidence.input_value() and not review.count()
    assert not button(sheet, '查看参考答案与自评').count()
    check_layout(sheet)
    reject(fields.first)
    responses = []
    for index in range(4):
        field = fields.nth(index)
        dimension, prompt = field.evaluate("""el => {
          const label = el.labels[0];
          return [label.querySelector('strong').textContent.split(' · ')[1], label.lastChild.textContent.trim()];
        }""")
        answer = f'={sheet.get_attribute("id")},{index}\n"复核"'
        responses.append(dict(dimension=dimension, prompt=prompt, answer=answer))
        field.fill('  ' + answer + '  ')
    reject(confidence)
    level = 1 if mode == 'main' else 5
    confidence.select_option(str(level))
    assert not error.count()
    fields.nth(2).fill(' \n  ')
    reject(fields.nth(2))
    fields.nth(2).fill(responses[2]['answer'])
    assert not error.count() and not sheet.locator('[aria-invalid=true]').count()
    submit_button.press('Enter')
    export = button(sheet, '下载作品 JSON')
    expect(export).to_be_focused()
    assert not sheet.locator('input[type=file]').count()
    expect(export).to_have_accessible_description(sheet.get_by_role('status').inner_text())
    assert fields.evaluate_all('xs => xs.every(x => x.readOnly)') and confidence.is_disabled()
    assert not submit_button.count() and not review.count()
    export.press('Tab')
    show = button(sheet, '查看参考答案与自评')
    expect(show).to_be_focused()
    show.press('Enter')
    scores = review.locator('select')
    references = review.locator('p:has(strong)')
    assert references.count() == scores.count() == 4
    marks = [0, 0, 0, 0] if mode == 'main' else [0, 1, 2, 2]
    for i, score in enumerate(marks):
        field = scores.nth(i)
        ref = ' '.join(references.nth(i).text_content().split())
        expect(field).to_have_accessible_description(ref)
        assert not field.input_value() and '自评合计' not in review.inner_text()
        field.select_option(str(score))
    total = f'自评合计 {sum(marks)} / 8'
    assert total in review.get_by_role('status').inner_text()
    button(sheet, '收起参考答案与自评').press('Enter')
    expect(show).to_be_focused()
    assert not review.count()
    show.press('Space')
    assert total in review.inner_text()
    check_layout(sheet)
    return dict(responses=responses, total=total, confidence=level, brief=sheet.locator('p').first.inner_text(),
                table=sheet.locator('tr').evaluate_all('rows => rows.map(r => [...r.cells].map(c => c.textContent))'))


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
        toggle.press('Enter')
        expect(toggle).to_be_focused()
        assert toggle.get_attribute('aria-pressed') == 'true'
        panel = page.locator('#' + toggle.get_attribute('aria-controls'))
        sheet = panel.locator(':scope > div')
        expect(sheet.get_by_role('form', name=MODES[mode] + '回答')).to_be_visible()
        assert sheet.is_visible() and studio.locator('form:visible').count() == 1
        return sheet

    # A partly completed answer must stay in its own worksheet.
    main = choose('main')
    main.locator('textarea').first.fill('未提交草稿')
    main.locator('summary').click()
    draft = download(page, main, '下载草稿', '.draft.json')
    assert json.loads(draft)['answers'] == ['未提交草稿', '', '', '']
    file = {'name': 'test.draft.json', 'mimeType': 'application/json', 'buffer': draft.encode('utf-8')}
    transfer = choose('transfer')
    assert not transfer.locator('textarea').first.input_value()
    transfer.locator('textarea').first.fill('迁移题草稿')
    transfer.locator('summary').click()
    transfer.locator('input[type=file]').set_input_files(file)
    expect(transfer.get_by_text('草稿不匹配', exact=False)).to_be_visible()
    check_layout(transfer)
    assert transfer.locator('textarea').first.input_value() == '迁移题草稿'
    main = choose('main')
    main.locator('textarea').first.fill('尚未替换')
    main.locator('summary').click()
    picker = main.locator('input[type=file]')
    picker.set_input_files(file)
    button(main, '取消恢复').click()
    assert main.locator('textarea').first.input_value() == '尚未替换'
    picker.set_input_files(file)
    button(main, '确认恢复').press('Enter')
    expect(main.locator('textarea').nth(1)).to_be_focused()
    check_layout(main)
    saved = {}
    for mode in MODES:
        sheet = choose(mode)
        field = sheet.locator('textarea').first
        assert field.input_value() == ('未提交草稿' if mode == 'main' else '迁移题草稿')
        field.fill('')
        saved[mode] = submit(sheet, mode)
        check_files(page, sheet, saved[mode], cid, mode, title)
    assert saved['main']['table'] != saved['transfer']['table']
    # Reset the main worksheet before revisiting the transfer submission.
    for mode, expected in saved.items():
        sheet = choose(mode)
        assert [s.strip() for s in sheet.locator('textarea').evaluate_all('xs => xs.map(x => x.value)')] == [
            r['answer'] for r in expected['responses']]
        assert expected['total'] in sheet.inner_text()
        restart = button(sheet, '重做本题')
        restart.press('Enter')
        cancel = button(sheet, '取消')
        expect(cancel).to_be_focused()
        expect(sheet.get_by_role('group')).to_have_accessible_name('将清除' + MODES[mode] + '的回答及自评。')
        cancel.press('Escape' if mode == 'main' else 'Enter')
        expect(restart).to_be_focused()
        assert expected['total'] in sheet.inner_text()
        restart.press('Enter')
        expect(cancel).to_be_focused()
        if cid == 'C113':
            # Changing the language keeps the active task and its pending choice.
            # Leaving the task must discard only the pending reset.
            switch = page.locator('[data-language-switch]')
            switch.click()
            expect(button(sheet, 'Confirm reset')).to_be_visible()
            expect(sheet).to_contain_text('Self-assessment total')
            switch.click()
            expect(cancel).to_be_visible()
            assert expected['total'] in sheet.inner_text()
        choose('transfer' if mode == 'main' else 'main')
        assert not sheet.locator('[role=group]').count()
        choose(mode)
        assert not cancel.count() and expected['total'] in sheet.inner_text()
        restart.press('Enter')
        cancel.press('Tab')
        expect(button(sheet, '确认清除')).to_be_focused()
        page.keyboard.press('Enter')
        expect(sheet.locator('textarea').first).to_be_focused()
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
        page.add_init_script("localStorage.setItem('ClinPharm_PMx_edu_language_v1', 'zh')")
        page.set_default_timeout(10000)
        errors = []
        page.on('pageerror', lambda error: errors.append(f'{page.url}: {error}'))
        local_only(page, origin, errors)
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
