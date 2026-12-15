// What the screen «Αναλύσεις» shows for a question and its table: the sentence, the title, which charts fit and why,
// the numbers for each chart, and the people behind a number.
//
// Purpose: pure functions: `sentenceText`, `titleOf`, `unitOf`, `shownKind`, `kindButtons` (the six buttons with the
//   reason a chart does not fit), `shape` / `barRows` / `monthValues` (a `Table` as the series a chart takes),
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
import { dimText, fieldOf, filterText, opLabel, rangeText } from './words';
import { numFieldOf } from './edit';
import { SOURCES } from '../../../../core/analytics/sources';

/** What is drawn: `ChartKind` without 'auto' (the app's own choice is `chartAuto`). */
export type Drawn = Exclude<ChartKind, 'auto'>;
/** The six buttons of «Γράφημα:». */
export type KindId = 'columns' | 'stacked' | 'line' | 'map' | 'table' | 'pie';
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

/** The sentence as plain text («Μέτρα Στρατιώτες ανά Βαθμός, από 01/12/2026 ως 15/12/2026, μόνο …»), for tests and tips. */
export function sentenceText(q: Query): string {
  const op = q.measure.kind === 'count' ? '' : ' (' + opLabel(q.measure.kind) + ')';
  const by = (q.by ?? []).map((d, i) => (i ? ' και ' : ' ') + 'ανά ' + dimText(q.source, d)).join('');
  const only = (q.filters ?? []).map((f) => filterText(q.source, f));
  return (
    'Μέτρα ' + sourceLabel(q) + op + by + ', ' + rangeText(q.range) + (only.length ? ', μόνο ' + only.join(', ') : '')
  );
}

/** The title of the chart and the name a new kept analysis starts with: «Στρατιώτες ανά Θάλαμος». */
export function titleOf(q: Query): string {
  const m = q.measure;
  const num = numFieldOf(m);
  const numLabel = num ? ' ' + (fieldOf(q.source, num)?.label ?? num) : '';
  const op = m.kind === 'count' ? '' : ' · ' + opLabel(m.kind) + numLabel;
  const by = (q.by ?? []).map((d, i) => (i ? ' και ' : ' ανά ') + dimText(q.source, d)).join('');
  return sourceLabel(q) + op + by;
}
/** The unit after a number in a tooltip. */
export function unitOf(q: Query): string {
  const k = q.measure.kind;
  if (k.startsWith('share')) return '%';
  if (k === 'count') return sourceLabel(q).toLowerCase();
  return k === 'distinct' ? 'άτομα' : '';
}

const SUMS = ['count', 'distinct', 'sum', 'shareRow', 'shareCol', 'shareTotal'];
const sameMonth = (q: Query): boolean => q.range.from.slice(0, 7) === q.range.to.slice(0, 7);
const dateDim = (q: Query, i: number): { day: boolean; cut: boolean } => {
  const d = q.by?.[i];
  const def = d ? fieldOf(q.source, d.field) : undefined;
  const by = d?.by ?? 'day';
  return { day: def?.type === 'date' && by === 'day', cut: def?.type === 'date' && by !== 'weekday' };
};
/** The Greek reason a drawn chart does not fit the question, or null when it does. */
export function noFit(q: Query, kind: Drawn): string | null {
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
    default:
      return null;
  }
}
/** The chart that is drawn: the one asked for when it fits, else the one `chartAuto` gives. */
export function shownKind(q: Query, chart: ChartKind): Drawn {
  const want = chart === 'auto' ? chartAuto(q) : chart;
  return noFit(q, want) ? chartAuto(q) : want;
}
const BUTTON_OF: Record<Drawn, KindId | null> = {
  bars: 'columns',
  columns: 'columns',
  stacked: 'stacked',
  line: 'line',
  map: 'map',
  table: 'table',
  tiles: null,
};
/** The chart a button asks for. */
export const kindOfButton = (id: Exclude<KindId, 'pie'>): Drawn => id;
/** The pie has no chart in the kit yet. */
const PIE_TIP = 'Πίτα: δεν είναι έτοιμη ακόμα';
const BUTTONS: { id: KindId; label: string; icon: string }[] = [
  { id: 'columns', label: 'Στήλες', icon: '▮▮' },
  { id: 'stacked', label: 'Σε σωρούς', icon: '▮' },
  { id: 'line', label: 'Γραμμές', icon: '╱' },
  { id: 'map', label: 'Χάρτης', icon: '▦' },
  { id: 'table', label: 'Πίνακας', icon: '☰' },
  { id: 'pie', label: 'Πίτα', icon: '◔' },
];
/** The row «Γράφημα:»: which button is on, which is suggested (`chartAuto`), and why a button is off. */
export function kindButtons(q: Query, chart: ChartKind): KindButton[] {
  const on = BUTTON_OF[shownKind(q, chart)];
  const suggested = BUTTON_OF[chartAuto(q)];
  return BUTTONS.map((b) => {
    const tip = b.id === 'pie' ? PIE_TIP : (noFit(q, kindOfButton(b.id)) ?? undefined);
    return { ...b, on: b.id === on, off: !!tip, tip, suggested: b.id === suggested };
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
/** A cell of the table: row `i`, column `j` (or `FOLDED`, `WHOLE_ROW`). */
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
  return [...new Set(cols.flatMap((j) => t.who[c.i]?.[j] ?? []))];
}
/** The words that say which cell: «Θάλαμος: 3 · Βαθμός: ΣΤΡ»; a date group says only the day; no group: «Σύνολο». */
export function cellTitle(q: Query, t: Table, c: Cell): string {
  const part = (dim: number, label: string | undefined): string => {
    const d = q.by?.[dim];
    const def = d ? fieldOf(q.source, d.field) : undefined;
    return d && def && def.type !== 'date' && label ? dimText(q.source, d) + ': ' + label : (label ?? '');
  };
  const row = part(0, t.rows[c.i]?.label);
  if (c.j === WHOLE_ROW || t.cols.length < 2) return row;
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
