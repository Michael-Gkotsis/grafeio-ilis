// The stored shape of a table of records on a form of «Έντυπα»: which records, which days, which order.
//
// Purpose: `recRow`, `readRec` (never throws) for `RecDef` (recTypes.ts).
// Does NOT: ask the engine or fill cells (recResolve.ts) and does not check a second time what `readDef` checks.
// Owner layer: core/reports (pure). Why: a `rec` is a part of a `TableDef` of «Αναλύσεις», so one reader judges both; an
//   older version does not know `rec` and writes the table with its heads and one empty row.
// Covering test: test/rec-forms.test.ts.
import { readDef } from '../tableview/readDef';
import type { RowSpec } from '../tableview/types';
import type { RecDef, RecOf } from './recTypes';

export type { RecDef, RecOf };

/** The kind of row of the engine for the records `of`. */
export const recRow = (of: RecOf): RowSpec => (of === 'soldier' ? { by: 'person' } : { by: 'thing', of });

/** The stored definition, or null when it cannot be read; fields it does not know are left out. */
export function readRec(x: unknown): RecDef | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const { v, of, period, who, sort, then, n } = x as Record<string, unknown>;
  if (v !== 1 || typeof of !== 'string') return null;
  const read = readDef({ v: 1, row: recRow(of as RecOf), period, cols: [], who, sort, then });
  if (!read.ok) return null;
  const def = read.def;
  return {
    v: 1,
    of: of as RecOf,
    period: def.period,
    ...(def.who ? { who: def.who } : {}),
    ...(def.sort ? { sort: def.sort } : {}),
    // biome-ignore lint/suspicious/noThenProperty: `then` = the second sort of a TableDef, a stored field
    ...(def.then ? { then: def.then } : {}),
    ...(Number.isInteger(n) && (n as number) > 0 ? { n: n as number } : {}),
  };
}
