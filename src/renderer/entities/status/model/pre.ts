// The checks of the early departure («προαναχώρηση») that the leave dialogs share.
//
// Purpose: `preHint` (the help line under the day), `preProblem` (why the early departure cannot be saved, or null)
//   and `preOfDraft` (the fields a dialog opens with, from a leave or a request).
// Does NOT: save anything; the commands check again (core/commands/times.ts checkPre).
// Owner layer: renderer/entities/status (pure).
// Why: Michael 28/11: at most 3 days before the official first day of the leave.
// Covering test: test/proanaxorisi-screen.test.ts.
import { daysBetween, dm, dow, type ISODate } from '../../../../shared/dates';
import type { Status } from '../../../../shared/domain';
import { preOf, timesTxt } from '../../../../shared/hours';

/** The help line under the day of the early departure. */
export const preHint = (date: string, first: ISODate): string =>
  date && date >= first
    ? 'Πρέπει να είναι πριν από ' + dow(first) + ' ' + dm(first)
    : date && daysBetween(date, first) - 1 > 3
      ? 'Ως 3 μέρες πριν από την άδεια'
      : 'Πριν από ' + dow(first) + ' ' + dm(first);

/** Why the early departure `date` cannot go with the official first day `first` (Greek, for the dialog), or null. */
export function preProblem(date: string, first: ISODate): string | null {
  if (!date || date >= first)
    return 'Η ημερομηνία προαναχώρησης πρέπει να είναι πριν από την πρώτη μέρα της άδειας (' + dm(first) + ').';
  if (daysBetween(date, first) - 1 > 3)
    return 'Η προαναχώρηση μπορεί να είναι ως 3 μέρες πριν από την πρώτη μέρα της άδειας.';
  return null;
}

/**
 * The fields a dialog opens with: with an early departure, «Από» is the official day, the early departure has its own
 * day and time and the departure time is empty.
 */
export function preOfDraft(x: { from?: ISODate; fromTime?: string; leaveFrom?: ISODate } | undefined): {
  pre: boolean;
  from: ISODate | undefined;
  fromTime: string;
  preDate: string;
  preTime: string;
} {
  const pre = !!x?.leaveFrom && x.leaveFrom > (x.from || '');
  return {
    pre,
    from: pre ? x?.leaveFrom : x?.from,
    fromTime: pre ? '' : x?.fromTime || '',
    preDate: pre ? x?.from || '' : '',
    preTime: pre ? x?.fromTime || '' : '',
  };
}

/** «προαναχώρηση Δευ 30/11 14:00» for a leave with an early departure, else ''. */
export function preText(st: Pick<Status, 'from' | 'fromTime' | 'leaveFrom'>): string {
  const pre = preOf(st);
  return pre ? 'προαναχώρηση ' + dow(pre.date) + ' ' + dm(pre.date) + (pre.time ? ' ' + pre.time : '') : '';
}
/** The times of a status as `timesTxt`; with an early departure without the departure time (it is the early one). */
export const leaveTimesTxt = (st: Status): string => timesTxt(preOf(st) ? { ...st, fromTime: undefined } : st);
