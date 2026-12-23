// What the chart can be made of: the number columns, the chosen ones, the chosen rows and the facts of the rules.
//
// Purpose: `gather(def, answer, grid, cols, look, viewId)`.
// Does NOT: pick the type or build the drawing (model/chart.ts, model/chartTypes.ts).
// Owner layer: renderer/pages/tableview (pure).
// Why: the rows and the columns are any rows and columns of the `Grid`, so a line of the user is drawn like the others.
// Covering test: test/tableview-chart.test.ts, test/tableview-chart-types.test.ts.
import { addsRows, colsIn, isOwnId, type ColDef, type TableAnswer, type TableDef } from '../../../../core/tableview';
import { CHART_MAX_COLS, type ChartLook, type LookCol } from '../../../../core/tableview/chartLook';
import { dm } from '../../../../core/lib/dates';
import { countable } from './chartCount';
import type { ChartNumber, ChartRow } from './chartNumbers';
import { overlaps, partsOf, type ChartPart } from './chartParts';
import { isTime, type TypeFacts } from './chartTypes';
import type { GCell, Grid, GRow } from './grid';
import { rowTitle } from './grid';

/** The column the ready view is best read by, when the table is not sorted by a number. */
const BEST: Record<string, string> = {
  'month-days': 'str.free',
  'month-duty-rooms': 'pd.per',
  'month-duty-people': 'pd.duty',
  'today-rooms': 'str.present',
};

/** A column in the list «+ Πρόσθεσε…». */
export interface ListCol {
  id: string;
  name: string;
  /** Why it cannot be added, or ''. */
  why: string;
}

/** A line in the list «Γραμμές». */
export interface RowChoice {
  key: string;
  label: string;
  on: boolean;
  /** A row the user made, with the keys of the rows it is made of. */
  mine?: string[];
  /** Why it cannot be put in, or ''. */
  why?: string;
}

/** A chosen column with its colour. */
export interface Picked {
  col: ColDef;
  slot: LookCol['slot'];
}

/** The parts of «Δύναμη» of the chosen rows. */
export interface Split {
  parts: ChartPart[];
  numbers: Map<string, ChartNumber[]>;
}

/** Everything a chart is built from. */
export interface Gathered {
  chosen: Picked[];
  list: ListCol[];
  choices: RowChoice[];
  /** The chosen rows with a number for each chosen column. */
  rows: ChartRow[];
  split: Split | null;
  facts: TypeFacts;
}

/** The columns that can be drawn: numbers, not words, dates or the yes / no of one record. */
export function numberCols(def: TableDef, grid: Grid, cols: ColDef[]): ColDef[] {
  const record = def.row.by === 'thing' && !def.row.fold;
  const numeric = new Set(grid.cols.flatMap((c) => (c.numeric ? [c.id] : [])));
  return cols.filter((c) => numeric.has(c.id) && !(record && c.of && c.val === 'set'));
}

/** A ratio of totals (or a column of the user that divides): its values are never added up. */
export function isRatio(def: TableDef, col: ColDef): boolean {
  const own = isOwnId(col.id) ? def.own?.find((o) => o.id === col.id) : undefined;
  if (col.total === 'ratio') return true;
  return !!own && own.end === 'same' && (own.show === 'pct' || (own.f.t === 'op' && own.f.op === 'div'));
}

const numberOf = (c: GCell | undefined): ChartNumber => ({
  value: typeof c?.value === 'number' ? c.value : null,
  text: c?.text ?? '—',
  press: !!c?.press,
});

const unitOf = (c: ColDef): string => (c.pct ? '%' : 'αριθμός');

function firstCol(def: TableDef, list: ColDef[], viewId: string): ColDef {
  const has = (id?: string) => list.find((c) => c.id === id);
  return has(def.sort?.col) ?? has(BEST[viewId]) ?? list[0];
}

/** The stored columns that are still in the table (one unit only), else the first that fits. */
function chosenOf(def: TableDef, list: ColDef[], look: ChartLook, viewId: string): Picked[] {
  const found = (look.cols ?? []).flatMap((c) => {
    const col = list.find((x) => x.id === c.id);
    return col ? [{ col, slot: c.slot }] : [];
  });
  if (!found.length) return [{ col: firstCol(def, list, viewId), slot: 1 }];
  return found.filter((p) => unitOf(p.col) === unitOf(found[0].col));
}

function listOf(list: ColDef[], chosen: Picked[]): ListCol[] {
  const unit = unitOf(chosen[0].col);
  return list
    .filter((c) => !chosen.some((p) => p.col.id === c.id))
    .map((c) => {
      const full = chosen.length >= CHART_MAX_COLS ? 'Ως ' + CHART_MAX_COLS + ' στήλες' : '';
      const other = unitOf(c) === unit ? full : 'Έχει άλλη μονάδα (' + unitOf(c) + ')';
      return { id: c.id, name: c.name, why: other };
    });
}

/** The rows of the grid without the group headings (the own rows last), with the numbers of the chosen columns. */
function rowsOf(def: TableDef, a: TableAnswer, grid: Grid, chosen: Picked[]): ChartRow[] {
  const at = chosen.map((p) => grid.cols.findIndex((c) => c.id === p.col.id));
  const short = new Map(a.rows.map((r) => [r.key, r.short]));
  const days = def.row.by === 'day' && !def.row.step;
  const numbers = (r: GRow) => at.map((i) => numberOf(r.cells[i]));
  const rows = grid.rows
    .filter((r) => !r.group || !r.count)
    .map(
      (r): ChartRow => ({
        key: r.key,
        label: days ? dm(r.key) : (short.get(r.key) ?? r.label),
        who: rowTitle(grid, r.key),
        future: !!r.future,
        today: r.tag === 'today',
        values: numbers(r),
      }),
    );
  // the days of a chart follow each other in time: a row of the user is no day of it
  const mine = isTime(def) ? [] : (grid.mine ?? []);
  return [
    ...rows,
    ...mine.map(
      (r): ChartRow => ({
        key: r.key,
        label: r.label,
        who: r.label,
        future: false,
        today: false,
        mine: true,
        values: numbers(r),
      }),
    ),
  ];
}

