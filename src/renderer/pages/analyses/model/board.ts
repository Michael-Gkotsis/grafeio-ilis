// The «Πίνακας ελέγχου»: the periods, the cards in order, the four key-number questions and their words.
//
// Purpose: `PERIODS` (the choice above the cards), `boardCards` (the pinned kept analyses by `pin`, at most `BOARD_MAX`),
//   `cardQuery` (the stored question with the days of the period), `tilePlan` (the four questions of the key numbers:
//   ONE ΗΚΑΙ question for each of Δύναμη, Διαθέσιμοι, Απόντες over the last 8 days, and the empty seats of tomorrow) and
//   `tileViews` (the words of the four tiles from their answers).
// Does NOT: ask the worker or draw (useBoard.ts, ui/Board*.tsx), or change the kept list (the command `setBoard`).
// Owner layer: renderer/pages/analyses. Why: the numbers are the same `daySeries` numbers as the ΗΚΑΙ (source `hkai`), and
//   the empty seats are the rows `filled = false` of the source `duties`, so the board never disagrees with those papers.
//   The period belongs to the cards only: the key numbers are always «today vs the week / yesterday».
// Covering test: test/analyses-board.test.ts.
import { addDays, type ISODate } from '../../../../core/lib/dates';
import { BOARD_MAX } from '../../../../core/analytics/saved';
import { spanRange, type QSpan } from '../../../../core/analytics/questions';
import type { Query, SavedAnalysis, Table } from '../../../../core/analytics/types';
import type { PartAnswer } from './useReady';

/** One choice of the period: `line` is the small line under a card's title. */
export interface Period {
  id: QSpan;
  label: string;
  line: string;
}
/** The period choice of the board; the first start is `DEFAULT_PERIOD`. */
export const PERIODS: Period[] = [
  { id: 'today', label: 'Σήμερα', line: 'σήμερα' },
  { id: 'week', label: 'Αυτή η εβδομάδα', line: 'τελευταίες 7 μέρες' },
  { id: 'month', label: 'Αυτός ο μήνας', line: 'αυτόν τον μήνα' },
  { id: 'quarter', label: 'Τελευταίοι 3 μήνες', line: 'τελευταίοι 3 μήνες' },
  { id: 'year', label: 'Φέτος', line: 'φέτος' },
];
export const DEFAULT_PERIOD: QSpan = 'month';
/** The small line of a period. */
export const periodLine = (span: QSpan): string => PERIODS.find((p) => p.id === span)?.line ?? '';

/** The cards: the kept analyses that have a `pin`, smaller first (a tie keeps the order of the list), at most `BOARD_MAX`. */
export const boardCards = (kept: SavedAnalysis[]): SavedAnalysis[] =>
  kept
    .flatMap((a, i) => (typeof a.pin === 'number' ? [{ a, i }] : []))
    .sort((x, y) => (x.a.pin as number) - (y.a.pin as number) || x.i - y.i)
    .slice(0, BOARD_MAX)
    .map((x) => x.a);
/** The stored question of a card with the days of the board's period (its own `range` is not used). */
export const cardQuery = (a: SavedAnalysis, span: QSpan, today: ISODate): Query => ({
  ...a.query,
  range: spanRange(span, today),
});

/** The id of each tile, in the order of the row. */
export type TileId = 'total' | 'avail' | 'apo' | 'empty';
/** A tile question with the question the press opens in the editor. */
export interface TileAsk {
  id: TileId;
  q: Query;
}
const hkai = (today: ISODate, field: string): Query => ({
  source: 'hkai',
  range: { from: addDays(today, -7), to: today },
  by: [{ field: 'day', by: 'day' }],
  measure: { kind: 'sum', field },
});
/** The four questions: 3 over the ΗΚΑΙ days (today and the 7 days before), 1 over the seats of tomorrow. */
export const tilePlan = (today: ISODate): TileAsk[] => [
  { id: 'total', q: hkai(today, 'total') },
  { id: 'avail', q: hkai(today, 'avail') },
  { id: 'apo', q: hkai(today, 'apo') },
  {
    id: 'empty',
    q: {
      source: 'duties',
      range: { from: addDays(today, 1), to: addDays(today, 1) },
      filters: [{ op: 'is', field: 'filled', value: false }],
      by: [{ field: 'service' }],
      measure: { kind: 'count' },
    },
  },
];

