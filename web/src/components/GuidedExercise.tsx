import { useText } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import type { GuidedTask } from '@library/schema/schemas';

function parseReading(input: string) {
  const text = input.trim().replaceAll('−', '-');
  const parts = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:[eE][+-]?\d+)?$/.exec(text);
  if (!parts) return;
  const reading = Number(text);
  if (!Number.isFinite(reading) || (reading === 0 && /[1-9]/.test(parts[1]))) return;
  return reading;
}

export function matchesReading(input: string, { value, tolerance }: GuidedTask['checks'][number]): boolean {
  const reading = parseReading(input);
  if (reading === undefined) return false;
  if (tolerance === 0) return reading === value;
  // A decimal right on the accepted boundary can round outward in binary.
  const rounding = Number.EPSILON * Math.max(Math.abs(value), Math.abs(reading), tolerance);
  return Math.abs(reading - value) <= tolerance + rounding;
}

interface ExerciseProps {
  title: string;
  task: GuidedTask;
  takeaway: string;
  onReset: () => void;
}

export function GuidedExercise({ title, task, takeaway, onReset }: ExerciseProps) {
  const t = useText();
  const [answers, setAnswers] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<(boolean | undefined)[]>([]);
  const [sameField, setSameField] = useState(false);
  const resultId = task.id + '-result';
  const form = useRef<HTMLFormElement>(null);
  const reference = useRef<HTMLDetailsElement>(null);
  const submitted = feedback.length > 0 && !feedback.includes(undefined);
  const correct = feedback.filter(Boolean).length;
  const exercise = t('实验 ', 'Exercise ') + task.id.split('-E')[1];
  const context = <span className="sr-only">{t(`，${exercise}`, `, ${exercise}`)}</span>;

  // A live announcement can get lost when the submit button and the first error
  // gain focus in quick succession. Put the outcome on the actual focus target.
  const firstError = submitted ? feedback.indexOf(false) : -1;
  const result = !submitted ? '' : correct === feedback.length
    ? t('全部读数正确，请继续自评推理。', 'All readings are correct. Review your reasoning below.')
    : t(`已答对 ${correct} / ${feedback.length} 项，请核对单位和操作顺序。`, `${correct} of ${feedback.length} correct. Check your units and the order of the steps.`);
  useEffect(() => {
    if (!submitted || sameField) return;
    if (firstError < 0) {
      reference.current?.querySelector('summary')?.focus();
      return;
    }
    // Give the browser time to publish the new error descriptions. Don't steal focus back.
    const origin = document.activeElement;
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === origin) {
        form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [submitted, feedback, firstError, sameField]);
  return (
    <section id={task.id} aria-labelledby={task.id + '-title'}
      className="min-w-0 space-y-3 rounded-2xl border border-pharma-200 bg-pharma-50/50 p-4 text-sm leading-relaxed text-slate-800">
      <h3 id={task.id + '-title'} className="font-bold text-pharma-800">{title}</h3>
      <p><strong>{t('起点　', 'Starting point ')}</strong>{task.startZh}</p>
      <ol className="list-decimal space-y-1 pl-5">
        {task.stepsZh.map((step, i) => <li key={i}>{step}</li>)}
      </ol>
      {task.checks.length > 0 && (
        <form ref={form} aria-label={exercise + t(' 的读数', ' readings')} className="space-y-2" noValidate onSubmit={event => {
          event.preventDefault();
          const results = task.checks.map((check, i) => matchesReading(answers[i] ?? '', check));
          // Enter on the first invalid field will not move focus. Keep its live feedback.
          setSameField(document.activeElement?.id === task.id + '-reading-' + results.indexOf(false));
          setFeedback(results);
        }}>
          {task.checks.map((check, i) => {
            const id = task.id + '-reading-' + i;
            return (
              <div key={id} className="rounded-xl bg-white p-2.5">
                <label htmlFor={id} className="block font-medium">{check.labelZh}{t(`（${check.unit}）`, ` (${check.unit})`)}{context}</label>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {/* Chromium exposes an empty numeric spinbutton to Orca as 0. Keep an unanswered field empty. */}
                  <input type="text" inputMode="decimal" autoComplete="off" spellCheck={false} id={id} required
                    className="min-h-10 w-32 scroll-mt-28 scroll-mb-24 rounded border border-slate-400 bg-white p-2 text-slate-900"
                    aria-describedby={id + '-hint' + (i === firstError && !sameField ? ' ' + resultId : '')} aria-invalid={feedback[i] === false}
                    value={answers[i] ?? ''} onChange={event => {
                      const next = answers.slice();
                      next[i] = event.target.value;
                      setAnswers(next);
                      setFeedback(prev => prev.map((result, j) => j === i ? undefined : result));
                    }} />
                  <span id={id + '-hint'} className="text-xs">
                    {check.tolerance === 0 ? t('须完全一致', 'Exact match required') : t('允许误差 ±', 'Tolerance ±') + check.tolerance}
                    {feedback[i] !== undefined && (feedback[i] ? t(' · 正确', ' · Correct') : parseReading(answers[i] ?? '') === undefined ? t(' · 请填写数字', ' · Enter a number') : t(' · 请复算', ' · Recalculate'))}
                  </span>
                </div>
              </div>
            );
          })}
          <button className="rounded-lg bg-blue-800 px-4 py-2 font-semibold text-white" type="submit">{t('核对读数', 'Check readings')}{context}</button>
          <p id={resultId} role="status" aria-live="off" className="font-medium">
            <span aria-live="polite" aria-atomic="true">{sameField && result}</span>
            {!sameField && result}
          </p>
        </form>
      )}
      <details ref={reference} className="rounded-lg bg-white p-3">
        <summary aria-describedby={submitted && firstError < 0 ? resultId : undefined}
          className="cursor-pointer scroll-mt-28 scroll-mb-24 font-semibold">{t('推理自评与参考解答', 'Review your reasoning and see the solution')}{context}</summary>
        <ul className="my-2 list-disc space-y-1 pl-5">
          {task.rubricZh.map((criterion, i) => <li key={i}>{criterion}</li>)}
        </ul>
        <p>{takeaway}</p>
      </details>
      <button type="button" className="min-h-10 rounded-lg border border-blue-700 px-3 font-medium text-blue-800"
        onClick={() => {
          setAnswers([]);
          setFeedback([]);
          if (reference.current) reference.current.open = false;
          onReset();
        }}>{t('恢复本案参数并重做本题', 'Reset case parameters and retry')}{context}</button>
    </section>
  );
}
