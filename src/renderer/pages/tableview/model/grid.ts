// The table on the screen: header, rows, closing lines and what each cell shows.
//
// Purpose: `gridOf(def, answer, cols)` = a plain model that the two grids (normal and turned) and the Excel draw.
// Does NOT: count anything (the engine answer has every number) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: the screen and the Excel must say the same thing, and a cell is pressable only when the engine has a list for it.
// Covering test: test/tableview-view.test.ts.
import {
  diffText,
  endDec,
  fmtCell,
  fmtDate,
  fmtDay,
  isOwnId,
  rowCellText,
  thingCount,
  THINGS,
  type CellV,
  type ColDef,
  type TableAnswer,
  type OwnRowAnswer,
  type TableDef,
  type TRow,
} from '../../../../core/tableview';
import { MONTHS } from '../../../../core/lib/dates';
import { dow } from '../../../../shared/dates';
import { folded, soldiers } from './countWords';

export { countWords } from './countWords';

/** What a row is for the list behind its numbers. */
export type RowKind = 'day' | 'person' | 'group' | 'office' | 'thing' | 'total';

/** One cell as drawn. */
export interface GCell {
  value: CellV;
  text: string;
  zero: boolean;
  /** The number has a list of people behind it. */
  press: boolean;
  /** The decimals of a number of an own row, for the Excel. */
  dec?: number;
  /** Goes to the Excel as its text («+2 μον.»). */
  asText?: true;
  /** The width of the bar, in % of the largest number of the rows; no bar when undefined. */
  bar?: number;
  /** The number of the bar is below zero. */
  neg?: boolean;
}
/** One column. */
export interface GCol {
  id: string;
  name: string;
  means: string;
  /** Words (left aligned), not numbers. */
  words: boolean;
  /** A column the user made: drawn on its own ground; its decimals and «%» for the Excel. */
  own?: { dec: 0 | 1 | 2; pct: boolean };
  /** Numbers, so it can have a bar. */
  numeric: boolean;
  /** The first sort is on this column. */
  sorted?: 'up' | 'down';
  /** The first column of its section. */
  first: boolean;
}
/** A heading over some columns. */
export interface GSection {
  label: string;
  span: number;
}
/** One row. */
export interface GRow {
  key: string;
  label: string;
  /** Grey weekday before the date of a day row. */
  weekday?: string;
  tag?: TRow['tag'];
  future?: boolean;
  group?: boolean;
  /** The days under the name of a compared period. */
  sub?: string;
  /** «18 στρατιώτες» after a group line. */
  count?: string;
  pid?: number;
  /** A cadre member: the name opens his card. */
  cid?: string;
  /** The line «Από αύριο …» goes above this row. */
  cut?: boolean;
  /** A row the user made. */
  mine?: true;
  /** A tree of offices: the steps below the first level, the line above, and whether this one has lines under it. */
  depth?: number;
  up?: string;
  opens?: boolean;
  /** Set on the shown lines of a tree (officeTree.ts): the names line up, and `open` says which way «▸» points. */
  tree?: boolean;
  open?: boolean;
  cells: GCell[];
}
/** One closing line. */
export interface GEnd {
  key: string;
  label: string;
  cells: GCell[];
}
/** The whole table. */
export interface Grid {
  rowHead: string;
  sections: GSection[];
  cols: GCol[];
  rows: GRow[];
  /** The rows the user made: after the rows, before the closing lines. Never sorted, hidden or ticked. */
  mine?: GRow[];
  ends: GEnd[];
  /** The column «Διαφορά» of a comparison of two: one cell for each column. */
  diff?: GCell[];
  /** The lines are the things of a comparison: they get wider columns. */
  compared?: true;
}

export const GROUP_HEAD = {
  room: 'Θάλαμος',
  platoon: 'Ουλαμός',
  rank: 'Βαθμός',
  esso: 'ΕΣΣΟ',
  si: 'Σ.Ι.',
  eid: 'Ειδικότητα',
  spec: 'Ο/Σ',
  post: 'Πόστο',
  role: 'Ρόλος',
} as const;

