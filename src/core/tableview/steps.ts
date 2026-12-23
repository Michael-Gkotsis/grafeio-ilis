// A table with one row for each week or month: the table of days, folded.
//
// Purpose: `dayDefOf` = the table of days behind it, `foldSteps` = the answer of the stepped table from the answer of
//   that table of days (one office, or «Όλη η Μονάδα» already joined day by day).
// Does NOT: count a day (run.ts) or lay out split columns (split.ts).
// Owner layer: core/tableview (pure).
// Why: a number of a week is made from the numbers of its days (overDays.ts), and the offices are added day by day first,
//   so a mean of the unit is the mean of the sums of its days.
// Covering test: test/tableview-time.test.ts.
import { closingCells, stepEnds } from './stepEnds';
import { sortKeys, sortRows } from './ends';
import { narrows, passesRow } from './filter';
import { askCols } from './officeDef';
import { combineDays, roundMean, type OverDays } from './overDays';
import { bucketDays, bucketsOf, type Bucket } from './time';
import type { CellV, ColText, RowSource, TableAnswer, TableDef, TableResult, TRow, When } from './types';

/** The table of days behind a stepped table: its columns and those of its row filters, no lines cut or closed. */
export function dayDefOf(def: TableDef): TableDef {
  const { period, who, count, day: _day } = def;
  return {
    v: 1,
    row: { by: 'day' },
    cols: askCols(def),
    period,
    ...(who ? { who } : {}),
    ...(count ? { count } : {}),
    ends: [],
  };
}

interface Step {
  bucket: Bucket;
  /** The rows of the table of days that the step folds. */
  days: TRow[];
  /** The whole step is after today. */
  future: boolean;
  today: boolean;
}

function stepsOf(a: TableAnswer, def: TableDef, when: When): Step[] {
  if (def.row.by !== 'day' || !def.row.step) return [];
  const today = when.paper ?? when.today;
  const holds = a.from <= today && today <= a.to;
  const byDay = new Map(a.rows.map((r) => [r.key, r]));
  return bucketsOf(a.from, a.to, def.row.step).map((bucket) => ({
    bucket,
    days: bucketDays(bucket, today, holds).flatMap((d) => byDay.get(d) ?? []),
    future: holds && bucket.from > today,
    today: holds && bucket.from <= today && today <= bucket.to,
  }));
}

const column = (days: TRow[], i: number): CellV[] => days.map((r) => r.cells[i] ?? null);

function stepRow(s: Step, rules: OverDays[]): TRow {
  return {
    key: s.bucket.key,
    label: s.bucket.label,
    ...(s.bucket.sub ? { sub: s.bucket.sub } : {}),
    kind: 'row',
    cells: rules.map((rule, i) => combineDays(column(s.days, i), rule)),
    ...(s.today ? { tag: 'today' as const } : {}),
    ...(s.future ? { future: true as const } : {}),
  };
}

/** The row an own row is made from: a mean also carries its sum and its days, so two rows add up as their days. */
function sourceOf(row: TRow, step: Step, ids: string[], rules: OverDays[], cols: number): RowSource {
  const ratios = ids.slice(0, cols).flatMap((id, i): [string, [number, number]][] => {
    const n = column(step.days, i).filter((v): v is number => typeof v === 'number');
    return rules[i] === 'mean' && n.length ? [[id, [n.reduce((x, y) => x + y, 0), n.length]]] : [];
  });
  return {
    key: row.key,
    label: row.label,
    cells: row.cells.slice(0, cols),
    ...(ratios.length ? { ratios: Object.fromEntries(ratios) } : {}),
  };
}

/**
 * The answer of the stepped table `def`.
 * @param a - the answer of `dayDefOf(def)`
 * @param texts - the columns of the office that asks
 */
export function foldSteps(def: TableDef, a: TableResult, texts: ColText[], when: When): TableResult {
  if (!a.ok) return a;
  const ids = askCols(def);
  const rules = ids.map((id) => texts.find((t) => t.id === id)?.overDays ?? 'mean');
  const steps = stepsOf(a, def, when);
  const made = steps.map((s) => stepRow(s, rules));
  const hidden = new Set(def.hide);
  const passed = made.filter((r) => passesRow(r.cells, def.rows, ids));
  const stay = passed.filter((r) => !hidden.has(r.key));
  const cut = (r: TRow): TRow => ({ ...r, cells: r.cells.slice(0, def.cols.length).map(roundMean) });
  const keys = new Set(stay.map((r) => r.key));
  const today = when.paper ?? when.today;
  const upTo = a.from <= today && today < a.to;
  // a step all after today is not in the closing lines
  const kept = steps.filter((s) => keys.has(s.bucket.key) && !(upTo && s.future));
  const rows = sortRows(stay.map(cut), sortKeys(def));
  const averaged = def.cols.filter((_, i) => rules[i] === 'mean' && steps.some((s) => s.days.length > 1));
  const { todayNums: _today, rows: _rows, ends: _ends, endDays: _days, shown: _shown, sources: _src, ...rest } = a;
  const whole = closingCells(
    rows,
    kept.flatMap((s) => s.days),
    rules.slice(0, def.cols.length),
  );
  return {
    ...rest,
    rows,
    ...stepEnds(def, rows, whole, upTo),
    ...(averaged.length ? { averaged } : {}),
    ...(narrows(def) ? { shown: { n: rows.length, of: made.length, hidden: passed.length - stay.length } } : {}),
    ...(def.ownRows
      ? { sources: { rows: made.map((r, i) => sourceOf(r, steps[i], ids, rules, def.cols.length)) } }
      : {}),
  };
}
