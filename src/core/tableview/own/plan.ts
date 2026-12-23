// How a table with own columns is asked and answered.
//
// Purpose: `ownPlan(def)` = the ordinary table to ask (`base`) and `finish`, which makes the answer of `def` from the
//   answer of `base`; `withoutOwn` for the list behind a number.
// Does NOT: count anything or check that the columns fit (fit.ts).
// Owner layer: core/tableview/own (pure).
// Why: the formulas work on the answer, so one code serves one office, «Όλη η Μονάδα» and every kind of row. The totals
//   of a formula come from the totals of its columns, never from the rows.
// Covering test: test/tableview-own.test.ts.
import { defaultEnds, foldColumn, sortKeys, sortRows, type SortKey } from '../ends';
import type { CellV, TableAnswer, TableDef, TableResult, TEnd, TRow } from '../types';
import { compile, sumOfValues, type Frame, type Place } from './eval';
import { isOwnId, type OwnCol } from './types';
import { colsIn, holds } from './walk';

export interface OwnPlan {
  base: TableDef;
  finish: (r: TableResult) => TableResult;
}

/** The columns whose numbers make the «mean» of the answer (run.ts). */
const MEAN_COLS = ['pd.diff', 'pd.duty'];

/** The definition without own columns: for a list behind the number of another column. */
export function withoutOwn(def: TableDef): TableDef {
  if (!def.own && !def.cols.some(isOwnId)) return def;
  const { own: _own, sort, then, ...rest } = def;
  return {
    ...rest,
    cols: def.cols.filter((id) => !isOwnId(id)),
    ...(sort && !isOwnId(sort.col) ? { sort } : {}),
    ...(then && !isOwnId(then.col) ? { then } : {}),
  };
}

/** One line while its own numbers are made. */
interface Line {
  row: TRow;
  /** The cells of `base`. */
  cells: CellV[];
  place: Place;
}

interface Work {
  def: TableDef;
  /** The own column at each place of `def.cols`, or null. */
  own: (OwnCol | null)[];
  at: Map<string, number>;
}

const scaled = (col: OwnCol, v: number | null): number | null => (v === null || col.show !== 'pct' ? v : v * 100);

/** Writes the numbers of the own columns that `pick` takes into the lines. */
function write(w: Work, lines: Line[], frame: Frame, pick: (c: OwnCol) => boolean): void {
  w.own.map((col, i) => {
    if (!col || !pick(col)) return null;
    const fn = compile(col.f, frame);
    return lines.map((l) => (l.row.cells[i] = scaled(col, fn(l.cells, l.place))));
  });
}

const framed = (w: Work, lines: Line[], folded: Set<TRow> | null, total: CellV[] | null): Frame => {
  const rows = lines.filter((l) => typeof l.place === 'number');
  return {
    at: w.at,
    rows: rows.map((l) => l.cells),
    fold: (folded ? rows.filter((l) => folded.has(l.row)) : rows).map((l) => l.cells),
    total,
  };
};

/** The lines in the order of `keys`, inside each block under a group line, with their places again. */
function sorted(lines: Line[], keys: SortKey[]): Line[] {
  const byRow = new Map(lines.map((l) => [l.row, l]));
  const blocks: TRow[][] = [[]];
  for (const l of lines) {
    if (l.row.kind === 'group') blocks.push([l.row], []);
    else blocks[blocks.length - 1].push(l.row);
  }
  let n = 0;
  return blocks
    .flatMap((b) => (b[0]?.kind === 'group' ? b : sortRows(b, keys)))
    .map((row) => {
      const l = byRow.get(row)!;
      return row.kind === 'group' ? l : { ...l, place: n++ };
    });
}

/** The keys of a sort that names an own column; a column with a running sum cannot be sorted. */
function ownKeys(def: TableDef, own: Work['own']): SortKey[] {
  return sortKeys(def).filter((k) => !own[k.at] || !holds(own[k.at]!.f, 'run'));
}

/** The cells of one closing line. */
function endCells(w: Work, e: TEnd, frame: Frame, rows: TRow[], folded: TRow[]): CellV[] {
  return w.def.cols.map((id, i) => {
    const col = w.own[i];
    if (!col) return e.cells[w.at.get(id)!] ?? null;
    if (e.key !== 'total') {
      return foldColumn(
        folded.map((r) => r.cells[i]),
        e.key,
        col.dec === 2 ? 2 : 1,
      );
    }
    if (col.end === 'none') return null;
    if (col.end === 'sum') return sumOfValues(rows.map((r) => r.cells[i] as number | null));
    return scaled(col, compile(col.f, frame)(e.cells, 'total'));
  });
}

/** `mean`, `ratios` and `uncut` of the answer as if the columns of the formulas were not asked. */
function extras(w: Work, a: TableAnswer): Pick<TableAnswer, 'mean' | 'ratios' | 'uncut'> {
  const meanWanted = w.def.cols.some((id) => MEAN_COLS.includes(id));
  const ratios = Object.entries(a.ratios ?? {}).filter(([k]) => (k === '$mean' ? meanWanted : w.def.cols.includes(k)));
  const cut = new Set(a.uncut);
  const uncut = w.def.cols.filter((id, i) => (w.own[i] ? colsIn(w.own[i]!.f).some((c) => cut.has(c)) : cut.has(id)));
  return {
    ...(meanWanted && a.mean !== undefined ? { mean: a.mean } : {}),
    ...(ratios.length ? { ratios: Object.fromEntries(ratios) } : {}),
    ...(uncut.length ? { uncut } : {}),
  };
}

