// The stored shape of a comparison.
//
// Purpose: `Comparison` (the optional `TableDef.cmp`), `CmpPeriod`, `CompareKind`.
// Does NOT: read or compute (compare.ts).
// Owner layer: core/tableview (pure).
// Why: types.ts needs the shape and compare.ts needs types.ts; a file apart keeps the imports free of a loop.
// Covering test: test/tableview-compare.test.ts.
import type { ISODate } from '../lib/dates';

/** `back` = the month `n` months before the current one (0 = this month); `range` = fixed days. */
export type CmpPeriod = { k: 'back'; n: number } | { k: 'range'; from: ISODate; to: ISODate };

/**
 * What a table compares, in the order of the lines. `diff` = with two lines, also give «second minus first».
 * The `row` of the definition matches: group (room, platoon, ΕΣΣΟ), person, or office (`office` and `period`).
 */
export type Comparison = { diff?: true } & (
  | { by: 'group'; ids: string[] }
  | { by: 'person'; ids: number[] }
  | { by: 'office'; ids: string[] }
  | { by: 'period'; list: CmpPeriod[] }
);
export type CompareKind = Comparison['by'];
