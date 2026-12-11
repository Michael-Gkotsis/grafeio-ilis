// The auto-fill and the limit of duties: who is over the limit, and the posts that only they can take.
//
// Purpose: `limitPlan` (who reached the limit on a day, and the counts for `withLimitGate`), `withoutOver` (the people the
//   fill may use), `fillOverLimit` (the posts left empty are filled with those over the limit, with a warning).
// Does NOT: judge a single person (dutyLimit.ts) or run the day's fill (autofill.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Michael 24/11: after the limit the others fill the days «μέχρι να έρθουν even»; if nobody else exists the
//   one least over the limit enters, with a warning. It is a separate file because the fill file is at its size limit.
// Covering test: test/duty-limit*.test.ts.
import { dm, type ISODate } from '../lib/dates';
import { dutyLimitOf, dutyCount, limitsOn, withoutLimit } from './dutyLimit';
import type { Fair } from './fairness';
import { isHol } from './holidays';
import { dutyPool, personMap } from './indexes';
import { candidates } from './rotation';
import { strictPick } from './strictUnarmed';
import type { Post } from '../model/duty';
import { type Person, shortName } from '../model/person';
import type { AppState } from '../model/state';

/** The people at the limit: pid → how many they have and the limit. */
export type OverMap = Map<number, { n: number; max: number }>;

/** No one is over the limit. */
export const NO_OVER: OverMap = new Map();

/**
 * Who reached the limit before `date` (`over`) and the counts of everyone who has a limit (`counts`, for
 * `withLimitGate`). Both are empty when no limit is set.
 */
export function limitPlan(s: AppState, date: ISODate): { over: OverMap; counts: Map<number, number> } {
  const over: OverMap = new Map();
  const counts = new Map<number, number>();
  if (!limitsOn(s)) return { over, counts };
  for (const p of dutyPool(s)) {
    const l = dutyLimitOf(s.rules, p);
    if (!l) continue;
    const n = dutyCount(s, date, p.id, l.per);
    counts.set(p.id, n);
    if (n >= l.max) over.set(p.id, { n, max: l.max });
  }
  return { over, counts };
}

/** The people without those who reached the limit. */
export const withoutOver = (people: Person[], over: OverMap) =>
  over.size ? people.filter((p) => !over.has(p.id)) : people;

/**
 * Posts nobody under the limit could take: those over the limit enter with the same rules (the limit does not apply
 * here), the one least over first; a tie goes by the fairness order. Returns how many entered and the warning.
 * On a weekend/holiday the posts still empty because all also did a holiday recently take one over the limit too
 * (fairness check 4/12: else they stayed empty with no warning); `hol` counts those, for the holiday warning.
 */
export function fillOverLimit(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  mine: Set<string>,
  posts: Post[],
  pool: Person[],
  over: OverMap,
  fair: Map<number, Fair & { pid: number }>,
  idx: Map<number, Set<ISODate>>,
  fixed: Set<number>,
  strict: boolean,
  mark: (id: number) => void,
): { n: number; hol: number; warn: string[] } {
  const cap = over.size ? pool.filter((p) => over.has(p.id)) : [];
  if (!cap.length || posts.every((x) => g[x.k])) return { n: 0, hol: 0, warn: [] };
  const put: number[] = [];
  const by = (p: Person) => over.get(p.id)!.n - over.get(p.id)!.max;
  const pass = (st: AppState) => {
    const memo = new Map<string, number[]>();
    for (const x of posts) {
      if (g[x.k]) continue;
      const w: AppState = { ...st, guards: { ...st.guards, [date]: { ...g } } };
      const list = candidates(w, date, x, cap, fair, idx, fixed, memo)
        .map((p, i) => ({ p, i }))
        .sort((a, b) => by(a.p) - by(b.p) || a.i - b.i)
        .map((c) => c.p);
      const c = strict ? strictPick(w, date, x, list, cap, idx, fixed, memo) : list[0];
      if (!c) continue;
      g[x.k] = c.id;
      mine.add(x.k);
      mark(c.id);
      put.push(c.id);
    }
  };
  let hol = 0;
  withoutLimit(() => {
    pass(s);
    if (s.rules.noConsecHol && isHol(s.settings, date) && posts.some((x) => !g[x.k])) {
      const n0 = put.length;
      pass({ ...s, rules: { ...s.rules, noConsecHol: false } });
      hol = put.length - n0;
    }
  });
  if (!put.length) return { n: 0, hol: 0, warn: [] };
  const pm = personMap(s.people);
  const who = put.map((pid) => shortName(pm.get(pid)!) + ' ' + (over.get(pid)!.n + 1) + ' από ' + over.get(pid)!.max);
  const text =
    (put.length === 1 ? 'μπήκε 1' : 'μπήκαν ' + put.length) + ' πάνω από το όριο υπηρεσιών (' + who.join(', ') + ')';
  return { n: put.length, hol, warn: [dm(date) + ': ' + text] };
}
