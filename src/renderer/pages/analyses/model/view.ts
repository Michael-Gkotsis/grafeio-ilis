// What the screen «Αναλύσεις» shows for a question and its table: the sentence, the title, which charts fit and why,
// the numbers for each chart, and the people behind a number.
//
// Purpose: pure functions: `sentenceText`, `titleOf`, `unitOf`, `shownKind`, `kindButtons` (the buttons of «Γράφημα:» with the
//   reason a chart does not fit; L25.15: all the kinds of the mockup), `shape` / `barRows` / `monthValues` (a `Table` as the series a chart takes),
//   `cellOfPick` (a press on a mark -> the cell), `whoKeysOf`, `whoRows` (people from the `who` keys), `defaultName`.
// Does NOT: run the question (the worker does), draw (ui/), hold state (useAnalysis.ts) or change the question (edit.ts).
// Owner layer: renderer/pages/analyses. Why: every decision of the screen is testable without a render.
// Covering test: test/analyses-view.test.ts.
import { chartAuto } from '../../../../core/analytics/chartAuto';
import type { ChartKind, Query, Table } from '../../../../core/analytics/types';
import { fullName } from '../../../../core/model/person';
import { rankTxt } from '../../../../core/people/ranks';
import type { AppState } from '../../../../shared/domain';
import { MAX_SERIES, OTHER_KEY, type BarRow, type PickInfo, type Series } from '../../../shared/ui/charts';
import { byAsk, rangeAsk, whatAsk } from './askWords';
import { lookOff, noFitMore, SUMS } from './kindFit';
import { dimText, fieldOf, filterText } from './words';
import { SOURCES } from '../../../../core/analytics/sources';

/** What is drawn: `ChartKind` without 'auto' (the app's own choice is `chartAuto`). */
export type Drawn = Exclude<ChartKind, 'auto'>;
/** The buttons of «Γράφημα:» (`colour` and `small` are the two looks of the table). */
export type KindId =
  | 'columns'
  | 'stacked'
  | 'stacked100'
  | 'line'
  | 'small'
  | 'dist'
  | 'map'
  | 'colour'
  | 'table'
  | 'dots'
  | 'pie';
/** One button: `off` = it does not fit, and `tip` says why (the `data-tip` of the button). */
export interface KindButton {
  id: KindId;
  label: string;
  icon: string;
  on: boolean;
  off: boolean;
  tip?: string;
  suggested: boolean;
}

/** The series key of the one column of a question with no second group. */
export const ALL_KEY = '__all';
const sourceLabel = (q: Query): string => SOURCES[q.source].label;

/** The question as plain text («Πόσοι στρατιώτες, ανά «Θάλαμος», από 01/12 ως 15/12, μόνο …»), for the answer page and tips. */
export function sentenceText(q: Query): string {
  const only = (q.filters ?? []).map((f) => filterText(q.source, f));
  return [titleOf(q), rangeAsk(q.range), ...(only.length ? ['μόνο ' + only.join(', ')] : [])].join(', ');
}

/**
 * The title of the chart and the name a new kept analysis starts with, as a person asks it: «Πόσοι στρατιώτες, ανά
 * «Θάλαμος»» (Michael 15/12: no engine words such as «Μέτρα», «Άθροισμα» first).
 */
export function titleOf(q: Query): string {
  const by = byAsk(q);
  return whatAsk(q) + (by ? ', ' + by : '');
}
/** The unit after a number in a tooltip. */
export function unitOf(q: Query): string {
  const k = q.measure.kind;
  if (k.startsWith('share')) return '%';
  if (k === 'count') return sourceLabel(q).toLowerCase();
  return k === 'distinct' ? 'άτομα' : '';
}

