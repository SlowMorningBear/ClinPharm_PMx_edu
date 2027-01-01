#!/usr/bin/env python3
"""Exercise a synthetic legacy profile, local draft recovery and failed browser writes."""
import argparse
import json
import os
import shutil
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
from measure_routes import local_only, new_page, serve

PROFILE = 'ClinPharm_PMx_edu_learning_profile_v1'
BACKUP = 'ClinPharm_PMx_edu_before_import'
POSITION = 'ClinPharm_PMx_edu_lesson_position_v1'
ISSUE = 'C105-ISS-2'
ROUTE = '#/case/C105/act2?question=' + ISSUE
CASE = json.loads(next(Path('library/cases').glob('C105-*.json')).read_text(encoding='utf-8'))


def original(decision):
    option = next(o for o in decision['options'] if o['verdict'] == 'OPTIMAL')
    return dict(optionId=option['id'], verdict='OPTIMAL', firstAttemptOptimal=True,
                attempts=1, updatedAt='2025-01-01T00:00:00Z')


def button(parent, name):
    return parent.get_by_role('button', name=name, exact=True)


def revisit(p, site, snap):
    main = original(CASE['act2Decision'])
    issue = next(i for i in CASE['programDossier']['lifecycleIssues'] if i['issueId'] == ISSUE)
    previous = dict(main=main, mini={ISSUE: original(issue['miniDecision'])})
    raw = json.dumps(dict(schemaVersion=1, completedCaseIds=[], caseDecisions={'C105': previous}))
    p.goto(site + '#/map')
    p.evaluate('([key, raw]) => localStorage.setItem(key, raw)', [PROFILE, raw])
    p.reload()
    p.locator('#practice > summary').click()
    practice = p.locator('#practice')
    expect(practice).to_contain_text('首答最优率包含 2 道旧版题目的首次作答')
    expect(practice).not_to_contain_text('{t(')
    switch = p.locator('[data-language-switch]').first
    switch.click()
    expect(practice).to_contain_text('First-attempt scores include answers to earlier versions of 2 questions.')
    switch.click()
    expect(practice).to_have_attribute('open', '')
    assert p.evaluate('k => localStorage.getItem(k)', PROFILE) == raw
    p.locator('#practice summary', has_text='2 道题已更新').click()
    target = button(p, ISSUE)
    snap('revision', target)
    target.press('Enter')
    expect(p.locator('#decision-' + ISSUE)).to_be_focused()
    p.locator('header nav button').first.press('Enter')
    p.wait_for_url(site + '#/map')
    p.reload()
    resume = p.locator('[data-start-lesson]')
    expect(resume).to_have_text('继续学习 · C105')
    snap('resume', resume)
    resume.press('Enter')
    expect(p.locator('#decision-' + ISSUE)).to_be_focused()
    assert p.url == site + ROUTE
    assert p.evaluate('k => sessionStorage.getItem(k)', POSITION) == ROUTE
    assert p.evaluate('k => localStorage.getItem(k)', PROFILE) == raw
    assert not button(p, '重新作答本议题').count()
    options = p.locator('#decision-main button[aria-pressed]')
    expect(options).to_have_count(4)
    expect(p.get_by_text('你的提交', exact=True)).to_have_count(0)
    options.first.click()
    p.get_by_role('button', name='确认提交决策').click()
    options.nth(1).click()
    expect(options.nth(1)).to_have_attribute('aria-pressed', 'true')
    expect(options.first).to_contain_text('你的提交')
    expect(p.get_by_text('你的提交', exact=True)).to_have_count(1)
    updated = json.loads(p.evaluate('k => localStorage.getItem(k)', PROFILE))['caseDecisions']['C105']['main']
    assert (updated['attempts'], updated['firstQuestionRevision'], updated['questionRevision']) == (2, 1, 2)
    assert updated['firstAnswer']['optionId'] == main['optionId']


