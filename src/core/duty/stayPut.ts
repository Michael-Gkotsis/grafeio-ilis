// «Ως το τέλος της περιόδου» of «Ίδια άτομα για X μέρες»: the plan of the days where a man takes the seat (P-196).
//
// Purpose: `stayPut` (for every day of the period after the chosen day: does he take the seat, or why not),
//   `daysTxt` (consecutive days in words: «22, 23, 24/01») and `putGroups` (who goes out on which days).
// Does NOT: write the result into the command text (commands/handlers/duties.ts), ask the user (renderer
//   features/stay-put) or judge the chosen day itself (the user chose it, with his own reason).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Michael 7/12 (plan sim-fixes-r3 2e): the man goes on EVERY day of the period, whoever was there;
//   only Michael changes a team, so the command, «Βάλ' τον για τις N μέρες» and the question before them share this
//   one plan. The days he cannot serve are named with the reason.
// Covering test: test/stay-put.test.ts.
import { addDays, dm, type ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import type { AppState } from '../model/state';
import { guardUnavailable } from './dutyCheck';
import { withoutLimit } from './dutyLimit';
import { stayPos } from './stay';

/** A day of the period where the man takes the seat; `was` = who held it (null = empty). */
export interface StayPutDay {
  date: ISODate;
  was: number | null;
}

/** A day where the seat stays as it is, and why («Άδεια…», «Ήδη ΠΥΛΗ…», a rest rule). */
export interface StaySkipDay extends StayPutDay {
  why: string;
}

/** The plan: the days that change, the days that do not (with the reason) and the state after the change. */
export interface StayPutPlan {
  put: StayPutDay[];
  skip: StaySkipDay[];
  next: AppState;
}

const setSeat = (s: AppState, date: ISODate, k: string, pid: number): AppState => ({
  ...s,
  guards: { ...s.guards, [date]: { ...(s.guards[date] || {}), [k]: pid } },
});

/**
 * `pid` takes seat `post.k` on `from` (the user's own choice, no check) and on every later day of the period of
 * `from`, whoever is there. A day he is already in the seat is not listed. A day is skipped when he cannot serve:
 * away, already on another seat, or a hard rule of `guardUnavailable` other than the limit of duties (a man the
 * user puts in a team may pass it, like the fill does for a team member). Days go in order, so the rest rule sees
 * the days just before as the same period (`stayLink`).
 * @returns empty plan (and the same state apart from `from`) when the duty has no «Ίδια άτομα» on `from`
 * @see test/stay-put.test.ts
 */
export function stayPut(s: AppState, post: Post, from: ISODate, pid: number): StayPutPlan {
  const ps = stayPos(post.stay, from);
  let next = s.guards[from]?.[post.k] === pid ? s : setSeat(s, from, post.k, pid);
  const put: StayPutDay[] = [];
  const skip: StaySkipDay[] = [];
  if (!ps) return { put, skip, next };
  for (let d = addDays(from, 1); d <= ps.end; d = addDays(d, 1)) {
    const was = next.guards[d]?.[post.k] ?? null;
    if (was === pid) continue;
    const why = withoutLimit(() => guardUnavailable(next, d, pid, post.k));
    if (why) {
      skip.push({ date: d, was, why });
      continue;
    }
    next = setSeat(next, d, post.k, pid);
    put.push({ date: d, was });
  }
  return { put, skip, next };
}

/**
 * Days in words, grouped by month: «22, 23, 24/01», «30, 31/01 και 01, 02/02». The days come in any order.
 * @returns '' for no days
 */
export function daysTxt(dates: readonly ISODate[]): string {
  const months: string[][] = [];
  const names: string[] = [];
  for (const d of [...dates].sort()) {
    const [day, mon] = dm(d).split('/');
    const i = names.indexOf(mon);
    if (i < 0) {
      names.push(mon);
      months.push([day]);
    } else months[i].push(day);
  }
  return months.map((ds, i) => ds.join(', ') + '/' + names[i]).join(' και ');
}

/** Consecutive days that go out of the same man (or the same empty seat): `was` null = the seat was empty. */
export interface PutGroup {
  was: number | null;
  dates: ISODate[];
}

/** The days of `put` grouped by who was there, in the order of the first day of each group. */
export function putGroups(put: readonly StayPutDay[]): PutGroup[] {
  const out: PutGroup[] = [];
  for (const x of put) {
    const g = out.find((y) => y.was === x.was);
    if (g) g.dates.push(x.date);
    else out.push({ was: x.was, dates: [x.date] });
  }
  return out;
}

/**
 * The first and the last day from `start` on where any of the seats `keys` already has a name (P-196: names that do not
 * follow a new «Ίδια άτομα» rule). Null = no such day.
 */
export function namedRange(s: AppState, keys: readonly string[], start: ISODate): [ISODate, ISODate] | null {
  const ds = Object.keys(s.guards)
    .filter((d) => d >= start && keys.some((k) => s.guards[d][k]))
    .sort();
  return ds.length ? [ds[0], ds[ds.length - 1]] : null;
}
