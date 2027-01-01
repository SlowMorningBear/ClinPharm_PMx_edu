#!/usr/bin/env python3
"""Check Act 3 of a local build in Chromium: python3 scripts/check_exercises.py dist

Requires Python Playwright and Chromium (or CHROME_PATH). Reads answer keys from
library/cases, so rebuild after editing lessons. This tests grading and controls,
not the scientific validity of the values or the reasoning in the answer key.
"""
import argparse
import json
import os
import shutil
import sys
from collections import Counter
from pathlib import Path

from playwright.sync_api import Error, sync_playwright

sys.dont_write_bytecode = True
from measure_routes import local_only, serve

CASES = Path(__file__).resolve().parents[1] / 'library' / 'cases'

READY = """({first, preset}) => document.getElementById(first)
  && document.body.textContent.includes(preset)
  && !document.body.textContent.includes('正在按需加载定量模拟引擎')
  && !document.body.textContent.includes('Loading simulation engine')
  && document.getElementById('lesson-simulator')"""

# Keep React's event handlers, validation and reset logic in the loop. The native
# setter avoids React's per-element value tracker suppressing a synthetic edit.
CHECK = r"""
async ({tasks, params, categorical}) => {
  const en = document.documentElement.lang === 'en';
  const text = (zh, english) => en ? english : zh;
  const ensure = (ok, message) => { if (!ok) throw new Error(message); };
  const list = (root, selector) => Array.from(root.querySelectorAll(selector));
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  const edit = async (input, value) => {
    setter.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await Promise.resolve();
  };
  const click = async button => { button.click(); await Promise.resolve(); };
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  await frame();
  const ranges = () => list(document, 'input[type=range]');
  const precise = () => list(document, 'input[type=number][data-parameter]');
  const initial = ranges().map(r => r.value);
  const visible = new Set();
  ensure(initial.length === precise().length, 'range / exact input count mismatch');
  ensure(categorical || initial.length, 'no sliders on a numeric simulator');
  const close = (a, b) => Math.abs(a - b) < 1e-8;
  ranges().forEach((r, i) => {
    const label = r.labels[0]?.textContent.trim();
    const n = precise()[i];
    ensure(label && n.getAttribute('aria-label').includes(text('精确输入', 'exact input')), 'missing accessible slider name');
    ensure(r.getClientRects().length && n.getClientRects().length, label + ': hidden control');
    for (const key of ['min', 'max', 'step', 'value']) {
      ensure(r.hasAttribute(key) && r[key] === n[key], label + ': inconsistent ' + key);
    }
    const value = r.valueAsNumber;
    const steps = (value - Number(r.min)) / Number(r.step);
    ensure(r.validity.valid && n.validity.valid && n.getAttribute('aria-invalid') === 'false'
      && close(steps, Math.round(steps)) && close(value, Number(r.getAttribute('value'))),
      label + ': out of bounds, off step or silently clamped');
    const field = r.dataset.parameter;
    ensure(field && !visible.has(field) && field === n.dataset.parameter, label + ': invalid control key');
    visible.add(field);
    ensure(typeof params[field] === 'number' && close(value, params[field]),
      label + ': expected ' + field + '=' + params[field] + ', got ' + value);
  });

  const counts = { ranges: initial.length, exactInputs: precise().length,
    tasks: 0, readings: 0, blanks: 0, incorrect: 0, resets: 0, exactEdits: 0 };
  ensure(list(document, 'section[id][aria-labelledby]').filter(s => /^C\d+-E\d+$/.test(s.id)).length
    === tasks.length, 'wrong number of exercises');
  for (const [index, task] of tasks.entries()) {
    const root = document.getElementById(task.id);
    const check = (ok, msg) => ensure(ok, task.id + ': ' + msg);
    check(root, 'missing exercise');
    const details = root.querySelector('details');
    const inputs = list(root, 'input[type=text][inputmode=decimal]');
    const status = root.querySelector('[role=status]');
    const reset = list(root, 'button').find(b => b.textContent.includes(text('恢复本案参数', 'Reset case parameters')));
    const submit = root.querySelector('button[type=submit]');
    const fits = el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth + 1;
    check(details && !details.open,
      'answer visible before opening');
    check(reset && inputs.length === task.checks.length, 'missing reset or wrong input count');
    check(fits(root), 'overflow before submission');
    if (inputs.length) {
      check(status && submit && inputs.every(el => !el.value), 'missing form or stale answers');
      inputs.forEach((el, i) => {
        const c = task.checks[i];
        check(el.id === task.id + '-reading-' + i
          && el.labels[0]?.textContent.includes(c.labelZh + text('（', ' (') + c.unit + text('）', ')')), 'wrong label or unit ' + i);
      });
      await click(submit);
      check(root.textContent.includes(text('请填写数字', 'Enter a number')) && inputs.every(el => el.getAttribute('aria-invalid') === 'true'),
        'blank readings accepted');
      counts.blanks++;
      const first = task.checks[0];
      await edit(inputs[0], first.value + Math.max(1, 2 * first.tolerance));
      await click(submit);
      check(root.textContent.includes(text('请复算', 'Recalculate')) && !status.textContent.includes(text('全部读数正确', 'All readings are correct')),
        'incorrect reading accepted');
      counts.incorrect++;
      for (const [i, input] of inputs.entries()) await edit(input, task.checks[i].value);
      await click(submit);
      await frame();
      check(!details.open && details.querySelector('summary').getAttribute('aria-describedby') === status.id,
        'success is not linked to the closed self-assessment');
      check(status.textContent.includes(text('全部读数正确', 'All readings are correct'))
        && inputs.every(el => el.getAttribute('aria-invalid') === 'false'), 'answer key rejected');
      counts.readings += inputs.length;
    }
    check(!details.open, 'grading revealed the reference');
    await click(details.querySelector('summary'));
    check(details.open && details.innerText.includes(task.rubricZh[0]), 'missing reasoning rubric');
    check([root, details, ...list(root, 'form, ol, li, p, button')].every(fits), 'overflow after opening');
    // Exercise one exact field per panel and verify the task reset undoes a real change.
    if (index === 0 && initial.length) {
      const field = precise()[0];
      const next = field.value === field.min ? field.max : field.min;
      await edit(field, next);
      field.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
      await Promise.resolve();
      check(ranges()[0].value === next && next !== initial[0], 'exact entry did not update slider');
      counts.exactEdits++;
    }
    await click(reset);
    check(!details.open && inputs.every(el => !el.value) && !status?.textContent, 'reset left answers behind');
    check(document.activeElement.id === 'lesson-simulator', 'reset did not restore focus');
    check(ranges().length === initial.length && precise().length === initial.length &&
      ranges().every((r, i) => r.value === initial[i] && precise()[i].value === initial[i]),
      'reset did not restore the case preset');
    counts.tasks++;
    counts.resets++;
  }
  const mode = name => list(document, 'button')
    .find(b => b.textContent.trim() === name);
  await click(mode(text('通用默认', 'General defaults')));
  await frame();
  ensure(document.body.innerText.includes(text('当前处于通用基线模式', 'Using general defaults')), 'switch to generic failed');
  ensure(ranges().every(r => r.validity.valid && close(r.valueAsNumber, Number(r.getAttribute('value')))),
    'generic control out of range');
  await click(mode(text('载入本案参数', 'Load case settings')));
  await frame();
  ensure(document.body.innerText.includes(text('已载入本案专属参数', 'Case settings loaded')) && ranges().length === initial.length
    && ranges().every((r, i) => r.value === initial[i] && precise()[i].value === initial[i]),
    'return to case failed');
  counts.roundTrips = 1;
  ensure(!document.querySelector('.katex-error'), 'invalid equation');
  ensure(document.documentElement.scrollWidth <= innerWidth, 'lesson overflows the viewport');
  return counts;
}
"""


