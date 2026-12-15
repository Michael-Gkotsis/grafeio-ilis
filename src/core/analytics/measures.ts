// The measures: what is computed from the rows of a cell, and the derived ones (share, difference from the mean).
//
// Purpose: `checkMeasure` (field and type checks), `evalBase` (count, distinct, sum, mean, min, max, median),
//   `round1`.
// Does NOT: group rows or build the table (query.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: a cell that has no rows is 0 for every measure (an empty mean is 0, not NaN), so the table is always numbers.
// Covering tests: test/analytics-query.test.ts, test/analytics-property.test.ts.
import { valOf, type BaseMeasure, type FactRow, type FieldDef, type Measure, type Val } from './types';

/** The pseudo field of `distinct`: the people behind the rows (`FactRow.who`). */
export const WHO_FIELD = '$who';
/** Rounds to one decimal (a percent). */
export const round1 = (x: number): number => Math.round(x * 10) / 10;
const NEEDS_NUM = new Set(['sum', 'mean', 'min', 'max', 'median']);
const ADDITIVE = new Set(['count', 'distinct', 'sum']);

/** The base measure inside `m` (the measure itself, or the `of` of a derived one; default count). */
export function baseOf(m: Measure): BaseMeasure {
  switch (m.kind) {
    case 'shareRow':
    case 'shareCol':
    case 'shareTotal':
    case 'diffMean':
      return m.of ?? { kind: 'count' };
    case 'formula':
      return { kind: 'count' }; // a formula has several bases: it never goes through `baseOf` (formulaRun.ts)
    default:
      return m;
  }
}
/** The error of a measure, or null: the field must exist; sum/mean/min/max/median need a number field; shares need an additive base. */
export function checkMeasure(m: Measure, find: (key: string) => FieldDef | undefined): string | null {
  if (m.kind === 'formula') return 'Ο τύπος ελέγχεται μαζί με τις πηγές του.';
  const b = baseOf(m);
  if (b.kind !== 'count') {
    if (typeof b.field !== 'string') return 'Το μέγεθος «' + b.kind + '» θέλει πεδίο.';
    const isWho = b.kind === 'distinct' && b.field === WHO_FIELD;
    const def = isWho ? undefined : find(b.field);
    if (!isWho && !def) return 'Άγνωστο πεδίο «' + b.field + '».';
    if (NEEDS_NUM.has(b.kind) && def?.type !== 'num') return 'Το μέγεθος «' + b.kind + '» θέλει αριθμητικό πεδίο.';
  }
  if (m.kind.startsWith('share') && !ADDITIVE.has(b.kind)) return 'Το ποσοστό θέλει πλήθος, διακριτά ή άθροισμα.';
  return null;
}
const num = (v: Val | undefined): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
/** The numbers of a field in the rows (empty and not-number values left out). */
const numbers = (rows: FactRow[], key: string): number[] =>
  rows.flatMap((r) => {
    const n = num(valOf(r, key));
    return n === null ? [] : [n];
  });
/** The value of a base measure over `rows`; 0 when there is nothing to measure. */
export function evalBase(m: BaseMeasure, rows: FactRow[]): number {
  if (m.kind === 'count') return rows.length;
  if (m.kind === 'distinct') {
    const seen = new Set<string>();
    for (const r of rows) {
      const v = m.field === WHO_FIELD ? r.who : valOf(r, m.field);
      if (v != null && v !== '') seen.add(String(v));
    }
    return seen.size;
  }
  const xs = numbers(rows, m.field);
  if (!xs.length) return 0;
  switch (m.kind) {
    case 'sum':
      return xs.reduce((a, b) => a + b, 0);
    case 'mean':
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    case 'min':
      return xs.reduce((a, b) => Math.min(a, b));
    case 'max':
      return xs.reduce((a, b) => Math.max(a, b));
    default: {
      const s = [...xs].sort((a, b) => a - b);
      const h = s.length >> 1;
      return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
    }
  }
}
/**
 * Like `evalBase`, but «no value» is null: a mean, min, max or median over rows with no number (L25.11, a formula must
 * not turn «nothing to measure» into 0). Count, distinct and sum over no rows are 0.
 */
export function evalBaseOrNull(m: BaseMeasure, rows: FactRow[]): number | null {
  if (m.kind === 'count' || m.kind === 'distinct' || m.kind === 'sum') return evalBase(m, rows);
  return numbers(rows, m.field).length ? evalBase(m, rows) : null;
}
