// Computes the own rows of an answer.
//
// Purpose: `withOwnRows` = the answer with `ownRows` and without the `sources` they were made from.
// Does NOT: change any row, closing line or count of the table: own rows are a list of their own.
// Owner layer: core/tableview/ownrow (pure).
// Why: they are made from the answer, so one code serves one office and «Όλη η Μονάδα». A row that only adds counts
//   its rows together (percentages are never added); every other kind works on the numbers each row shows.
// Covering test: test/tableview-own-row.test.ts.
import { compile, sumOfValues, type Frame } from '../own/eval';
import { lineCells } from '../own/plan';
import { colsIn } from '../own/walk';
import type { CellFmt, CellV, ColText, OwnRowAnswer, RowSource, TableAnswer, TableDef } from '../types';
import { addsRows, type OwnRow } from './types';

/** What one column of the table needs to know. */
interface Col {
  dec: 0 | 1 | 2;
  signed?: boolean;
  pct?: boolean;
}

function columnsOf(def: TableDef, texts: ColText[]): Col[] {
  return def.cols.map((id) => {
    const own = def.own?.find((c) => c.id === id);
    if (own) return { dec: own.dec, pct: own.show === 'pct' };
    const t = texts.find((x) => x.id === id);
    return { dec: t?.dec ?? 0, signed: t?.signed, pct: t?.pct };
  });
}

function fmtOf(kind: OwnRow['kind'], col: Col): CellFmt {
  if (kind === 'pct') return { dec: 1, pct: true };
  if (kind === 'diff') return { dec: col.dec, signed: true, ...(col.pct ? { points: true as const } : {}) };
  return {
    dec: kind === 'mean' ? col.dec || 1 : col.dec,
    ...(col.signed ? { signed: true as const } : {}),
    ...(col.pct ? { pct: true as const } : {}),
  };
}

type Ratios = Record<string, [number, number]>;
interface Together {
  /** The number of each column the engine asked, by id. */
  nums: Record<string, CellV>;
  ratios: Ratios;
}

/** The columns of the asked table for the rows of `sources` taken together. */
function together(base: TableDef, texts: ColText[], sources: RowSource[]): Together {
  const ratios: Ratios = {};
  const nums = base.cols.map((id, i): [string, CellV] => {
    const total = texts.find((t) => t.id === id)?.total;
    if (total === 'ratio' || sources.some((s) => s.ratios?.[id])) {
      const [n, d] = sources.reduce<[number, number]>(
        (a, s) => [a[0] + (s.ratios?.[id]?.[0] ?? 0), a[1] + (s.ratios?.[id]?.[1] ?? 0)],
        [0, 0],
      );
      if (d) ratios[id] = [n, d];
      return [id, d ? n / d : null];
    }
    const cells = sources.map((s) => s.cells[i] ?? null);
    if (total !== 'count' || cells.some((v) => typeof v === 'string')) return [id, null];
    return [id, sumOfValues(cells as (number | null)[])];
  });
  return { nums: Object.fromEntries(nums), ratios };
}

/** A number as the table shows it. */
const shownAs = (v: CellV, dec: number): CellV =>
  typeof v === 'number' ? Math.round(v * 10 ** dec) / 10 ** dec : null;

/** One column of a row that does not add: the formula on the numbers its rows show. */
function judged(row: OwnRow, values: CellV[], frame: Frame, lost: boolean): number | null {
  if (row.kind === 'max') {
    const n = values.filter((v): v is number => typeof v === 'number');
    return n.length ? Math.max(...n) : null;
  }
  // a mean is of the rows there are; anything else needs all of them
  if (lost && row.kind !== 'mean') return null;
  const v = compile(row.f, frame)(values, 'group');
  return v !== null && row.kind === 'pct' ? v * 100 : v;
}

/** True when one of the rows is a part of another of them (an office and an office under it). */
function overlaps(keys: string[], sources: ReadonlyMap<string, RowSource>): boolean {
  const chosen = new Set(keys);
  const inside = (key: string | undefined): boolean => !!key && (chosen.has(key) || inside(sources.get(key)?.up));
  return keys.some((k) => inside(sources.get(k)?.up));
}

interface Work {
  base: TableDef;
  texts: ColText[];
  cols: Col[];
  sources: Map<string, RowSource>;
  /** The cells of each row the table shows. */
  shown: Map<string, CellV[]>;
  cellsOf: (cells: CellV[]) => CellV[];
}

function oneRow(w: Work, row: OwnRow): OwnRowAnswer {
  const keys = colsIn(row.f);
  const found = keys.flatMap((k) => w.sources.get(k) ?? []);
  const missing = keys.filter((k) => !w.sources.has(k));
  const parts = found.map((s) => ({
    key: s.key,
    label: s.label,
    // a shown row keeps its numbers («Θέση στη σειρά» …); a hidden one gets them made
    cells: w.shown.get(s.key) ?? w.cellsOf(w.base.cols.map((_, i) => s.cells[i] ?? null)),
  }));
  const head = {
    id: row.id,
    name: row.name,
    fmt: w.cols.map((c) => fmtOf(row.kind, c)),
    parts,
    ...(missing.length ? { missing } : {}),
    ...(overlaps(keys, w.sources) ? { overlap: true as const } : {}),
  };
  if (addsRows(row)) {
    const t = together(w.base, w.texts, found);
    const cells = w.cellsOf(w.base.cols.map((id) => t.nums[id]));
    return { ...head, cells, adds: true, nums: t.nums, ratios: t.ratios };
  }
  const byKey = new Map(parts.map((p) => [p.key, p.cells]));
  const frame: Frame = { at: new Map(keys.map((k, i) => [k, i])), rows: [], fold: [], total: null };
  const cells = w.cols.map((col, i) => {
    const values = keys.map((k) => shownAs(byKey.get(k)?.[i] ?? null, col.dec));
    return judged(row, values, frame, missing.length > 0);
  });
  return { ...head, fmt: head.fmt.map((f, i) => (row.kind === 'free' ? enough(f, cells[i]) : f)), cells };
}

/** «a ÷ b» of whole numbers is rarely whole: a free formula then shows two decimals. */
const enough = (f: CellFmt, v: CellV): CellFmt =>
  f.dec === 0 && typeof v === 'number' && Math.abs(v - Math.round(v)) > 1e-9 ? { ...f, dec: 2 } : f;

/**
 * The answer of `def` with its own rows.
 * @param base - the table that was asked (with the columns the own columns need)
 * @param asked - its answer, with `sources`
 * @param done - the answer of `def`, after the own columns
 */
export function withOwnRows(
  def: TableDef,
  base: TableDef,
  asked: TableAnswer,
  done: TableAnswer,
  texts: ColText[],
): TableAnswer {
  const { sources, ...answer } = done;
  const all = [...(sources?.rows ?? []), ...(sources?.all ? [sources.all] : [])];
  const w: Work = {
    base,
    texts,
    cols: columnsOf(def, texts),
    sources: new Map(all.map((s) => [s.key, s])),
    shown: new Map(done.rows.filter((r) => r.kind === 'row').map((r) => [r.key, r.cells])),
    cellsOf: lineCells(def, base, asked),
  };
  return { ...answer, ownRows: def.ownRows!.map((row) => oneRow(w, row)) };
}