/** What a tile shows: the label, the number ('…' while it waits, '—' on an error), the line under it, and its tone. */
export interface TileView {
  id: TileId;
  label: string;
  value: string;
  sub: string;
  tone: 'ok' | 'warn' | 'bad' | 'none';
}
const MINUS = '−';
const signed = (n: number): string => (n > 0 ? '+' : n < 0 ? MINUS : '') + Math.abs(n);
/** The number of one day of a by-day table (a day with no row is 0). */
export const dayValue = (t: Table, day: ISODate): number => {
  const i = t.rows.findIndex((r) => r.key === day);
  return i < 0 ? 0 : t.rowTotals[i];
};
const change = (now: number, before: number, same: string, word: string): string =>
  now === before ? same : signed(now - before) + ' ' + word;
const TOP = 3;
/** «⚠ Φρουρά 2, Θαλαμοφύλακες 1» (the three services with most empty seats), or «✓ Όλες γεμάτες». */
export function emptyLine(t: Table): string {
  const by = t.rows
    .map((r, i) => ({ name: r.label, n: t.rowTotals[i] }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  return by.length
    ? '⚠ ' +
        by
          .slice(0, TOP)
          .map((x) => x.name + ' ' + x.n)
          .join(', ')
    : '✓ Όλες γεμάτες';
}
const answerOf = (answers: Record<string, PartAnswer | undefined>, id: TileId): PartAnswer =>
  answers['tile:' + id] ?? { state: 'wait' };

/** Red only when a seat of tomorrow is empty. */
const emptyTone = (answers: Record<string, PartAnswer | undefined>): TileView['tone'] => {
  const a = answerOf(answers, 'empty');
  return a.state === 'query' && a.table.total > 0 ? 'bad' : 'ok';
};
/** The four tiles from their answers (`answers['tile:total']`…). Words as the approved mockup B4. */
export function tileViews(answers: Record<string, PartAnswer | undefined>, today: ISODate): TileView[] {
  const week = addDays(today, -7);
  const yesterday = addDays(today, -1);
  const one = (
    id: TileId,
    label: string,
    make: (t: Table) => { value: number; sub: string },
    tone: TileView['tone'],
  ) => {
    const a = answerOf(answers, id);
    if (a.state === 'wait') return { id, label, value: '…', sub: '', tone: 'none' as const };
    if (a.state !== 'query')
      return { id, label, value: '—', sub: a.state === 'error' ? a.error : '', tone: 'none' as const };
    const r = make(a.table);
    return { id, label, value: String(r.value), sub: r.sub, tone };
  };
  const total = answerOf(answers, 'total');
  const totalNow = total.state === 'query' ? dayValue(total.table, today) : 0;
  return [
    one(
      'total',
      'Δύναμη',
      (t) => ({
        value: dayValue(t, today),
        sub: change(
          dayValue(t, today),
          dayValue(t, week),
          'ίδια με την περασμένη εβδομάδα',
          'από την περασμένη εβδομάδα',
        ),
      }),
      'none',
    ),
    one(
      'avail',
      'Διαθέσιμοι',
      (t) => ({
        value: dayValue(t, today),
        sub: (totalNow > 0 ? Math.round((dayValue(t, today) * 100) / totalNow) : 0) + '% της δύναμης',
      }),
      'ok',
    ),
    one(
      'apo',
      'Απόντες',
      (t) => ({
        value: dayValue(t, today),
        sub: change(dayValue(t, today), dayValue(t, yesterday), 'ίδιοι με χθες', 'από χθες'),
      }),
      'warn',
    ),
    one('empty', 'Κενές θέσεις αύριο', (t) => ({ value: t.total, sub: emptyLine(t) }), emptyTone(answers)),
  ];
}
