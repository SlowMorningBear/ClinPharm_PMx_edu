#!/usr/bin/env python3
"""Check responsive layouts in a local build and optionally save viewport screenshots."""
import argparse
import json
import os
import shutil
import sys
from pathlib import Path

from playwright.sync_api import TimeoutError, expect, sync_playwright

sys.dont_write_bytecode = True
from measure_routes import local_only, new_page, serve

SIZES = [(320, 640), (375, 812), (390, 844), (768, 1024), (1366, 850), (1440, 900)]
ROUTES = {
    'map': '六维练习记录',
    'catalog': '筛选专题、阶段或模态',
    'case/C105/act1': '中文场景导读与核心矛盾',
    'case/C105/act2': '第二步 做出决定',
    'case/C105/act3': '已载入本案专属参数',
    'case/C105/act4': '申办方立场',
    'case/C105/act5': '下载原始表格 CSV',
    'campaign': '复制开局链接',
    'sandbox': '切换模拟器',
    'sandbox/organ_impairment_label': '清除路径、蛋白结合与安全窗参数',
    'sandbox/pmx_clinic': 'QC-01',
    'vault': '常见误区',
}

EN_ROUTES = dict(zip(ROUTES, (
    'My progress', 'Filter by track, stage or modality', 'The key question', 'Make your decision',
    'Case settings loaded', 'Sponsor position', 'Download data (CSV)', 'Copy setup link',
    'Switch simulator', 'Clearance, binding and exposure limits', 'QC-01', 'Common pitfalls',
), strict=True))

CHECK = """
route => {
  const issues = [];
  const width = document.documentElement.clientWidth;
  const mobile = width < 768;
  const inside = r => r.width > 0 && r.height > 0 && r.left >= 0 &&
    r.top >= 0 && r.right <= width && r.bottom <= innerHeight;
  function checkNav(selector, count, current) {
    const buttons = [...document.querySelectorAll(selector + ' button')];
    if (buttons.length !== count) return issues.push(selector + ': ' + buttons.length + ' buttons');
    const active = buttons.filter(b => b.ariaCurrent && b.ariaCurrent !== 'false');
    if (active.length !== 1 || active[0].ariaCurrent !== current)
      issues.push(current + ': invalid aria-current');
    const boxes = buttons.map(b => b.getBoundingClientRect());
    if (!boxes.every(inside) || buttons.some(b => !b.checkVisibility({opacityProperty:true, visibilityProperty:true})))
      issues.push(current + ': outside viewport or hidden');
    if (boxes.some(b => b.height < 44 || b.width < 44))
      issues.push(current + ': touch target smaller than 44px');
    if (boxes.some((a,i) => boxes.slice(i+1).some(b =>
      a.right > b.left && b.right > a.left && a.bottom > b.top && b.bottom > a.top)))
      issues.push(current + ': overlapping buttons');
    if (current === 'step' && active[0]?.textContent.trim()[0] !== route.at(-1))
      issues.push('step and route differ');
    if (current === 'step' && Math.max(...boxes.map(b => b.top)) >= Math.min(...boxes.map(b => b.bottom)))
      issues.push('steps wrap');
  }
  const overflow = document.documentElement.scrollWidth - width;
  if (overflow > 0) issues.push('overflow ' + overflow + 'px');
  // A flex item can fit inside the page while splitting a short label into
  // individual letters. Measure the text, excluding the icon and padding.
  for (const button of document.querySelectorAll('main button')) {
    if (!['Reset', 'Reset parameters', '重置', '重置参数'].includes(button.textContent.trim())) continue;
    for (const node of button.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rows = new Set([...range.getClientRects()].filter(r => r.width > 0).map(r => Math.round(r.top)));
      if (rows.size > 1) issues.push('wrapped reset label: ' + node.textContent.trim());
    }
  }
  checkNav('header nav[aria-label="Primary Navigation"]', 6, 'page');
  if (route.startsWith('case/')) checkNav('#lesson-steps', 5, 'step');
  const height = document.querySelector('header')?.getBoundingClientRect().height;
  if (mobile && height > 120) issues.push('header ' + height + 'px');
  if (mobile && route === 'map') {
    const start = document.querySelector('[data-start-lesson]');
    if (!start?.checkVisibility({opacityProperty:true, visibilityProperty:true}) ||
        !inside(start.getBoundingClientRect())) issues.push('first lesson outside viewport or hidden');
  }
  return issues;
}
"""


