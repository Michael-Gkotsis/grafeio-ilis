// «Πόσοι έκαναν»: how many soldiers have each whole number of a column.
//
// Purpose: `countable`, `bucketsOf`, `countSentence`.
// Does NOT: ask for names (the answer has only the numbers).
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-chart.test.ts.
import type { ColDef } from '../../../../core/tableview';

/** More different values than this are put in groups of equal width. */
const SINGLES = 12;
/** «7+» starts here when the tail is long. */
const TAIL = 7;
/** The most groups of equal width. */
const GROUPS = 10;

/** True for a column of whole numbers from 0 (a count), which the columns «0, 1, 2 …» can hold. */
export const countable = (col: ColDef, values: number[]): boolean =>
  col.dec === 0 && !col.signed && !col.pct && values.every((v) => Number.isInteger(v) && v >= 0);

const count = (values: number[], from: number, to: number) => values.filter((v) => v >= from && v <= to).length;

/**
 * One column for each value from 0; «7+» when the tail after 7 holds few men (10 % at most); groups of equal width
 * («0–4», «5–9») when the values do not fit one by one.
 */
export function bucketsOf(values: number[]): { label: string; n: number }[] {
  const max = values.reduce((m, v) => Math.max(m, v), 0);
  const single = (top: number) =>
    Array.from({ length: top + 1 }, (_, v) => ({ label: String(v), n: count(values, v, v) }));
  if (max > TAIL && count(values, TAIL, max) * 10 <= values.length)
    return [...single(TAIL - 1), { label: TAIL + '+', n: count(values, TAIL, max) }];
  if (max < SINGLES) return single(max);
  const min = values.reduce((m, v) => Math.min(m, v), max);
  const width = [2, 5, 10, 20, 25, 50, 100, 200, 500].find((w) => Math.floor(max / w) - Math.floor(min / w) < GROUPS);
  const w = width ?? Math.ceil((max - min + 1) / GROUPS);
  const first = Math.floor(min / w) * w;
  const n = Math.floor((max - first) / w) + 1;
  return Array.from({ length: n }, (_, i) => {
    const from = first + i * w;
    return { label: from + '–' + (from + w - 1), n: count(values, from, from + w - 1) };
  });
}

/** «Πόσοι στρατιώτες έκαναν 0, 1, 2… υπηρεσίες». */
export const countSentence = (col: ColDef): string =>
  col.name === 'Υπηρεσίες'
    ? 'Πόσοι στρατιώτες έκαναν 0, 1, 2… υπηρεσίες'
    : 'Πόσοι στρατιώτες έχουν 0, 1, 2… στο «' + col.name + '»';