/** The heading of the first column. */
export function rowHead(def: TableDef): string {
  const row = def.row;
  if (row.by === 'day') return 'Μέρα';
  if (row.by === 'person') return 'Στρατιώτης';
  if (row.by === 'office') return 'Γραφείο';
  if (row.by === 'thing') return row.fold ? 'Ομάδα' : THINGS[row.of].name;
  return GROUP_HEAD[row.key];
}

/** A soldier number of the reference day, not of the period: it never stands under the name of a month. */
const OF_THE_DAY = new Set(['lv.kan', 'lv.tap', 'dt.disch']);

/** «23/12» */
const dayMonth = (d: string): string => fmtDate(d).slice(0, 5);

/**
 * The words of a section of a comparison: its reference day («23/12») or its days («01/12–31/12»). Periods have their
 * days in the headings, so only the numbers of one day say which day they are of.
 */
function aboutCompared(def: TableDef, a: TableAnswer, list: ColDef[]): string {
  if (list.every((c) => c.shape === 'fact')) return '';
  const periods = def.cmp!.by === 'period';
  if (list.every((c) => c.shape !== 'period')) return periods ? 'τελευταία μέρα' : dayMonth(a.ref);
  if (periods || list.some((c) => c.shape !== 'period')) return '';
  return a.from === a.to ? dayMonth(a.from) : dayMonth(a.from) + '–' + dayMonth(a.to);
}

/** What the numbers of a section are about: the reference day, the month or the days («Δύναμη · 22/12»). */
function about(def: TableDef, a: TableAnswer, list: ColDef[], today?: string): string {
  if (def.row.by === 'day' || isOwnId(list[0].id)) return '';
  if (list.every((c) => OF_THE_DAY.has(c.id))) return a.ref === today ? 'Σήμερα' : fmtDay(a.ref);
  if (def.cmp) return aboutCompared(def, a, list);
  if (list.every((c) => c.shape === 'fact')) return '';
  if (list.every((c) => c.shape !== 'period')) return fmtDay(a.ref);
  if (list.some((c) => c.shape !== 'period')) return '';
  if (def.period.k === 'month') return MONTHS[Number(a.from.slice(5, 7)) - 1];
  return a.from === a.to ? fmtDay(a.from) : fmtDay(a.from) + ' – ' + fmtDay(a.to);
}

function sectionsOf(def: TableDef, a: TableAnswer, cols: ColDef[], today?: string): GSection[] {
  const runs: ColDef[][] = [];
  for (const c of cols) {
    const run = runs[runs.length - 1];
    if (run && run[0].section === c.section && OF_THE_DAY.has(run[0].id) === OF_THE_DAY.has(c.id)) run.push(c);
    else runs.push([c]);
  }
  const out: GSection[] = [];
  for (const run of runs) {
    const words = about(def, a, run, today);
    const label = run[0].section + (run[0].section && words ? ' · ' + words : '');
    const last = out[out.length - 1];
    // two groups with the same words side by side are one group
    if (last && label && last.label === label) last.span += run.length;
    else out.push({ label, span: run.length });
  }
  return out;
}

/** True when the engine has a list for this number (it mirrors who.ts). */
export function listable(col: ColDef, kind: RowKind): boolean {
  // a column of the user has no list of people
  if (isOwnId(col.id)) return false;
  // a column of a thing: one record opens only its days or moves; a group or the total lists the records
  if (col.of) return kind === 'thing' ? !!col.opens : col.total === 'count';
  if (col.day) return kind !== 'person';
  if (kind === 'day') return false;
  if (kind === 'person') return true;
  return !!col.agg && col.total !== 'none';
}