const sameMonth = (q: Query): boolean => q.range.from.slice(0, 7) === q.range.to.slice(0, 7);
const dateDim = (q: Query, i: number): { day: boolean; cut: boolean } => {
  const d = q.by?.[i];
  const def = d ? fieldOf(q.source, d.field) : undefined;
  const by = d?.by ?? 'day';
  return { day: def?.type === 'date' && by === 'day', cut: def?.type === 'date' && by !== 'weekday' };
};
/** The Greek reason a drawn chart does not fit the question (and its answer `t`, when it is known: a pie counts its parts), or null when it does. */
export function noFit(q: Query, kind: Drawn, t?: Table): string | null {
  const n = (q.by ?? []).length;
  switch (kind) {
    case 'tiles':
      return n === 0 ? null : 'Ένας αριθμός: μόνο χωρίς ομάδα';
    case 'bars':
    case 'columns':
      return n >= 1 ? null : 'Στήλες: διάλεξε μια ομάδα (ανά …)';
    case 'stacked':
      if (n < 2) return 'Σε σωρούς: χρειάζεται δεύτερη ομάδα';
      return SUMS.includes(q.measure.kind) ? null : 'Σε σωρούς: μόνο για πλήθος, διαφορετικά άτομα ή άθροισμα';
    case 'line':
      return n >= 1 && dateDim(q, 0).cut ? null : 'Γραμμές: ανά μέρα, εβδομάδα ή μήνα';
    case 'map':
      return n === 1 && dateDim(q, 0).day && sameMonth(q) ? null : 'Χάρτης: μια ομάδα ανά μέρα, μέσα σε έναν μήνα';
    case 'stacked100':
    case 'dist':
    case 'dots':
    case 'pie':
      return noFitMore(q, kind, t);
    default:
      return null;
  }
}
/** The chart that is drawn: the one asked for when it fits, else the one `chartAuto` gives. */
export function shownKind(q: Query, chart: ChartKind, t?: Table): Drawn {
  const want = chart === 'auto' ? chartAuto(q) : chart;
  return noFit(q, want, t) ? chartAuto(q) : want;
}
const BUTTON_OF: Record<Drawn, KindId | null> = {
  bars: 'columns',
  columns: 'columns',
  stacked: 'stacked',
  stacked100: 'stacked100',
  line: 'line',
  map: 'map',
  table: 'table',
  dist: 'dist',
  dots: 'dots',
  pie: 'pie',
  tiles: null,
};
/** The chart a button asks for (the colour table and the small charts are looks of the table). */
export const kindOfButton = (id: KindId): Drawn => (id === 'colour' || id === 'small' ? 'table' : id);
// the order of the mockup (s3): the columns, the stacks, the lines, the small ones, the people, the map, the table, the dots, the pie
const BUTTONS: { id: KindId; label: string; icon: string }[] = [
  { id: 'columns', label: 'Στήλες', icon: '▮▮' },
  { id: 'stacked', label: 'Σε σωρούς', icon: '▮' },
  { id: 'stacked100', label: '100% σε σωρό', icon: '▯' },
  { id: 'line', label: 'Γραμμές', icon: '╱' },
  { id: 'small', label: 'Μικρά γραφήματα', icon: '⋯' },
  { id: 'dist', label: 'Κατανομή', icon: '▂▅▇' },
  { id: 'map', label: 'Χάρτης', icon: '▦' },
  { id: 'table', label: 'Πίνακας', icon: '☰' },
  { id: 'colour', label: 'Πίνακας με χρώμα', icon: '▩' },
  { id: 'dots', label: 'Σημεία', icon: '●●' },
  { id: 'pie', label: 'Πίτα', icon: '◔' },
];
/** The look of the table the page keeps (`useMatrixLook`): `colour` null = not chosen yet (the table then shows it for two groups). */
export interface TableLook {
  colour: boolean | null;
  small: boolean;
}
const reasonOfButton = (q: Query, id: KindId, t?: Table): string | null =>
  id === 'colour' || id === 'small' ? lookOff(q, id, t) : noFit(q, kindOfButton(id), t);
