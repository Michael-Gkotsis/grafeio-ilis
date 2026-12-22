// The closing lines of a table and the sorting of its rows.
//
// Purpose: `sortRows`, `foldRows` (which rows the closing lines fold and what each line is called),
//   `foldColumn` (mean, max, min of a column), `END_LABEL`, `defaultEnds`.
// Does NOT: count the «Σύνολο» (cells.ts counts it on the people).
// Owner layer: core/tableview (pure).
// Why: the merge of offices closes its table the same way.
// Covering test: test/tableview-run.test.ts.
import { collator } from '../lib/text';
import type { CellV, EndKey, TableDef, TRow } from './types';

export const END_LABEL: Record<EndKey, string> = {
  total: 'Σύνολο',
  mean: 'Μέσος όρος',
  max: 'Μεγαλύτερο',
  min: 'Μικρότερο',
};

/** The closing lines when the table does not say: days have no «Σύνολο» (a day number is never added over days). */
export const defaultEnds = (def: TableDef): EndKey[] =>
  def.ends ?? (def.row.by === 'day' ? ['mean', 'max', 'min'] : ['total']);

const round1 = (v: number) => Math.round(v * 10) / 10;

/** What the closing lines of a table are made from. */
export interface Folded {
  rows: TRow[];
  label: (key: EndKey) => string;
  /** The days folded (tables of days only). */
  endDays?: number;
}

/**
 * The rows the closing lines fold. A table of days that holds today and also later days folds only the days up to
 * today, because the later ones are not finished.
 * @param rows - the lines of the table without its group lines
 */
export function foldRows(rows: TRow[], byDay: boolean): Folded {
  if (!byDay) return { rows, label: (key) => END_LABEL[key] };
  const upTo = rows.some((r) => r.tag === 'today') && rows.some((r) => r.future);
  const used = upTo ? rows.filter((r) => !r.future) : rows;
  const n = used.length;
  const mean = upTo
    ? `Μέσος όρος ως σήμερα (${n} ${n === 1 ? 'μέρα' : 'μέρες'})`
    : `Μέσος όρος ${n} ${n === 1 ? 'ημέρας' : 'ημερών'}`;
  return { rows: used, label: (key) => (key === 'mean' ? mean : END_LABEL[key]), endDays: n };
}

/** Mean, maximum or minimum of the numbers of a column; null when there is none. */
export function foldColumn(cells: CellV[], key: 'mean' | 'max' | 'min'): CellV {
  const l = cells.filter((v): v is number => typeof v === 'number');
  if (!l.length) return null;
  if (key === 'mean') return round1(l.reduce((a, b) => a + b, 0) / l.length);
  return l.reduce((a, b) => (key === 'max' ? Math.max(a, b) : Math.min(a, b)));
}

/** The rows sorted by one column; rows with no value stay at the end. */
export function sortRows(rows: TRow[], at: number, dir: 'up' | 'down'): TRow[] {
  const sign = dir === 'up' ? 1 : -1;
  const cmp = (a: CellV, b: CellV) =>
    typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b));
  return [...rows].sort((x, y) => {
    const a = x.cells[at] ?? null;
    const b = y.cells[at] ?? null;
    if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
    return sign * cmp(a, b);
  });
}
