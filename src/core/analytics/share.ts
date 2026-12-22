// Sharing of kept analyses (L3.9): who sees an analysis, what a desk may change, what goes down to the offices below.
//
// Purpose: `deskOf`, `shownKept` (the list a screen shows), `canChange`, `shareChoices` (the modes the save dialog offers),
//   `downList` (what the unit puts in every answer), `stampShared` / `sharedOf` / `sameShared` (the entries that came from the
//   office above) and `analysisRefusal` (a command that touched an analysis of another desk, or one that came from above).
// Does NOT: run a question (the engine is not imported: commands use this file in the first chunk of the renderer), read the
//   org file, write files or change the state (handlers/analyses.ts, handlers/sharedAnalyses.ts).
// Owner layer: core/analytics (pure). The functions work on `Shared`, so the saved views of the table page use them too.
// Why: the office above already has a copy of every database below, so it sees their analyses in the copy; «Στα γραφεία από κάτω»
//   is the only new road: the unit writes the list in its answer (`.gila`) and the company keeps it read only (`from`).
// Covering test: test/levels-share-analyses.test.ts.
import { canon, fromAbove, type Shared } from '../org/analysesShared';
import { tooBig } from '../org/proposals';
import type { ShareMode } from './types';

export { FROM_ABOVE, NO_NEW_SHARED, sameShared, sharedOf, stampShared } from '../org/analysesShared';

/** The desk id of the main desk (the same as `MAIN_DESK` in core/org/desks.ts; not imported to keep this file small). */
const MAIN = 'main';
/** At most this many analyses go down. */
export const DOWN_MAX = 50;
/** The desk that made it: missing = the main desk. */
export const deskOf = (a: Shared): string => a.desk || MAIN;

/**
 * The list a screen shows. In the own office: the entries of this desk, the entries of other desks that are shared ('desks' or
 * 'down') and the ones that came from above. In a copy of another office (`own` false) every entry, read only.
 */
export const shownKept = <T extends Shared>(list: readonly T[], desk: string, own: boolean): T[] =>
  own ? list.filter((a) => a.from || deskOf(a) === desk || a.share === 'desks' || a.share === 'down') : [...list];

/** True when this desk may change the entry: it made it here and it did not come from above. */
export const canChange = (a: Shared, desk: string): boolean => !a.from && deskOf(a) === desk;

/** A choice of the save dialog. */
export interface ShareChoice {
  id: ShareMode;
  label: string;
}

/**
 * The modes the dialog offers. «Μόνο εγώ» is there only when it is not alone; «Και τα άλλα γραφεία μας» only with desks;
 * «Και τα γραφεία από κάτω» only with offices below (it reaches the other desks too). With neither: [] = no choice on the screen.
 */
export function shareChoices(hasDesks: boolean, hasChildren: boolean): ShareChoice[] {
  if (!hasDesks && !hasChildren) return [];
  return [
    { id: 'mine', label: 'Μόνο εγώ' },
    ...(hasDesks ? [{ id: 'desks' as const, label: 'Και τα άλλα γραφεία μας' }] : []),
    ...(hasChildren ? [{ id: 'down' as const, label: 'Και τα γραφεία από κάτω' }] : []),
  ];
}

/** The mode a choice list shows for an entry: an unknown or 'above' value is «Μόνο εγώ». */
export const shareOf = (a: Shared, choices: readonly ShareChoice[]): ShareMode =>
  choices.some((c) => c.id === a.share) ? (a.share as ShareMode) : 'mine';

/** What the unit writes in an answer: its own entries with share 'down', at most `DOWN_MAX`, none over the size of a proposal. */
export const downList = <T extends Shared>(list: readonly T[] | undefined): T[] =>
  (list ?? []).filter((a) => a.share === 'down' && !a.from && !tooBig(a)).slice(0, DOWN_MAX);

/**
 * The Greek refusal when `next` changed or removed an entry that this desk may not change (`canChange`), else ''. An entry of
 * another desk, and one that came from above, is the same object or an equal one. `names` = desk id → desk name.
 */
export function analysisRefusal(
  prev: readonly Shared[],
  next: readonly Shared[],
  desk: string,
  names: Readonly<Record<string, string>>,
  noun = 'ανάλυση',
): string {
  const now = new Map(next.map((a) => [a.id, a]));
  for (const a of prev) {
    if (canChange(a, desk)) continue;
    const b = now.get(a.id);
    if (b === a || (b && canon(b) === canon(a))) continue;
    return a.from ? fromAbove(noun) : 'Αυτή την ' + noun + ' την αλλάζει το ' + (names[deskOf(a)] || deskOf(a)) + '.';
  }
  return '';
}
