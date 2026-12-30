import { useEffect, useState } from 'react';
import { isSliderValue, type SliderRange } from '@library/schema/sliderRanges';
import { useSliderLabel } from './useSliderLabel';

interface SliderProps extends SliderRange {
  label: string;
  value: number;
  unit: string;
  parameter: string;
  onChange: (next: number) => void;
}

export function PrecisionSlider({ label, value, min, max, step, unit, parameter, onChange }: SliderProps) {
  const range = useSliderLabel(label, value, unit);
  const [entry, setEntry] = useState<{ value: number; draft?: string; notice?: string }>();
  const active = entry?.value === value ? entry : undefined;
  // A Tab commit changes focus and can update simulation results in the same render.
  // Publish the confirmation after that frame, cancelling it on another edit or unmount.
  const [confirmation, setConfirmation] = useState<typeof entry>();
  const applied = active?.draft === undefined && active?.notice ? active : undefined;
  useEffect(() => {
    if (!applied) return;
    const frame = requestAnimationFrame(() => setConfirmation(applied));
    return () => cancelAnimationFrame(frame);
  }, [applied]);
  const text = active?.draft ?? String(value);
  const valid = text.trim() !== '' && isSliderValue(Number(text), { min, max, step });
  const hintId = range.id + '-limits';
  const rejected = !valid && !!active?.notice;
  const withUnit = (n: number) => `${n} ${unit.trim()}`.trim();
  const limits = `${min}–${withUnit(max)}，步长 ${step}。`;
  const error = `输入无效，仍按 ${withUnit(value)} 计算。按 Esc 还原。`;
  const commit = () => {
    if (active?.draft === undefined) return;
    if (!valid) {
      setEntry({ ...active, notice: label + '，' + limits + error });
      return;
    }
    const next = Number(text);
    setEntry({ value: next, notice: `${label} 已应用 ${withUnit(next)}。` });
    if (next !== value) onChange(next);
  };
  return (
    <div className="min-w-0 space-y-1 rounded-lg text-xs">
      <div className="flex min-w-0 items-center gap-2">
        <label htmlFor={range.id} className="block min-w-0 flex-1">
          <span className="flex flex-wrap justify-between gap-x-1 font-medium text-slate-700">
            <span>{label}</span>
            <span aria-hidden="true" className="font-mono font-semibold text-pharma-700">{value} {unit}</span>
          </span>
          <input {...range} type="range" data-parameter={parameter} min={min} max={max} step={step} value={value}
            onChange={event => { setEntry(undefined); onChange(event.target.valueAsNumber); }}
            className="mt-1 h-5 w-full cursor-pointer accent-pharma-600" />
        </label>
        <input type="number" data-parameter={parameter} min={min} max={max} step={step} required value={text}
          className="w-24 max-w-[45%] scroll-my-24 rounded-lg border border-slate-400 bg-white px-1.5 py-2 font-mono text-slate-900 invalid:border-rose-600"
          aria-label={(label + ' 精确输入 ' + unit).trim()} aria-invalid={rejected}
          aria-describedby={hintId} aria-errormessage={rejected ? range.id + '-notice' : undefined}
          onChange={event => setEntry({ value, draft: event.target.value })}
          onBlur={commit}
          onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); commit(); }
            if (event.key === 'Escape' && active?.draft !== undefined) {
              event.preventDefault();
              setEntry({ value, notice: `${label} 已还原为 ${withUnit(value)}。` });
            }
          }} />
      </div>
      <p id={hintId} className={active?.draft === undefined || rejected ? 'sr-only' : 'text-slate-600'}>
        {limits}回车或离开输入框后应用。按 Esc 还原。
      </p>
      {/* Keep the live region mounted. Announce a commit or cancellation, not each partial number. */}
      <span id={range.id + '-notice'} className={rejected ? 'block text-rose-800' : 'sr-only'}
        role="status" aria-atomic="true">{rejected || active === confirmation ? active?.notice : undefined}</span>
    </div>
  );
}
