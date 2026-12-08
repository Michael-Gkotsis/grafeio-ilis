// Columns of a table on the user's own Excel that stay «— μένει κενή —»: the old example values go.
//
// Purpose: `staleColumns` (which columns of one table the user left empty) and `clearStale` (empties their cells in
//   the data rows of the table) and `clearStaleOf` (both, for one table of the filler).
// Does NOT: touch the heading row, a formula, the Α/Α column, a merged cell that is not the first of its merge, a column
//   with no heading text, or columns of another table or of a value table; it never writes a value.
// Owner layer: main (architecture), the Έντυπα filler (`reports.ts`); uses `shared/excel/xlsx` through `Sheet` only.
// Why: «— μένει κενή —» saves NO column entry, so the filler never wrote there and the example rows of another unit stayed
//   (8 old blood groups next to the soldiers of this Ίλη, P-186, sim Report 3). Michael answered Q3 (7/12): the app
//   empties the old values of that column in the rows of the table, so the words say the truth.
// Covering test: test/report-stay-empty.test.ts.
import { guessField } from '../shared/reports';
import { colName, type Sheet } from './shared/excel/xlsx';

/** A column range `[from, to]` (1-based, inclusive) that another table or a value table of the same band uses. */
export type ColSpan = [number, number];

/** What `staleColumns` needs: the heading rows `[head, data)`, the columns the form writes, and the columns to keep out. */
export interface StaleSpec {
  head: number;
  data: number;
  own: number[];
  away: ColSpan[];
  isNumbering: (headText: string) => boolean;
}

const COLS_MAX = 40;

/**
 * The columns of the table that have heading text, are not written by the form and are not the Α/Α: the columns
 * between the first and the last written column, then the columns next to them that have a heading, up to a column
 * with no heading or one that belongs to another table (`away`). Empty when the form writes no column.
 */
export function staleColumns(ws: Sheet, a: StaleSpec): number[] {
  if (!a.own.length) return [];
  const merges = ws.merges();
  const headText = (c: number): string => {
    for (let r = a.data - 1; r >= a.head; r--) {
      const inside = merges.some((m) => m.c1 < c && m.c2 >= c && m.r1 <= r && m.r2 >= r);
      const v = inside ? null : ws.get(colName(c) + r);
      if (v != null && String(v).trim()) return String(v).trim();
    }
    return '';
  };
  const away = (c: number) => a.away.some(([x, y]) => c >= x && c <= y);
  const headed = (c: number) => c >= 1 && c <= COLS_MAX && !away(c) && !!headText(c);
  let lo = Math.min(...a.own);
  let hi = Math.max(...a.own);
  while (headed(lo - 1)) lo--;
  while (headed(hi + 1)) hi++;
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(
    (c) => !a.own.includes(c) && !away(c) && headText(c) && !a.isNumbering(headText(c)),
  );
}

/**
 * Empties the cells of `cols` in the rows `from..to` (the data rows of the table). A formula stays, and so does a merged
 * cell that is not the first cell of its merge (Excel keeps its text only in the first).
 */
export function clearStale(ws: Sheet, cols: number[], from: number, to: number): void {
  if (!cols.length) return;
  const merges = ws.merges();
  for (let r = from; r <= to; r++)
    for (const c of cols) {
      const ref = colName(c) + r;
      const part = merges.some((m) => m.r1 <= r && m.r2 >= r && m.c1 <= c && m.c2 >= c && !(m.r1 === r && m.c1 === c));
      if (!part && !ws.hasFormula(ref) && ws.get(ref) != null) ws.set(ref, null);
    }
}

/** What `clearStaleOf` needs from the filler: the heading row, the first data row, how many data rows, and the other columns. */
export interface StaleTable {
  head: number;
  data: number;
  rows: number;
  own: { c: number }[];
  others: { c: number }[][];
  spots: { spot?: { c1: number; c2: number } }[];
}

/**
 * Empties the old values of the «— μένει κενή —» columns of one table, in its data rows (`rows` of them from `data`).
 * `others` = the written columns of the tables beside it; `spots` = the places of the value tables: their columns stay.
 */
export function clearStaleOf(ws: Sheet, kind: Parameters<typeof guessField>[0], a: StaleTable): void {
  const span = (cs: { c: number }[]): ColSpan[] =>
    cs.length ? [[Math.min(...cs.map((x) => x.c)), Math.max(...cs.map((x) => x.c))]] : [];
  const away = [
    ...a.others.flatMap(span),
    ...a.spots.flatMap((v): ColSpan[] => (v.spot ? [[v.spot.c1, v.spot.c2]] : [])),
  ];
  const own = a.own.map((x) => x.c);
  const stale = staleColumns(ws, {
    head: a.head,
    data: a.data,
    own,
    away,
    isNumbering: (text) => guessField(kind, text) === 'aa',
  });
  clearStale(ws, stale, a.data, a.data + a.rows - 1);
}
