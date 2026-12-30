import { useState } from 'react';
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
  const [draft, setDraft] = useState<{ previous: number; text: string }>();
  const text = draft?.previous === value ? draft.text : String(value);
  const valid = text.trim() !== '' && isSliderValue(Number(text), { min, max, step });
  const hintId = range.id + '-limits';
  const commit = () => {
    if (!valid) return;
    if (Number(text) !== value) onChange(Number(text));
    setDraft(undefined);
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
            onChange={event => { setDraft(undefined); onChange(event.target.valueAsNumber); }}
            className="mt-1 h-5 w-full cursor-pointer accent-pharma-600" />
        </label>
        <input type="number" data-parameter={parameter} min={min} max={max} step={step} required value={text}
          className="w-24 max-w-[45%] rounded-lg border border-slate-400 bg-white px-1.5 py-2 font-mono text-slate-900 invalid:border-rose-600"
          aria-label={label + ' 精确输入 ' + unit.trim()} aria-invalid={!valid} aria-describedby={hintId}
          onChange={event => setDraft({ previous: value, text: event.target.value })}
          onBlur={commit}
          onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); commit(); }
            if (event.key === 'Escape') { event.preventDefault(); setDraft(undefined); }
          }} />
      </div>
      <p id={hintId} className={valid && !draft ? 'sr-only' : valid ? 'text-slate-600' : 'text-rose-800'}
        role={valid ? undefined : 'alert'}>
        {min}–{max} {unit.trim()}，步长 {step}。{valid ? '回车或离开输入框后应用。' : '输入无效，仍按 ' + value + ' 计算。按 Esc 还原。'}
      </p>
    </div>
  );
}
