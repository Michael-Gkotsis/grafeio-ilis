// The makers of the thing columns and sources.
//
// Purpose: `textCol`, `dateCol`, `numCol`, `ratioCol`, `setCol` (one column), `source` (columns + records = `ThingSource`).
// Does NOT: list the columns (one file for each thing).
// Owner layer: core/tableview/things (pure).
// Why: every column says the same things (name, sentence, page, totals).
// Covering test: test/tableview-things.test.ts.
import type { AppState } from '../../model/state';
import type { CellV, ColPage, ColText, ThingKey } from '../types';
import type { ThingCol, ThingCtx, ThingRec, ThingSource } from './types';

/** The words of one column. `id` starts with the thing. */
export interface Words {
  id: string;
  name: string;
  section: string;
  means: string;
  how: string;
  not?: string;
  page: ColPage;
  now?: true;
  local?: true;
  steps?: true;
  family?: ColText['family'];
}

const base = (of: ThingKey, w: Words): Omit<ColText, 'val' | 'total' | 'dec'> => ({
  ...w,
  of,
  rows: ['thing'],
  shape: 'fact',
  clock: false,
});

/** A text column. `split` = its values can group rows and be picked in a filter. */
export const textCol = <R>(of: ThingKey, w: Words, get: (r: R) => CellV, split?: true): ThingCol<R> => ({
  ...base(of, w),
  val: 'text',
  total: 'none',
  dec: 0,
  ...(split ? { split } : {}),
  get,
});

/** A day (dd/mm/yyyy); sorts and filters as a day. */
export const dateCol = <R>(of: ThingKey, w: Words, get: (r: R) => CellV): ThingCol<R> => ({
  ...base(of, w),
  val: 'text',
  total: 'none',
  dec: 0,
  date: true,
  get,
});

/** A number. `add` = group lines and «Σύνολο» add it up. */
export const numCol = <R>(
  of: ThingKey,
  w: Words,
  get: (r: R) => CellV,
  opts: { add?: boolean; signed?: true; list?: ThingCol<R>['list'] } = {},
): ThingCol<R> => ({
  ...base(of, w),
  val: 'num',
  total: opts.add === false ? 'none' : 'count',
  dec: 0,
  ...(opts.signed ? { signed: true } : {}),
  ...(opts.list ? { opens: true as const, list: opts.list } : {}),
  get,
});

/** A percentage of a record: `parts` = [100 x numerator, denominator], so a total is made again from the sums. */
export const ratioCol = <R>(of: ThingKey, w: Words, parts: NonNullable<ThingCol<R>['parts']>): ThingCol<R> => ({
  ...base(of, w),
  val: 'num',
  total: 'ratio',
  pct: true,
  dec: 0,
  parts,
  get: (r) => {
    const p = parts(r);
    return p?.[1] ? p[0] / p[1] : null;
  },
});

/** A yes / no of a record: 1 or 0, so the total counts the records that have it. */
export const setCol = <R>(of: ThingKey, w: Words, has: (r: R) => boolean | null): ThingCol<R> => ({
  ...base(of, w),
  val: 'set',
  total: 'count',
  dec: 0,
  get: (r) => {
    const v = has(r);
    return v === null ? null : v ? 1 : 0;
  },
});

const strip = <R>({ get: _g, list: _l, parts: _p, ...t }: ThingCol<R>): ColText => t;

/** Columns and records of one thing as one source. */
export const source = <R extends ThingRec>(
  of: ThingKey,
  cols: (s: AppState) => ThingCol<R>[],
  items: (x: ThingCtx) => R[],
): ThingSource => ({
  of,
  cols: (s) => cols(s).map(strip),
  load: (x) => {
    const byId = new Map(cols(x.s).map((c) => [c.id, c]));
    const recs = items(x);
    return {
      recs,
      cell: (at, colId) => byId.get(colId)?.get(recs[at]) ?? null,
      list: (at, colId) => byId.get(colId)?.list?.(recs[at]) ?? null,
      parts: (at, colId) => byId.get(colId)?.parts?.(recs[at]) ?? null,
    };
  },
});
