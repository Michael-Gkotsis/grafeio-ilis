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
import { fmtNum } from '../../../shared/ui/charts';
import { hasData } from './view';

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
/** The small picture of a card: nothing to show, one big number, the top bars, or a line. */
export type Mini =
  | { kind: 'none' }
  | { kind: 'number'; text: string }
  | { kind: 'bars'; rows: MiniBar[] }
  | { kind: 'line'; points: string; last: string; end: { x: number; y: number } };

const LABEL_MAX = 14;
const short = (s: string): string => (s.length > LABEL_MAX ? s.slice(0, LABEL_MAX - 1) + '…' : s);
/** The right edge of a line: the end dot and its value take the rest of the width. */
const LINE_W = MINI_W - 52;
const PAD = 8;
/** The points of a polyline for `values` inside the small drawing; a flat line runs through the middle. */
export function linePoints(values: number[]): { points: string; end: { x: number; y: number } } {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const at = values.map((v, i) => ({
    x: Math.round((PAD + (i / Math.max(1, values.length - 1)) * (LINE_W - 2 * PAD)) * 10) / 10,
    y: hi === lo ? MINI_H / 2 : Math.round((MINI_H - PAD - ((v - lo) / (hi - lo)) * (MINI_H - 2 * PAD)) * 10) / 10,
  }));
  return { points: at.map((p) => p.x + ',' + p.y).join(' '), end: at[at.length - 1] };
}
const NONE: Mini = { kind: 'none' };
/**
 * The small picture of question `q` from its answer `r`: an error or an empty answer is `none` («—»); no group = one
 * number; one date group (not by weekday) = a line of the row totals; anything else = the top 4 rows by their total.
 */
export function miniOf(q: ReadyQuestion, r: Result): Mini {
  if (!r.ok || !hasData(r)) return NONE;
  const kind = chartAuto({ ...q.query, range: { from: '', to: '' } });
  if (kind === 'tiles') return { kind: 'number', text: fmtNum(r.total) };
  if (kind === 'line' && r.rows.length >= 2) {
    const l = linePoints(r.rowTotals);
    return { kind: 'line', points: l.points, end: l.end, last: fmtNum(r.rowTotals[r.rowTotals.length - 1]) };
  }
  // groups of days, weeks or months keep the order of time and show the LAST ones; any other group shows the biggest
  const by = q.query.by?.[0]?.by;
  const inTime = !!by && by !== 'weekday';
  const order = r.rows.map((_, i) => i);
  const top = inTime
    ? order.slice(-MINI_BARS)
    : order.sort((a, b) => r.rowTotals[b] - r.rowTotals[a]).slice(0, MINI_BARS);
  const max = Math.max(...top.map((i) => r.rowTotals[i]), 0);
  const rows = top.map((i) => ({
    key: r.rows[i].key,
    label: short(r.rows[i].label),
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
