// Series of a chart and the colour each one keeps.
// Purpose: the `Series` type, the colour slot of a series by its KEY (never by its place in a filtered list) and the
//   fold of a 5th and later series into «Άλλα».
// Does NOT: hold a colour value (the tokens --chart-1..4 do) or draw anything.
// Owner layer: renderer/shared/ui/charts/model. Why: colour follows the entity: a filter that removes a series must
//   never repaint the others, and a 5th hue would break the colour-blindness check.
// Covering test: test/charts-model.test.ts.

/** One series: a stable `key` (colour and filters follow it), a Greek `name`, one value per category (null = no data). */
export interface Series {
  key: string;
  name: string;
  values: (number | null)[];
}

/** Colour slot: 1-4 are the categorical colours, 'other' is the quiet colour of the folded «Άλλα». */
export type Slot = 1 | 2 | 3 | 4 | 'other';

/** A series with its colour slot. */
export interface Coloured extends Series {
  slot: Slot;
}

/** Number of categorical colours; a series after them folds into «Άλλα». */
export const MAX_SERIES = 4;
/** Key of the folded group. */
export const OTHER_KEY = '__other';
/** Name of the folded group. */
export const OTHER_NAME = 'Άλλα';

/** CSS class of a slot (`chart-c1`…`chart-c4`, `chart-cx`): it sets `--mark` to the token. */
export const slotClass = (slot: Slot): string => (slot === 'other' ? 'chart-cx' : `chart-c${slot}`);

/** How the folded group is made from the values of the series it replaces. */
export type FoldMode = 'sum' | 'mean';

function foldValues(group: Series[], mode: FoldMode): (number | null)[] {
  const n = Math.max(0, ...group.map((s) => s.values.length));
  return Array.from({ length: n }, (_, i) => {
    const vs = group.map((s) => s.values[i]).filter((v): v is number => typeof v === 'number');
    if (vs.length === 0) return null;
    const sum = vs.reduce((a, b) => a + b, 0);
    return mode === 'sum' ? sum : sum / vs.length;
  });
}

/**
 * Gives each series its colour slot and folds what does not fit.
 * @param series - the series to draw (a filter may have removed some)
 * @param keys - ALL keys in their fixed order; the slot of a series is its place there, so removing one series from
 *   `series` leaves the colours of the others alone. Default: the order of `series`. A key missing from `keys` goes after them.
 * @param mode - how «Άλλα» is made: 'sum' for counts (columns), 'mean' for rates (lines)
 * @returns the drawn series in the order of `keys`: the first four with slots 1-4, the rest folded in ONE series
 *   with key `OTHER_KEY` and slot 'other' (only when there are more than four)
 */
export function colourSeries(series: Series[], keys?: string[], mode: FoldMode = 'sum'): Coloured[] {
  // why: a key that `keys` does not know goes after the known ones, in the order it came, so two keys never share a slot
  const known = keys ?? [];
  const order = [...known, ...series.map((s) => s.key).filter((k) => !known.includes(k))];
  const slotOf = (s: Series): number => order.indexOf(s.key);
  const sorted = [...series].sort((a, b) => slotOf(a) - slotOf(b));
  const keep = sorted.filter((s) => slotOf(s) < MAX_SERIES);
  const rest = sorted.filter((s) => slotOf(s) >= MAX_SERIES);
  const out: Coloured[] = keep.map((s) => ({ ...s, slot: (slotOf(s) + 1) as Slot }));
  if (rest.length > 0) out.push({ key: OTHER_KEY, name: OTHER_NAME, values: foldValues(rest, mode), slot: 'other' });
  return out;
}