# Static text on flat HTML backgrounds. This does not evaluate SVG, images,
# disabled controls, focus indicators, hover or the appearance of native widgets.
CONTRAST = r"""
() => {
  const parse = css => {
    const [r,g,b,a=1] = css.match(/[\d.]+/g).map(Number);
    return [r,g,b,a];
  };
  const blend = (top, base) => top.slice(0,3).map((v,i) => v*top[3] + base[i]*(1-top[3]));
  const linear = v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
  const luminance = rgb => .05 + rgb.reduce((sum,v,i) =>
    sum + linear(v/255)*[.2126,.7152,.0722][i], 0);
  const cache = new Map();
  function background(el) {
    if (!el) return [255,255,255];
    if (!cache.has(el)) cache.set(el, blend(parse(getComputedStyle(el).backgroundColor),
      background(el.parentElement)));
    return cache.get(el);
  }
  const issues = [];
  for (const el of document.querySelectorAll('main *')) {
    if (!el.offsetWidth || el.closest('svg,option,.sr-only,.katex,:disabled,[aria-hidden=true]') ||
        ![...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) continue;
    const bg = background(el);
    const fg = blend(parse(getComputedStyle(el).color), bg);
    const a = luminance(bg), b = luminance(fg);
    const ratio = Math.max(a/b, b/a);
    if (ratio < 4.5) issues.push('contrast ' + ratio.toFixed(2) + ' ' + el.innerText.slice(0,30));
    if (issues.length === 4) break;
  }
  return issues;
}
"""


def simulator_routes(language='zh'):
    # Exercise each distinct calculator in its first lesson, plus additional
    # RTTE, antimicrobial and pulmonary views and the last case in the catalog.
    cases = Path(__file__).resolve().parents[1] / 'library' / 'cases'
    items = sorted((json.loads(p.read_bytes()) for p in cases.glob('C*.json')),
                   key=lambda item: item['order'])
    examples = {}
    for item in items:
        examples.setdefault(item['act3Quantitative']['simulatorType'], item['id'])
    return {f'case/{case}/act3': ('已载入本案专属参数' if language == 'zh' else 'Case settings loaded')
            for case in [*examples.values(), 'C59', 'C95', 'C104', 'C118']}


