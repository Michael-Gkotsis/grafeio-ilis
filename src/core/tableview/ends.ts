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
export const defaultEnds = (def: TableDef): EndKey[] => {
  if (def.ends) return def.ends;
  if (def.row.by !== 'day') return ['total'];
  // a step is a part of the period, so it has a «Σύνολο» (sums, and means over days)
  return def.row.step ? ['total', 'mean', 'max', 'min'] : ['mean', 'max', 'min'];
};

const round = (v: number, places: 1 | 2) => Math.round(v * 10 ** places) / 10 ** places;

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
 * @param all - the lines before `rows` / `hide` of the definition: they say if the period holds today and later days
 */
export function foldRows(rows: TRow[], byDay: boolean, all: TRow[] = rows): Folded {
  if (!byDay) return { rows, label: (key) => END_LABEL[key] };
  const upTo = all.some((r) => r.tag === 'today') && all.some((r) => r.future);
  const used = upTo ? rows.filter((r) => !r.future) : rows;
  const n = used.length;
  const mean = upTo
    ? `Μέσος όρος ως σήμερα (${n} ${n === 1 ? 'μέρα' : 'μέρες'})`
    : `Μέσος όρος ${n} ${n === 1 ? 'ημέρας' : 'ημερών'}`;
  // «ως σήμερα» says that the line leaves out the later days shown above it (screen, Excel, print, form)
  const label = (key: EndKey) =>
    key === 'mean' ? mean : upTo && key !== 'total' ? END_LABEL[key] + ' ως σήμερα' : END_LABEL[key];
  return { rows: used, label, endDays: n };
}

/**
 * Mean, maximum or minimum of the numbers of a column; null when there is none.
 * @param places - the decimals a mean is rounded to
 */
export function foldColumn(cells: CellV[], key: 'mean' | 'max' | 'min', places: 1 | 2 = 1): CellV {
  const l = cells.filter((v): v is number => typeof v === 'number');
  if (!l.length) return null;
  if (key === 'mean') return round(l.reduce((a, b) => a + b, 0) / l.length, places);
  return l.reduce((a, b) => (key === 'max' ? Math.max(a, b) : Math.min(a, b)));
}

/** A column of a sort: its index in the cells and the direction. */
export interface SortKey {
  at: number;
  dir: 'up' | 'down';
}

/** The sort of a table: `sort`, then `then` for ties; none when the sort column is not shown. */
export function sortKeys(def: TableDef): SortKey[] {
  const key = (x: TableDef['sort']): SortKey[] => {
    const at = x ? def.cols.indexOf(x.col) : -1;
    return x && at >= 0 ? [{ at, dir: x.dir }] : [];
  };
  const first = key(def.sort);
  return first.length ? [...first, ...key(def.then)] : [];
}

const cmp = (a: CellV, b: CellV) =>
  typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b));

/** The rows sorted by the columns of `keys`; rows with no value stay at the end, ties keep their order. */
export function sortRows(rows: TRow[], keys: SortKey[]): TRow[] {
  if (!keys.length) return rows;
  return [...rows].sort((x, y) => {
    for (const { at, dir } of keys) {
      const a = x.cells[at] ?? null;
      const b = y.cells[at] ?? null;
      if (a === null || b === null) {
        if (a !== b) return a === null ? 1 : -1;
        continue;
      }
      const r = (dir === 'up' ? 1 : -1) * cmp(a, b);
      if (r) return r;
    }
    return 0;
  });
}

/** The label of «Σύνολο» of a table of soldiers that leaves some out. */
export const totalOf = (n: number): string => `Σύνολο ${n} ${n === 1 ? 'στρατιώτη' : 'στρατιωτών'}`;
