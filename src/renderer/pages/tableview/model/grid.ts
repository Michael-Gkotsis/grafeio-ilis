// The table on the screen: header, rows, closing lines and what each cell shows.
//
// Purpose: `gridOf(def, answer, cols)` = a plain model that the two grids (normal and turned) and the Excel draw.
// Does NOT: count anything (the engine answer has every number) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: the screen and the Excel must say the same thing, and a cell is pressable only when the engine has a list for it.
// Covering test: test/tableview-view.test.ts.
import {
  cmpWords,
  diffText,
  endDec,
  fmtCell,
  fmtDate,
  fmtDay,
  isOwnId,
  thingCount,
  THINGS,
  type CellV,
  type ColDef,
  type TableAnswer,
  type TableDef,
  type TRow,
} from '../../../../core/tableview';
import { MONTHS } from '../../../../core/lib/dates';
import { dow } from '../../../../shared/dates';

/** What a row is for the list behind its numbers. */
export type RowKind = 'day' | 'person' | 'group' | 'office' | 'thing' | 'total';

/** One cell as drawn. */
export interface GCell {
  value: CellV;
  text: string;
  zero: boolean;
  /** The number has a list of people behind it. */
  press: boolean;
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

const soldiers = (n: number): string => n + (n === 1 ? ' στρατιώτης' : ' στρατιώτες');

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

/** True for «Μόνο οι ομάδες» of a thing: each row is a group. */
const folded = (def: TableDef): boolean => def.row.by === 'thing' && !!def.row.fold;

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
  const max = new Map(at.map((i) => [i, rows.reduce((m, r) => (r.group ? m : Math.max(m, size(r.cells[i]))), 0)]));
  return rows.map((r) =>
    r.group
      ? r
      : {
          ...r,
          cells: r.cells.map((c, i) => {
            const top = max.get(i);
            if (!top || !size(c)) return c;
            return { ...c, bar: Math.round((size(c) / top) * 100), ...((c.value as number) < 0 ? { neg: true } : {}) };
          }),
        },
  );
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

/** The name of a line in the title of its list: «Τετ 23/12», «Θ1», «Σύνολο». */
export function rowTitle(grid: Grid, key: string): string {
  const row = grid.rows.find((r) => r.key === key);
  return row ? [row.weekday, row.label].filter(Boolean).join(' ') : 'Σύνολο';
}

/** What the filters and the hidden rows left out: «21 από 139 στρατιώτες · 2 κρυμμένοι με το χέρι». */
function shownWords(def: TableDef, a: TableAnswer, all: string): string {
  const s = a.shown!;
  // why the words of `n`: «137 στρατιώτες · 2 κρυμμένοι», unless a filter also left some out
  const n = s.n + s.hidden < s.of ? s.n + ' από ' + all : wordsOf(def, s.n);
  if (!s.hidden) return n;
  const person = def.row.by === 'person';
  const one = person ? '1 κρυμμένος' : '1 γραμμή κρυμμένη';
  const many = s.hidden + (person ? ' κρυμμένοι' : ' γραμμές κρυμμένες');
  return n + ' · ' + (s.hidden === 1 ? one : many) + ' με το χέρι';
}

/** «31 μέρες», «139 στρατιώτες», «8 θάλαμοι» at the left of the dock. */
export function countWords(def: TableDef, a: TableAnswer): string {
  if (def.cmp) return cmpWords(def);
  const lines = a.rows.filter((r) => r.kind === 'row');
  // group lines only: the count is of the records in them, not of the lines
  const n = folded(def) ? lines.reduce((t, r) => t + (r.n ?? 0), 0) : lines.length;
  const words = wordsOf(def, a.shown ? a.shown.of : n);
  if (!a.shown) return words;
  return folded(def) ? foldedWords(def, a, words) : shownWords(def, a, words);
}

/** «10 από 14 όπλα · 1 γραμμή κρυμμένη με το χέρι»: here the hidden ones are group lines, not records. */
function foldedWords(def: TableDef, a: TableAnswer, all: string): string {
  const s = a.shown!;
  const n = s.n < s.of ? s.n + ' από ' + all : wordsOf(def, s.n);
  if (!s.hidden) return n;
  return n + ' · ' + (s.hidden === 1 ? '1 γραμμή κρυμμένη' : s.hidden + ' γραμμές κρυμμένες') + ' με το χέρι';
}

function wordsOf(def: TableDef, n: number): string {
  const word = (one: string, many: string) => n + ' ' + (n === 1 ? one : many);
  const row = def.row;
  if (row.by === 'day') return word('μέρα', 'μέρες');
  if (row.by === 'person') return soldiers(n);
  // one office has nothing to count
  if (row.by === 'office') return n > 1 ? word('γραφείο', 'γραφεία') : '';
  if (row.by === 'thing') return thingCount(row.of, n);
  return {
    room: word('θάλαμος', 'θάλαμοι'),
    platoon: word('ουλαμός', 'ουλαμοί'),
    rank: word('βαθμός', 'βαθμοί'),
    esso: word('ΕΣΣΟ', 'ΕΣΣΟ'),
    si: word('Σ.Ι.', 'Σ.Ι.'),
    eid: word('ειδικότητα', 'ειδικότητες'),
    spec: word('Ο/Σ', 'Ο/Σ'),
    post: word('πόστο', 'πόστα'),
    role: word('ρόλος', 'ρόλοι'),
  }[row.key];
}

/** The days of the numbers in words, for the Excel. */
export const spanWords = (a: TableAnswer): string =>
  a.from === a.to ? fmtDate(a.from) : fmtDate(a.from) + ' – ' + fmtDate(a.to);
