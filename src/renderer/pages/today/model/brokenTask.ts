// The «Σήμερα» task «⚠ 2 θέσεις σήμερα σπάνε κανόνα»: full seats of today that hold a person the rules forbid.
// Purpose: `brokenToday` (the title), `brokenSeats` (how many and where) and `brokenTask` (the task, with the link to
//   «Θέσεις»).
// Does NOT: judge a seat (core/duty/{ruleBreaks,leftSeats}.ts) or fill it (the button of «Θέσεις»).
// Owner layer: renderer/pages/today. Why: view.ts is at its size limit; sim findings P-160, P-167.
// Covering test: test/rule-breaks-ui.test.ts, test/left-seats-today.test.ts.
import { leftSeats, leftTitle } from '../../../../core/duty/leftSeats';
import { ruleBreaks } from '../../../../core/duty/ruleBreaks';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import type { Nav } from '../../../shared/model';

/** «⚠ 2 θέσεις σήμερα σπάνε κανόνα» (1: «⚠ 1 θέση σήμερα σπάει κανόνα»). */
export const brokenToday = (k: number): string =>
  '⚠ ' + (k === 1 ? '1 θέση σήμερα σπάει κανόνα' : k + ' θέσεις σήμερα σπάνε κανόνα');

/** The line of a desk that does not own the duties (L3.6): the refill is masked there, so it only says who will see it. */
export const OTHER_DESK_SUB = 'Θα το δει το γραφείο υπηρεσιών';

/** What the job counts: `k` seats, and `left` = the first day to open when one of them is a man who left. */
export interface BrokenSeats {
  k: number;
  left: ISODate | null;
}

/**
 * The broken seats of today, and the seats of LATER days whose holder is gone (he can hold seats of any filled day; the
 * duty rules are not run for them).
 * @param s the state, with the pools of the offices below laid over it when they are loaded
 */
export function brokenSeats(s: AppState, today: ISODate): BrokenSeats {
  const now = ruleBreaks(s, [today]);
  const later = leftSeats(
    s,
    Object.keys(s.guards)
      .filter((d) => d > today)
      .sort(),
  );
  const first = now.some((x) => x.left) ? today : (later[0]?.date ?? null);
  // with no seat of today, the job opens the first day that has one
  return { k: now.length + later.length, left: first && (now.length ? today : first) };
}

/**
 * The task for `k` broken seats: none when `k` is 0. Its button opens «Θέσεις» on today. On a desk that does not own the
 * duties (`ownsDuty` false, L3.6) the line has no button: «Ξαναγέμισε» of the seats would be refused there.
 */
export function brokenTask(k: number, today: ISODate, nav: Nav, ownsDuty = true, left: ISODate | null = null) {
  if (k <= 0) return [];
  const title = left ? '⚠ ' + leftTitle(k) : brokenToday(k);
  const job = { key: 'broken', kind: 'rules' as const, title, urgent: true };
  if (!ownsDuty) return [{ ...job, sub: OTHER_DESK_SUB, btn: '', fn: () => {} }];
  return [
    {
      ...job,
      sub: left
        ? 'Η θέση έχει άτομο που δεν μπορεί πια να την κρατήσει · στις Θέσεις ξαναγεμίζουν με ένα κουμπί'
        : 'Η θέση έχει άτομο που οι κανόνες δεν επιτρέπουν πια · στις Θέσεις ξαναγεμίζουν με ένα κουμπί',
      btn: 'Άνοιξε τις Θέσεις',
      fn: () => nav.go('guard', { guardDate: left ?? today }),
    },
  ];
}