/**
 * The list «Γραμμές». In a chart of parts (`cut`) an own row starts left out, because it counts rows that are already in;
 * when the user puts it in, those rows go out. A row that does not add its rows is no part of a whole.
 */
function choicesOf(def: TableDef, all: ChartRow[], look: ChartLook, cut: boolean): RowChoice[] {
  const off = new Set(look.rowsOff);
  const own = new Map((def.ownRows ?? []).map((r) => [r.id, r]));
  const into = new Set((look.mineOn ?? []).filter((id) => !off.has(id) && own.has(id) && addsRows(own.get(id)!)));
  const covered = new Set(cut ? [...into].flatMap((id) => colsIn(own.get(id)!.f)) : []);
  return all.map((r) => {
    const made = own.get(r.key);
    if (!r.mine || !made) return { key: r.key, label: r.who, on: !off.has(r.key) && !covered.has(r.key) };
    const why = cut && !addsRows(made) ? 'Δεν είναι κομμάτι του συνόλου' : '';
    return {
      key: r.key,
      label: r.who,
      on: cut ? into.has(r.key) : !off.has(r.key),
      mine: colsIn(made.f),
      ...(why ? { why } : {}),
    };
  });
}

/** The choice after a tick or an untick in the list «Γραμμές». */
export function flipRow(look: ChartLook, choices: RowChoice[], row: RowChoice, on: boolean, cut: boolean): ChartLook {
  const off = new Set(look.rowsOff);
  const into = new Set(look.mineOn);
  if (!on) {
    off.add(row.key);
    into.delete(row.key);
  } else {
    off.delete(row.key);
    if (cut && row.mine) {
      // two own rows that share a row cannot both be parts
      for (const c of choices) if (c.mine?.some((k) => row.mine!.includes(k))) into.delete(c.key);
      into.add(row.key);
    } else if (cut) {
      for (const c of choices) if (c.mine?.includes(row.key)) into.delete(c.key);
    }
  }
  return { rowsOff: [...off], mineOn: [...into] };
}

/** «Δύναμη» alone, on groups or offices, with parts that add up on every chosen row. */
function splitOf(def: TableDef, grid: Grid, chosen: Picked[], rows: ChartRow[]): Split | null {
  if (chosen.length !== 1 || (def.row.by !== 'group' && def.row.by !== 'office')) return null;
  const bars = rows.map((r) => ({ key: r.key, label: r.label, who: r.who, ...r.values[0] }));
  const split = partsOf(def, grid, chosen[0].col.id, bars);
  return split ? { parts: split.parts, numbers: new Map(split.rows.map((r) => [r.key, r.parts])) } : null;
}

const columnValues = (rows: ChartRow[], i: number): number[] =>
  rows.flatMap((r) => (r.values[i].value === null ? [] : [r.values[i].value!]));

/** The numbers a pie would cut: one per column (or part) when the columns are its pieces, else one per row. */
function sliceNumbers(chosen: Picked[], rows: ChartRow[], split: Split | null): number[] {
  if (split && rows.length === 1) return split.numbers.get(rows[0].key)!.map((n) => n.value ?? 0);
  if (chosen.length > 1) return chosen.map((_, i) => columnValues(rows, i).reduce((t, v) => t + v, 0));
  return columnValues(rows, 0);
}

function factsOf(def: TableDef, chosen: Picked[], rows: ChartRow[], split: Split | null): TypeFacts {
  const values = chosen.map((_, i) => columnValues(rows, i));
  return {
    time: isTime(def),
    rows: rows.length,
    cols: chosen.length,
    summable: chosen.every((p, i) => countable(p.col, values[i]) && !isRatio(def, p.col)),
    negative: values.some((v) => v.some((n) => n < 0)),
    parts: !!split,
    overlap: overlaps(chosen.map((p) => p.col.id)),
    countable: def.row.by === 'person' && !def.cmp && countable(chosen[0].col, values[0]),
    slices: sliceNumbers(chosen, rows, split).filter((n) => n > 0).length,
  };
}

/**
 * The pieces of the chart of `grid`; null when no column is a number.
 * @param cut - for a chart of parts («Πίτα», «Σε κομμάτια»), where the own rows start left out
 */
export function gather(
  def: TableDef,
  a: TableAnswer,
  grid: Grid,
  cols: ColDef[],
  look: ChartLook,
  viewId: string,
  cut = false,
): Gathered | null {
  const list = numberCols(def, grid, cols);
  if (!list.length) return null;
  const chosen = chosenOf(def, list, look, viewId);
  const all = rowsOf(def, a, grid, chosen);
  const choices = choicesOf(def, all, look, cut);
  const on = new Set(choices.filter((c) => c.on).map((c) => c.key));
  const rows = all.filter((r) => on.has(r.key));
  const split = splitOf(def, grid, chosen, rows);
  return {
    chosen,
    list: listOf(list, chosen),
    choices,
    rows,
    split,
    facts: factsOf(def, chosen, rows, split),
  };
}