/**
 * The row «Γράφημα:»: which button is on, which is suggested (`chartAuto`), and why a button is off.
 * @param t - the answer, when it is known (a pie and the dots count its parts)
 * @param look - the look of the table: without it the button «Πίνακας» is on for any table and «Πίνακας με χρώμα» never
 */
export function kindButtons(q: Query, chart: ChartKind, t?: Table, look?: TableLook): KindButton[] {
  const drawn = shownKind(q, chart, t);
  const on = BUTTON_OF[drawn];
  const suggested = BUTTON_OF[chartAuto(q)];
  const small = !!look?.small && !lookOff(q, 'small', t);
  // why: the colour starts on for two groups without the user asking, so only a press on «Πίνακας με χρώμα» (or the switch) counts here
  const colour = look?.colour === true;
  return BUTTONS.map((b) => {
    const tip = reasonOfButton(q, b.id, t) ?? undefined;
    const isTable = drawn === 'table';
    const isOn =
      b.id === 'small'
        ? isTable && small
        : b.id === 'colour'
          ? isTable && !small && colour
          : b.id === 'table'
            ? isTable && !small && !colour
            : b.id === on;
    return { ...b, on: isOn, off: !!tip, tip, suggested: b.id === suggested };
  });
}

/** The series of a table: one for each column (`cols`), one value for each row. */
export interface Shaped {
  categories: string[];
  series: Series[];
  keys: string[];
}
const seriesKey = (key: string): string => key || ALL_KEY;
/** A `Table` as the categories and series of a column or line chart. */
export function shape(t: Table): Shaped {
  const series = t.cols.map((c, j) => ({
    key: seriesKey(c.key),
    name: c.label,
    values: t.rows.map((_, i) => t.cells[i][j]),
  }));
  return { categories: t.rows.map((r) => r.label), series, keys: series.map((s) => s.key) };
}
/** The order of a ranked list: «Από τον μεγαλύτερο» (the default), «Από τον μικρότερο», «Αλφαβητικά». */
export type BarOrder = 'desc' | 'asc' | 'name';
const byName = new Intl.Collator('el');
/**
 * The rows of a ranked list: biggest first (or the order asked for), except a date group, which keeps its order of time;
 * `at[k]` = the row of the table.
 */
export function barRows(q: Query, t: Table, how: BarOrder = 'desc'): { rows: BarRow[]; at: number[] } {
  const order = t.rows.map((_, i) => i);
  const def = q.by?.[0] ? fieldOf(q.source, q.by[0].field) : undefined;
  if (def?.type !== 'date') {
    if (how === 'name') order.sort((a, b) => byName.compare(t.rows[a].label, t.rows[b].label));
    else order.sort((a, b) => (how === 'asc' ? t.cells[a][0] - t.cells[b][0] : t.cells[b][0] - t.cells[a][0]));
  }
  return {
    rows: order.map((i) => ({ key: t.rows[i].key || ALL_KEY, label: t.rows[i].label, value: t.cells[i][0] })),
    at: order,
  };
}
/** The days of the month of the range for a month map: `values[d - 1]` is the number of day `d`. */
export function monthValues(q: Query, t: Table): { year: number; month: number; values: (number | null)[] } {
  const year = +q.range.from.slice(0, 4);
  const month = +q.range.from.slice(5, 7);
  const values: (number | null)[] = Array.from({ length: new Date(year, month, 0).getDate() }, () => null);
  const prefix = q.range.from.slice(0, 8);
  for (const [i, r] of t.rows.entries()) {
    if (r.key.startsWith(prefix)) values[+r.key.slice(8, 10) - 1] = t.cells[i][0];
  }
  return { year, month, values };
}

