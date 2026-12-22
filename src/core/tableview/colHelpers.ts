// The makers of the column definitions.
//
// Purpose: `daySet`, `dayNum`, `nowSet`, `nowNum` (day numbers), `perCol`, `counted`, `factCol` (soldier columns).
// Does NOT: list the columns (catalogue*.ts) or compute a value.
// Owner layer: core/tableview (pure).
// Why: every catalogue file builds its columns the same way.
// Covering test: test/tableview-catalogue.test.ts.
import type { Person } from '../model/person';
import { NOW_TEXT } from './columnsMeta';
import type { ColDef, DayVal } from './colDef';
import type { Ctx, DayCtx } from './ctx';
import type { CellV, ColPage, ColText, RowSpec } from './types';

/** Rows of a set column of a day. */
export const SETS: RowSpec['by'][] = ['day', 'group', 'office'];
/** Rows of a plain day number. */
export const NUMS: RowSpec['by'][] = ['day', 'office'];
/** Rows of a column of one soldier that adds up over soldiers. */
export const PEOPLE: RowSpec['by'][] = ['person', 'group', 'office'];
/** Rows of a column that only one soldier has. */
export const ONE: RowSpec['by'][] = ['person'];

/** What a column says about itself (the rest is filled by the makers). */
export type Spec = Omit<ColText, 'val' | 'clock' | 'shape' | 'dec' | 'total' | 'rows'> & {
  clock?: boolean;
  dec?: 0 | 1;
};

/** A column of one day. */
export const dayCol = (x: Spec, val: 'set' | 'num', rows: RowSpec['by'][], day: (c: DayCtx) => DayVal): ColDef => ({
  ...x,
  val,
  clock: !!x.clock,
  shape: 'day',
  dec: x.dec ?? 0,
  total: 'count',
  rows,
  day,
});

/** A day column that counts a set of soldiers. Men out of the strength (`noCut`) are in no group. */
export const daySet = (x: Spec, f: (c: DayCtx) => Set<number>): ColDef =>
  dayCol(x, 'set', x.noCut ? NUMS : SETS, (c) => ({ set: f(c) }));

/** A day column that is a plain number (no soldiers to split it by). */
export const dayNum = (x: Spec, f: (c: DayCtx) => number | null): ColDef =>
  dayCol(x, 'num', NUMS, (c) => ({ num: f(c) }));

const noHistory = (x: Spec): Spec => ({ ...x, now: true, not: x.not ? x.not + '. ' + NOW_TEXT : NOW_TEXT });

/** A set the app knows only for today: every other day has no value. */
export const nowSet = (x: Spec, f: (c: DayCtx) => Set<number>): ColDef =>
  dayCol(noHistory(x), 'set', x.noCut ? NUMS : SETS, (c) => (c.d === c.c.when.today ? { set: f(c) } : { num: null }));

/** A number the app knows only for today. */
export const nowNum = (x: Spec, f: (c: DayCtx) => number | null): ColDef =>
  dayCol(noHistory(x), 'num', NUMS, (c) => ({ num: c.d === c.c.when.today ? f(c) : null }));

/** The parts of a soldier column that the maker does not fill. */
export interface PerParts {
  per?: (c: Ctx, p: Person) => CellV;
  list?: ColDef['list'];
}

/** A column of one soldier over the period. `agg` = the number of a group when it is not the sum of the cells. */
export const perCol = (
  x: Spec,
  total: ColDef['total'],
  rows: RowSpec['by'][],
  parts: PerParts,
  agg?: ColDef['agg'],
): ColDef => ({
  ...x,
  clock: false,
  dec: x.dec ?? 0,
  shape: 'period',
  val: 'num',
  total,
  rows,
  ...parts,
  ...(agg ? { agg } : {}),
});

/** The sum of a number over some soldiers (no value counts as 0). */
export const sumOf = (c: Ctx, members: Person[], per: (c: Ctx, p: Person) => CellV): number =>
  members.reduce((t, p) => t + (Number(per(c, p)) || 0), 0);

/** A soldier column whose total is the sum of its cells. */
export const counted = (x: Spec, per: (c: Ctx, p: Person) => number, list?: ColDef['list']): ColDef =>
  perCol(x, 'count', PEOPLE, { per, ...(list ? { list } : {}) }, (c, m) => sumOf(c, m, per));

/**
 * A fact of the soldier. `val` = 'num' allows `min` / `max`; `count` = the group line counts the soldiers with this
 * value (else the group line has no number).
 */
export function factCol(
  x: Spec,
  per: (c: Ctx, p: Person) => CellV,
  opts: { val?: 'num' | 'text'; count?: string } = {},
): ColDef {
  const mark = opts.count;
  return {
    ...x,
    clock: false,
    dec: x.dec ?? 0,
    shape: 'fact',
    val: opts.val ?? 'text',
    total: mark ? 'count' : 'none',
    rows: mark ? PEOPLE : ONE,
    per,
    ...(mark ? { agg: (c: Ctx, m: Person[]) => m.filter((p) => per(c, p) === mark).length, yes: mark } : {}),
  };
}

/** The page of a column that no other screen shows. */
export const NO_PAGE: ColPage = { none: 'Σε καμία άλλη σελίδα' };