def run(browser, site, width, height, theme, out, simulators=None, language='zh'):
    page = new_page(browser, throttle=False, language=language)
    page.set_viewport_size(dict(width=width, height=height))
    page.emulate_media(color_scheme=theme, reduced_motion='reduce')
    page.add_init_script(f"localStorage.setItem('ClinPharm_PMx_edu_theme_v1', '{theme}')")
    errors = []
    local_only(page, site, errors)
    page.on('pageerror', lambda e: errors.append(str(e)))
    failures = 0
    for route, marker in (simulators or (ROUTES if language == 'zh' else EN_ROUTES)).items():
        label = f"{width}x{height}-{theme}-{route.replace('/', '-')}"
        page.goto(site + '#/' + route)
        try:
            page.locator(f'html[data-theme="{theme}"] main').get_by_text(marker).first.wait_for(timeout=12000)
            if route in ('sandbox', 'sandbox/fih_starting_dose_translator'):
                # The lab opens on the FIH comparison. Its four linear bars have HTML values.
                doses = page.locator('main [data-fih-comparison] dd')
                doses.nth(3).wait_for(timeout=12000)
                expect(doses).to_have_count(4)
                for dose in doses.all():
                    expect(dose).to_be_visible()
                    expect(dose).to_contain_text('mg')
            elif simulators:
                # Several calculators present a table instead of an SVG.
                page.locator('main :is(input[type=range], svg.recharts-surface, select)').first.wait_for(timeout=12000)
            elif route.endswith('/act3') or route == 'sandbox/organ_impairment_label':
                page.locator('main svg.recharts-surface').first.wait_for(timeout=12000)
            page.evaluate('document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(r)))')
            issues = page.evaluate(CHECK, route)
            if language == 'en':
                residue = page.locator('main').evaluate(r"""main => main.innerText.split('\n')
                    .filter(line => /[\u3400-\u9fff]/.test(line)).slice(0, 3)""")
                if residue:
                    issues.append('Untranslated text ' + repr(residue))
            if width == 1366:
                # Allow the theme transition to finish before sampling computed colours.
                page.wait_for_timeout(250)
                issues.extend(page.evaluate(CONTRAST))
            if simulators and out:
                # Preserve navigation checks above before framing the calculator.
                page.evaluate("""() => {
                  const box = document.getElementById('lesson-simulator');
                  const plot = document.querySelector('main :is(.recharts-responsive-container, svg.recharts-surface, [data-fih-comparison])');
                  window.scrollBy(0, (plot || box).getBoundingClientRect().top - (plot ? 245 : 110));
                }""")
                # Recharts uses JS animation frames, unaffected by the screenshot CSS flag.
                page.wait_for_timeout(1750)
            if route.endswith('/pmx_clinic'):
                # The log and the QC exercise share a route. Verify both without reloading.
                modes = page.get_by_role('tablist', name='PMx Clinic Modes').get_by_role('tab')
                modes.first.press('End')
                page.get_by_text('LST-01', exact=True).first.wait_for()
                page.evaluate('window.scrollTo(0, 0)')
                issues.extend('LST-01: ' + problem for problem in page.evaluate(CHECK, route))
                modes.last.press('Home')
                page.evaluate('window.scrollTo(0, 0)')
            if route.endswith('/organ_impairment_label') and width == 320:
                table = page.get_by_role('region', name='各人群暴露比和模拟档位' if language == 'zh' else 'Exposure ratios')
                if not table.evaluate('e => e.scrollWidth > e.clientWidth && e.tabIndex === 0'):
                    issues.append('table must scroll locally and support keyboard focus')
        except TimeoutError:
            issues = [f'content not ready ({marker})']
        issues.extend(errors)
        errors.clear()
        if out:
            page.screenshot(path=out / f'{label}.png', animations='disabled')
            if simulators:
                # A hash change can keep the scroll position from the previous screenshot.
                page.evaluate('window.scrollTo(0, 0)')
        if issues:
            failures += 1
            print(label, ', '.join(issues), flush=True)
    page.context.close()
    return failures


