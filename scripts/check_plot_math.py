#!/usr/bin/env python3
"""Exercise the displayed math, language toggle and what-if decisions in the built app."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
from playwright.sync_api import expect, sync_playwright
from measure_routes import local_only, new_page, serve


def check(browser, site, out):
    page = new_page(browser, throttle=False, language='en')
    page.emulate_media(reduced_motion='reduce')
    errors = []
    local_only(page, site, errors)
    page.on('pageerror', lambda e: errors.append(str(e)))
    out.mkdir(parents=True, exist_ok=True)
    main = page.locator('main')
    cases = Path(__file__).resolve().parents[1] / 'library' / 'cases'
    tools = {json.loads(p.read_bytes())['act3Quantitative']['simulatorType'] for p in cases.glob('C*.json')}
    assert len(tools) == 40
    totals = {'panels': 0, 'equations': 0}

    def button(name):
        main.get_by_role('button', name=name).first.click()

    def toggle():
        en = page.locator('html').get_attribute('lang') == 'en'
        page.locator('[data-language-switch]').first.press('Enter')
        expect(page.locator('html')).to_have_attribute('lang', 'zh-CN' if en else 'en')

    def fits(label):
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), (label, page.url)
        assert not errors, errors[:3]

    def shot(node, name):
        node.scroll_into_view_if_needed()
        page.mouse.move(1, 1)
        page.screenshot(path=out / f'{name}.png')

    def inspect(model, save=False):
        nodes = main.locator(f'details[data-plot-math="{model}"]:visible')
        nodes.first.wait_for()
        for index, panel in enumerate(nodes.all()):
            summary = panel.locator('summary')
            if panel.get_attribute('open') is None:
                summary.press('Enter')
            rows = panel.locator('[data-plot-equation]')
            rows.first.wait_for()
            expect(rows.locator('.katex')).to_have_count(rows.count())
            expect(panel.locator('[data-plot-example]')).not_to_be_empty()
            page.evaluate('document.fonts.ready')
            # The first and last symbols must both be reachable without moving the page.
            page.wait_for_function("""selector => [...document.querySelectorAll(selector)].every(el =>
                el.scrollWidth <= el.clientWidth + 1 || el.tabIndex === 0)""",
                arg='[data-equation-scroll]')
            assert panel.evaluate("""el => [...el.querySelectorAll('[data-equation-scroll]')].every(box => {
                const k = box.querySelector('.katex-html')
                if (!k) return false
                box.scrollLeft = 0
                const start = k.getBoundingClientRect().left >= box.getBoundingClientRect().left - 2
                box.scrollLeft = box.scrollWidth
                const end = k.getBoundingClientRect().right <= box.getBoundingClientRect().right + 2
                box.scrollLeft = 0
                return start && end
            })"""), (model, 'clipped formula')
            lang = page.locator('html').get_attribute('lang')
            if lang == 'en':
                assert not re.search(r'[\u3400-\u9fff]', panel.inner_text()), (model, 'language')
            else:
                expect(summary).to_have_text('公式与适用范围')
            if save:
                shot(summary, f'{model}-{lang}-{index}')
            fits(model)
            totals['panels'] += 1
            totals['equations'] += rows.count()
            summary.press('Enter')

    page.set_viewport_size(dict(width=320, height=800))
    for tool in sorted(tools):
        page.goto(site + '#/sandbox/' + tool)
        inspect(tool, tool in ('tce_mabel_sud', 'doptimal_fim_design', 'poppk_gof_diagnostics'))
        if tool in ('ddi_cqtc_lab', 'sc_rhuph20_ni_bridge'):
            # At legal extremes the upper confidence bound or largest GMR
            # should remain inside the plot, with room for the end marker.
            qt = tool == 'ddi_cqtc_lab'
            inputs = (['supratherapeuticMultiplier', 'slope_msPerNgMl', 'seSlope_msPerNgMl']
                      if qt else ['scDose_mg', 'scBioavailability', 'ivRefDose_mg'])
            for key in inputs:
                main.locator(f'input[type=range][data-parameter="{key}"]').press('Home' if key == 'ivRefDose_mg' else 'End')
            chart = main.locator('.recharts-wrapper').first
            # Check the rendered geometry after animation, including the CI band.
            page.wait_for_function('''qt => {
              const box = document.querySelector('main .recharts-cartesian-grid')?.getBBox();
              if (!box) return false;
              const paths = document.querySelectorAll(qt ? 'main .recharts-area-area,main .recharts-line-curve'
                                                         : 'main .recharts-bar-rectangle path');
              const bounds = [...paths].map(p => p.getBBox());
              return bounds.length === (qt ? 3 : 4) && bounds.every(p => p.width > 0) &&
                (qt ? bounds.every(p => p.y > box.y + 1 && p.y + p.height < box.y + box.height)
                    : bounds.every(p => p.x + p.width < box.x + box.width - 1)) &&
                Math.max(...[...document.querySelectorAll(qt ? 'main .yAxis .recharts-cartesian-axis-tick-value'
                                                             : 'main .xAxis .recharts-cartesian-axis-tick-value')]
                  .map(t => parseFloat(t.textContent))) > (qt ? 40.84 : 5.6);
            }''', arg=qt)
            fits(tool)
            shot(chart, tool + '-extreme')
        if tool == 'fih_starting_dose_translator':
            button('High-risk biologic agonist')
            for key, value in [('ec20', '0.1'), ('mwDa', '150000'), ('v1L', '3')]:
                field = main.locator(f'input[type=number][data-parameter="{key}"]')
                field.fill(value)
                field.press('Enter')
            doses = main.locator('[data-fih-comparison]')
            for _ in range(2):
                expect(doses.locator('dd')).to_have_text(['19.459 mg', '32.432 mg', '0.135 mg', '0.045 mg'])
                assert doses.locator('dt').count() == 4
                assert doses.evaluate("""dl => [...dl.querySelectorAll('dd')].every(dd => {
                    const track = dd.querySelector('span')
                    const width = track.getBoundingClientRect().width
                    const actual = track.firstElementChild.getBoundingClientRect().width
                    return width >= dl.clientWidth - 1 && Math.abs(actual - width * parseFloat(dd.innerText) / 32.432) < 1
                })""")
                fits(tool)
                toggle()
            shot(doses, tool + '-comparison')
        if tool == 'ada_clearance_impact':
            panel = main.locator('[data-plot-math]').first
            panel.locator('summary').press('Enter')
            example = panel.locator('[data-plot-example]')
            previous = example.inner_text()
            slider = main.locator('input[type=range]:enabled').first
            slider.press('End')
            expect(example).not_to_have_text(previous)
            value = slider.input_value()
            toggle()
            expect(panel.locator('summary')).to_have_text('公式与适用范围')
            expect(slider).to_have_value(value)
            expect(example).to_be_visible()
            toggle()
            panel.locator('summary').press('Enter')
        if tool in ('ddi_cqtc_lab', 'tce_mabel_sud'):
            button('Part A · ICH M12' if tool == 'ddi_cqtc_lab' else 'Part B · Step-up')
            inspect(tool)
    for route in ('C59', 'C95', 'C104', 'C118'):
        page.goto(site + '#/case/' + route + '/act3')
        expect(main).to_contain_text('Case settings loaded')
        model = main.locator('[data-plot-math]').first.get_attribute('data-plot-math')
        inspect(model)
    page.goto(site + '#/sandbox/pmx_clinic')
    inspect('clinic')
    toggle()
    inspect('clinic')
    page.set_viewport_size(dict(width=1280, height=900))
    page.get_by_role('button', name='Toggle color theme').first.click()
    for tool in sorted(tools):
        page.goto(site + '#/sandbox/' + tool)
        inspect(tool, tool == 'fih_starting_dose_translator')
    toggle()
    page.goto(site + '#/campaign?archetype=CD3_TCE&seed=202604')
    button('Start all eight stages')
    next_actions = {1: ['Simulate IND review', 'Stage 2 · SAD/MAD'], 2: ['Submit both decisions'],
                    3: ['Lock PopPK model', 'Stage 4 · Three'], 4: ['Lock team', 'Stage 5 · Phase'],
                    5: ['Lock the regimen'], 6: ['Submit NDA/BLA'], 7: ['Submit your responses']}
    plots = {1: 'scaling', 2: 'exposure', 3: 'diagnostics', 5: 'dose'}
    profile = "localStorage.getItem('ClinPharm_PMx_edu_learning_profile_v1')"
    for stage in range(1, 9):
        page.set_viewport_size(dict(width=320, height=800))
        guide = main.locator(f'[data-campaign-guide="{stage}"]')
        guide.locator('summary').press('Enter')
        if stage in (2, 5):
            # Bar groups and reference lines must stay aligned after the resize.
            count = 5 if stage == 2 else 4
            page.wait_for_function('''n => {
                const svg = document.querySelector("main .recharts-wrapper svg.recharts-surface")
                if (!svg || svg.getBoundingClientRect().width > innerWidth) return false
                const dots = [...svg.querySelectorAll(".recharts-line-dot")]
                const groups = [...svg.querySelectorAll(".recharts-bar-rectangles")]
                    .map(g => [...g.querySelectorAll("path.recharts-rectangle")])
                if (dots.length !== n || groups.length !== (n === 5 ? 1 : 2) ||
                    groups.some(g => g.length !== n)) return false
                return dots.every((dot, i) => {
                    const left = groups[0][i].getBoundingClientRect().left
                    const right = groups.at(-1)[i].getBoundingClientRect().right
                    const point = dot.getBoundingClientRect()
                    return Math.abs(left + right - point.left - point.right) < 4
                })
            }''', arg=count)
        if stage in plots:
            inspect('campaign-' + plots[stage], True)
        expect(guide.locator('article' if stage != 8 else 'table')).to_be_visible()
        before = page.evaluate(profile)
        for mode in ('why', 'calculate', 'compare'):
            guide.locator(f'[data-guide-mode="{mode}"]').click()
            if mode == 'calculate':
                control = guide.get_by_role('slider').first
                control.press('End')
                expect(control).to_have_value(control.get_attribute('max'))
                result = guide.locator('output')
                expect(result).not_to_be_empty()
                if stage in (1, 5):
                    sliders = guide.get_by_role('slider')
                    expect(sliders).to_have_count(3)
                    if stage == 1:
                        sliders.last.press('End')
                        expect(result).to_contain_text('saving up to 0 days')
                        control.press('Home')
                        expect(sliders.last).to_have_value('1')
                        control.press('End')
                    else:
                        expect(result).to_contain_text('480 per arm')
                        expect(result).to_contain_text('24 months to recruit')
                        probabilities = result.inner_text().split('Power ')[1]
                        sliders.nth(1).press('End')
                        expect(result).to_contain_text('8 months to recruit')
                        expect(result).to_contain_text('Power ' + probabilities)
                        control.press('Home')
                        expect(result).to_contain_text('110 per arm')
                        assert result.inner_text().split('Power ')[1] != probabilities
                        control.press('End')
                        inspect('campaign-planning', True)
            if mode == 'compare':
                if stage == 8:
                    replay = guide.locator('[data-replay-stage]')
                    expect(replay.locator('option')).to_have_count(7)
                    replay.select_option('5')
                choices = guide.locator('[data-compare-choice]')
                choices.select_option(index=1)
                selected = choices.input_value()
                expect(guide.locator('table')).to_be_visible()
            fits(stage)
            toggle()
            fits(stage)
            if mode == 'compare':
                expect(choices).to_have_value(selected)
            if mode == 'calculate':
                expect(control).to_have_value(control.get_attribute('max'))
                if stage == 5:
                    expect(guide.locator('output')).to_contain_text('每组 480 人')
                    expect(guide.locator('output')).to_contain_text('入组 8 个月')
                    inspect('campaign-planning')
            if (stage, mode) in ((1, 'why'), (5, 'calculate'), (8, 'compare')):
                shot(guide, f'stage{stage}-{mode}-zh')
            toggle()
            if stage == 8:
                assert page.evaluate(profile) == before
        apply = guide.locator('[data-apply-alternative]')
        if stage == 8:
            expect(apply).to_have_count(0)
            page.set_viewport_size(dict(width=1280, height=900))
            shot(guide, 'replay-en')
            break
        apply.click()
        expect(guide.locator('[data-compare-choice] option[value="' + selected + '"]')).to_have_count(0)
        assert page.evaluate(profile) == before
        page.set_viewport_size(dict(width=1280, height=900))
        for i, label in enumerate(next_actions[stage]):
            if i:
                expect(apply).to_have_count(0)
            button(label)
    fits('final')
    report = guide.locator('table').inner_text()
    with page.expect_download() as download:
        button('Export run JSON')
    assert download.value.suggested_filename.startswith('ClinPharm_PMx_edu_Replay_')
    saved = download.value.path().read_bytes()
    assert json.loads(saved)['schemaVersion'] == 'WAR_ROOM_V5'
    button('New run')
    upload = main.locator('input[type=file][accept="application/json"]')
    upload.set_input_files({'name': 'replay.json', 'mimeType': 'application/json', 'buffer': saved})
    guide.locator('summary').press('Enter')
    guide.locator('[data-replay-stage]').select_option('5')
    guide.locator('[data-compare-choice]').select_option(selected)
    expect(guide.locator('table')).to_have_text(report, use_inner_text=True)
    expect(guide.locator('[data-apply-alternative]')).to_have_count(0)
    assert page.evaluate(profile) == before
    fits('replay')
    page.close()
    print(dict(tools=len(tools), stages=8, **totals))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('dist', type=Path)
    parser.add_argument('--out', type=Path, default=Path('artifacts/math'))
    args = parser.parse_args()
    with serve(args.dist.resolve()) as url, sync_playwright() as driver:
        chrome = os.getenv('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        app = driver.chromium.launch(executable_path=chrome)
        check(app, url, args.out)
        app.close()
