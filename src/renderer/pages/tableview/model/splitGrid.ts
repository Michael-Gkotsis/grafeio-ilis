// A split column on the screen: the whole-period number first, then one column for each step, under one heading.
//
// Purpose: `spreadSteps` = the grid with the steps of `answer.split`; `stepAsk` = the list behind a number of a step,
//   asked as the table of the days of that step.
// Does NOT: count (the engine has every number) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: the screen, the turned table, the Excel and the print read one grid, so they cannot differ.
// Covering test: test/tableview-time-screen.test.ts, test/tableview-time-out.test.ts.
import {
  endDec,
  fmtCell,
  rowCellText,
  type CellV,
  type ColDef,
  type EndKey,
  type SplitHead,
  type TableAnswer,
  type TableDef,
  type TimeStep,
} from '../../../../core/tableview';
import type { GCell, GCol, Grid, GSection, RowKind } from './gridTypes';

/** The rule of grid.ts that says whether a number has a list; passed in, so this file does not import grid.ts. */
export type Listable = (col: ColDef, kind: RowKind) => boolean;

/** «ανά εβδομάδα», for the bar and the notes. */
export const PER_WORDS: Record<TimeStep, string> = { day: 'ανά μέρα', week: 'ανά εβδομάδα', month: 'ανά μήνα' };

/** Between a column id and the first day of a step in the id of a step column. */
const AT = '@';

/** The column of the table and the first day of the step of a step column id, or null for an ordinary column. */
export function stepOfId(id: string): { col: string; key: string } | null {
  const at = id.lastIndexOf(AT);
  return at < 0 ? null : { col: id.slice(0, at), key: id.slice(at + 1) };
}

const cell = (v: CellV, text: string, press: boolean, dec: 0 | 1 | 2): GCell => ({
  value: v,
  text,
  zero: v === 0,
  press: press && typeof v === 'number' && v > 0,
  dec,
});

interface Spread {
  grid: Grid;
  col: ColDef;
  at: number;
  heads: SplitHead[];
  listable: Listable;
}

/** The cells of one line with the steps after the cell of the whole period. */
const insert = (s: Spread, cells: GCell[], steps: GCell[]): GCell[] => [
  ...cells.slice(0, s.at + 1),
  ...steps,
  ...cells.slice(s.at + 1),
];

function stepCells(s: Spread, values: CellV[] | undefined, kind: RowKind, dec: 0 | 1 | 2): GCell[] {
  const can = s.listable(s.col, kind);
  return s.heads.map((_, i) => {
    const v = values?.[i] ?? null;
    return cell(v, fmtCell(v, dec, !!s.col.signed, s.col.pct), can, dec);
  });
}

function colsOf(s: Spread, mean: boolean): GCol[] {
  const base = s.grid.cols[s.at];
  const total: GCol = { ...base, head: mean ? 'Μέσος όρος' : 'Σύνολο', first: true, pin: true };
  const steps = s.heads.map(
    (h): GCol => ({
      id: base.id + AT + h.key,
      name: h.label + (h.sub ? ' (' + h.sub + ')' : ''),
      head: h.label,
      means: '',
      words: false,
      numeric: false,
      first: false,
      ...(base.own ? { own: base.own } : {}),
      step: h,
    }),
  );
  const after = s.grid.cols.slice(s.at + 1).map((c, i) => (i ? c : { ...c, first: true }));
  return [...s.grid.cols.slice(0, s.at), total, ...steps, ...after];
}

/** The heading over the split column says its name; the columns of its old section keep theirs on both sides. */
function sectionsOf(s: Spread, mean: boolean): GSection[] {
  const out: GSection[] = [];
  let start = 0;
  const name = s.grid.cols[s.at].name + (mean ? ' · μέσος όρος' : '');
  for (const sec of s.grid.sections) {
    const end = start + sec.span;
    if (s.at < start || s.at >= end) out.push(sec);
    else {
      if (s.at > start) out.push({ label: sec.label, span: s.at - start });
      out.push({ label: name, span: s.heads.length + 1, split: true });
      if (end > s.at + 1) out.push({ label: sec.label, span: end - s.at - 1 });
    }
    start = end;
  }
  return out;
}

/** The grid with the steps of `answer.split`; the same grid when there is none. */
export function spreadSteps(grid: Grid, def: TableDef, a: TableAnswer, cols: ColDef[], listable: Listable): Grid {
  const split = a.split;
  const at = split ? grid.cols.findIndex((c) => c.id === split.col) : -1;
  if (!split || at < 0) return grid;
  const col = cols[at];
  const mean = !!a.averaged?.includes(col.id);
  const s: Spread = { grid, col, at, heads: split.heads, listable };
  const dec = col.dec;
  const kindOf = (group?: boolean): RowKind =>
    group || (def.row.by === 'thing' && def.row.fold) ? 'group' : def.row.by;
  const rows = grid.rows.map((r) => ({
    ...r,
    cells: insert(s, r.cells, stepCells(s, split.rows[r.key], kindOf(r.group), dec)),
  }));
  const mine = grid.mine?.map((r, i) => {
    const own = a.ownRows![i];
    const steps = split.heads.map((_, x) => {
      const v = split.own?.[own.id]?.[x] ?? null;
      const f = own.fmt[at];
      return { ...cell(v, rowCellText(v, f), !!own.adds && listable(col, kindOf()), f.dec as 0 | 1 | 2) };
    });
    return { ...r, cells: insert(s, r.cells, steps) };
  });
  const ends = grid.ends.map((e) => {
    const values = split.ends[e.key as EndKey];
    const total = e.key === 'total';
    const steps = stepCells(s, values, 'total', endDec(e.key as EndKey, col)).map((c) => ({
      ...c,
      press: total && c.press,
    }));
    return { ...e, cells: insert(s, e.cells, steps) };
  });
  return {
    ...grid,
    sections: sectionsOf(s, mean),
    cols: colsOf(s, mean),
    rows,
    ...(mine ? { mine } : {}),
    ends,
  };
}

/** The definition of the table of the days of one step, for «Ποιοι είναι». */
export function stepDef(def: TableDef, head: SplitHead): TableDef {
  const { split: _split, ...rest } = def;
  return { ...rest, period: { k: 'range', from: head.from, to: head.to } };
}

/**
 * The list behind a number of a step column is the list of the same column in the table of the days of that step.
 * Any other panel is as it is.
 */
export function stepAsk<P extends { k: string }, S extends { def: TableDef; answer: TableAnswer }>(
  panel: P | null,
  shown: S | null,
): { panel: P | null; shown: S | null } {
  const at = panel?.k === 'who' ? stepOfId((panel as unknown as { col: string }).col) : null;
  const head = at && shown?.answer.split?.heads.find((h) => h.key === at.key);
  if (!at || !head || !shown) return { panel, shown };
  return { panel: { ...panel!, col: at.col }, shown: { ...shown, def: stepDef(shown.def, head) } };
}
