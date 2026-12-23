// The small table of a card of «Σήμερα»: the first rows of the table of the page and its «Σύνολο».
//
// Purpose: `cardTable(grid, def, wide)` = head, rows, closing line and how many rows are left out; `moreWords` (rows and columns).
// Does NOT: count (the texts are the cells of `gridOf`) or choose columns by width (the card measures).
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-today.test.ts.
import type { TableDef } from '../../../../core/tableview';
import type { GCell, Grid } from './grid';

/** The words of one cell: a number shown with its percentage says both. */
const shown = (c: GCell) => (c.pct && !c.pct.quiet ? `${c.text} (${c.pct.text})` : c.text);

/** The rows a half card and a whole-width card show of a long table. */
const ROWS = { half: 6, wide: 4 };

export interface CardRow {
  key: string;
  label: string;
  weekday?: string;
  group?: boolean;
  cells: string[];
}

/** What the card draws. `words[i]` = column i is words (left aligned). */
export interface CardTable {
  rowHead: string;
  head: string[];
  words: boolean[];
  rows: CardRow[];
  total: string[] | null;
  more: number;
  /** What one row is, for the words of the link. */
  line: 'day' | 'person' | 'office' | 'line';
}

/** A turned table of the page: the things are the columns and the numbers are the rows. */
function turnedTable(grid: Grid): CardTable {
  const total = grid.ends.find((e) => e.key === 'total');
  const extra = [...(total ? [{ name: total.label, cells: total.cells }] : [])];
  if (grid.diff) extra.push({ name: 'Διαφορά', cells: grid.diff });
  const head = [...grid.rows.map((r) => r.label), ...extra.map((e) => e.name)];
  return {
    rowHead: '',
    head,
    words: head.map(() => false),
    rows: grid.cols.map((c, i) => ({
      key: c.id,
      label: c.name,
      cells: [...grid.rows.map((r) => shown(r.cells[i])), ...extra.map((e) => shown(e.cells[i]))],
    })),
    total: null,
    more: 0,
    line: 'line',
  };
}

function plainTable(grid: Grid, def: TableDef): CardTable {
  const by = def.row.by;
  const total = grid.ends.find((e) => e.key === 'total');
  return {
    rowHead: grid.rowHead,
    head: grid.cols.map((c) => c.name),
    words: grid.cols.map((c) => c.words),
    rows: grid.rows.map((r) => ({
      key: r.key,
      label: r.label,
      ...(r.weekday && { weekday: r.weekday }),
      ...(r.group && { group: true }),
      cells: r.cells.map(shown),
    })),
    total: total ? total.cells.map(shown) : null,
    more: 0,
    line: by === 'day' || by === 'person' || by === 'office' ? by : 'line',
  };
}

/** The table of a card; a short table (6 rows or less) is whole. */
export function cardTable(grid: Grid, def: TableDef, wide: boolean): CardTable {
  const all = def.turned ? turnedTable(grid) : plainTable(grid, def);
  if (all.rows.length <= ROWS.half) return all;
  const rows = all.rows.slice(0, wide ? ROWS.wide : ROWS.half);
  return { ...all, rows, more: all.rows.length - rows.length };
}

/** «τις άλλες» of each line word, and the noun for one and for many. */
const MORE: Record<CardTable['line'], { one: string; many: string; noun: [string, string] }> = {
  day: { one: 'την άλλη μέρα', many: 'τις άλλες', noun: ['μέρα', 'μέρες'] },
  person: { one: 'τον άλλο στρατιώτη', many: 'τους άλλους', noun: ['στρατιώτης', 'στρατιώτες'] },
  office: { one: 'το άλλο γραφείο', many: 'τα άλλα', noun: ['γραφείο', 'γραφεία'] },
  line: { one: 'την άλλη γραμμή', many: 'τις άλλες', noun: ['γραμμή', 'γραμμές'] },
};

const counted = (n: number, [one, many]: [string, string]) => n + ' ' + (n === 1 ? one : many);

/**
 * The words of the link under a card: the lines left out («Δες και τις άλλες 10 μέρες»), or, when columns do not fit,
 * «Όλος ο πίνακας (…)» with the columns and, with them, the lines. At least one of `lines` and `cols` is above 0.
 */
export function moreWords(line: CardTable['line'], lines: number, cols = 0): string {
  const { one, many, noun } = MORE[line];
  if (!cols) return 'Δες και ' + (lines === 1 ? one : many + ' ' + lines + ' ' + noun[1]);
  const left = [lines ? counted(lines, noun) : '', counted(cols, ['στήλη', 'στήλες'])].filter(Boolean).join(' και ');
  return 'Όλος ο πίνακας (' + left + ' ακόμα)';
}
