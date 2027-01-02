#!/usr/bin/env python3
"""Run python3 scripts/check_accessibility.py dist after building (npm ci, Python Playwright, Chromium).

Checks Chromium's accessibility tree and keyboard focus. This cannot verify
what a person hears or how they navigate with a particular screen reader.
"""
import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
from measure_routes import local_only, new_page, serve

ROOT = Path(__file__).resolve().parents[1]
# Most pages expose every parameter by default. These views expose additional parameters.
ALTERNATE = {
    'fih_starting_dose_translator': '高风险激动生物药',
    'tce_mabel_sud': 'Part B: Step-Up Dosing',
    'ddi_cqtc_lab': 'Part A: ICH M12',  # C-QTc is initially selected.
    'cns_aria_sc_bridge': '载入皮下注射笔预设',
    'mcp_mod_dose_finding': '经典 Emax',
}
# Read visible labels and native values independently of the browser's AX tree.
PAIRS = """() => [...document.querySelectorAll('input[type=range]')].map(r => {
  const label = r.labels[0], text = label.cloneNode(true);
  const number = label.parentElement.querySelector('input[type=number]');
  const shown = text.querySelector('[aria-hidden=true]');
  const display = shown.textContent.trim();
  shown.remove();
  const valid = r.id && label.htmlFor === r.id && document.getElementById(r.id) === r
    && r.dataset.parameter === number.dataset.parameter && r.validity.valid && number.validity.valid
    && r.valueAsNumber === number.valueAsNumber && r.valueAsNumber === Number(r.getAttribute('value'));
  return [r.dataset.parameter, text.textContent.trim(), display, r.value, !!valid];
})"""


def controls(page, cdp, route, fields):
    pairs = page.evaluate(PAIRS)
    tree = cdp.send('Accessibility.getFullAXTree')['nodes']
    nodes = [n for n in tree if n['role']['value'] in ('slider', 'spinbutton') and not n['ignored']]
    by_name = {n['name']['value'].strip(): n for n in nodes}
    assert len(nodes) == len(by_name) == 2 * len(pairs) and '' not in by_name, (route, list(by_name))
    seen = set()
    for key, label, display, value, valid in pairs:
        assert valid and label and key not in seen and key in fields, (route, key, label)
        seen.add(key)
        unit = fields[key]['unit'].strip()
        expected = f'{value} {unit}'.strip()
        assert display == expected, (route, key, display, expected)
        for role, name in [('slider', label), ('spinbutton', f'{label} 精确输入 {unit}'.strip())]:
            node = by_name.get(name)
            assert node and node['role']['value'] == role, (route, key, role, name)
            props = {p['name']: p['value'].get('value') for p in node['properties']}
            # CDP can return float32 numbers and a numeric-only valuetext.
            actual = node['value']['value']
            assert math.isclose(actual, float(value), rel_tol=1e-7), (route, name, actual, value)
            if unit and role == 'slider':
                description = node.get('description', {}).get('value', '')
                assert (f'({unit})' in name or description == '单位 ' + unit
                        or props.get('valuetext') == expected), (route, name, unit, description)
    return seen


def keyboard(page, group):
    tabs = page.get_by_role('tablist', name=group).get_by_role('tab')
    assert tabs.count() == 2, group
    tabs.first.focus()
    for key, index in [('Home', 0), ('ArrowLeft', 1), ('ArrowRight', 0), ('End', 1)]:
        page.keyboard.press(key)
        assert tabs.evaluate_all("""(ts, i) => ts.every((t, j) => {
          const p = document.getElementById(t.getAttribute('aria-controls'));
          return (document.activeElement === t) === (i === j) && t.tabIndex === (i === j ? 0 : -1)
            && t.getAttribute('aria-selected') === String(i === j) && p?.getAttribute('role') === 'tabpanel'
            && t.id === p.getAttribute('aria-labelledby') && p.hidden === (i !== j);
        })""", index), (group, key)
    page.keyboard.press('Tab')
    assert tabs.last.evaluate("t => document.activeElement.id === t.getAttribute('aria-controls')"), group
    page.keyboard.press('Shift+Tab')
    assert tabs.last.evaluate('t => document.activeElement === t'), group


