// One table of one office.
//
// Purpose: `runTable(state, def, when)` = the rows, the closing lines and the numbers the summary needs.
// Does NOT: read files, merge offices (merge.ts) or write the summary (say.ts).
// Owner layer: core/tableview (pure).
// Why: the whole answer is plain data, so the worker, the browser mock and the tests share it.
// Covering tests: test/tableview-run.test.ts, test/tableview-equality.test.ts.
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { colTexts } from './catalogue';
import { colDefs, membersCell } from './cells';
import { comparedDef, joinPeriods, periodSpans, spanDef, withDiff } from './compare';
import { perDoer } from './cataloguePeriod';
import { Ctx } from './ctx';
import { dutyMen, freeSet } from './looks';
import { defaultEnds, foldColumn, foldRows, totalOf, type Folded } from './ends';
import { narrows, testsOf } from './filter';
import { passOf } from './pass';
import { checkedPlan } from './own/checked';
import { lineSources } from './ownrow/sources';
import { periodOf } from './period';
import { shapeTable } from './shape';
import { isThingDef, runThing } from './things/run';
import type { ColDef } from './colDef';
import { thingCols } from './things/catalogue';
import type { ColText, TableAnswer, TableDef, TableResult, TEnd, When } from './types';

/** The label of a closing line: a table of soldiers that leaves some out names how many «Σύνολο» counts. */
const endLabel = (def: TableDef, folded: Folded, key: TEnd['key'], n: number): string =>
  key === 'total' && def.row.by === 'person' && narrows(def) ? totalOf(n) : folded.label(key);

/** True when «Σύνολο» counts the column. */
const inTotal = (def: TableDef, col: ColDef): boolean =>
  col.rows.includes(def.row.by) || (!!def.everybody && col.rows.includes('group'));

const closing = (c: Ctx, def: TableDef, cols: ColDef[], folded: Folded, men: Person[]): TEnd[] =>
  defaultEnds(def).flatMap((key): TEnd[] => {
    if (key === 'total' && def.row.by === 'day') return [];
    const cells =
      key === 'total'
        ? cols.map((col) => (inTotal(def, col) ? membersCell(c, col, men, 'total') : null))
        : cols.map((_, i) =>
            foldColumn(
              folded.rows.map((r) => r.cells[i]),
              key,
            ),
          );
    return [{ key, label: endLabel(def, folded, key, men.length), cells }];
  });

/** The numbers for the sentence about today, when today is one of the days of a table of days with no `who`. */
function todayNums(c: Ctx, def: TableDef): TableAnswer['todayNums'] {
  if (def.row.by !== 'day' || c.period.ref !== c.when.today || c.pass) return undefined;
  const day = c.day(c.when.today);
  dutyMen(day);
  return {
    total: day.set('str.total').size,
    present: day.set('str.present').size,
    away: day.set('str.away').size,
    free: freeSet(day).size,
  };
}

/**
 * The numerator and denominator of each ratio column over the soldiers of «Σύνολο», and of the mean (key `$mean`) over
 * the whole office, so that offices can be merged.
 */
const ratiosOf = (c: Ctx, cols: ColDef[], men: Person[], mean: boolean): Record<string, [number, number]> => ({
  ...Object.fromEntries(cols.filter((col) => col.total === 'ratio').map((col) => [col.id, perDoer(c, men)])),
  ...(mean ? { $mean: perDoer(c, c.strength) } : {}),
});

/** The day columns that `who` cannot cut. */
const uncutOf = (c: Ctx, def: TableDef, cols: ColDef[]): string[] =>
  c.pass && def.row.by !== 'person'
    ? cols.filter((col) => col.day && (col.val === 'num' || col.noCut)).map((col) => col.id)
    : [];

/** The columns a table can ask for: of the soldiers and days, or of its thing. */
export const textsOf = (s: AppState, def: TableDef): ColText[] =>
  def.row.by === 'thing' ? thingCols(s, def.row.of) : colTexts(s);

/** The decimals of each column of `def`, for the difference of a comparison. */
export function decimalsOf(texts: () => ColText[], def: TableDef): (id: string) => number {
  if (!def.cmp?.diff) return () => 0;
  const dec = new Map([...texts(), ...(def.own ?? [])].map((c) => [c.id, c.dec]));
  return (id) => dec.get(id) ?? 0;
}

/** Answers `def` over `state`; the own columns are made from the answer of the table that asks their numbers. */
export function runTable(s: AppState, asked: TableDef, when: When): TableResult {
  const def = comparedDef(asked);
  const plan = checkedPlan(def, () => textsOf(s, def));
  if (!plan.ok) return plan;
  const answer = plan.finish(comparedTable(s, plan.base, when));
  return withDiff(
    def,
    answer,
    decimalsOf(() => textsOf(s, def), def),
  );
}

/** The table of `def`; a comparison of periods is the «Σύνολο» of the table of each period, one line each. */
function comparedTable(s: AppState, def: TableDef, when: When): TableResult {
  if (def.cmp?.by !== 'period') return plainTable(s, def, when);
  const spans = periodSpans(def.cmp.list, when);
  return joinPeriods(
    def,
    spans,
    spans.map((x) => plainTable(s, spanDef(def, x), when)),
  );
}

function plainTable(s: AppState, def: TableDef, when: When): TableResult {
  if (isThingDef(def)) return runThing(s, def, when);
  const cols = colDefs(s, def);
  if (!Array.isArray(cols)) return cols;
  const tests = testsOf(s, def);
  if (!tests.ok) return tests;
  const period = periodOf(s, def, when);
  if (!period.ok) return period;
  const c = new Ctx(s, period, when, passOf(tests.who));
  const t = shapeTable(c, def, cols, tests.rowCols);
  const today = todayNums(c, def);
  const mean = def.cols.includes('pd.diff') || def.cols.includes('pd.duty') ? c.meanDuty : null;
  const ratios = ratiosOf(c, cols, t.men, mean !== null);
  const uncut = uncutOf(c, def, cols);
  const folded = foldRows(t.stay, def.row.by === 'day', t.made);
  return {
    ok: true,
    from: period.from,
    to: period.to,
    ref: period.ref,
    rows: t.rows,
    ends: closing(c, def, cols, folded, t.men),
    ...(folded.endDays !== undefined ? { endDays: folded.endDays } : {}),
    ...(mean !== null ? { mean } : {}),
    ...(today ? { todayNums: today } : {}),
    ...(Object.keys(ratios).length ? { ratios } : {}),
    ages: [],
    ...(narrows(def) && !def.cmp ? { shown: t.shown } : {}),
    ...(uncut.length ? { uncut } : {}),
    ...(def.ownRows ? { sources: lineSources(c, def, cols, t.whole) } : {}),
  };
}
