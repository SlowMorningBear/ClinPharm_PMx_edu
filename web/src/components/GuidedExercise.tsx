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
  const [answers, setAnswers] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<(boolean | undefined)[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const reference = useRef<HTMLDetailsElement>(null);
  const submitted = feedback.length > 0 && !feedback.includes(undefined);
  const correct = feedback.filter(Boolean).length;
  const exercise = '实验 ' + task.id.split('-E')[1];
  const context = <span className="sr-only">，{exercise}</span>;

  // Move only on submission, after the individual descriptions have updated.
  useEffect(() => {
    if (submitted) form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [submitted, feedback]);
  return (
    <section id={task.id} aria-labelledby={task.id + '-title'}
      className="min-w-0 space-y-3 rounded-2xl border border-pharma-200 bg-pharma-50/50 p-4 text-sm leading-relaxed text-slate-800">
      <h3 id={task.id + '-title'} className="font-bold text-pharma-800">{title}</h3>
      <p><strong>起点　</strong>{task.startZh}</p>
      <ol className="list-decimal space-y-1 pl-5">
        {task.stepsZh.map((step, i) => <li key={i}>{step}</li>)}
      </ol>
      {task.checks.length > 0 && (
        <form ref={form} aria-label={exercise + ' 的读数'} className="space-y-2" noValidate onSubmit={event => {
          event.preventDefault();
          setFeedback(task.checks.map((check, i) => matchesReading(answers[i] ?? '', check)));
        }}>
          {task.checks.map((check, i) => {
            const id = task.id + '-reading-' + i;
            return (
              <div key={id} className="rounded-xl bg-white p-2.5">
                <label htmlFor={id} className="block font-medium">{check.labelZh}（{check.unit}）{context}</label>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {/* Chromium exposes an empty numeric spinbutton to Orca as 0. Keep an unanswered field empty. */}
                  <input type="text" inputMode="decimal" autoComplete="off" spellCheck={false} id={id} required
                    className="min-h-10 w-32 scroll-my-24 rounded border border-slate-400 bg-white p-2 text-slate-900"
                    aria-describedby={id + '-hint'} aria-invalid={feedback[i] === false}
                    value={answers[i] ?? ''} onChange={event => {
                      const next = answers.slice();
                      next[i] = event.target.value;
                      setAnswers(next);
                      setFeedback(prev => prev.map((result, j) => j === i ? undefined : result));
                    }} />
                  <span id={id + '-hint'} className="text-xs">
                    {check.tolerance === 0 ? '须完全一致' : '允许误差 ±' + check.tolerance}
                    {feedback[i] !== undefined && (feedback[i] ? ' · 正确' : parseReading(answers[i] ?? '') === undefined ? ' · 请填写数字' : ' · 请复算')}
                  </span>
                </div>
              </div>
            );
          })}
          <button className="rounded-lg bg-blue-800 px-4 py-2 font-semibold text-white" type="submit">核对读数{context}</button>
          <p role="status" aria-atomic="true" className="font-medium">{submitted && (
            correct === feedback.length ? '全部读数正确，请继续自评推理。' : '已答对 ' + correct + ' / ' + feedback.length + ' 项，请核对单位和操作顺序。'
          )}</p>
        </form>
      )}
      <details ref={reference} className="rounded-lg bg-white p-3">
        <summary className="cursor-pointer font-semibold">推理自评与参考解答{context}</summary>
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
        }}>恢复本案参数并重做本题{context}</button>
    </section>
  );
}
