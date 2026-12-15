// The gallery of ready questions: the chips, the cards, the line under a title, the small picture, and the queue.
//
// Purpose: pure functions. `galleryChips` / `cardsOf` (the groups and the cards of one), `cardLine` («Ράβδοι · αυτόν τον
//   μήνα»), `miniOf` (a `Result` as the SMALL picture of a card: one number, the top 4 bars or a line), `runQueue` (the
//   pictures are asked ONE AT A TIME, in the order of the cards, and the queue stops when `stopped()` says so).
// Does NOT: ask the worker (useGallery.ts), keep the pictures or draw (ui/).
// Owner layer: renderer/pages/analyses. Why: a picture costs a real query, and the Atom PC is 6–10× slower than a
//   development PC, so the order, the stop and the one-at-a-time rule must be testable without a render.
// Covering test: test/analyses-gallery.test.ts.
import { chartAuto } from '../../../../core/analytics/chartAuto';
import { QGROUPS, READY, type QGroupId, type QSpan, type ReadyQuestion } from '../../../../core/analytics/questions';
import type { ChartKind, Result } from '../../../../core/analytics/types';
import { fmtNum, lineDomain, linearMap, stepOf } from '../../../shared/ui/charts';
import { hasData, unitOf } from './view';
import { fieldOf } from './words';

/** The chip that is on: every question, or one group. */
export type GroupPick = 'all' | QGroupId;
/** One chip of the row: `label` is «Όλες (34)» or the group's word. */
export interface GalleryChip {
  id: GroupPick;
  label: string;
}
/** «Όλες (N)» and a chip for each group that has questions. */
export function galleryChips(ready: ReadyQuestion[] = READY): GalleryChip[] {
  return [
    { id: 'all', label: 'Όλες (' + ready.length + ')' },
    ...QGROUPS.filter((g) => ready.some((q) => q.group === g.id)).map((g) => ({ id: g.id, label: g.label })),
  ];
}
/** The cards of a chip, in the order of the catalogue. */
export const cardsOf = (pick: GroupPick, ready: ReadyQuestion[] = READY): ReadyQuestion[] =>
  pick === 'all' ? ready : ready.filter((q) => q.group === pick);
/** The word of a group. */
export const groupWord = (id: QGroupId): string => QGROUPS.find((g) => g.id === id)?.label ?? id;

const CHART_WORD: Record<ChartKind, string> = {
  auto: 'Αυτόματο',
  bars: 'Ράβδοι',
  columns: 'Στήλες',
  stacked: 'Σε σωρούς',
  line: 'Γραμμή',
  map: 'Χάρτης μήνα',
  tiles: 'Ένας αριθμός',
  table: 'Πίνακας',
};
const SPAN_WORD: Record<QSpan, string> = {
  today: 'σήμερα',
  week: 'τελευταίες 7 μέρες',
  month: 'αυτόν τον μήνα',
  quarter: 'τελευταίοι 3 μήνες',
  year: 'φέτος',
};
/** The line under a title: «Ράβδοι · αυτόν τον μήνα». */
export const cardLine = (q: ReadyQuestion): string => CHART_WORD[q.chart] + ' · ' + SPAN_WORD[q.span];

/** The most bars a small picture has. */
export const MINI_BARS = 4;
/** The size of the drawing of a small picture (its `viewBox`). */
export const MINI_W = 240;
export const MINI_H = 72;
/** One bar of a small picture: `pct` is its length, 0–100, against the biggest of the four. */
export interface MiniBar {
  /** The key of the row of the table (stable and unique). */
  key: string;
  label: string;
  value: string;
  pct: number;
}
/** One day of a small month map: `step` is 0–4 (the sequential steps of `MonthMap`), null = no row = a blank box. */
export interface MiniDay {
  day: number;
  step: number | null;
}
/**
 * The small picture of a card: nothing to show, one big number, the top bars, a line or a month map.
 * A line has `base` (the y of 0, the same domain as the big chart) and `note` («15/12: 154 · ▼ 8 από 01/12»).
 */
export type Mini =
  | { kind: 'none' }
  | { kind: 'number'; text: string }
  | { kind: 'bars'; rows: MiniBar[] }
  | { kind: 'line'; points: string; last: string; end: { x: number; y: number }; base: number; note: string }
  | { kind: 'map'; first: number; days: MiniDay[] };

const LABEL_MAX = 14;
const short = (s: string): string => (s.length > LABEL_MAX ? s.slice(0, LABEL_MAX - 1) + '…' : s);
/** The right edge of a line: the end dot and its value take the rest of the width. */
const LINE_W = MINI_W - 52;
const PAD = 8;
/** The bottom of the line's drawing (y of 0): the rest of the box holds the words under the line. */
export const LINE_BOTTOM = MINI_H - 24;
const r1 = (v: number): number => Math.round(v * 10) / 10;
/**
 * The points of a polyline for `values` inside the small drawing. The y domain is `lineDomain` (0 to the nice top, or
 * 0–100 for `unit` '%'): the SAME rule as the big `LineChart`, so a fall of 162 to 154 looks like the opened chart.
 * `base` is the y of 0.
 */
