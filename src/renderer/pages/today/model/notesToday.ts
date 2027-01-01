// The rows of the widget «Σημειώσεις»: the open notes in the order of the page «Σημειώσεις».
//
// Purpose: `notesToday` = reminders that have come (the latest ones first), then the future ones, then the rest
//   (starred, then newest), each with its reminder words and who it is about.
// Does NOT: change a note. A note about a closed side does not show (`openNotes`).
// Owner layer: renderer/pages/today (pure). Why: the order is `noteGroups`, so the widget and the page agree.
// Covering test: test/today-new-widgets.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { AppState } from '../../../../shared/domain';
import { personMap } from '../../../../shared/rules';
import { noteGroups, noteWho, remLabel } from '../../../../shared/notes';
import { openNotes } from '../../../shared/lib/openSide';

export interface TodayNoteRow {
  id: string;
  text: string;
  /** The reminder day and hour; '' when it has none. */
  rem: string;
  /** The reminder day has passed. */
  late: boolean;
  /** The names; '' for a general note. */
  who: string;
}

/** The open notes of the open sides, in the order of the page. */
export function notesToday(state: AppState, today: ISODate): TodayNoteRow[] {
  const open = openNotes(state.settings, state.notes || []).filter((n) => !n.done);
  const g = noteGroups(open, today);
  const pm = personMap(state.people);
  return [...g.due, ...g.soon, ...g.rest].map((n) => {
    const w = noteWho(state, n, pm);
    return {
      id: n.id,
      text: n.text,
      rem: n.rem ? [remLabel(n.rem, today).text, n.remAt].filter(Boolean).join(' · ') : '',
      late: !!n.rem && n.rem < today,
      who: w.kind === 'gen' ? '' : w.label,
    };
  });
}
