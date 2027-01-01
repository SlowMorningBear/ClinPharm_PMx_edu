#!/usr/bin/env python3
"""Switch the live application between English and Chinese without losing work."""
import argparse
import json
import os
import shutil
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

from measure_routes import local_only, new_page, serve

KEY = 'ClinPharm_PMx_edu_language_v1'
PROFILE = 'ClinPharm_PMx_edu_learning_profile_v1'


def check(browser, site, out):
    page = new_page(browser, throttle=False, language='en')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    local_only(page, site, errors)
    switch = page.locator('[data-language-switch]')
    main = page.locator('main')

    def state():
        return page.evaluate("""key => [location.href, localStorage.getItem(key),
            sessionStorage.getItem('ClinPharm_PMx_edu_lesson_position_v1'), performance.timeOrigin]""", PROFILE)

    def toggle():
        before = state()
        en = page.locator('html').get_attribute('lang') == 'en'
        switch.press('Enter')
        expect(page.locator('html')).to_have_attribute('lang', 'zh-CN' if en else 'en')
        expect(switch).to_have_text('English' if en else '中文')
        assert page.evaluate('k => localStorage.getItem(k)', KEY) == ('zh' if en else 'en')
        assert before == state(), 'Locale changes must not reload, navigate or write progress'

    def go(route, marker):
        page.goto(site + '#/' + route)
        expect(main).to_contain_text(marker)
        residue = main.evaluate(r"""m => m.innerText.split('\n').filter(s => /[\u3400-\u9fff]/.test(s))""")
        assert not residue, (route, residue[:2])

    try:
        page.goto(site)
        expect(switch).to_have_text('中文')
        expect(page.locator('html')).to_have_attribute('lang', 'en')
        expect(page.locator('[data-start-lesson]')).to_have_text('Start lesson · C105')
        page.locator('#practice > summary').click()
        skills = page.locator('#practice dl')
        expect(skills).to_have_attribute('aria-label', 'Summary of six skill scores')
        expect(skills.locator('dd')).to_have_count(6)
        toggle()
        expect(skills).to_have_attribute('aria-label', '六维练习摘要')
        expect(skills.locator('dd')).to_have_count(6)
        expect(page.locator('#practice')).to_have_attribute('open', '')
        page.reload()
        expect(page.locator('[data-start-lesson]')).to_have_text('开始第一课 · C105')
        toggle()

        go('catalog', 'Case library')
        search = main.get_by_role('searchbox')
        search.fill('非房室')
        expect(main.get_by_role('status')).to_contain_text('/ 118')
        matches = main.get_by_role('status').inner_text().split('/')[0].split()[-1]
        assert int(matches) > 0
        toggle()
        expect(search).to_have_value('非房室')
        expect(main.get_by_role('status')).to_contain_text(matches + ' / 118')
        toggle()

        go('case/C105/act2', 'Submit and see feedback')
        options = page.locator('#decision-main button[aria-pressed]')
        titles = options.all_inner_texts()
        options.nth(1).click()
        toggle()
        expect(options.nth(1)).to_have_attribute('aria-pressed', 'true')
        toggle()
        assert titles == options.all_inner_texts()
        page.locator('#decision-main').get_by_role('button', name='Submit and see feedback').click()
        expect(options.nth(1)).to_contain_text('Your answer')
        main.get_by_role('button', name='Mark complete').click()
        expect(main.get_by_role('button', name='Completed', exact=True)).to_be_visible()
        toggle()
        expect(options.nth(1)).to_contain_text('你的提交')
        toggle()
        saved = json.loads(state()[1])
        assert 'C105' in saved['completedCaseIds']
        assert saved['caseDecisions']['C105']['main']['attempts'] == 1

        go('case/C105/act3', 'Case settings loaded')
        slider = main.locator('input[type=range]:enabled').first
        previous = slider.input_value()
        slider.press('ArrowRight')
        if slider.input_value() == previous:
            slider.press('ArrowLeft')
        changed = slider.input_value()
        assert changed != previous
        field = page.locator('#C105-E1 input').first
        field.fill('8')
        for _ in range(2):
            field.evaluate("el => el.scrollIntoView({block: 'center'})")
            toggle()
            expect(field).to_be_in_viewport()
            expect(slider).to_have_value(changed)
            expect(field).to_have_value('8')

        go('case/C105/act5', 'Download data (CSV)')
        sheet = page.locator('#assignment-main')
        answer = sheet.locator('textarea').first
        sample = 'Review the terminal samples · 核对采样'
        answer.fill(sample)
        sheet.locator('select').select_option('3')
        for _ in range(2):
            toggle()
            expect(answer).to_have_value(sample)
            expect(sheet.locator('select')).to_have_value('3')

        go('campaign?archetype=CD3_TCE&seed=202604', 'Start all eight stages')
        main.get_by_role('button', name='Start all eight stages').click()
        previous_size = page.viewport_size
        page.set_viewport_size({'width': 320, 'height': 800})
        for _ in range(2):
            expect(main).to_contain_text('1C. IND')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'FIH panel overflow'
            tables = main.locator('[role="region"][tabindex="0"] > table')
            expect(tables).to_have_count(2)
            for table in tables.all():
                assert table.evaluate("""t => t.scrollWidth > t.parentElement.clientWidth &&
                    getComputedStyle(t.parentElement).overflowX === 'auto' &&
                    [...t.tBodies[0].rows].every(r => [...r.cells].slice(1, 5).filter(cell => /^[0-9]/.test(cell.innerText)).every(cell => {
                      const range = document.createRange()
                      range.selectNodeContents(cell)
                      return new Set([...range.getClientRects()].map(rect => rect.top)).size <= 1
                    }))"""), 'A numeric cell wraps or a table has no local scroll area'
            toggle()
        page.set_viewport_size(previous_size)
        expect(main).to_contain_text('#202604')

        go('sandbox/pmx_clinic', 'QC-01')
        modes = page.get_by_role('tablist', name='PMx Clinic Modes').get_by_role('tab')
        modes.first.press('End')
        for _ in range(2):
            toggle()
            expect(modes.last).to_have_attribute('aria-selected', 'true')

        go('vault', 'Common pitfalls')
        query = main.get_by_role('searchbox')
        query.fill('FDA')
        toggle()
        expect(query).to_have_value('FDA')
        toggle()
        go('vault?tab=audit', 'Sources and teaching materials')
        page.locator('main details').first.locator('summary').click()
        toggle()
        expect(page.locator('main details').first).to_have_attribute('open', '')
        toggle()
        go('not-a-page', 'Invalid link')
        toggle()
        expect(main).to_contain_text('链接无效')
        assert not errors, errors
    except Exception:
        if out:
            out.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=out / 'language-switch.png')
        raise
    finally:
        page.close()

    blocked = browser.new_page(locale='zh-CN')
    blocked.add_init_script("""Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Blocked', 'SecurityError') }
    })""")
    blocked.goto(site)
    expect(blocked.locator('[data-start-lesson]')).to_contain_text('Start lesson')
    blocked.locator('[data-language-switch]').click()
    expect(blocked.locator('[data-start-lesson]')).to_contain_text('开始第一课')
    blocked.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dist', type=Path)
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    chrome = os.getenv('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with serve(args.dist) as local_site, sync_playwright() as pw:
        app = pw.chromium.launch(executable_path=chrome)
        check(app, local_site, args.out)
        app.close()
    print('PASS English default, persistent language, live bilingual progress and blocked storage')