def copy(p, label, expected, snap=None):
    control = button(p, label)
    control.click()
    fallback = p.locator('textarea[readonly]')
    expect(fallback).to_be_visible()
    if expected:
        expect(fallback).to_have_value(expected)
    else:
        assert len(fallback.input_value()) > 30
    fallback.focus()
    assert fallback.evaluate('el => !el.selectionStart && el.selectionEnd === el.value.length')
    if snap:
        snap('copy', fallback)
    fallback.press('Escape')
    expect(control).to_be_focused()
    expect(fallback).to_have_count(0)


def drafts(p, site, snap):
    p.goto(site + '#/case/C105/act5')
    copy(p, '复制方案概要', None)
    copy(p, '一键复制英文工作模板', CASE['act5Playbook']['workplaceTemplate']['contentEn'])
    sheet = p.locator('#assignment-main')
    answer = sheet.locator('textarea').first
    sample = '先核对终末采样时间。'
    answer.fill(sample)
    sheet.locator('select').select_option('3')
    sheet.locator('summary').click()
    with p.expect_download() as event:
        button(sheet, '下载草稿').click()
    file = event.value.path()
    p.reload()
    expect(answer).to_have_value('')
    sheet.locator('summary').click()
    sheet.locator('input[type=file]').set_input_files(file)
    restore = button(sheet, '确认恢复')
    snap('draft', restore)
    restore.press('Enter')
    expect(sheet.locator('textarea').nth(1)).to_be_focused()
    expect(answer).to_have_value(sample)
    expect(sheet.locator('select')).to_have_value('3')
    assert p.evaluate('s => !JSON.stringify([localStorage, sessionStorage]).includes(s)', sample)


def replace(p, site):
    p.goto(site + '#/map')
    p.locator('#practice > summary').click()
    upload = p.locator('#practice input[type=file]')
    incoming = dict(name='profile.json', mimeType='application/json', buffer=b'{"completedCaseIds":["C105"]}')
    confirm = button(p, '备份并确认替换')
    upload.set_input_files(incoming)
    expect(confirm).to_be_visible()

    # Simulate another tab replacing only the backup while the preview is open.
    saved = p.evaluate("""([key, backup]) => {
        localStorage.setItem(backup, '{ "completedCaseIds": ["C13"] }')
        return [localStorage.getItem(key), localStorage.getItem(backup)]
    }""", [PROFILE, BACKUP])
    confirm.click()
    expect(p.get_by_text('另一个页面已修改档案', exact=False)).to_be_visible()
    assert saved == p.evaluate('keys => keys.map(k => localStorage.getItem(k))', [PROFILE, BACKUP])

    # Read the new backup before testing quota rollback, otherwise the stale
    # snapshot guard would reject the operation before either write.
    p.reload()
    p.locator('#practice > summary').click()
    upload.set_input_files(incoming)
    p.evaluate("""key => {
        const write = Storage.prototype.setItem
        window.restoreWrites = () => { Storage.prototype.setItem = write }
        Storage.prototype.setItem = function (name, value) {
            if (name === key) throw new DOMException("Full", "QuotaExceededError")
            write.call(this, name, value)
        }
    }""", PROFILE)
    confirm.click()
    expect(p.get_by_text('未能保存新档案', exact=False)).to_be_visible()
    expect(p.get_by_text('可用空间不足', exact=False)).to_be_visible()
    assert saved == p.evaluate('keys => keys.map(k => localStorage.getItem(k))', [PROFILE, BACKUP])
    p.evaluate('window.restoreWrites()')
    confirm.click()
    expect(p.locator('[data-start-lesson]')).to_have_text('学习下一课 · C106')
    assert p.evaluate('k => sessionStorage.getItem(k)', POSITION) is None
    assert json.loads(p.evaluate('k => localStorage.getItem(k)', PROFILE))['completedCaseIds'] == ['C105']
    backup = json.loads(p.evaluate('k => localStorage.getItem(k)', BACKUP))
    assert backup['caseDecisions'] == json.loads(saved[0])['caseDecisions']


