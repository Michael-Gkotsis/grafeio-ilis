// The «Σήμερα» task «⚠ 2 θέσεις σήμερα σπάνε κανόνα»: full seats of today that hold a person the rules forbid.
// Purpose: `brokenToday` (the title) and `brokenTask` (the task, with the link to «Θέσεις»).
// Does NOT: find the seats (core/duty/ruleBreaks.ts, counted in useToday.ts) or fill them (the button of «Θέσεις»).
// Owner layer: renderer/pages/today. Why: view.ts is at its size limit; sim findings P-160, P-167.
// Covering test: test/rule-breaks-ui.test.ts.
import type { ISODate } from '../../../../shared/dates';
import type { Nav } from '../../../shared/model';

/** «⚠ 2 θέσεις σήμερα σπάνε κανόνα» (1: «⚠ 1 θέση σήμερα σπάει κανόνα»). */
export const brokenToday = (k: number): string =>
  '⚠ ' + (k === 1 ? '1 θέση σήμερα σπάει κανόνα' : k + ' θέσεις σήμερα σπάνε κανόνα');

/** The line of a desk that does not own the duties (L3.6): the refill is masked there, so it only says who will see it. */
export const OTHER_DESK_SUB = 'Θα το δει το γραφείο υπηρεσιών';

/**
 * The task for `k` broken seats today: none when `k` is 0. Its button opens «Θέσεις» on today. On a desk that does not own the
 * duties (`ownsDuty` false, L3.6) the line has no button: «Ξαναγέμισε» of the seats would be refused there.
 */
export function brokenTask(k: number, today: ISODate, nav: Nav, ownsDuty = true) {
  if (k <= 0) return [];
  if (!ownsDuty) return [{ key: 'broken', title: brokenToday(k), sub: OTHER_DESK_SUB, urgent: true, btn: '', fn: () => {} }];
  return [
    {
      key: 'broken',
      title: brokenToday(k),
      sub: 'Η θέση έχει άτομο που οι κανόνες δεν επιτρέπουν πια · στις Θέσεις ξαναγεμίζουν με ένα κουμπί',
      urgent: true,
      btn: 'Άνοιξε τις Θέσεις',
      fn: () => nav.go('guard', { guardDate: today }),
    },
  ];
}
