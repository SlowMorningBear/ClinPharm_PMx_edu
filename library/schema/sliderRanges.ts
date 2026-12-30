// Shared display domains for the teaching controls. Do not import Zod into the UI.
export interface SliderRange {
  min: number;
  max: number;
  step: number;
}

export function isSliderValue(value: number, { min, max, step }: SliderRange) {
  if (![value, min, max, step].every(Number.isFinite) || value < min || value > max || step <= 0) return false;
  const offset = (value - min) / step;
  return Math.abs(offset - Math.round(offset)) < 1e-8;
}

export const foodRanges = {
  tabletFrelVsFfp: { min: 0.5, max: 2.2, step: 0.01, unit: '×' },
  lowFatFoodFactor: { min: 0, max: 5, step: 0.01, unit: '×' },
  highFatFoodFactor: { min: 0, max: 10, step: 0.01, unit: '×' },
  efficacyFloorRatio: { min: 0.7, max: 3, step: 0.05, unit: '×' },
  safetyCeilingRatio: { min: 1.8, max: 8, step: 0.05, unit: '×' },
} as const satisfies Record<string, SliderRange & { unit: string }>;

export const bridgeRanges = {
  testDose_mg: { min: 100, max: 800, step: 20, unit: 'mg' },
  bodyWeight_kg: { min: 40, max: 125, step: 5, unit: 'kg' },
  clRef_Lday: { min: 0.06, max: 0.4, step: 0.01, unit: 'L/day' },
} as const satisfies Record<string, SliderRange & { unit: string }>;