def recover(p):
    raw = '{"completedCaseIds":'
    backup = p.evaluate("""([key, raw, backup]) => {
        localStorage.setItem(key, raw)
        return localStorage.getItem(backup)
    }""", [PROFILE, raw, BACKUP])
    p.reload()
    expect(button(p, '下载原档案')).to_be_visible()
    p.locator('#practice > summary').click()
    button(p, '恢复上次导入前的档案').click()
    assert p.evaluate('k => localStorage.getItem(k)', PROFILE) == raw
    button(p, '确认恢复并替换损坏档案').click()
    expect(button(p, '下载上次恢复前的原档案')).to_be_visible()
    assert p.evaluate('k => localStorage.getItem(k)', BACKUP) == backup
    assert p.evaluate("localStorage.getItem('ClinPharm_PMx_edu_before_recovery')") == raw
    assert json.loads(p.evaluate('k => localStorage.getItem(k)', PROFILE)) == json.loads(backup)


def bridge(p, site, snap):
    p.goto(site + '#/sandbox/sc_rhuph20_ni_bridge')
    copy(p, '复制直达链接', p.url)
    for name, value in dict(scDose_mg=540, scBioavailability=0.78, pkCvPct=61,
                            ivRefDose_mg=480, sampleSizePerArm=200).items():
        control = p.locator(f'input[type=number][data-parameter="{name}"]')
        control.fill(str(value))
        control.press('Enter')
        expect(control).to_have_value(str(value))
    result = p.get_by_text('90% CI 下限 = 0.79996', exact=True)
    expect(p.get_by_text('未达标', exact=True)).to_be_visible()
    expect(p.get_by_text('要求两项下限均 ≥0.80', exact=True)).to_be_visible()
    snap('cutoff', result)
    p.locator('.recharts-bar-rectangle path').first.hover()
    tooltip = p.locator('.recharts-default-tooltip')
    expect(tooltip).to_be_visible()
    expect(tooltip).to_contain_text('0.79996')
    assert tooltip.evaluate('el => el.getBoundingClientRect().right <= innerWidth')


def run(browser, site, width, theme, out):
    p = new_page(browser, throttle=False)
    p.set_viewport_size(dict(width=width, height=740 if width == 320 else 900))
    p.emulate_media(color_scheme=theme, reduced_motion='reduce')
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    local_only(p, site, errors)
    p.add_init_script(f"localStorage.setItem('ClinPharm_PMx_edu_theme_v1', '{theme}')")
    p.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async () => { throw new Error('denied') }}
    })""")

    def snap(name, el):
        expect(el).to_be_visible()
        el.evaluate("e => e.scrollIntoView({block: 'center'})")
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), (name, width)
        expect(el).to_be_in_viewport()
        if out:
            p.screenshot(path=out / f'{width}-{theme}-{name}.png', animations='disabled')

    revisit(p, site, snap)
    copy(p, '复制直达链接', site + ROUTE, snap)
    p.evaluate("navigator.clipboard.writeText = async text => { window.copied = text }")
    button(p, '复制直达链接').click()
    expect(button(p, '已复制直达链接')).to_be_visible()
    assert p.evaluate('window.copied') == site + ROUTE
    p.reload()  # Return to the denied clipboard and the saved attempt.
    expect(p.get_by_text('你的提交', exact=True)).to_have_count(1)
    drafts(p, site, snap)
    replace(p, site)
    recover(p)
    bridge(p, site, snap)
    assert not errors, errors
    p.context.close()
    print('PASS', width, theme, 'revision, resume, clipboard, draft, stale backup, quota rollback and bridge cutoff')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dist', type=Path)
    cli.add_argument('--out', type=Path, help='Optional directory for screenshots with synthetic data')
    args = cli.parse_args()
    with serve(args.dist.resolve()) as site, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME_PATH') or shutil.which('chromium')
                                     or shutil.which('google-chrome'))
        for width, theme in [(320, 'dark'), (1280, 'light')]:
            run(browser, site, width, theme, args.out)
        browser.close()
