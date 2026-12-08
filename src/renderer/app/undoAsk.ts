// «Να αναιρεθεί;»: when the top bar button and Ctrl+Z ask before they take back an old action.
// Purpose: `undoQuestion` (the words, or `null` when the action is recent) and `UNDO_FRESH_MIN`.
// Does NOT: ask, undo or draw anything (useUndoAsk.tsx); the «Αναίρεση» of a toast has an id and never asks.
// Owner layer: renderer/app. Why: the sergeant pressed «Αναίρεση» by mistake and took back the exit list of the day, saved
//   two hours before (P-203, sim Report 3); there is no «Ξανά», so an old action needs a question.
// Covering test: test/undo-ask.test.ts.
import type { ISODate } from '../../shared/dates';
import { dm } from '../../shared/dates';
import type { AuditEntry } from '../../shared/domain';

/** An action this many minutes old (or less), of today, is undone with no question. */
export const UNDO_FRESH_MIN = 10;

/** The question as the dialog shows it. */
export interface UndoQuestion {
  title: string;
  text: string;
}

/**
 * The question to ask before the undo of `e`, or `null` when `e` is of today and at most `UNDO_FRESH_MIN` minutes old.
 * `nowMin` = minutes since midnight in app time; `e.at` is `HH:MM` of the same clock.
 * @decision Michael 7/12 (plan 5a): older than 10 minutes or of another day asks; «Ξανά δεν γίνεται.» (no redo).
 * @see test/undo-ask.test.ts
 */
export function undoQuestion(
  e: Pick<AuditEntry, 'text' | 'at' | 'day'>,
  today: ISODate,
  nowMin: number,
): UndoQuestion | null {
  const [h, m] = e.at.split(':').map(Number);
  const age = nowMin - (h * 60 + m);
  const sameDay = e.day === today;
  if (sameDay && age <= UNDO_FRESH_MIN) return null;
  const when = !sameDay
    ? dm(e.day)
    : age < 60
      ? 'πριν ' + age + (age === 1 ? ' λεπτό' : ' λεπτά')
      : 'πριν ' + Math.floor(age / 60) + (age < 120 ? ' ώρα' : ' ώρες');
  return { title: 'Να αναιρεθεί;', text: e.text + ', ' + e.at + ' (' + when + '). Ξανά δεν γίνεται.' };
}
