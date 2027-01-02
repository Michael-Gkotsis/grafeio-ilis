// «Ίδια άτομα για X μέρες» of a duty (Michael 1/12, main #435): the period of a day and the team of a post.
//
// Purpose: `stayPos` (which day of its period a day is), `stayTeam` (who holds a post in this period), `stayLink`
//   (the rest rules do not stop the same person inside one period), `stayKeeps` and `stayAt` («Αλλαγή στις», main #526).
// Does NOT: fill a day (autofill.ts keeps the team) or change a duty by hand (command `assign` with `toEnd`).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: autofill.ts, dutyCheck.ts and the `assign` command all need the same period, so it has one home; low in the
//   layer (only posts.ts) so dutyCheck.ts can import it without a cycle.
// Covering test: test/stay-days.test.ts.
import { dayGuards } from './liveGuards';
import { addDays, daysBetween, type ISODate } from '../lib/dates';
import type { Post, StayDef } from '../model/duty';
import type { AppState } from '../model/state';
import { mins } from '../statuses/hours';
import { postBy } from './posts';

/** The period of `day`: its number `n` inside the period (1..days) and its first and last day. */
export interface StayPos {
  n: number;
  days: number;
  start: ISODate;
  end: ISODate;
}

/**
 * The period of `day` for a duty with «Ίδια άτομα».
 * @returns null when the duty has no «Ίδια άτομα» or the day is before its `from`
 * @see test/stay-days.test.ts
 */
export function stayPos(st: StayDef | undefined, day: ISODate): StayPos | null {
  if (!st || !(st.days >= 2) || !st.from || day < st.from) return null;
  const n = ((daysBetween(st.from, day) - 1) % st.days) + 1;
  const start = addDays(day, 1 - n);
  return { n, days: st.days, start, end: addDays(start, st.days - 1) };
}

/**
 * The team of a post in the period of `day`: whoever held the post on the first day of the period that had somebody
 * (not the one-day stand-in: he comes later).
 * @returns null on the 1st day of a period, for a post without «Ίδια άτομα», or when nobody held it yet
 */
export function stayTeam(s: AppState, x: Pick<Post, 'k' | 'stay'>, day: ISODate): number | null {
  const ps = stayPos(x.stay, day);
  if (!ps || ps.n === 1) return null;
  for (let i = 0; i < ps.n - 1; i++) {
    const p = s.guards[addDays(ps.start, i)]?.[x.k];
    if (p) return p;
  }
  return null;
}

// The same duty for the period: Λ/Υ and Δ/Υ with the same period are one team, as when they were one service.
const samePeriodDuty = (a: Post, b: Post | undefined): boolean =>
  !!b &&
  (b.block === a.block ||
    (a.kind === 'ly' && b.kind === 'ly' && a.stay?.days === b.stay?.days && a.stay?.from === b.stay?.from));

/**
 * The rest rule (and the same number, holiday after holiday) does not stop the same person inside one period: the
 * duty wants him every day. True when `d` (a day near `date` where `pid` has a duty) is in the same period and he was
 * in a post of the same duty.
 */
export function stayLink(s: AppState, k: string | null | undefined, date: ISODate, d: ISODate, pid: number): boolean {
  const post = k ? postBy(s, k) : undefined;
  if (!post?.stay) return false;
  const a = stayPos(post.stay, date);
  const b = stayPos(post.stay, d);
  if (!a || !b || a.start !== b.start) return false;
  const g = dayGuards(s, d);
  if (!g) return false;
  for (const kk in g) if (g[kk] === pid && samePeriodDuty(post, postBy(s, kk))) return true;
  return false;
}

/**
 * «Αλλαγή στις» of the period of `date` (Michael 3/12, main #526): the change hour in minutes and the day inside the
 * period.
 * @returns null when the duty has no change hour, or the day is before its `from`
 */
export function stayAt(post: { stay?: StayDef }, date: ISODate): { at: number; n: number; days: number } | null {
  const a = post.stay?.at;
  if (!a || !/^\d{2}:\d{2}$/.test(a)) return null;
  const ps = stayPos(post.stay, date);
  return ps ? { at: mins(a), n: ps.n, days: ps.days } : null;
}

/**
 * `pid` is the team of the «Ίδια άτομα» period on seat `k` on `date` (from the 2nd day of the period).
 * @decision Michael 1/12 (main #437): the team keeps the seat on a holiday inside the period too; fairness chose it
 *   on the 1st day, so the «no two holidays in a row» rule does not apply to it.
 * @see test/senaria-2026-12-01.test.ts
 */
export function stayKeeps(s: AppState, k: string | null | undefined, date: ISODate, pid: number): boolean {
  const post = k ? postBy(s, k) : undefined;
  return !!post?.stay && stayTeam(s, post, date) === pid;
}

/**
 * The «Ίδια άτομα» post that `pid` holds on `date` (other than `k`) and that goes on the next day; null = none.
 * A person in such a team takes a 2nd duty only when nobody else fits (else he has no rest before the 2nd day).
 * @decision Michael 4/12 (fairness audit, problem 2, main #549).
 * @see test/stay-second-duty.test.ts
 */
export function stayOnward(s: AppState, date: ISODate, g: Record<string, number>, pid: number, k: string): Post | null {
  for (const kk in g) {
    if (kk === k || g[kk] !== pid) continue;
    const p = postBy(s, kk);
    const ps = p?.stay ? stayPos(p.stay, date) : null;
    if (p && ps && ps.n < ps.days) return p;
  }
  return null;
}