export function linePoints(
  values: number[],
  unit = '',
): { points: string; end: { x: number; y: number }; base: number } {
  const dom = lineDomain(values, unit);
  const y = linearMap(dom.min, dom.max, LINE_BOTTOM, PAD);
  const at = values.map((v, i) => ({
    x: r1(PAD + (i / Math.max(1, values.length - 1)) * (LINE_W - 2 * PAD)),
    y: r1(y(v)),
  }));
  return { points: at.map((p) => p.x + ',' + p.y).join(' '), end: at[at.length - 1], base: r1(y(0)) };
}
/** «15/12: 154 · ▼ 8 από 01/12»: the last value with its day, and the change from the first point. */
export function changeNote(dayLabels: string[], values: number[], unit = ''): string {
  // why: a card is 240 px wide; «15/12/2026» → «15/12» (the year is in the line above the picture)
  const labels = dayLabels.map((l) => l.replace(/^(\d{2}\/\d{2})\/\d{4}$/, '$1'));
  const n = values.length - 1;
  const d = values[n] - values[0];
  const move = d === 0 ? 'χωρίς αλλαγή' : (d > 0 ? '▲ ' : '▼ ') + fmtNum(Math.abs(d)) + unit + ' από ' + labels[0];
  return labels[n] + ': ' + fmtNum(values[n]) + unit + ' · ' + move;
}
/** A month map of the day rows (`YYYY-MM-DD` keys of one month), or null when the rows are not days. */
function mapOf(r: Extract<Result, { ok: true }>): Mini | null {
  const keys = r.rows.map((x) => x.key);
  if (!keys.length || !keys.every((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))) return null;
  const year = +keys[keys.length - 1].slice(0, 4);
  const month = +keys[keys.length - 1].slice(5, 7);
  const prefix = keys[keys.length - 1].slice(0, 8);
  const values: (number | null)[] = Array.from({ length: new Date(year, month, 0).getDate() }, () => null);
  for (const [i, k] of keys.entries()) if (k.startsWith(prefix)) values[+k.slice(8, 10) - 1] = r.rowTotals[i];
  const present = values.filter((v): v is number => v != null);
  const lo = Math.min(...present);
  const hi = Math.max(...present);
  const first = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  return {
    kind: 'map',
    first,
    days: values.map((v, i) => ({ day: i + 1, step: v == null ? null : stepOf(v, lo, hi) })),
  };
}
const NONE: Mini = { kind: 'none' };
/**
 * The small picture of question `q` from its answer `r`: an error or an empty answer is `none` («Χωρίς στοιχεία»); no
 * group = one number; a question that asks for `chart: 'map'` over days = a month map; one date group (not by weekday) =
 * a line of the row totals; anything else = the top 4 rows by their total.
 */
export function miniOf(q: ReadyQuestion, r: Result): Mini {
  if (!r.ok || !hasData(r)) return NONE;
  const kind = chartAuto({ ...q.query, range: { from: '', to: '' } });
  if (kind === 'tiles') return { kind: 'number', text: fmtNum(r.total) };
  if (q.chart === 'map') {
    const m = mapOf(r);
    if (m) return m;
  }
  if (kind === 'line' && r.rows.length >= 2) {
    const unit = unitOf({ ...q.query, range: { from: '', to: '' } }) === '%' ? '%' : '';
    const l = linePoints(r.rowTotals, unit);
    const labels = r.rows.map((x) => x.label);
    return {
      kind: 'line',
      points: l.points,
      end: l.end,
      base: l.base,
      last: fmtNum(r.rowTotals[r.rowTotals.length - 1]),
      note: changeNote(labels, r.rowTotals, unit),
    };
  }
  // groups of days, weeks or months keep the order of time and show the LAST ones; any other group shows the biggest
  const by = q.query.by?.[0]?.by;
  const inTime = !!by && by !== 'weekday';
  const order = r.rows.map((_, i) => i);
  const top = inTime
    ? order.slice(-MINI_BARS)
    : order.sort((a, b) => r.rowTotals[b] - r.rowTotals[a]).slice(0, MINI_BARS);
  const max = Math.max(...top.map((i) => r.rowTotals[i]), 0);
  // a yes / no group says WHICH question the answer is for: «Ένοπλος: Ναι»
  const dim = q.query.by?.[0];
  const def = dim ? fieldOf(q.query.source, dim.field) : undefined;
  const head = def?.type === 'bool' ? def.label + ': ' : '';
  const rows = top.map((i) => ({
    key: r.rows[i].key,
    label: short(head + r.rows[i].label),
    value: fmtNum(r.rowTotals[i]),
    pct: max > 0 ? Math.max(2, Math.round((r.rowTotals[i] / max) * 100)) : 0,
  }));
  return rows.length ? { kind: 'bars', rows } : NONE;
}

/** What the queue needs: who is done, how to make one, and when to stop. */
export interface QueueOps<T> {
  /** True when the picture is already kept: it is skipped. */
  done: (item: T) => boolean;
  run: (item: T) => Promise<void>;
  /** True after the gallery closed or the group changed: nothing more is asked. */
  stopped: () => boolean;
  /**
   * Waited before each item that is asked (`first` = the first one). An answer that is ready at once (the browser
   * mock, a kept state) would otherwise chain every question in one task, before the gallery is even painted.
   */
  pause?: (first: boolean) => Promise<void>;
}
/** Runs `run` for each item, in order, ONE at a time; stops before the next item when `stopped()`. */
export async function runQueue<T>(items: T[], ops: QueueOps<T>): Promise<void> {
  let first = true;
  for (const item of items) {
    if (ops.stopped() || ops.done(item)) {
      if (ops.stopped()) return;
      continue;
    }
    if (ops.pause) await ops.pause(first);
    first = false;
    if (ops.stopped()) return;
    await ops.run(item);
  }
}
/** Wait before the first picture: the gallery paints first (the same 250 ms the module preload waits). */
export const FIRST_PIC_MS = 250;

/** The key of a picture in the kept map: scope + question id (a picture of another office is another picture). */
export const picKey = (scope: string, q: ReadyQuestion): string => scope + '\u0000' + q.id;
