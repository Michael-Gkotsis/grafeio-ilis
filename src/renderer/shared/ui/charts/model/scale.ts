// Numbers and geometry of the chart kit: ticks, bands, linear maps and Greek number text.
// Purpose: the pure part of every chart in shared/ui/charts (no React, no DOM), so the rules can be tested alone.
// Does NOT: draw anything, pick colours (series.ts) or place labels (labels.ts).
// Owner layer: renderer/shared/ui/charts/model. Why: «Αναλύσεις» shows numbers the unit reads aloud, so they follow the
//   Greek style («5,3», «1.234», «93%») in one place.
// Covering test: test/charts-model.test.ts.

/** Axis ticks: the values to draw and the top of the axis (the last tick). */
export interface Ticks {
  /** Tick values from `min` up, equal steps. */
  ticks: number[];
  min: number;
  max: number;
}

/** The step of a nice axis: 1, 2 or 5 times a power of ten (also 2.5 from 25 up, so 0-100 gets 25 steps), at least `raw`. */
function niceStep(raw: number): number {
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  // why: 2.5 only from tens up: a count axis must not get ticks like 7,5
  const m = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 && mag >= 10 ? 2.5 : f <= 5 ? 5 : 10;
  return m * mag;
}

/**
 * Ticks of a value axis.
 * @param top - the biggest value to show; a zero or negative one gives the axis 0..1
 * @param count - wanted number of steps (the real number is within one of it), default 4
 * @param min - bottom of the axis, default 0 (bars always start at 0; only a line may pass another `min`)
 * @param whole - the values are counts: no tick between two whole numbers (0 and 1, never 0,5)
 * @returns equal steps from `min`; `max` is the first tick at or above `top`
 */
export function niceTicks(top: number, count = 4, min = 0, whole = false): Ticks {
  const span = top - min;
  if (!(span > 0)) return { ticks: [min, min + 1], min, max: min + 1 };
  const step = niceStep(whole ? Math.max(1, span / count) : span / count);
  const n = Math.ceil(span / step - 1e-9);
  // why: step * i can give 0.30000000000000004; rounding to 9 decimals keeps the ticks clean
  const ticks = Array.from({ length: n + 1 }, (_, i) => Math.round((min + step * i) * 1e9) / 1e9);
  return { ticks, min, max: ticks[n] };
}

/**
 * The y domain of a line, ONE rule for the big `LineChart` and the small pictures of the gallery, so the same
 * numbers never look different in two places. A percent unit is 0–100 (higher only when a value is above 100); anything else runs from `min` to the
 * nice top above the biggest value.
 * @param values - every value the line shows (a reference line counts too)
 * @param unit - the text after a number; '%' selects the 0–100 domain
 * @param min - bottom of the axis, default 0
 */
export function lineDomain(values: number[], unit = '', min = 0): Ticks {
  const top = unit === '%' ? Math.max(100, ...values) : Math.max(...values, min);
  return niceTicks(top, 4, min, values.every(Number.isInteger));
}

/** Where a band (the slot of one category) starts and where its middle is, on an axis of `length` px. */
export interface Band {
  slot: number;
  start: (i: number) => number;
  center: (i: number) => number;
}

/** `n` equal slots over `length` px starting at `from`. */
export function bandLayout(n: number, length: number, from = 0): Band {
  const slot = n > 0 ? length / n : length;
  return { slot, start: (i) => from + slot * i, center: (i) => from + slot * i + slot / 2 };
}

/** A straight-line map from the domain [d0, d1] to the range [r0, r1]; a flat domain maps to the middle. */
export function linearMap(d0: number, d1: number, r0: number, r1: number): (v: number) => number {
  const d = d1 - d0;
  return (v) => (d === 0 ? (r0 + r1) / 2 : r0 + ((v - d0) * (r1 - r0)) / d);
}

/**
 * A number in the Greek style: decimal comma, a dot between thousands, no trailing zeros.
 * @param digits - at most this many decimals, default 1: `fmtNum(5.25)` = «5,3», `fmtNum(1234)` = «1.234»
 */
export function fmtNum(v: number, digits = 1): string {
  if (!Number.isFinite(v)) return '–';
  const fixed = Math.abs(v).toFixed(digits);
  const [int, dec = ''] = fixed.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const tail = dec.replace(/0+$/, '');
  const text = tail ? `${grouped},${tail}` : grouped;
  return v < 0 && text !== '0' ? `−${text}` : text;
}

/** A number with its sign: «+6», «−2», «0». */
export function fmtSigned(v: number, digits = 1): string {
  const t = fmtNum(v, digits);
  return v > 0 ? `+${t}` : t;
}

/** A percent in the Greek style without a space: `fmtPercent(93)` = «93%», `fmtPercent(92.5)` = «92,5%». */
export function fmtPercent(v: number, digits = 1): string {
  return `${fmtNum(v, digits)}%`;
}

/** Day and month as the unit writes them: `fmtDM(5, 12)` = «05/12». */
export function fmtDM(day: number, month: number): string {
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
}

/** A coordinate rounded to a tenth of a pixel, so the markup has no `12.300000000000001`. */
export const round1 = (v: number): number => Math.round(v * 10) / 10;

/** Path of a bar `w` wide and `h` tall with its top corners rounded 4 px (square when too short to round). */
export function roundedTop(x: number, base: number, w: number, h: number): string {
  if (h < 8) return `M${x} ${base}v-${h}h${w}v${h}z`;
  return `M${x} ${base}v-${h - 4}a4 4 0 0 1 4 -4h${w - 8}a4 4 0 0 1 4 4v${h - 4}z`;
}
