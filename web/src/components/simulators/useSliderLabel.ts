import { useId } from 'react';

export function useSliderLabel(label: string, value: number, unit: string) {
  const suffix = unit.trim();
  // Some browser accessibility trees expose only the native numeric range
  // value. Keep the unit accessible even when aria-valuetext is ignored.
  const description = suffix && !label.includes(`(${suffix})`) ? `单位 ${suffix}` : undefined;
  return {
    id: useId(),
    'aria-valuetext': suffix ? `${value} ${suffix}` : String(value),
    'aria-description': description,
  };
}
