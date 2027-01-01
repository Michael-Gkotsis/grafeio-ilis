// The numbers of each step for the lines of one table (the engine side of a split column).
//
// Purpose: `bucketAnswers` = for every step of the period a small table with the same lines and the columns of `per`.
// Does NOT: choose the columns or join offices (split.ts).
// Owner layer: core/tableview (pure).
// Why: the lines, the soldiers and the filter of the whole table are kept; only the days change. The whole-period number
//   at the left is made by the table itself and never from these.
// Covering test: test/tableview-time-split.test.ts.
import type { Person } from '../model/person';
import { membersCell, personCell } from './cells';
import { ratioPair } from './cataloguePeriod';
import { closingLines } from './closing';
import type { ColDef } from './colDef';
import { Ctx } from './ctx';
import { foldRows } from './ends';
import { lineSources } from './ownrow/sources';
import type { Line } from './rows';
import type { Shaped } from './shape';
import { bucketDays, bucketsOf, type Bucket } from './time';
import type { CellV, TableAnswer, TableDef, TRow } from './types';

/** The working data of one step: the same soldiers as the whole table, the days of the step. */
function stepCtx(c: Ctx, cols: ColDef[], bucket: Bucket): Ctx {
  const today = c.when.paper ?? c.when.today;
  const holds = c.period.from <= today && today <= c.period.to;
  const ref = holds && bucket.from <= today && today <= bucket.to ? today : bucket.to;
  const days = bucketDays(bucket, today, holds);
  const fold = new Set(cols.filter((col) => col.day).map((col) => col.id));
  return new Ctx(c.s, { ok: true, from: bucket.from, to: bucket.to, ref }, c.when, null, {
    like: c,
    fold: { cols: fold, days },
  });
}

function cellsOf(c: Ctx, def: TableDef, cols: ColDef[], row: TRow, men: Person[]): CellV[] {
  if (def.row.by === 'person' && row.kind === 'row')
    return cols.map((col) => personCell(c, col, c.byId.get(row.pid!)!));
  const kind = row.kind === 'group' || def.row.by === 'group' ? 'group' : 'office';
  return cols.map((col) => membersCell(c, col, men, kind));
}

function answerOf(c: Ctx, def: TableDef, cols: ColDef[], t: Shaped): TableAnswer {
  const rows = t.rows.map((r) => ({ ...r, cells: cellsOf(c, def, cols, r, t.lines.get(r.key) ?? []) }));
  const lines = def.per!;
  const asked: TableDef = { ...def, cols: lines.cols, ends: lines.ends };
  const folded = foldRows(
    rows.filter((r) => r.kind === 'row'),
    false,
  );
  const ratio = cols.filter((col) => col.total === 'ratio');
  const whole = (): Line[] =>
    t.whole.map((l) => ({ row: { ...l.row, cells: cellsOf(c, def, cols, l.row, l.men) }, men: l.men }));
  return {
    ok: true,
    from: c.period.from,
    to: c.period.to,
    ref: c.period.ref,
    rows,
    ends: closingLines(c, asked, cols, folded, t.men),
    ...(ratio.length ? { ratios: Object.fromEntries(ratio.map((col) => [col.id, ratioPair(c, col, t.men)])) } : {}),
    ages: [],
    ...(def.ownRows ? { sources: lineSources(c, asked, cols, whole()) } : {}),
  };
}

/** One table for each step of the period, for the columns `cols` of `def.per`. */
export const bucketAnswers = (c: Ctx, def: TableDef, cols: ColDef[], t: Shaped): TableAnswer[] =>
  bucketsOf(c.period.from, c.period.to, def.per!.step).map((bucket) =>
    answerOf(stepCtx(c, cols, bucket), def, cols, t),
  );
