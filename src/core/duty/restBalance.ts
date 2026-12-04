// Unit mode with too few people: one duty with no rest day, to balance the two fixed groups (fairness audit 4/12, problem 3).
//
// Purpose: `secondAndBalance` (the 2nd duties of a unit, then `restBalance` on a day when someone got a 2nd duty), called by
//   autofill.ts `fillOne`.
// Does NOT: touch fixed people, «Ίδια άτομα» units, posts the user set by hand, or break any rule other than the rest days.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: with rest and very few people the soldiers stay in two fixed groups (odd and even days) and one group gets more
//   posts: the gap grows every month (main #563).
// Covering test: test/rest-balance.test.ts.
import { addDays, daysBetween, type ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import { type Person, shortName } from '../model/person';
import type { AppState } from '../model/state';
import { live } from '../people/kinds';
import { secondPass } from './autofillRepair';
import { guardUnavailable } from './dutyCheck';
import { availDays, type Fair } from './fairness';
import { isHol } from './holidays';
import { personMap } from './indexes';
import { lastResort, statusWarn } from './leaveHours';
import { isUnarmed, skBar, strictOnly } from './strictUnarmed';
import { duringSecondPass } from './twoPerDay';

type FairP = Fair & { pid: number };
type Mark = (id: number) => void;

/**
 * The 2nd duties of a unit (`secondPass`), then, only on a day when someone got one (the unit is short that day),
 * `restBalance`. Returns how many posts were filled and the warning of `restBalance`.
 * @see test/rest-balance.test.ts
 */
export function secondAndBalance(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  mine: Set<string>,
  posts: Post[],
  people: Person[],
  fair: Map<number, FairP>,
  idx: Map<number, Set<ISODate>>,
  fixed: Set<number>,
  strict: boolean,
  mark: Mark,
  unmark: Mark,
): { n: number; warn: string[] } {
  const n = duringSecondPass(() => secondPass(s, date, g, mine, posts, people, fair, idx, fixed, strict, mark));
  const rb = n ? restBalance(s, date, g, mine, posts, people, fair, idx, fixed, strict, mark, unmark) : null;
  return { n, warn: rb ? [rb] : [] };
}

/**
 * A free soldier with 3+ duties fewer (against each one's `share`) than the holder of a post of this fill takes that
 * post when ONLY the rest rule stops him: the rest is one day shorter for that duty, with a warning; the holder goes to
 * an empty post that fits all rules. Once a day; at most once in 14 days per soldier; only soldiers available all of the
 * last 28 days; never with «Ίδια άτομα» (a team takes many duties at once, so a gap of 3 is normal there); armed and
 * unarmed compared only with each other under «Αυστηρά Άοπλοι» / «Αυστηρά άοπλη»; on a holiday only if he has no more
 * holidays. Returns the warning, or null when nothing changed.
 * @decision Michael 4/12: «One duty with no rest day» for the units where problem 3 stays.
 * @see test/rest-balance.test.ts
 */
export function restBalance(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  mine: Set<string>,
  posts: Post[],
  people: Person[],
  fair: Map<number, FairP>,
  idx: Map<number, Set<ISODate>>,
  fixed: Set<number>,
  strict: boolean,
  mark: Mark,
  unmark: Mark,
): string | null {
  if (!(s.rules.restDays > 0) || posts.some((x) => x.stay)) return null;
  const dev = (id: number) => {
    const f = fair.get(id)!;
    return f.total - (f.share ?? f.total);
  };
  const today = new Set(Object.values(g));
  const hd = isHol(s.settings, date);
  const personById = personMap(s.people);
  // after a leave or a move fairness brings him back by itself: only the ones present all of the last 28 days
  const from = addDays(date, -28);
  const full = daysBetween(from, date) - 1;
  const steady = (id: number) => !((personById.get(id)?.inOn || '') > from) && availDays(s, id, from, date) === full;
  // two days in a row already in the last 14 days
  const recent = (id: number) =>
    Array.from({ length: 14 }, (_, i) => addDays(date, -i - 1)).some(
      (d) => !!idx.get(id)?.has(d) && !!idx.get(id)?.has(addDays(d, -1)),
    );
  const lessRest: AppState = { ...s, rules: { ...s.rules, restDays: s.rules.restDays - 1 } };
  const takers = people
    .filter((p) => !today.has(p.id) && !fixed.has(p.id) && fair.has(p.id) && steady(p.id) && !recent(p.id))
    .sort((a, b) => dev(a.id) - dev(b.id));
  const held = posts
    .filter((x) => mine.has(x.k) && g[x.k] && !x.stay && !fixed.has(g[x.k]) && fair.has(g[x.k]) && steady(g[x.k]))
    .sort((a, b) => dev(g[b.k]) - dev(g[a.k]));
  const fits = (st: AppState, pid: number, x: Post, day: Record<string, number>) =>
    !guardUnavailable({ ...st, guards: { ...st.guards, [date]: day } }, date, pid, x.k, idx) &&
    !lastResort(live(s), date, pid, x, s.settings.lists) &&
    !statusWarn(s, date, pid) &&
    !strictOnly(s, date, pid, x);
  for (const x of held) {
    const h = g[x.k];
    for (const p of takers) {
      if (dev(h) - dev(p.id) < 3) break;
      if (hd && fair.get(p.id)!.hol > fair.get(h)!.hol) continue;
      if ((x.kind === 'ly' && p.post) || (strict && skBar(x) && isUnarmed(s, date, p.id))) continue;
      // armed and unarmed do not have the same share there
      if ((strict || x.only) && isUnarmed(s, date, p.id) !== isUnarmed(s, date, h)) continue;
      const rest = { ...g };
      delete rest[x.k];
      const why = guardUnavailable({ ...s, guards: { ...s.guards, [date]: rest } }, date, p.id, x.k, idx);
      if (!why?.endsWith('(ανάπαυση)') || !fits(lessRest, p.id, x, rest)) continue;
      if (!Object.values(rest).includes(h)) unmark(h);
      g[x.k] = p.id;
      mark(p.id);
      placeFreed(s, date, g, mine, posts, people, h, strict, fits, mark);
      return (
        shortName(personById.get(p.id)!) +
        ' (' +
        x.label +
        '): χωρίς ανάπαυση (' +
        why.replace(' (ανάπαυση)', '').replace('Υπηρεσία', 'υπηρεσία και') +
        '), γιατί είχε ' +
        Math.floor(dev(h) - dev(p.id)) +
        ' λιγότερες υπηρεσίες από ' +
        shortName(personById.get(h)!) +
        ' (λίγα άτομα)'
      );
    }
  }
  return null;
}

// The holder left free goes to an empty post that fits all rules (else a post stays empty while a free person fits).
function placeFreed(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  mine: Set<string>,
  posts: Post[],
  people: Person[],
  h: number,
  strict: boolean,
  fits: (st: AppState, pid: number, x: Post, day: Record<string, number>) => boolean,
  mark: Mark,
): void {
  const hp = people.find((q) => q.id === h);
  if (!hp) return;
  const y = posts.find(
    (p) =>
      !g[p.k] &&
      !(p.kind === 'ly' && hp.post) &&
      !(strict && skBar(p) && isUnarmed(s, date, h)) &&
      !Object.values(g).includes(h) &&
      fits(s, h, p, { ...g }),
  );
  if (!y) return;
  g[y.k] = h;
  mine.add(y.k);
  mark(h);
}
