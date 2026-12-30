// Keep the usual display precision unless rounding would move a result
// from below a cutoff to the inclusive side. Decisions use unrounded values.
export function roundAtCutoff(value: number, digits: number, cutoff: number): number {
  for (let places = digits; places <= 16; places++) {
    const rounded = Number(value.toFixed(places));
    if ((rounded < cutoff) === (value < cutoff)) return rounded;
  }
  return value;
}
