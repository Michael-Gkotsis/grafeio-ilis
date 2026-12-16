// The table of an answer as plain rows (heads, rows and the optional total).
//
// Purpose: `plainOf(q, t)` = the heads, rows and total the table of the screen shows (a 2-D answer is rows × columns with the
//   totals; a one-group answer is the group and its value); `spanWords(q)` = «01/10/2026 – 31/12/2026».
// Does NOT: draw, make a picture or write a file.
// Owner layer: core/analytics (pure). Why: the Excel of an analysis and the paper that holds the same table must hold the
//   same numbers as the screen, so both read the `Table` through ONE function. A total row is made only for a count or a sum:
//   the total of a mean or a share means nothing.
// Covering tests: test/analyses-ready.test.ts, test/analytics-paper.test.ts.
import { dmy } from '../lib/dates';
import { fieldIn, SOURCES } from './sources';
import type { Query, Table } from './types';

/** Heads, rows and the optional total row of one table. */
export interface PlainTable {
  heads: string[];
  rows: (string | number)[][];
  total?: (string | number)[];
}
const YES_NO = new Set(['Ναι', 'Όχι']);
/** True when the numbers of a column can be added up. */
const adds = (q: Query): boolean => q.measure.kind === 'count' || q.measure.kind === 'sum';

/** The table of answer `t` of question `q`. */
export function plainOf(q: Query, t: Table): PlainTable {
  const many = t.cols.length > 1;
  const first = q.by?.length ? fieldIn(SOURCES[q.source], q.by[0].field)?.label || 'Ομάδα' : 'Αριθμός';
  // a «Ναι» / «Όχι» column says nothing alone on paper: «ΣΚ ή αργία: Ναι»
  const second = q.by?.[1] ? fieldIn(SOURCES[q.source], q.by[1].field)?.label : undefined;
  const colHead = (label: string): string => (second && YES_NO.has(label) ? second + ': ' + label : label);
  const heads = [first, ...(many ? t.cols.map((c) => colHead(c.label)) : []), many ? 'Σύνολο' : 'Τιμή'];
  const rows = t.rows.map((r, i) => [r.label, ...(many ? t.cells[i] : []), t.rowTotals[i]]);
  const total = adds(q) && t.rows.length > 1 ? ['Σύνολο', ...(many ? t.colTotals : []), t.total] : undefined;
  return { heads, rows, ...(total ? { total } : {}) };
}
/** «01/10/2026 – 31/12/2026», or one day. */
export const spanWords = (q: Pick<Query, 'range'>): string =>
  q.range.from === q.range.to ? dmy(q.range.from) : dmy(q.range.from) + ' – ' + dmy(q.range.to);
