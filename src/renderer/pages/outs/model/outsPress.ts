// Pure texts and rules of «Εξοδούχοι» that PR 2.21 added: the words of a ⚠, the banner count, the exit of a man whose duty is
// still running, and who a past day «Βγάλε όσους μπορούν» left out.
// Purpose: `buttonWarn`, `pressNotes`, `canLeft`, `endRemark`, `withEndNotes`, `leftOutText`.
// Does NOT: read the store, call `run` or draw anything (model/useOuts.ts, model/outsActions.ts and ui/ do).
// Owner layer: renderer/pages/outs. Why: P-067, P-099, P-126, P-259 b, P-155 a (Q6): a ⚠ with no words, a banner that did not
//   count again after a save, and a ΔΝ with a duty that was named only at the save.
// Covering test: test/pr221-outs-press.test.ts.
import { dm, type ISODate } from '../../../../shared/dates';
import { shortName, type Person } from '../../../../shared/domain';
import { hhmm } from '../../../../core/outs/strengthView';
import type { AwayMap, OutDraft, OutVal } from './view';

/** What decides the words of one row. */
export interface PressIn {
  /** The choice now (`undefined` = «Μένει»). */
  value: OutVal | undefined;
  /** Why the rules keep the person in (`null`: nothing). */
  reason: string | null | undefined;
  /** ΔΝ rights are set for somebody, and not for this person. */
  noDn: boolean;
  /** The duty of the next day of a person with «Διανυκτέρευση» («Θ3α 14:00»), else `null`. */
  nextDuty: string | null | undefined;
}

/**
 * The words of the ⚠ of one button of the row (tooltip and `aria-label`); `null` when the button has no warning.
 * @param button - the value of the button (`''` is «Μένει», which never warns)
 */
export function buttonWarn(button: OutVal | '', a: Pick<PressIn, 'reason' | 'noDn' | 'nextDuty'>): string | null {
  if (!button) return null;
  if (a.reason) return 'Δεν βγαίνει έξοδο (' + a.reason + '): θα ζητηθεί επιβεβαίωση';
  if ((button === 'DN' || button === 'DNSK') && a.noDn) return 'Δεν έχει δικαίωμα ΔΝ: θα ζητηθεί επιβεβαίωση';
  if (button === 'DN' && a.nextDuty)
    return 'Αύριο έχει υπηρεσία (' + a.nextDuty + '): θα γυρίσει νωρίτερα από την ώρα της ΔΝ';
  return null;
}

/** One note under the name of a row after a press: short text and the full words for the tooltip. */
export interface PressNote {
  text: string;
  tip: string;
}

/**
 * The notes a row shows once a choice is pressed (P-099, P-126 b, g): the warning is there at the press, not only in the
 * window of the save. The reason of the rules is already shown by the row itself, so it is not repeated here.
 */
export function pressNotes(a: PressIn): PressNote[] {
  const out: PressNote[] = [];
  if (a.value === 'DN' || a.value === 'DNSK') {
    if (a.noDn)
      out.push({ text: 'χωρίς δικαίωμα ΔΝ', tip: buttonWarn(a.value, { reason: null, noDn: true, nextDuty: null })! });
  }
  if (a.value === 'DN' && a.nextDuty)
    out.push({
      text: 'αύριο υπηρεσία ' + a.nextDuty,
      tip: buttonWarn('DN', { reason: null, noDn: false, nextDuty: a.nextDuty })!,
    });
  return out;
}

/** The filter of the banner: who can still go out (allowed, not away, no choice yet, and in the picked room). */
export function canLeft(
  people: Person[],
  reasons: Record<number, string | null>,
  aways: AwayMap,
  draft: OutDraft,
  room: number | null,
): Person[] {
  return people.filter((p) => !reasons[p.id] && !aways.has(p.id) && !draft[p.id] && (room == null || p.room === room));
}

/** The remark of a man whose duty ends at `end` (minutes of the day): his exit starts then (Q6, P-155 a). */
export const endRemark = (end: number): string => 'Βγαίνει ' + hhmm(end) + ' (τέλος υπηρεσίας)';

/** True for a remark made by {@link endRemark}; the user's own remarks are never touched. */
export const isEndRemark = (t: string | undefined): boolean => /^Βγαίνει \d\d:\d\d \(τέλος υπηρεσίας\)$/.test(t || '');

/** The notes with {@link endRemark} added for the `pids` whose duty ends after the exit start and who have no remark. */
export function withEndNotes(
  notes: Record<number, string>,
  pids: number[],
  ends: Map<number, number>,
): Record<number, string> {
  const add = pids.filter((pid) => ends.has(pid) && !notes[pid]);
  return add.length ? { ...notes, ...Object.fromEntries(add.map((pid) => [pid, endRemark(ends.get(pid)!)])) } : notes;
}

/**
 * P-259 b: the sentence after «Βγάλε όσους μπορούν» on a past day: who was left out because of a seat or a status of that
 * day, and why. Up to 5 names, then «και N ακόμα». Empty when nobody was left out.
 */
export function leftOutText(date: ISODate, left: { p: Person; why: string }[]): string {
  if (!left.length) return '';
  const names = left.slice(0, 5).map((x) => shortName(x.p) + ' (' + x.why + ')');
  const more = left.length > 5 ? ' και ' + (left.length - 5) + ' ακόμα' : '';
  return (
    'Δεν βγήκαν ' +
    left.length +
    ' που είχαν υπηρεσία ή κατάσταση στις ' +
    dm(date) +
    ': ' +
    names.join(', ') +
    more +
    '.'
  );
}