def check_journey(browser, site):
    page = new_page(browser, throttle=False)
    page.set_viewport_size(dict(width=375, height=812))
    errors = []
    local_only(page, site, errors)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(site + '#/map')
    start = page.locator('[data-start-lesson]')
    expect(start).to_contain_text('开始第一课 · C105')
    start.press('Enter')
    page.wait_for_url('**/#/case/C105/act1')
    steps = page.locator('#lesson-steps button')
    expect(steps.first).to_have_attribute('aria-current', 'step')
    page.get_by_role('button', name='下一步 · 做判断').press('Enter')
    expect(steps.nth(1)).to_be_focused()
    expect(steps.nth(1)).to_be_in_viewport()
    steps.nth(2).press('Enter')
    value = page.get_by_role('spinbutton', name='消除半衰期')
    value.fill('72')
    value.press('Enter')
    page.get_by_role('button', name='查看 2 组练习').press('Enter')
    expect(page.locator('#lesson-exercises')).to_be_focused()
    reading = page.locator('#C105-E1-reading-0')
    reading.fill('12')
    page.get_by_role('button', name='回到模拟器').press('Enter')
    expect(page.locator('#lesson-simulator')).to_be_focused()
    expect(value).to_have_value('72')
    expect(reading).to_have_value('12')
    page.wait_for_url('**/#/case/C105/act3')
    page.locator('header nav button').first.press('Enter')
    expect(start).to_contain_text('继续学习 · C105')
    start.press('Enter')
    page.wait_for_url('**/#/case/C105/act3')
    steps.last.press('Enter')
    page.locator('#assignment summary').first.press('Enter')
    expect(page.get_by_text('网页不会自动上传', exact=False)).to_be_visible()
    expect(page.get_by_role('button', name='下载作品 JSON')).to_have_count(0)
    page.get_by_role('button', name='完成并学习 C106').press('Enter')
    page.wait_for_url('**/#/case/C106/act1')
    page.locator('header nav button').nth(1).click()
    page.get_by_role('searchbox', name='搜索案例').fill('C105')
    expect(page.get_by_role('status')).to_contain_text('匹配 1 /')
    incomplete = page.get_by_label('仅看未完成')
    incomplete.check()
    expect(incomplete).to_be_checked()
    page.wait_for_url('**incomplete=1')
    empty = page.get_by_text('当前筛选条件下未匹配到案例', exact=False)
    expect(empty).to_be_visible()
    page.go_back()
    expect(incomplete).not_to_be_checked()
    expect(page.get_by_role('status')).to_contain_text('匹配 1 /')
    page.go_forward()
    expect(incomplete).to_be_checked()
    expect(empty).to_be_visible()
    page.get_by_role('button', name='重置筛选').click()
    expect(incomplete).not_to_be_checked()
    expect(page.get_by_role('searchbox')).to_have_value('')
    page.locator('header nav button').nth(4).click()
    picker = page.locator('details').filter(has_text='切换模拟器').first
    picker.locator('summary').first.press('Enter')
    picker.get_by_role('button').filter(has_text='C01').first.press('Enter')
    page.wait_for_url('**/#/sandbox/tce_mabel_sud')
    expect(picker.locator('summary').first).to_be_focused()
    expect(picker).not_to_have_attribute('open', '')
    page.locator('header nav button').nth(2).click()
    page.get_by_role('button', name='跳到开局确认').press('Enter')
    expect(page.locator('#campaign-start')).to_be_focused()
    expect(page.locator('#campaign-start')).to_be_in_viewport()
    page.locator('header nav button').last.click()
    page.get_by_role('searchbox').fill('zz-unmatched-guidance')
    expect(page.get_by_role('status')).to_contain_text('本分类没有匹配项')
    # C105 was marked complete above. Resume a question in an unfinished lesson.
    for question in ('C106-ISS-2', 'main'):
        link = site + '#/case/C106/act2?question=' + question
        target = page.locator('#decision-' + question)
        page.goto(link)
        expect(target).to_be_focused()
        expect(target).to_be_in_viewport()
        page.locator('header nav button').first.click()
        start.press('Enter')
        expect(page).to_have_url(link)
        expect(target).to_be_focused()
        expect(target).to_be_in_viewport()
    if errors:
        raise RuntimeError(errors)
    page.context.close()
    print('Learning journey passed: keyboard, navigation, exercise state, assignment, filters, lab and campaign.')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dist', type=Path)
    cli.add_argument('--out', type=Path)
    cli.add_argument('--simulators', action='store_true',
                     help='Check all simulator types at mobile and desktop widths instead of the journey.')
    cli.add_argument('--language', choices=['en', 'zh'], default='zh')
    args = cli.parse_args()
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    binary = os.getenv('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with serve(args.dist) as site, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=binary)
        if args.simulators:
            routes = simulator_routes(args.language)
            views = [(375, 812, 'dark'), (1366, 850, 'light')]
            failed = sum(run(browser, site, w, h, theme, args.out, routes, args.language) for w, h, theme in views)
            total = len(views) * len(routes)
        else:
            if args.language == 'zh':
                check_journey(browser, site)
            failed = sum(run(browser, site, w, h, theme, args.out, language=args.language)
                         for w, h in SIZES for theme in ('light', 'dark'))
            total = len(SIZES) * 2 * len(ROUTES)
        browser.close()
    print(f'{failed} of {total} layouts failed')
    return int(bool(failed))


if __name__ == '__main__':
    raise SystemExit(main())