const cellOf = (v: CellV, dec: 0 | 1 | 2, signed: boolean, press: boolean, pct?: boolean): GCell => ({
  value: v,
  text: fmtCell(v, dec, signed, pct),
  zero: v === 0,
  press: press && typeof v === 'number' && v > 0,
});

/** A yes / no of one record reads as a word; its value stays 1 or 0 for the Excel and the bar. */
const yesNo = (c: ColDef, kind: RowKind, cell: GCell): GCell =>
  c.of && c.val === 'set' && kind === 'thing' && typeof cell.value === 'number'
    ? { ...cell, text: cell.value ? 'Ναι' : 'Όχι' }
    : cell;

const cellsOf = (cells: CellV[], cols: ColDef[], kind: RowKind): GCell[] =>
  cols.map((c, i) => yesNo(c, kind, cellOf(cells[i] ?? null, c.dec, !!c.signed, listable(c, kind), c.pct)));

function kindOf(def: TableDef, r: TRow): RowKind {
  if (r.kind === 'group' || folded(def)) return 'group';
  return def.row.by;
}

/** «18 στρατιώτες», or «10 από 18» when filters or hidden rows leave some of the group out. */
const groupCount = (def: TableDef, r: TRow): string => {
  if (r.of !== undefined) return (r.n ?? 0) + ' από ' + r.of;
  return def.row.by === 'thing' ? thingCount(def.row.of, r.n ?? 0) : soldiers(r.n ?? 0);
};

function rowOf(def: TableDef, r: TRow, cols: ColDef[], cut: boolean): GRow {
  const day = def.row.by === 'day';
  return {
    key: r.key,
    label: day ? fmtDay(r.key) : r.label,
    ...(day ? { weekday: dow(r.key) } : {}),
    ...(r.tag ? { tag: r.tag } : {}),
    ...(r.sub ? { sub: r.sub } : {}),
    ...(r.future ? { future: true } : {}),
    ...(r.kind === 'group' ? { group: true, count: groupCount(def, r) } : {}),
    ...(folded(def) && r.n !== undefined ? { count: groupCount(def, r) } : {}),
    ...(r.pid !== undefined ? { pid: r.pid } : {}),
    ...(r.cid !== undefined ? { cid: r.cid } : {}),
    ...(cut ? { cut: true } : {}),
    ...(r.depth ? { depth: r.depth, up: r.up } : {}),
    ...(r.opens ? { opens: true } : {}),
    cells: cellsOf(r.cells, cols, kindOf(def, r)),
  };
}

function endLabel(def: TableDef, a: TableAnswer, key: string, label: string): string {
  if (key !== 'total' || def.row.by !== 'person') return label;
  const n = a.rows.filter((r) => r.kind === 'row').length;
  return 'Σύνολο ' + n + (n === 1 ? ' στρατιώτη' : ' στρατιωτών');
}

/** Draws the bars of `def.bars`: from zero, the largest number of the rows (not the closing lines) is full. */
function withBars(def: TableDef, rows: GRow[]): GRow[] {
  const at = def.cols.map((id, i) => (def.bars?.includes(id) ? i : -1)).filter((i) => i >= 0);
  if (!at.length || def.turned) return rows;
  const size = (c: GCell | undefined) => (typeof c?.value === 'number' ? Math.abs(c.value) : 0);
  // the lines under a line of offices are parts of it: the first level sets the full bar
  const max = new Map(
    at.map((i) => [i, rows.reduce((m, r) => (r.group || r.depth ? m : Math.max(m, size(r.cells[i]))), 0)]),
  );
  return rows.map((r) =>
    r.group
      ? r
      : {
          ...r,
          cells: r.cells.map((c, i) => {
            const top = max.get(i);
            if (!top || !size(c)) return c;
            return { ...c, bar: Math.min(100, Math.round((size(c) / top) * 100)), ...((c.value as number) < 0 ? { neg: true } : {}) };
          }),
        },
  );
}