/** `Cell.j` of the columns the chart folds into «Άλλα». */
export const FOLDED = -1;
/** `Cell.j` of the total of a row. */
export const WHOLE_ROW = -2;
/** `Cell.i` of the total of a column: the people of ALL the rows (the «Σύνολο» row of the table). */
export const ALL_ROWS = -3;
/** A cell of the table: row `i` (or `ALL_ROWS`), column `j` (or `FOLDED`, `WHOLE_ROW`). */
export interface Cell {
  i: number;
  j: number;
}
/** What a press on a mark of chart `kind` means, as a cell of the table; null when it is nothing (a day with no row). */
export function cellOfPick(q: Query, t: Table, kind: Drawn, info: PickInfo, at: number[] = []): Cell | null {
  if (kind === 'bars') return info.index in at ? { i: at[info.index], j: 0 } : null;
  if (kind === 'map') {
    const day = q.range.from.slice(0, 8) + String(info.index + 1).padStart(2, '0');
    const i = t.rows.findIndex((r) => r.key === day);
    return i < 0 ? null : { i, j: 0 };
  }
  if (info.index >= t.rows.length) return null;
  if (info.seriesKey === undefined) return { i: info.index, j: 0 };
  if (info.seriesKey === OTHER_KEY) return { i: info.index, j: FOLDED };
  const j = t.cols.findIndex((c) => seriesKey(c.key) === info.seriesKey);
  return j < 0 ? null : { i: info.index, j };
}
/** The people keys behind a cell (`p:<id>`, `c:<id>`), once each. */
export function whoKeysOf(t: Table, c: Cell): string[] {
  const every = t.cols.map((_, j) => j);
  const cols = c.j >= 0 ? [c.j] : c.j === FOLDED ? every.slice(MAX_SERIES) : every;
  const rows = c.i === ALL_ROWS ? t.rows.map((_, i) => i) : [c.i];
  return [...new Set(rows.flatMap((i) => cols.flatMap((j) => t.who[i]?.[j] ?? [])))];
}
/** The words that say which cell: «Θάλαμος: 3 · Βαθμός: ΣΤΡ»; a date group says only the day; no group: «Σύνολο». */
export function cellTitle(q: Query, t: Table, c: Cell): string {
  const part = (dim: number, label: string | undefined): string => {
    const d = q.by?.[dim];
    const def = d ? fieldOf(q.source, d.field) : undefined;
    return d && def && def.type !== 'date' && label ? dimText(q.source, d) + ': ' + label : (label ?? '');
  };
  const row = c.i === ALL_ROWS ? 'Σύνολο' : part(0, t.rows[c.i]?.label);
  if (c.j === WHOLE_ROW || t.cols.length < 2) return row;
  if (c.i === ALL_ROWS) return 'Σύνολο · ' + part(1, c.j === FOLDED ? 'Άλλα' : t.cols[c.j]?.label);
  return row + ' · ' + part(1, c.j === FOLDED ? 'Άλλα' : t.cols[c.j]?.label);
}
/** True when some row of the source stands behind some cell (a question over an empty range has none). */
export const hasData = (t: Table): boolean => t.ids.some((r) => r.some((c) => c.length > 0));

/** One person of the list «Ποιοι είναι». */
export interface WhoRow {
  key: string;
  rank: string;
  name: string;
}
const collator = new Intl.Collator('el');
/** The people of `keys` as rank and name, in name order; a key with no person (deleted for good) says so. */
export function whoRows(s: Pick<AppState, 'people' | 'gone' | 'cadreList'>, keys: string[]): WhoRow[] {
  const soldiers = new Map([...(s.gone ?? []), ...s.people].map((p) => [String(p.id), p]));
  const cadre = new Map((s.cadreList ?? []).map((c) => [String(c.id), c]));
  const rows = keys.map((key): WhoRow => {
    const id = key.slice(2);
    if (key.startsWith('c:')) {
      const c = cadre.get(id);
      return c
        ? { key, rank: rankTxt(c), name: c.last + ' ' + c.first }
        : { key, rank: '', name: '(άγνωστο στέλεχος)' };
    }
    const p = soldiers.get(id);
    return p ? { key, rank: rankTxt(p), name: fullName(p) } : { key, rank: '', name: '(άγνωστος)' };
  });
  return rows.sort((a, b) => collator.compare(a.name, b.name));
}
