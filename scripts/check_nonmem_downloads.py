#!/usr/bin/env python3
"""Check the NONMEM cards, source downloads, synthetic data and blank headers in a local build."""
import argparse
import os
import re
import shutil
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from check_course_nonmem import lessons
from check_visual import CHECK
from measure_routes import local_only, new_page, serve, sync_playwright


def download(page, button, filename, payload):
    print(f'Checking {filename}', flush=True)
    with page.expect_download() as task:
        button.click()
    file = task.value
    assert file.suggested_filename == filename and file.path().read_bytes() == payload, filename
    file.delete()


def check(page, site, case, code, theme, out):
    route = f'case/{case}/act3'
    page.goto(site + '#/' + route)
    source = f'{case}_model_1.ctl'
    button = page.get_by_role('button', name='下载 ' + source, exact=True)
    card = page.locator('article').filter(has=button)
    card.wait_for()
    assert not page.evaluate(CHECK, route), (case, theme, page.evaluate(CHECK, route))
    assert card.locator('pre code').text_content() == code
    assert '未在 NONMEM 中编译或拟合' in card.inner_text()
    assert card.get_by_role('button', name='浏览器在线运行').count() == 0
    if case in ('C58', 'C109'):
        title = '区间复核' if case == 'C58' else '完整拟合'
        review = card.get_by_role('link', name=title, exact=True)
        assert review.evaluate("a => a.getClientRects().length === 1"), (case, theme, 'split link')
        target = 'docs/reviews/' + ('a4a058e/c58.md' if case == 'C58' else '4204924/README.md')
        assert review.get_attribute('href') == 'https://github.com/SlowMorningBear/PMx_edu/blob/main/' + target
        assert (Path(__file__).resolve().parents[1] / target).is_file()
        if case == 'C109':
            assert all(label in card.inner_text() for label in ('300 人合成数据', 'MAXEVAL=0', 'FOCEI', 'SAEM'))
            page.evaluate('document.fonts.ready')
            assert not page.locator('main .katex-error').count()
            assert page.locator('main .katex-display').evaluate_all("""els =>
              els.length === 2 && els.every(e => e.clientWidth > 0 && e.scrollWidth <= e.clientWidth + 1)
            """), (case, theme, 'formula needs horizontal scrolling')
    assert card.evaluate("""e => [...e.querySelectorAll('button:not(details button),a,summary,h4,p')].every(x => {
      const box = x.getBoundingClientRect(), parent = e.getBoundingClientRect();
      return box.width && box.left >= parent.left && box.right <= parent.right
        && x.scrollWidth <= x.clientWidth + 1;
    })"""), f'{case} {theme} clipped card'
    if out:
        card.evaluate("e=>window.scrollBy(0,e.getBoundingClientRect().top-110)")
        page.screenshot(path=out / f'{case}-{theme}.png', animations='disabled')
    fields = card.locator('p code').inner_text().replace(', ', ',')
    csv = re.search(r'^\$DATA\s+(\S+)', code, re.M)
    assert csv and csv[1] == f'{case}_synthetic.csv'
    header = re.search(r'^\$INPUT\s+([^\n;]+)', code, re.M)[1]
    assert fields == ','.join(header.split())
    payload = (Path(__file__).resolve().parents[1] / 'public/nonmem' / csv[1]).read_bytes()
    assert len(payload.splitlines()) > 2 and payload.splitlines()[0].decode() == fields
    download(page, card.get_by_role('link', name='下载合成 CSV'), csv[1], payload)
    card.locator('summary').click()
    assert fields.split(',') == card.locator('li code').all_text_contents()
    download(page, button, source, code.encode())
    download(page, card.get_by_role('button', name='下载空白表头'),
             f'{case}_header.csv', (fields+'\r\n').encode())


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dist', type=Path)
    cli.add_argument('--out', type=Path)
    args = cli.parse_args()
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    codes = lessons()
    assert len(codes) == 21
    with serve(args.dist) as site, sync_playwright() as pw:
        binary = os.getenv('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        browser = pw.chromium.launch(executable_path=binary)
        for width, height, theme in ((320, 700, 'dark'), (1366, 850, 'light')):
            for case, code in codes.items():
                # Isolate each three-file exercise. A single tab downloading 63
                # files in rapid succession can hit Chrome's download limiter.
                errors = []
                page = new_page(browser, throttle=False)
                try:
                    local_only(page, site, errors)
                    page.on('pageerror', lambda e: errors.append(str(e)))
                    page.set_viewport_size(dict(width=width, height=height))
                    page.emulate_media(color_scheme=theme, reduced_motion='reduce')
                    page.add_init_script(f"localStorage.setItem('pmx_edu_theme_v1','{theme}')")
                    check(page, site, case, code, theme, args.out)
                    assert not errors, (case, errors)
                finally:
                    page.close()
            print(f'{theme} {width}px: {len(codes)} cards and {3*len(codes)} downloads passed')
        browser.close()


if __name__ == '__main__':
    main()
