// Keep the usual display precision unless rounding would move a result
// from below a cutoff to the inclusive side. Decisions use unrounded values.
export function roundAtCutoff(value: number, digits: number, cutoff: number): number {
  for (let places = digits; places <= 16; places++) {
    const rounded = Number(value.toFixed(places));
    if ((rounded < cutoff) === (value < cutoff)) return rounded;
  }
  return value;
}

// Absorb a few floating-point operations' worth of error at a mathematical tie.
// This is independent of display precision, so a genuine near miss stays outside.
export function snapToCutoff(value: number, ...cutoffs: number[]): number {
  for (const cutoff of cutoffs) {
    if (Math.abs(value - cutoff) <= 4 * Number.EPSILON * Math.abs(cutoff)) return cutoff;
  }
  return value;
}

// Where equality itself matters, preserve both sides of every boundary.
export function roundPreservingSide(value: number, digits: number, ...cutoffs: number[]): number {
  for (let places = digits; places <= 16; places++) {
    const rounded = Number(value.toFixed(places));
    if (cutoffs.every(c => Math.sign(rounded - c) === Math.sign(value - c))) return rounded;
  }
  return value;
}
