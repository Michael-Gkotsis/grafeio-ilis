// What a leave request does to the duties, and how many days of that leave the man already has (PR 2.6).
// Purpose: `seatLosses` (the seats the approval would empty, from the same plan the approval dialog uses), `dutyNote`
//   («Έχει υπηρεσία 24/12 Θ1α»), `takenNote` («Κανονική φέτος: 5 μέρες, με αυτή 9») and `stillEmpty` (which of the
//   seats are empty now, for «Βρες αντικαταστάτη»).
// Does NOT: approve anything (the command `approveMany` / `decideRequest` does) or open the seat picker (the card does).
// Owner layer: renderer/widgets/requests. Why: P-106 (b, c), P-255 (c): the sergeant had to remember 5 seats on 5 days.
//   There is no leave allowance for soldiers in the data, so the note counts the days taken, never «left».
// Covering test: test/pr26-requests-many.test.ts.
import { dm, daysBetween } from '../../../../shared/dates';
import type { AppState, PersonRequest } from '../../../../shared/domain';
import { postTxt } from '../../../../shared/domain';
import { approvalPlan, planNeedsOk, type StatusPlan } from '../../../../shared/rules';
import { shortName } from '../../../../core/model/person';
import { allPosts } from '../../../../core/duty/posts';

/** One seat a leave would empty: the man, the day, the seat key and its label («Θ1α»). */
export interface SeatLoss {
  pid: number;
  date: string;
  k: string;
  label: string;
}

/**
 * The seats the approval of `r` would empty, first day first. Empty for a request without a leave, a leave that
 * exists already, or one with no duty on its days. Days before `today` are not here (the plan keeps them apart).
 * @param today - ISODate
 */
export function seatLosses(s: AppState, r: PersonRequest, today: string): SeatLoss[] {
  const plan = approvalPlan(s, r, today);
  if (!plan) return [];
  const posts = allPosts(s.settings);
  return plan.conflicts
    .flatMap((c) => {
      const post = posts.find((x) => x.k === c.k);
      return post ? [{ pid: c.pid, date: c.date, k: c.k, label: postTxt(post) }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.k.localeCompare(b.k));
}

/** «Έχει υπηρεσία 24/12 Θ1α»; with more than three seats «… και N ακόμα». '' = nothing to say. */
export function dutyNote(losses: SeatLoss[]): string {
  if (!losses.length) return '';
  const shown = losses.slice(0, 3).map((x) => dm(x.date) + ' ' + x.label);
  const more = losses.length - shown.length;
  return (
    (losses.length === 1 ? 'Έχει υπηρεσία ' : 'Έχει υπηρεσίες ') +
    shown.join(', ') +
    (more ? ' και ' + more + ' ακόμα' : '')
  );
}

/** The seats of `losses` that have nobody now (the man left them, nobody took them yet). */
export const stillEmpty = (s: AppState, losses: SeatLoss[]): SeatLoss[] =>
  losses.filter((x) => !s.guards[x.date]?.[x.k]);

/**
 * How many days of the same kind of leave the man has in the year of this request, and with this one:
 * «Κανονική φέτος: 5 μέρες, με αυτή 9». '' for a request without a leave. The days of the request itself are not
 * counted twice when it is approved already.
 */
export function takenNote(s: AppState, r: PersonRequest): string {
  const lv = r.leave;
  if (!lv) return '';
  const year = lv.from.slice(0, 4);
  const kind = lv.type === 'HON' ? 'Τιμητική' : lv.kind || 'Κανονική';
  const days = (from: string, to: string) => {
    const a = from < year + '-01-01' ? year + '-01-01' : from;
    const b = to > year + '-12-31' ? year + '-12-31' : to;
    return a > b ? 0 : daysBetween(a, b);
  };
  const taken = s.statuses
    .filter(
      (x) =>
        x.pid === r.pid &&
        x.id !== r.sid &&
        (lv.type === 'HON' ? x.type === 'HON' : x.type === 'LEAVE' && (x.kind || 'Κανονική') === kind),
    )
    .reduce((n, x) => n + days(x.from, x.to), 0);
  const now = days(lv.from, lv.to);
  return kind + ' ' + year + ': ' + taken + (taken === 1 ? ' μέρα' : ' μέρες') + ', με αυτή ' + (taken + now);
}

/**
 * The requests of `rs` that the command `approveMany` really approved. The command names those it left out after
 * «Δεν έγιναν: » (short names, as `shortName`); with no such part all were approved.
 * @param text - the text the command returned
 * @see test/pr26-requests-many.test.ts
 */
export function approvedOf(s: AppState, rs: PersonRequest[], text: string): PersonRequest[] {
  const at = text.indexOf('Δεν έγιναν: ');
  if (at < 0) return rs;
  const left = text.slice(at + 'Δεν έγιναν: '.length).split(', ');
  const used = new Set<number>();
  return rs.filter((r) => {
    const who = s.people.find((p) => p.id === r.pid);
    const name = who ? shortName(who) : r.id;
    const i = left.findIndex((n, j) => n === name && !used.has(j));
    if (i < 0) return true;
    used.add(i);
    return false;
  });
}

/**
 * Whether an approval asks first. With «Υπηρεσίες» closed the seats say nothing, so only an overlap asks.
 * @see test/closed-inside.test.ts
 */
export const asksFirst = (plan: StatusPlan, guard: boolean): boolean =>
  guard ? planNeedsOk(plan) : plan.overlaps.length > 0;
