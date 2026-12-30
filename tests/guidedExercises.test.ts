import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import lesson from '../library/cases/C105-nca-trapezoidal-extrapolation-pitfalls.json';
import { CaseModuleSchema, GuidedTaskSchema } from '../library/schema/schemas';
import { GuidedExercise, matchesReading } from '../web/src/components/GuidedExercise';

const exercise = lesson.act3Quantitative.guidedExperimentsZh[0];
const task = GuidedTaskSchema.parse(exercise.task);
const check = { ...task.checks[0], value: -1.2, tolerance: 0.1 };

describe('Guided exercise contract', () => {
  it('requires a structured task with the matching case, order and simulator', () => {
    expect(CaseModuleSchema.safeParse(lesson).success).toBe(true);
    const missing = structuredClone(lesson);
    Reflect.deleteProperty(missing.act3Quantitative.guidedExperimentsZh[0], 'task');
    expect(CaseModuleSchema.safeParse(missing).success).toBe(false);
    for (const patch of [{ id: 'C105-E2' }, { id: 'C106-E1' }, { simulatorType: 'mcp_mod_dose_finding' }]) {
      const invalid = structuredClone(lesson);
      Object.assign(invalid.act3Quantitative.guidedExperimentsZh[0].task, patch);
      expect(CaseModuleSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it('rejects malformed tasks and retains reasoning-only exercises', () => {
    for (const patch of [
      { startZh: ' ' }, { stepsZh: ['one'] }, { rubricZh: [] }, { checks: [{ ...check, tolerance: -1 }] },
      { checks: [{ ...check, value: Infinity }] }, { checks: [{ ...check, unit: '' }] }, { typo: true },
    ]) expect(GuidedTaskSchema.safeParse({ ...task, ...patch }).success).toBe(false);
    expect(GuidedTaskSchema.safeParse({ ...task, checks: [] }).success).toBe(true);
  });

  it('does not reward a missing reading, even if zero is correct', () => {
    const zero = { ...check, value: 0, tolerance: 0 };
    for (const invalid of ['', ' ', 'NaN', 'Infinity', '1e999', '1e-12', '0mg', '0x0', '0b0', '0o0', '1e-999', '1,000', '.', '+', 'e3']) {
      expect(matchesReading(invalid, zero)).toBe(false);
    }
    expect(matchesReading('0', zero)).toBe(true);
  });

  it('accepts both tolerance boundaries for negative readings and rejects larger errors', () => {
    for (const input of ['-1.1', '-1.2', '-1.3', ' −1.20 ', '-12e-1', '-.12E+1']) expect(matchesReading(input, check)).toBe(true);
    for (const input of ['1.2', '-1.09999', '-1.30001']) expect(matchesReading(input, check)).toBe(false);
  });

  it('labels each reading with its unit and separates self-assessment from numerical feedback', () => {
    const html = renderToStaticMarkup(createElement(GuidedExercise, {
      task, title: exercise.title, takeaway: exercise.takeawayZh, onReset: () => {},
    }));
    expect(html.match(/type="text" inputMode="decimal"/gi)).toHaveLength(task.checks.length);
    task.checks.forEach((check, i) => {
      expect(html).toContain('for="' + task.id + '-reading-' + i + '"');
      expect(html).toContain('aria-describedby="' + task.id + '-reading-' + i + '-hint"');
      expect(html).toContain(check.labelZh + '（' + check.unit + '）');
    });
    expect(html).toMatch(/<details[ >]/);
    expect(html).toContain('role="status"');
    expect(html).not.toContain('全部读数正确');
  });

  it('distinguishes repeated reading labels and actions by exercise, even with the same title', () => {
    for (const n of [1, 2]) {
      const html = renderToStaticMarkup(createElement(GuidedExercise, {
        task: { ...task, id: 'C105-E' + n, checks: [check] },
        title: '读数练习', takeaway: exercise.takeawayZh, onReset: () => {},
      }));
      expect(html).toContain('aria-label="实验 ' + n + ' 的读数"');
      for (const text of [check.labelZh + '（' + check.unit + '）', '核对读数', '推理自评与参考解答', '恢复本案参数并重做本题']) {
        expect(html).toContain(text + '<span class="sr-only">，实验 ' + n + '</span>');
      }
    }
  });
});
