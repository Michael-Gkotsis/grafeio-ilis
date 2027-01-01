// A column with the way to compute it.
//
// Purpose: `ColDef` and `DayVal`.
// Does NOT: list the columns (catalogueDay.ts, cataloguePeriod.ts).
// Owner layer: core/tableview (pure).
// Why: apart from types.ts, so that the plain shapes do not import the counting context.
import type { Person } from '../model/person';
import type { Ctx, DayCtx } from './ctx';
import type { CellV, ColText, Cond, GroupKey } from './types';
import type { Listed } from './whoCommon';

/** The value of a day column: a set of soldiers, or a plain number. */
export type DayVal = { set: Set<number> } | { num: number | null };

/** A column with the way to compute it. */
export interface ColDef extends ColText {
  day?: (c: DayCtx) => DayVal;
  per?: (c: Ctx, p: Person) => CellV;
  /** The number of a group or of everybody, for period columns whose total is not the sum of the cells. */
  agg?: (c: Ctx, members: Person[]) => CellV;
  /** Numerator and denominator of a ratio column that is not «per soldier who does duties». */
  pair?: (c: Ctx, members: Person[]) => [number, number];
  /** The number of one soldier behind a column of a group («Ποιοι είναι»); it is not a filter. */
  each?: (c: Ctx, p: Person) => CellV;
  /** A fact that is also a group: `is` / `not` compare the group id (the room number, not its name). */
  group?: GroupKey;
  /** The reason word of a soldier in a day set («Ποιοι είναι»). */
  reason?: (c: DayCtx, p: Person) => string;
  /** The records behind the number of one soldier («Ποιοι είναι»). */
  list?: (c: Ctx, p: Person) => Listed;
  /** The value of a text fact that means «yes» for a `yes` / `no` condition (else: has a value). */
  yes?: CellV;
}

/** A condition with its column. */
export interface Test {
  col: ColDef;
  cond: Cond;
}
/** The `who` of a table with its columns: groups joined with «ή», the tests of a group with «και». */
export type Tests = Test[][];
