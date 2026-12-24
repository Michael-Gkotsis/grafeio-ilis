// A calculation as on paper: lines one under the other, done from top to bottom.
//
// Purpose: `PaperRow`, `rowsOf` (a formula as such lines, or null), `formulaOfRows` and `kindOfRows`.
// Does NOT: show or compute anything; a formula with means, «Αν», days or brackets is not such a list and stays in the
//   line of keys (tokLine.ts).
// Owner layer: renderer/pages/tableview (pure).
// Why: the lines are one way to write the formula tree of the engine; the stored column does not change.
// Covering test: test/tableview-own-draft.test.ts.
import type { OwnCol, Sign, Term } from '../../../../core/tableview';
import { numberOf } from './tokLine';

/** The most lines of one calculation. */
export const MAX_PICKS = 12;

/** One line: a datum (`col`) or a plain number (`num` not null). `op` of the first line is not read. */
export interface PaperRow {
  op: Sign;
  col: string;
  /** The number as typed, or null for a datum. */
  num: string | null;
}

export const emptyRow = (op: Sign = 'plus', col = ''): PaperRow => ({ op, col, num: null });

const leaf = (f: Term, op: Sign): PaperRow | null => {
  if (f.t === 'col') return { op, col: f.id, num: null };
  return f.t === 'num' ? { op, col: '', num: String(f.v).replace('.', ',') } : null;
};

/** The lines of a formula that is read from the left, one sign at a time; null when it is anything else. */
export function rowsOf(f: Term): PaperRow[] | null {
  const one = leaf(f, 'plus');
  if (one) return [one];
  if (f.t !== 'op') return null;
  const above = rowsOf(f.a);
  const last = leaf(f.b, f.op);
  return above && last && above.length < MAX_PICKS ? [...above, last] : null;
}

function termOf(r: PaperRow): Term | null {
  if (r.num === null) return r.col ? { t: 'col', id: r.col } : null;
  const v = numberOf(r.num);
  return v === null ? null : { t: 'num', v };
}

/** The formula of the lines, from top to bottom; null while a line is not filled in. */
export function formulaOfRows(rows: PaperRow[]): Term | null {
  return rows.reduce<Term | null>((above, r, i) => {
    const t = termOf(r);
    if (!t) return null;
    if (!i) return t;
    return above && { t: 'op', op: r.op, a: above, b: t };
  }, null);
}

/** The kind the column is stored as, so an older version of the app opens it as the same thing. */
export function kindOfRows(rows: PaperRow[], show: OwnCol['show']): OwnCol['kind'] {
  const signs = rows.slice(1).map((r) => r.op);
  if (signs.every((s) => s === 'plus')) return 'sum';
  if (signs.length === 1 && signs[0] === 'minus') return 'diff';
  if (signs.length === 1 && signs[0] === 'div') return show === 'pct' ? 'pct' : 'div';
  return 'free';
}

/** True when the order of the lines changes the result against the usual order of the signs. */
export function orderMatters(rows: PaperRow[]): boolean {
  const signs = rows.slice(1).map((r) => r.op);
  return signs.some(
    (s, i) => (s === 'times' || s === 'div') && signs.slice(0, i).some((x) => x === 'plus' || x === 'minus'),
  );
}
