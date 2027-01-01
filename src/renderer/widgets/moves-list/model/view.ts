// Filters, counts and words of the tab «Κινήσεις» of «Καταστάσεις».
// Purpose: `phaseCounts`, `inPhase`, `PHASES`, `emptyText`; the rows themselves are core/people/moveItems.ts.
// Does NOT: read the store, draw anything or write a command (ui/MovesTab.tsx does).
// Owner layer: renderer/widgets/moves-list.
// Why: the secondment and the own move reasons left «Ιατρικά» (PR 2.32, M-15) and need a home.
// Covering test: test/pr232-moves-tab.test.ts.
import { PAST_DAYS, type MovePhase } from '../../../../core/people/moveItems';

export * from '../../../../core/people/moveItems';

/** The filters in display order, with their labels. */
export const PHASES: { value: MovePhase; label: string }[] = [
  { value: 'now', label: 'Τώρα' },
  { value: 'next', label: 'Μελλοντικές' },
  { value: 'past', label: 'Έληξαν' },
];

/** The text of an empty filter. */
export const emptyText = (phase: MovePhase): string =>
  phase === 'now'
    ? 'Καμία κίνηση τώρα.'
    : phase === 'next'
      ? 'Καμία κίνηση που ξεκινά αργότερα.'
      : 'Τίποτα δεν έληξε τις τελευταίες ' + PAST_DAYS + ' μέρες.';
