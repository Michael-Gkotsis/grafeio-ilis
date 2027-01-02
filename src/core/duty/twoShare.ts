// Unit mode, 2 duties on one day: give the double day to whoever has the fewest duties (fairness audit 4/12, problem 3).
//
// Purpose: `swapTwo`, called by autofillRepair.ts `secondPass` right after it gives a 2nd duty.
// Does NOT: pick the 2nd duty (secondPass does), touch fixed people, «Ίδια άτομα» posts or posts the user set by hand.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: usually only one post fits the hours of the empty one (e.g. ΚΕΠΙΚ 07-15 with ΠΥΛΗ 1ος 14-02), so the 2nd duty
//   always went to whoever held that post: the same 1-2 soldiers (main fix 3).
// Covering test: test/two-duty-share.test.ts.
import { skipsPost } from '../model/blocks';
import { needWarn } from './needRule';
import type { ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { live } from '../people/kinds';
import { guardUnavailable } from './dutyCheck';
import type { Fair, fairCompare } from './fairness';
import { isHol } from './holidays';
import { lastResort, statusWarn } from './leaveHours';
import { postBy } from './posts';
import { isUnarmed, skBar, strictOnly } from './strictUnarmed';

type FairP = Fair & { pid: number };

/**
 * `pid` took the empty post `x` on top of his post b. If some y with fewer duties in total holds one post a today and
 * passes the rules for b + x, while `pid` passes for a, they swap (y takes b and x, `pid` takes a). Only posts of this
 * fill (`mine`), without fixed people, «Ίδια άτομα» or «only if nobody else».
 * @decision Michael 4/12: the double days go to the person with the fewest duties (fairness audit, problem 3).
 * @see test/two-duty-share.test.ts
 */
export function swapTwo(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  mine: Set<string>,
  x: Post,
  pid: number,
  people: Person[],
  fair: Map<number, FairP>,
  idx: Map<number, Set<ISODate>>,
  fixed: Set<number>,
  strict: boolean,
  cmp: ReturnType<typeof fairCompare>,
): void {
  const seats = (id: number) => Object.keys(g).filter((k) => g[k] === id);
  const mineB = seats(pid).filter((k) => k !== x.k);
  if (mineB.length !== 1) return;
  const b = mineB[0];
  const B = postBy(s, b);
  if (!B || B.stay || x.stay || !mine.has(b)) return;
  const free = (pp: number, k: string, gg: Record<string, number>) => {
    const P = postBy(s, k);
    if (!P || skipsPost(P, people.find((q) => q.id === pp))) return false;
    const w: AppState = { ...s, guards: { ...s.guards, [date]: gg } };
    return (
      !guardUnavailable(w, date, pp, k, idx) &&
      !lastResort(live(s), date, pp, P, s.settings.lists) &&
      !statusWarn(s, date, pp) &&
      !strictOnly(s, date, pp, P) &&
      !needWarn(s, date, pp, P) &&
      !(strict && skBar(P) && isUnarmed(s, date, pp))
    );
  };
  const me = fair.get(pid)!;
  // the total counts here (not the weekday order, which looks first at the last duty): same total, then the fairness order
  // weekend or holiday: y must not have more holidays than pid (else the holiday gap grows)
  const hd = isHol(s.settings, date);
  // the order: weighted where the weights count (`Fair.load`)
  const all = (f: FairP) => f.load ?? f.total;
  const hols = (f: FairP) => f.loadHol ?? f.hol;
  const ys = people
    .filter(
      (p) =>
        p.id !== pid &&
        !fixed.has(p.id) &&
        fair.has(p.id) &&
        all(fair.get(p.id)!) < all(me) &&
        (!hd || hols(fair.get(p.id)!) <= hols(me)),
    )
    .sort((p, q) => all(fair.get(p.id)!) - all(fair.get(q.id)!) || cmp(fair.get(p.id)!, fair.get(q.id)!));
  for (const y of ys) {
    const as = seats(y.id);
    if (as.length !== 1) continue;
    const a = as[0];
    const A = postBy(s, a);
    if (!A || A.stay || !mine.has(a) || a === b) continue;
    const g2: Record<string, number> = { ...g, [a]: pid, [b]: y.id, [x.k]: y.id };
    const without = (k: string) => {
      const h = { ...g2 };
      delete h[k];
      return h;
    };
    if (!free(pid, a, without(a)) || !free(y.id, b, without(b)) || !free(y.id, x.k, without(x.k))) continue;
    g[a] = pid;
    g[b] = y.id;
    g[x.k] = y.id;
    return;
  }
}