def lesson_keyboard(page, cdp, url):
    def tree():
        return [n for n in cdp.send('Accessibility.getFullAXTree')['nodes'] if not n['ignored']]

    def invalid_focus(label, message, role='textbox'):
        nodes = [n for n in tree() if n['role']['value'] == role
                 and label in n['name']['value']]
        assert len(nodes) == 1, label
        field = nodes[0]
        props = {p['name']: p['value'].get('value') for p in field['properties']}
        assert props.get('focused') and props.get('invalid') == 'true', (label, props)
        if role == 'spinbutton':
            target = page.locator(':focus').get_attribute('aria-errormessage')
            assert target and props.get('errormessage') == target, props
            assert message in page.locator('[id="' + target + '"]').text_content()
        else:
            assert message in field['description']['value'], (label, field['description'])

    page.goto(url + '#/case/C105/act3')
    page.set_viewport_size({'width': 320, 'height': 740})
    cohort = page.get_by_text(re.compile(r'^Cohort [1-6]$'), exact=True)
    cohort.wait_for()
    assert cohort.evaluate('''el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects().length === 1 && el.scrollWidth <= el.clientWidth + 1;
    }'''), 'Cohort number wraps within the result card'
    figure = page.locator('figure').filter(has_text='虚线为 NOAEL 上限')
    cap = page.get_by_role('slider', name='NOAEL 情景暴露')
    initial_cap = cap.input_value()
    for key in ('End', 'Home'):
        cap.press(key)
        assert f'{cap.input_value()} µg·h/mL' in figure.locator('figcaption').inner_text()
        line = figure.locator('.recharts-reference-line-line')
        line.wait_for(state='attached')
        assert line.evaluate('''line => {
          const box = line.getBoundingClientRect(), chart = line.ownerSVGElement.getBoundingClientRect();
          return box.width > 0 && box.top >= chart.top && box.bottom <= chart.bottom
            && !line.closest('.recharts-reference-line').querySelector('text');
        }'''), 'Missing or overlapping NOAEL reference'
    exact = page.get_by_role('spinbutton', name='NOAEL 情景暴露')
    exact.fill(initial_cap)
    exact.press('Enter')
    assert cap.input_value() == initial_cap
    page.set_viewport_size({'width': 390, 'height': 844})
    slider = page.get_by_role('slider', name='消除半衰期')
    precise = page.get_by_role('spinbutton', name='消除半衰期')
    slider.press('Tab')
    assert precise.evaluate('t => document.activeElement === t')
    page.keyboard.press('Control+a')
    page.keyboard.type('72.5')
    notice = page.get_by_role('status').filter(has_text='消除半衰期')
    assert not notice.count(), 'announced a partial edit'
    assert precise.get_attribute('aria-invalid') == 'false'
    assert '输入无效' not in page.locator('[id="' + precise.get_attribute('aria-describedby') + '"]').inner_text()
    page.keyboard.press('Enter')
    invalid_focus('消除半衰期', '仍按 36 hr 计算', 'spinbutton')
    assert '按 Esc 还原' in notice.text_content() and slider.input_value() == '36'
    page.keyboard.press('Escape')
    assert precise.input_value() == '36' and precise.get_attribute('aria-errormessage') is None
    notice.filter(has_text='已还原为 36 hr').wait_for()
    for number, key in [('72', 'Enter'), ('19', 'Tab')]:
        precise.fill(number)
        page.keyboard.press(key)
        assert slider.input_value() == number
        notice.filter(has_text=f'已应用 {number} hr').wait_for()

    root = page.locator('#C105-E1')
    submit = root.get_by_role('button', name='核对读数')
    inputs = root.get_by_role('textbox')

    def first_reading():
        nodes = [n for n in tree() if n['role']['value'] == 'textbox'
                 and '线性梯形总面积' in n['name']['value']]
        assert len(nodes) == 1
        return nodes[0].get('value', {}).get('value', '')

    assert first_reading() == ''
    status = root.get_by_role('status')
    submit.press('Enter')
    page.locator('#C105-E1-reading-0:focus').wait_for()
    invalid_focus('线性梯形总面积', '请填写数字')
    status.filter(has_text='0 / 3').wait_for()
    invalid_focus('线性梯形总面积', '0 / 3')
    page.keyboard.type('0')
    assert first_reading() == '0'
    inputs.first.fill('0x8')
    submit.press('Enter')
    page.locator('#C105-E1-reading-0:focus').wait_for()
    invalid_focus('线性梯形总面积', '请填写数字')
    inputs.first.fill('8')
    assert not status.text_content() and root.locator('[aria-invalid=true]').count() == 2
    inputs.nth(1).fill('7')
    submit.press('Enter')
    page.locator('#C105-E1-reading-1:focus').wait_for()
    invalid_focus('下降段改用对数梯形', '请复算')
    inputs.nth(1).fill('7.1')
    inputs.nth(1).press('Enter')
    status.filter(has_text='1 / 3').wait_for()
    invalid_focus('下降段改用对数梯形', '请复算')
    assert '1 / 3' in status.locator('[aria-live=polite]').text_content()
    inputs.nth(1).fill('7.771')
    inputs.last.fill('2.7')
    submit.press('Enter')
    status.filter(has_text='全部读数正确').wait_for()
    assert not root.locator('[aria-invalid=true]').count()
    next_step = root.locator('summary')
    for i in range(6):
        # Alternate a button submission and pressing Enter from the last field.
        # Editing immediately after grading must detach the previous result.
        inputs.last.fill('1')
        assert not status.text_content() and not next_step.get_attribute('aria-describedby')
        inputs.last.fill('2.7')
        (inputs.last if i % 2 else submit).press('Enter')
        root.locator('summary:focus').wait_for()
        assert not root.locator('details[open]').count()
        assert next_step.get_attribute('aria-describedby') == status.get_attribute('id')
        outcome = [n for n in tree() if n.get('role', {}).get('value') == 'DisclosureTriangle'
                   and '实验 1' in n['name']['value'] and '推理自评' in n['name']['value']]
        assert len(outcome) == 1 and '全部读数正确' in outcome[0]['description']['value']
    root.get_by_role('button', name='恢复本案参数').press('Enter')
    assert page.locator('#lesson-simulator:focus').count() and slider.input_value() == '36'
    assert not status.text_content() and not inputs.first.input_value()

    # These two tasks share labels and units. Ensure they can be distinguished outside their sections.
    page.goto(url + '#/case/C90/act3')
    page.locator('#C90-E2').wait_for()
    names = [n['name']['value'] for n in tree() if n['role']['value'] in
             ('form', 'textbox', 'button', 'DisclosureTriangle')]
    for label in ['桥接理论谷值（µg/mL）', '稳态谷值比（%）', '核对读数', '推理自评与参考解答', '恢复本案参数']:
        for i in (1, 2):
            assert sum(label in name and f'实验 {i}' in name for name in names) == 1, (label, i)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dist', type=Path, nargs='?', default=Path('dist'))
    args = cli.parse_args()
    if not __debug__:
        cli.error('Run without -O to enable assertions')
    source = (ROOT / 'web/src/pages/SandboxLabView.tsx').read_text(encoding='utf-8')
    cards = re.findall(r"type: '(\w+)', caseId: 'C\d+', category: '\w+', title: t\('([^']+)'", source)
    domains = json.loads(subprocess.check_output([
        'node', '--import', 'tsx', '--input-type=module', '-e',
        "import {sliderDomains} from './library/schema/sliderDomains.ts'; console.log(JSON.stringify(sliderDomains))",
    ], cwd=ROOT))
    assert len(cards) == len(domains) == 40 and dict(cards).keys() == domains.keys(), 'Sandbox card/domain mismatch'
    with serve(args.dist) as url, sync_playwright() as pw:
        binary = os.getenv('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        browser = pw.chromium.launch(executable_path=binary)
        page = new_page(browser, throttle=False)
        page.set_viewport_size({'width': 390, 'height': 844})
        errors = []
        local_only(page, url, errors)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('requestfailed', lambda r: errors.append(r.url))
        cdp = page.context.new_cdp_session(page)
        cdp.send('Accessibility.enable')
        lesson_keyboard(page, cdp, url)
        sandbox = url + '#/sandbox/'
        page.goto(sandbox + 'pmx_clinic')
        page.get_by_text('QC-01', exact=True).first.wait_for()
        keyboard(page, '实验室模式')
        keyboard(page, 'PMx Clinic Modes')
        page.get_by_text('LST-01', exact=True).first.wait_for()
        page.set_viewport_size({'width': 320, 'height': 720})
        defaults = total = 0
        for route, title in cards:
            page.goto(sandbox + route, wait_until='domcontentloaded')
            page.get_by_role('heading', level=2, name=title, exact=True).wait_for()
            page.wait_for_function("() => !document.body.textContent.includes('正在按需加载定量模拟引擎')")
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (route, 'page overflow')
            fields = domains[route]
            seen = controls(page, cdp, route, fields)
            assert bool(seen) == bool(fields), (route, seen)
            defaults += len(seen)
            if route == 'tce_mabel_sud':
                first = page.get_by_role('slider').first
                value = first.input_value()
                first.press('ArrowRight')
                assert first.input_value() != value and controls(page, cdp, route, fields) == seen
            if route in ALTERNATE:
                page.get_by_role('button', name=ALTERNATE[route]).click()
                seen.update(controls(page, cdp, route, fields))
            assert seen == fields.keys(), (route, 'missing controls', fields.keys() - seen)
            total += len(seen)
        assert defaults >= 166 and total >= 179 and not errors, (defaults, total, errors)
        print(f'Chromium {browser.version}: {len(cards)} routes, {defaults} default / {total} total '
              'slider/number pairs, C105 keyboard feedback, C90 names, 2 keyboard tab groups '
              'passed (automated AX checks only).')
        browser.close()


if __name__ == '__main__':
    main()
