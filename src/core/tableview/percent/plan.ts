// The plan of a table with percentages: they are hidden own columns, taken out of the answer into `answer.pct`.
//
// Purpose: `pctPlan(def, texts, all)` = the definition with the hidden columns, and `finish` that splits the answer.
// Does NOT: compute a percentage (own/plan.ts does, from the numbers) or check the columns (rules.ts).
// Owner layer: core/tableview/percent (pure).
// Why: a total, a line of offices and a row that adds are made again from the numerator and the base, never the sum or
//   the mean of percentages.
// Covering test: test/tableview-percent.test.ts.
import { sumOfValues } from '../own/eval';
import type { OwnCol, Term } from '../own/types';
import type { CellV, ColText, EndKey, TableAnswer, TableDef, TEnd, TRow } from '../types';
import { ROW_BASE, usedPct } from './rules';
import type { PctAnswer, PctCell, PctSpec } from './types';

const HIDDEN = 'own:pct:';

const col = (id: string): Term => ({ t: 'col', id });

function hiddenCol(id: string, spec: PctSpec): OwnCol {
  const base = spec.of === 'row' ? ROW_BASE : typeof spec.of === 'object' ? spec.of.col : null;
  const f: Term = base === null ? { t: 'share', of: col(id) } : { t: 'op', op: 'div', a: col(id), b: col(base) };
  return { id: HIDDEN + id, name: id, kind: 'pct', f, show: 'pct', dec: 1, end: 'same' };
}

const num = (v: CellV | undefined): number | null => (typeof v === 'number' ? v : null);
const ratio = (a: number | null, b: number | null): number | null => (a === null || !b ? null : (a / b) * 100);

/** The numbers of the asked table (`asked`, before the own columns), read by column id. */
interface Nums {
  /** The base of a row: the cell of the base column, or the total of the column. */
  den: (cells: CellV[], spec: PctSpec, id: string) => number | null;
  whole: (id: string) => number | null;
  at: (cells: CellV[], id: string) => number | null;
}

function numsOf(ids: string[], a: TableAnswer): Nums {
  const index = new Map(ids.map((id, i) => [id, i]));
  const at = (cells: CellV[], id: string) => num(cells[index.get(id) ?? -1]);
  const total = a.ends.find((e) => e.key === 'total')?.cells;
  const rows = a.rows.filter((r) => r.kind === 'row' && !r.depth);
  const whole = (id: string) =>
    total && at(total, id) !== null ? at(total, id) : sumOfValues(rows.map((r) => at(r.cells, id)));
  const den = (cells: CellV[], spec: PctSpec, id: string) =>
    spec.of === 'total' ? whole(id) : at(cells, spec.of === 'row' ? ROW_BASE : spec.of.col);
  return { den, whole, at };
}

/** The rows the «Μέσος όρος» line folds: not those of days still to come. */
function folded(a: TableAnswer): TRow[] {
  const rows = a.rows.filter((r) => r.kind === 'row' && !r.depth);
  return a.endDays !== undefined && a.endDays < rows.length ? rows.filter((r) => !r.future) : rows;
}

/** «Μέσος όρος»: the mean number over the mean base, both over the same rows. */
function meanCell(n: Nums, asked: TableAnswer, spec: PctSpec, id: string): PctCell {
  const pairs = folded(asked).flatMap((r) => {
    const x = n.at(r.cells, id);
    const den = n.den(r.cells, spec, id);
    return x === null || den === null ? [] : [[x, den] as const];
  });
  if (!pairs.length) return { v: null, den: null };
  const x = pairs.reduce((t, p) => t + p[0], 0) / pairs.length;
  const den = pairs.reduce((t, p) => t + p[1], 0) / pairs.length;
  return { v: ratio(x, den), den };
}

interface Split {
  n: Nums;
  /** Where the hidden column of `id` is in the answer of the own columns. */
  place: number;
  id: string;
  spec: PctSpec;
}

function column(s: Split, asked: TableAnswer, done: TableAnswer): PctAnswer {
  const { n, id, spec } = s;
  const byKey = new Map(asked.rows.map((r) => [r.key, r.cells]));
  const rows = Object.fromEntries(
    done.rows.map((r) => [r.key, { v: num(r.cells[s.place]), den: n.den(byKey.get(r.key) ?? [], spec, id) }]),
  );
  const endOf = (e: TEnd): PctCell => {
    if (e.key === 'mean') return meanCell(n, asked, spec, id);
    const cells = asked.ends.find((x) => x.key === e.key)?.cells ?? [];
    return { v: num(e.cells[s.place]), den: n.den(cells, spec, id) };
  };
  const ends = Object.fromEntries(done.ends.map((e) => [e.key, endOf(e)])) as Partial<Record<EndKey, PctCell>>;
  const own = Object.fromEntries(
    (done.ownRows ?? []).flatMap((r): [string, PctCell][] => {
      if (!r.adds || !r.nums) return [];
      const den = spec.of === 'total' ? n.whole(id) : (r.nums[spec.of === 'row' ? ROW_BASE : spec.of.col] ?? null);
      return [[r.id, { v: num(r.cells[s.place]), den: num(den) }]];
    }),
  );
  return { ...spec, rows, ends, own };
}

/** The answer without the hidden columns. */
function cut(done: TableAnswer, n: number): TableAnswer {
  const trim = <T extends { cells: CellV[] }>(x: T): T => ({ ...x, cells: x.cells.slice(0, n) });
  const ownRows = done.ownRows?.map((r) => ({
    ...trim(r),
    cells: r.cells.slice(0, n) as (number | null)[],
    fmt: r.fmt.slice(0, n),
    parts: r.parts.map(trim),
  }));
  return { ...done, rows: done.rows.map(trim), ends: done.ends.map(trim), ...(ownRows ? { ownRows } : {}) };
}

export interface PctPlan {
  /** The table with the hidden columns. */
  def: TableDef;
  /**
   * @param asked - the answer of the asked table (`ids` = its columns)
   * @param done - the answer of `PctPlan.def`
   */
  finish: (ids: string[], asked: TableAnswer, done: TableAnswer) => TableAnswer;
}

/** The plan of the percentages of `def`, or null when it shows none. */
export function pctPlan(def: TableDef, texts: ColText[], all = false): PctPlan | null {
  const used = usedPct(def, texts, all);
  if (!used.length) return null;
  const hidden = used.map(([id, spec]) => hiddenCol(id, spec));
  // a column shown as a percentage is sorted by what it shows
  const onlyPct = new Set(used.filter(([, s]) => s.show === 'pct').map(([id]) => id));
  const by = (s: TableDef['sort']) => (s && onlyPct.has(s.col) ? { ...s, col: HIDDEN + s.col } : s);
  const sort = by(def.sort);
  const then = by(def.then);
  const n = def.cols.length;
  return {
    def: {
      ...def,
      cols: [...def.cols, ...hidden.map((c) => c.id)],
      own: [...(def.own ?? []), ...hidden],
      ...(sort ? { sort } : {}),
      ...(then ? { then } : {}),
    },
    finish: (ids, asked, done) => {
      const nums = numsOf(ids, asked);
      const pct = Object.fromEntries(
        used.map(([id, spec], k) => [id, column({ n: nums, place: n + k, id, spec }, asked, done)]),
      );
      const answer = cut(done, n);
      const uncut = answer.uncut?.filter((id) => def.cols.includes(id));
      const { uncut: _uncut, ...rest } = answer;
      return { ...rest, ...(uncut?.length ? { uncut } : {}), pct };
    },
  };
}
