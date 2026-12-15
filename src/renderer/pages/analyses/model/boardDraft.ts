// The draft of the dialog «Άλλαξε τις κάρτες»: the cards in order, the moves on them and the command that saves them.
//
// Purpose: `DraftCard`, `draftOf` (from the kept list), `moveCard`, `setWide`, `dropCard`, `addKept`, `addReady`, `isIn` and
//   `boardCommand` (ONE `setBoard`). Every function gives a new list and never goes over `BOARD_MAX`.
// Does NOT: draw the dialog (ui/BoardDialog.tsx) or run the command (the caller does).
// Owner layer: renderer/pages/analyses. Why: the order and the width are pure moves on a list, so the keys work without a
//   mouse and a test needs no render. A ready question has the key `new:<id>`, the `key` of its `add` in the command.
// Covering test: test/analyses-board.test.ts.
import { BOARD_MAX } from '../../../../core/analytics/saved';
import { questionQuery, type ReadyQuestion } from '../../../../core/analytics/questions';
import type { Command } from '../../../../core/commands/types';
import type { ISODate } from '../../../../core/lib/dates';
import type { SavedAnalysis } from '../../../../core/analytics/types';
import { boardCards } from './board';

/** One card of the draft: a kept analysis (`id`), or a ready question that is kept when the draft is saved (`ready`). */
export interface DraftCard {
  id: string;
  name: string;
  wide: boolean;
  ready?: ReadyQuestion;
}
const readyKey = (q: ReadyQuestion): string => 'new:' + q.id;

/** The draft that starts the dialog: the cards now. */
export const draftOf = (kept: SavedAnalysis[]): DraftCard[] =>
  boardCards(kept).map((a) => ({ id: a.id, name: a.name, wide: !!a.wide }));
/** The card is already in the draft (a ready question counts by its key). */
export const isIn = (list: DraftCard[], id: string): boolean => list.some((c) => c.id === id);
/** The card at `i` moves by `by` places (−1 up, +1 down); at the edge nothing moves. */
export function moveCard(list: DraftCard[], i: number, by: -1 | 1): DraftCard[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
/** The card at `i` gets the width `wide`. */
export const setWide = (list: DraftCard[], i: number, wide: boolean): DraftCard[] =>
  list.map((c, k) => (k === i ? { ...c, wide } : c));
/** The card at `i` leaves the draft. */
export const dropCard = (list: DraftCard[], i: number): DraftCard[] => list.filter((_, k) => k !== i);
/** A kept analysis joins at the end (not twice, not over the maximum). */
export const addKept = (list: DraftCard[], a: SavedAnalysis): DraftCard[] =>
  list.length >= BOARD_MAX || isIn(list, a.id) ? list : [...list, { id: a.id, name: a.name, wide: !!a.wide }];
/** A ready question joins at the end; it becomes a kept analysis on save. */
export const addReady = (list: DraftCard[], q: ReadyQuestion): DraftCard[] =>
  list.length >= BOARD_MAX || isIn(list, readyKey(q))
    ? list
    : [...list, { id: readyKey(q), name: q.title, wide: false, ready: q }];
/** The key of a ready question in the draft. */
export const keyOfReady = readyKey;

/** The ONE command that saves the draft. */
export const boardCommand = (list: DraftCard[], today: ISODate): Extract<Command, { t: 'setBoard' }> => ({
  t: 'setBoard',
  cards: list.map((c) => ({ id: c.id, wide: c.wide })),
  add: list.flatMap((c) =>
    c.ready ? [{ key: c.id, name: c.name, query: questionQuery(c.ready, today), chart: c.ready.chart }] : [],
  ),
});
