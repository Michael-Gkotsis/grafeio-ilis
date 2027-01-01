// The shapes of the tables of other things (cadre, statuses, seats, weapons, weapon moves, exits, vehicles).
//
// Purpose: `ThingRec` (one record), `ThingCol` (a column with its value), `ThingSource` (the columns and the records of
//   one thing) and `ThingCtx` (what a source gets to count).
// Does NOT: count anything or lay out a table (run.ts).
// Owner layer: core/tableview/things (pure).
// Why: every thing is one file with the same shape, so filter, group, sort and list are written once.
// Covering test: test/tableview-things.test.ts.
import type { ISODate } from '../../lib/dates';
import type { AppState } from '../../model/state';
import type { CellV, ColText, ThingKey } from '../types';
import type { Listed } from '../whoCommon';
import type { When } from '../types';

/** One record. `key` is stable between two runs (it is stored in `hide`). */
export interface ThingRec {
  key: string;
  label: string;
  /** The soldier of the record, for his card. */
  pid?: number;
  /** The cadre member of the record, for his card. */
  cid?: string;
  /** A line that is not one more of the things («Χωρίς θάλαμο»): «Σύνολο N …» does not count it. */
  extra?: true;
}
/** A column of one kind of record. */
export interface ThingCol<R> extends ColText {
  get: (r: R) => CellV;
  /** The records behind the number of one record («Ποιοι είναι»). */
  list?: (r: R) => Listed;
  /** The numerator and denominator of a percentage; null when the record has none. */
  parts?: (r: R) => [number, number] | null;
}
/** The question as a source sees it. */
export interface ThingCtx {
  s: AppState;
  when: When;
  from: ISODate;
  to: ISODate;
  /** The reference day. */
  ref: ISODate;
}
/** The records of one question, with the value of each column. */
export interface Loaded {
  recs: ThingRec[];
  /** The value of a column for the record at `at`; null for a column this state does not have. */
  cell: (at: number, colId: string) => CellV;
  /** The records behind the number of one record; null when the column has none. */
  list: (at: number, colId: string) => Listed | null;
  /** The numerator and denominator of a percentage column; missing = the source has none. */
  parts?: (at: number, colId: string) => [number, number] | null;
}
export interface ThingSource {
  of: ThingKey;
  /** The columns, without their functions. */
  cols: (s: AppState) => ColText[];
  load: (x: ThingCtx) => Loaded;
}
