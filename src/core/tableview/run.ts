// One table of one office.
//
// Purpose: `runTable(state, def, when)` = the rows, the closing lines and the numbers the summary needs.
// Does NOT: read files, merge offices (merge.ts) or write the summary (say.ts).
// Owner layer: core/tableview (pure).
// Why: the whole answer is plain data, so the worker, the browser mock and the tests share it.
// Covering tests: test/tableview-run.test.ts, test/tableview-equality.test.ts.
import type { AppState } from '../model/state';
import { colDefs, membersCell } from './cells';
import { perDoer } from './cataloguePeriod';
import { Ctx } from './ctx';
import { dutyMen, freeSet } from './looks';
import { defaultEnds, foldColumn, foldRows, sortRows, type Folded } from './ends';
import { resolvePeriod } from './period';
import { rowsOf } from './rows';
import type { ColDef } from './colDef';
import type { TableAnswer, TableDef, TableResult, TEnd, TRow, When } from './types';

const closing = (c: Ctx, def: TableDef, cols: ColDef[], folded: Folded): TEnd[] =>
  defaultEnds(def).flatMap((key): TEnd[] => {
    if (key === 'total' && def.row.by === 'day') return [];
    const cells =
      key === 'total'
        ? cols.map((col) => (col.rows.includes(def.row.by) ? membersCell(c, col, c.base, 'total') : null))
        : cols.map((_, i) =>
            foldColumn(
              folded.rows.map((r) => r.cells[i]),
              key,
            ),
          );
    return [{ key, label: folded.label(key), cells }];
  });

function table(c: Ctx, def: TableDef, cols: ColDef[]): TRow[] {
  const at = def.sort ? def.cols.indexOf(def.sort.col) : -1;
  return rowsOf(c, def.row, cols).flatMap((b) => {
    const rows = at >= 0 ? sortRows(b.rows, at, def.sort!.dir) : b.rows;
    return b.head ? [b.head, ...rows] : rows;
  });
}

/** The numbers for the sentence about today, when today is one of the days of a table of days. */
function todayNums(c: Ctx, def: TableDef): TableAnswer['todayNums'] {
  if (def.row.by !== 'day' || c.period.ref !== c.when.today) return undefined;
  const day = c.day(c.when.today);
  dutyMen(day);
  return {
    total: day.set('str.total').size,
    present: day.set('str.present').size,
    away: day.set('str.away').size,
    free: freeSet(day).size,
  };
}

/** The numerator and denominator of each ratio column (and of the mean, key `$mean`), so that offices can be merged. */
const ratiosOf = (c: Ctx, cols: ColDef[], mean: boolean): Record<string, [number, number]> => ({
  ...Object.fromEntries(cols.filter((col) => col.total === 'ratio').map((col) => [col.id, perDoer(c, c.base)])),
  ...(mean ? { $mean: perDoer(c, c.base) } : {}),
});

/** Answers `def` over `state`. */
export function runTable(s: AppState, def: TableDef, when: When): TableResult {
  const cols = colDefs(s, def);
  if (!Array.isArray(cols)) return cols;
  const period = resolvePeriod(s, def.period, when);
  if (!period.ok) return period;
  const c = new Ctx(s, period, when);
  const rows = table(c, def, cols);
  const today = todayNums(c, def);
  const mean = def.cols.includes('pd.diff') || def.cols.includes('pd.duty') ? c.meanDuty : null;
  const ratios = ratiosOf(c, cols, mean !== null);
  const folded = foldRows(
    rows.filter((r) => r.kind === 'row'),
    def.row.by === 'day',
  );
  return {
    ok: true,
    from: period.from,
    to: period.to,
    ref: period.ref,
    rows,
    ends: closing(c, def, cols, folded),
    ...(folded.endDays !== undefined ? { endDays: folded.endDays } : {}),
    ...(mean !== null ? { mean } : {}),
    ...(today ? { todayNums: today } : {}),
    ...(Object.keys(ratios).length ? { ratios } : {}),
    ages: [],
  };
}