def check_case(page, origin, lesson):
    act = lesson['act3Quantitative']
    tasks = [e['task'] for e in act['guidedExperimentsZh']]
    preset = act['simulatorPreset']
    page.goto(origin + '#/case/' + lesson['id'] + '/act3', wait_until='domcontentloaded')
    page.wait_for_function(READY, arg={'first': tasks[0]['id'], 'preset': preset['labelZh']})
    model = act["simulatorType"]
    page.locator(f'main details[data-plot-math="{model}"]').first.wait_for()
    if page.locator('html').get_attribute('lang') == 'en':
        leftover = page.locator('main').evaluate(r"el => el.innerText.match(/[\u3400-\u9fff]+/u)?.[0]")
        if leftover:
            raise AssertionError('Untranslated lesson text: ' + leftover)
    return page.evaluate(CHECK, {
        'tasks': tasks, 'params': preset['params'],
        'categorical': act['simulatorType'] == 'poppk_gof_diagnostics',
    })


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dist', type=Path, help='built site directory')
    cli.add_argument('--case', action='append', dest='ids', help='check one lesson, e.g. C97 (repeatable)')
    cli.add_argument('--width', type=int, default=360)
    cli.add_argument('--language', choices=['en', 'zh'], default='zh')
    args = cli.parse_args()
    if not (args.dist / 'index.html').is_file():
        cli.error('Build the site first, then pass its output directory.')
    lessons = sorted((json.loads(f.read_text(encoding='utf-8')) for f in CASES.glob('*.json')),
                     key=lambda c: c['order'])
    if args.ids:
        lessons = [c for c in lessons if c['id'] in args.ids]
        missing = set(args.ids) - {c['id'] for c in lessons}
        if missing:
            cli.error('Unknown lesson IDs: ' + ', '.join(sorted(missing)))
    if not lessons:
        cli.error('No lessons found.')
    if args.language == 'en':
        # Use the published text for expected labels but keep all numeric keys,
        # tolerances and simulator parameters from the independent source JSON.
        for lesson in lessons:
            overlay = CASES.parent / 'english' / 'cases' / (lesson['id'] + '.json')
            for path, value in json.loads(overlay.read_bytes())['strings'].items():
                if not path.startswith('act3Quantitative.'):
                    continue
                parts = path.split('.')
                parent = lesson
                for part in parts[:-1]:
                    parent = parent[int(part) if isinstance(parent, list) else part]
                parent[int(parts[-1]) if isinstance(parent, list) else parts[-1]] = value
    totals, errors = Counter(), []
    binary = os.environ.get('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    with serve(args.dist.resolve()) as origin, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=binary)
        page = browser.new_page(viewport={'width': args.width, 'height': 820}, reduced_motion='reduce')
        if args.language == 'zh':
            page.add_init_script("localStorage.setItem('ClinPharm_PMx_edu_language_v1', 'zh')")
        page.set_default_timeout(12000)
        local_only(page, origin, errors)
        page.on('pageerror', lambda error: errors.append(f'{page.url}: {error}'))
        for index, lesson in enumerate(lessons, 1):
            try:
                totals.update(check_case(page, origin, lesson))
                totals['lessons'] += 1
            except (Error, KeyError) as exc:
                message = f"{lesson['id']}: {exc}"
                errors.append(message)
                print(message, file=sys.stderr, flush=True)
            if index % 20 == 0:
                print(f"{index}/{len(lessons)} lessons checked", file=sys.stderr, flush=True)
        if page.evaluate('localStorage.getItem("ClinPharm_PMx_edu_learning_profile_v1")') is not None:
            errors.append('Exercise checks unexpectedly saved learning progress')
        print(json.dumps(dict(chromium=browser.version, width=args.width, **totals, errors=errors),
                         ensure_ascii=False, indent=2))
        browser.close()
    return int(bool(errors))


if __name__ == '__main__':
    sys.exit(main())
