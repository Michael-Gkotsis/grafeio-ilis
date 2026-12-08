// «Ως το τέλος της περιόδου» of «Ίδια άτομα»: the words of the question before it runs and of the toast after it (P-196).
// Purpose: `stayPutLines` (who goes out on which days, the days that stay and why), `stayPutNeedsAsk` (does anybody go
//   out), `stayEndText` (the days really changed, for the toast).
// Does NOT: compute the plan (core/duty/stayPut.ts) or draw anything.
// Owner layer: renderer/features/stay-put. Why: pure view logic in model/, testable without a render; shared by the
//   Θέσεις (pages/guard) and the «Ημερολόγιο μήνα» (pages/people).
// Covering test: test/stay-put-view.test.ts.
import { dm, type ISODate } from '../../../../core/lib/dates';
import type { Post } from '../../../../core/model/duty';
import { shortName } from '../../../../core/model/person';
import type { AppState } from '../../../../core/model/state';
import { personMap } from '../../../../core/duty/indexes';
import { daysTxt, putGroups, stayPut } from '../../../../core/duty/stayPut';

/** The text of the question: a title, the groups «22, 23, 24/01 αντί για ΝΙΚΑΣ Α.», the days that stay, the count. */
export interface StayPutLines {
  title: string;
  /** One per man who goes out (or «στην κενή θέση»). */
  groups: { days: string; who: string }[];
  /** One per day that stays: «28/01: μένει ΤΖΑΝΗΣ Α. (άδεια…)». */
  stays: string[];
  /** The days that change, `from` included when it changes. */
  n: number;
}

/** True when at least one day of the plan takes the seat from another man (then the user is asked first). */
export function stayPutNeedsAsk(s: AppState, x: Post, from: ISODate, pid: number): boolean {
  return stayPut(s, x, from, pid).put.some((d) => d.was != null);
}

/**
 * The lines of the question for `pid` taking seat `x` from `from` to the end of its period.
 * @param from the day the user chose (it changes too when another man holds it)
 */
export function stayPutLines(s: AppState, x: Post, from: ISODate, pid: number): StayPutLines {
  const pm = personMap(s.people);
  const name = (id: number | null) => (id && pm.get(id) ? shortName(pm.get(id)!) : '');
  const plan = stayPut(s, x, from, pid);
  const first = s.guards[from]?.[x.k] ?? null;
  const day1 = first !== pid ? [{ date: from, was: first }] : [];
  const put = [...day1, ...plan.put];
  const days = put
    .map((d) => d.date)
    .concat(plan.skip.map((d) => d.date))
    .sort();
  const last = days.length ? days[days.length - 1] : from;
  return {
    title: name(pid) + ' στην ' + x.label + ', ' + dm(from) + (last > from ? '–' + dm(last) : ''),
    groups: putGroups(put).map((g) => ({
      days: daysTxt(g.dates),
      who: g.was ? 'αντί για ' + name(g.was) : 'στην κενή θέση',
    })),
    stays: plan.skip.map(
      (d) => dm(d.date) + ': ' + (d.was ? 'μένει ' + name(d.was) + ' ' : 'μένει κενή ') + '(' + d.why + ')',
    ),
    n: put.length,
  };
}

/**
 * The end of the toast after «Ως το τέλος της περιόδου»: « · ως το τέλος της περιόδου: 22, 23, 24/01» (the days really changed), and the days that
 * stayed. '' when the duty has no period.
 */
export function stayEndText(s: AppState, x: Post, from: ISODate, pid: number): string {
  const plan = stayPut(s, x, from, pid);
  if (!x.stay || (!plan.put.length && !plan.skip.length)) return '';
  const done = plan.put.length ? ' · ως το τέλος της περιόδου: ' + daysTxt(plan.put.map((d) => d.date)) : '';
  const left = plan.skip.length ? ' · δεν άλλαξαν ' + daysTxt(plan.skip.map((d) => d.date)) : '';
  return done + left;
}
