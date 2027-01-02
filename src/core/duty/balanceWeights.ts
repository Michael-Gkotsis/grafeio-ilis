// The heavy seats of a filled day go to the men with the least weight («Βαριές υπηρεσίες»).
//
// Purpose: `balanceWeights`, after the fill has chosen WHO serves the day: it only exchanges their seats.
// Does NOT: add or remove a man or a seat (the numbers of duties stay as the fill made them).
// Owner layer: core/duty (no fs, no Electron, no React).
// Why: the fill takes the seats one by one in the order of the form, so without this the man with the least weight gets
//   the first seat of the list, not the heavy one. Nothing runs when the weights do not count.
// Covering tests: test/duty-weight.test.ts, test/weight-exchange-hours.test.ts.
import type { ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import type { AppState } from '../model/state';
import { live } from '../people/kinds';
import { alreadyOn, guardUnavailable } from './dutyCheck';
import { weightsOf } from './dutyWeight';
import { lastResort, statusWarn } from './leaveHours';
import { needWarn } from './needRule';
import type { Fair } from './fairness';
import { isHol } from './holidays';
import { isUnarmed, skBar, strictOnly } from './strictUnarmed';
import { duringSecondPass } from './twoPerDay';

/**
 * Exchanges two seats of `mine` while the man on the heavier one has more weight than the man on the lighter one (on a
 * holiday the holiday weight first) and both may take the other seat. «Ίδια άτομα» seats stay.
 */
export function balanceWeights(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  mine: ReadonlySet<string>,
  posts: Post[],
  fair: Map<number, Fair>,
  idx: Map<number, Set<ISODate>>,
): void {
  const w = weightsOf(s);
  if (!w) return;
  const h = isHol(s.settings, date);
  const strict = !!s.rules.strictUnarmed;
  const seats = posts.filter((x) => !x.stay && mine.has(x.k) && g[x.k]).sort((a, b) => w.key(b.k) - w.key(a.k));
  const more = (a: number, b: number) => {
    const A = fair.get(a),
      B = fair.get(b);
    if (!A || !B) return false;
    return ((h && A.loadHol! - B.loadHol!) || A.load! - B.load!) > 0;
  };
  // A reason he has on his own seat too is about the day, not the seat (e.g. everybody had a holiday duty last week and
  // the fill took them all the same): it does not stop an exchange. The hours of a second duty are always strict: the
  // same words («Ήδη …») can stand for another overlap.
  const barred = (work: AppState, pid: number, x: Post, own: Post) =>
    duringSecondPass(() => {
      const why = guardUnavailable(work, date, pid, x.k, idx);
      if (!why) return false;
      return !!alreadyOn(work, date, pid, x.k) || why !== guardUnavailable(work, date, pid, own.k, idx);
    });
  const can = (work: AppState, pid: number, x: Post, own: Post) =>
    !barred(work, pid, x, own) &&
    !lastResort(live(s), date, pid, x, s.settings.lists) &&
    !statusWarn(s, date, pid) &&
    !strictOnly(s, date, pid, x) &&
    !needWarn(s, date, pid, x) &&
    !(strict && skBar(x) && isUnarmed(s, date, pid));
  // each exchange lowers the sum «weight of the seat x weight of the man», so this ends
  for (let changed = true; changed; ) {
    changed = false;
    // hot path: at most a few dozen seats
    for (let i = 0; i < seats.length; i++)
      for (let j = i + 1; j < seats.length; j++) {
        const a = seats[i],
          b = seats[j];
        const pa = g[a.k],
          pb = g[b.k];
        if (w.key(a.k) <= w.key(b.k) || !more(pa, pb)) continue;
        const gg = { ...g };
        delete gg[a.k];
        delete gg[b.k];
        const work: AppState = { ...s, guards: { ...s.guards, [date]: gg } };
        if (!can(work, pb, a, b) || !can(work, pa, b, a)) continue;
        g[a.k] = pb;
        g[b.k] = pa;
        changed = true;
      }
  }
}
