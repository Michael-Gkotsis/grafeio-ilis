// The stored shape of a table of records on a form of «Έντυπα»: which records, which days, which order.
//
// Purpose: `recRow`, `readRec` (never throws) for `RecDef` (recTypes.ts).
// Does NOT: ask the engine or fill cells (recResolve.ts) and does not check a second time what `readDef` checks.
// Owner layer: core/reports (pure). Why: a `rec` is a part of a `TableDef` of «Αναλύσεις», so one reader judges both; an
//   older version does not know `rec` and writes the table with its heads and one empty row.
// Covering test: test/rec-forms.test.ts.
import { readDef } from '../tableview/readDef';
import type { RowSpec } from '../tableview/types';
import type { RecDef, RecOf, RecOffices } from './recTypes';

export type { RecDef, RecOf, RecOffices };

/** The most offices a stored choice can name. */
export const OFFICE_IDS_MAX = 200;

/** The stored choice of offices, or null when it is not one. */
export function readOffices(x: unknown): RecOffices | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const { ids, each } = x as Record<string, unknown>;
  if (ids !== undefined && !Array.isArray(ids)) return null;
  const list = ids && [...new Set((ids as unknown[]).filter((i): i is string => typeof i === 'string' && !!i))];
  return { ...(list ? { ids: list.slice(0, OFFICE_IDS_MAX) } : {}), ...(each === true ? { each: true as const } : {}) };
}

/** The kind of row of the engine for the records `of`. */
export const recRow = (of: RecOf): RowSpec => (of === 'soldier' ? { by: 'person' } : { by: 'thing', of });

/** The stored definition, or null when it cannot be read; fields it does not know are left out. */
export function readRec(x: unknown): RecDef | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const { v, of, period, who, sort, then, n, offices } = x as Record<string, unknown>;
  if ((v !== 1 && v !== 2) || typeof of !== 'string') return null;
  // `v: 1` never has offices; `v: 2` must have them
  const from = v === 2 ? readOffices(offices) : null;
  if (v === 2 && !from) return null;
  const read = readDef({ v: 1, row: recRow(of as RecOf), period, cols: [], who, sort, then });
  if (!read.ok) return null;
  const def = read.def;
  return {
    v,
    ...(from ? { offices: from } : {}),
    of: of as RecOf,
    period: def.period,
    ...(def.who ? { who: def.who } : {}),
    ...(def.sort ? { sort: def.sort } : {}),
    // biome-ignore lint/suspicious/noThenProperty: `then` = the second sort of a TableDef, a stored field
    ...(def.then ? { then: def.then } : {}),
    ...(Number.isInteger(n) && (n as number) > 0 ? { n: n as number } : {}),
  };
}