/** The days the closing lines of a table of days fold: all of them, or those up to today. */
const foldedDays = (a: TableAnswer, rows: TRow[]): TRow[] =>
  a.endDays !== undefined && a.endDays < rows.length ? rows.filter((r) => !r.future) : rows;

/**
 * A tree of offices: the own columns are made for the first level, and the lines under it get theirs from their own
 * numbers; they stay with their line and are sorted inside it.
 */
function treeAnswer(w: Work, a: TableAnswer, addedTotal: boolean): TableAnswer {
  const top = answer(w, { ...a, rows: a.rows.filter((r) => !r.depth) }, addedTotal);
  const cellsOf = lineCells(w.def, { ...w.def, cols: [...w.at.keys()] }, a);
  const made = a.rows.filter((r) => r.depth).map((r) => ({ ...r, cells: cellsOf(r.cells) }));
  const keys = ownKeys(w.def, w.own);
  const under = (key: string): TRow[] => {
    const kids = made.filter((r) => r.up === key);
    const alone = kids.filter((r) => r.key === 'only:' + key);
    const rest = sortRows(
      kids.filter((r) => r.key !== 'only:' + key),
      keys,
    );
    return [...alone, ...rest].flatMap((r) => [r, ...under(r.key)]);
  };
  return { ...top, rows: top.rows.flatMap((r) => [r, ...under(r.key)]) };
}

function answer(w: Work, a: TableAnswer, addedTotal: boolean): TableAnswer {
  let n = 0;
  let lines: Line[] = a.rows.map((row) => ({
    row: { ...row, cells: w.def.cols.map((id, i) => (w.own[i] ? null : (row.cells[w.at.get(id)!] ?? null))) },
    cells: row.cells,
    place: row.kind === 'group' ? 'group' : n++,
  }));
  const total = a.ends.find((e) => e.key === 'total')?.cells ?? null;
  const days = w.def.row.by === 'day';
  const folded = () =>
    days
      ? new Set(
          foldedDays(
            a,
            lines.filter((l) => l.row.kind === 'row').map((l) => l.row),
          ),
        )
      : null;
  write(w, lines, framed(w, lines, folded(), total), (c) => !holds(c.f, 'run'));
  const keys = ownKeys(w.def, w.own);
  if ([w.def.sort?.col, w.def.then?.col].some((c) => c && isOwnId(c)) && keys.length) lines = sorted(lines, keys);
  const frame = framed(w, lines, folded(), total);
  write(w, lines, frame, (c) => holds(c.f, 'run'));
  const rows = lines.map((l) => l.row);
  const plain = rows.filter((r) => r.kind === 'row');
  const fold = days ? foldedDays(a, plain) : plain;
  const ends = a.ends
    .filter((e) => !(addedTotal && e.key === 'total'))
    .map((e) => ({ ...e, cells: endCells(w, e, frame, plain, fold) }));
  const { mean: _mean, ratios: _ratios, uncut: _uncut, ...rest } = a;
  return { ...rest, rows, ends, ...extras(w, a) };
}

/**
 * The cells of `def` for a line that is not one of the rows, from its numbers of `base`: its own columns are made over
 * the rows of the answer (it has no place in a running sum or an order).
 * @param a - the answer of `base`
 */
export function lineCells(def: TableDef, base: TableDef, a: TableAnswer): (cells: CellV[]) => CellV[] {
  const at = new Map(base.cols.map((id, i) => [id, i]));
  const rows = a.rows.filter((r) => r.kind === 'row' && !r.depth);
  const fold = def.row.by === 'day' ? foldedDays(a, rows) : rows;
  const total = a.ends.find((e) => e.key === 'total')?.cells ?? null;
  const frame: Frame = { at, rows: rows.map((r) => r.cells), fold: fold.map((r) => r.cells), total };
  const own = def.cols.map((id) => def.own?.find((c) => c.id === id) ?? null);
  const made = own.map((c) => (c ? compile(c.f, frame) : null));
  return (cells) =>
    def.cols.map((id, i) => {
      const col = own[i];
      return col ? scaled(col, made[i]!(cells, 'group')) : (cells[at.get(id)!] ?? null);
    });
}

/**
 * The plan of a table. With no own column shown, `base` is the definition itself (less `own`) and `finish` changes
 * nothing.
 */
export function ownPlan(def: TableDef): OwnPlan {
  const byId = new Map(def.own?.map((c) => [c.id, c]));
  const own = def.cols.map((id) => byId.get(id) ?? null);
  const shown = own.filter((c): c is OwnCol => !!c);
  const { own: _own, ...plain } = def;
  if (!shown.length) return { base: def.own ? plain : def, finish: (r) => r };
  const real = def.cols.filter((id) => !byId.has(id));
  const needed = [...new Set(shown.flatMap((c) => colsIn(c.f)))];
  const cols = [...real, ...needed.filter((id) => !real.includes(id))];
  const ownSort = [def.sort?.col, def.then?.col].some((c) => c && byId.has(c));
  const { sort: _sort, then: _then, ...unsorted } = plain;
  const ends = defaultEnds(def);
  const addTotal = shown.some((c) => holds(c.f, 'share')) && !ends.includes('total');
  const base: TableDef = {
    ...(ownSort ? unsorted : plain),
    cols,
    ...(addTotal ? { ends: [...ends, 'total' as const] } : {}),
  };
  const w: Work = { def, own, at: new Map(cols.map((id, i) => [id, i])) };
  const made = (a: TableAnswer) => (a.rows.some((r) => r.depth) ? treeAnswer : answer)(w, a, addTotal);
  return { base, finish: (r) => (r.ok ? made(r) : r) };
}