/** One own row; a number presses only when the row is its rows added together. */
function mineOf(def: TableDef, r: OwnRowAnswer, cols: ColDef[], words: boolean[]): GRow {
  const kind: RowKind = folded(def) ? 'group' : def.row.by;
  const cells = cols.map((c, i): GCell => {
    const v = r.cells[i] ?? null;
    const f = r.fmt[i];
    return {
      value: v,
      text: words[i] && v === null ? '' : rowCellText(v, f),
      zero: v === 0,
      press: !!r.adds && typeof v === 'number' && v > 0 && listable(c, kind),
      dec: f.dec,
      ...(f.points ? { asText: true as const } : {}),
    };
  });
  return { key: r.id, label: r.name, mine: true, cells };
}

/** The table of `answer`, with the columns of `def` (in the order of the answer's cells). */
export function gridOf(def: TableDef, a: TableAnswer, cols: ColDef[], today?: string): Grid {
  const sections = sectionsOf(def, a, cols, today);
  const starts = new Set(sections.map((_, i) => sections.slice(0, i).reduce((n, s) => n + s.span, 0)));
  const diff = a.diff?.map(
    (v, i): GCell => ({
      value: v,
      text: diffText(v, cols[i].dec, !!cols[i].pct),
      zero: v === 0,
      press: false,
    }),
  );
  // the line «from tomorrow» goes between today and the first later day
  // (a column of another thing is words by its kind, also when no record has a value)
  const words = cols.map((c, i) => (!!c.of && c.val !== 'num') || a.rows.some((r) => typeof r.cells[i] === 'string'));
  // a column of words (Βαθμός) has nothing to add up: a «—» there would look like a missing number
  const blank = (cells: GCell[]): GCell[] =>
    cells.map((c, i) => (words[i] && c.value === null ? { ...c, text: '' } : c));
  const cutAt = a.rows.findIndex((r, i) => r.future && a.rows[i - 1]?.tag === 'today');
  return {
    rowHead: rowHead(def),
    sections,
    ...(diff ? { diff } : {}),
    ...(def.cmp ? { compared: true as const } : {}),
    cols: cols.map((c, i) => ({
      id: c.id,
      name: c.name,
      means: c.means,
      words: words[i],
      numeric: !words[i] && c.val !== 'text' && !c.date,
      ...(def.sort?.col === c.id ? { sorted: def.sort.dir } : {}),
      first: starts.has(i),
      ...(isOwnId(c.id) ? { own: { dec: c.dec, pct: !!c.pct } } : {}),
    })),
    rows: withBars(
      def,
      a.rows.map((r, i) => {
        const row = rowOf(def, r, cols, i === cutAt);
        return row.group ? { ...row, cells: blank(row.cells) } : row;
      }),
    ),
    ...(a.ownRows?.length ? { mine: a.ownRows.map((r) => mineOf(def, r, cols, words)) } : {}),
    ends: a.ends.map((e) => ({
      key: e.key,
      label: endLabel(def, a, e.key, e.label),
      cells: blank(
        cols.map((c, i) =>
          cellOf(e.cells[i] ?? null, endDec(e.key, c), !!c.signed, e.key === 'total' && listable(c, 'total'), c.pct),
        ),
      ),
    })),
  };
}

/** The name of a line in the title of its list: «Τετ 23/12», «Θ1», «501 Τάγμα · 1ος Λόχος», «Σύνολο». */
export function rowTitle(grid: Grid, key: string): string {
  const row = grid.rows.find((r) => r.key === key) ?? grid.mine?.find((r) => r.key === key);
  if (!row) return 'Σύνολο';
  const above = row.up ? rowTitle(grid, row.up) : '';
  return [above ? above + ' ·' : '', row.weekday, row.label].filter(Boolean).join(' ');
}

/** The days of the numbers in words, for the Excel. */
export const spanWords = (a: TableAnswer): string =>
  a.from === a.to ? fmtDate(a.from) : fmtDate(a.from) + ' – ' + fmtDate(a.to);
