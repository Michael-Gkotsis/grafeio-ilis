// Men with an exit on the day of a seat: «Έχουν έξοδο» of the picker «Ποιος μπαίνει στη θέση;» (PR 2.19, P-156).
//
// Purpose: `exitsOn` (the exit / ΔΝ statuses that cover a day), `withoutExits` (the state as if they were not there)
//   and `exitOnly` (he can take the seat if his exit goes away: the exit is the ONLY reason).
// Does NOT: remove the exit (the command `assign` with `dropOut` does, in one undo) or judge the other rules
//   (`guardUnavailable` does).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: on a weekend every free soldier has an exit, so the picker said «Εξοδούχος» for all of them. The exit is no hard
//   rule: choosing the man takes it away.
// Covering test: test/pr219-exit-pick.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { coversDay, type Status, TYPES } from '../model/status';
import { statusesOf } from './statuses';

/** The exits and ΔΝ of a person that cover `date` (saved ones; the automatic exits are not statuses). */
export const exitsOn = (s: Pick<AppState, 'statuses'>, date: ISODate, pid: number): Status[] =>
  statusesOf(s.statuses, pid).filter((x) => !x.pending && TYPES[x.type].cat === 'out' && coversDay(x, date));

/** The state without the exits of `pid` on `date`: only for a check, never saved. */
export function withoutExits(s: AppState, date: ISODate, pid: number): AppState {
  const drop = exitsOn(s, date, pid);
  return drop.length ? { ...s, statuses: s.statuses.filter((x) => !drop.includes(x)) } : s;
}

/**
 * Does he have an exit on `date` that is the only thing in the way of the seat?
 * @param why the reason `guardUnavailable` gave for him (a man with no reason is not asked)
 * @param recheck the same check on a state: gives the new reason, or null
 */
export function exitOnly(
  s: AppState,
  date: ISODate,
  pid: number,
  why: string | null | undefined,
  recheck: (s2: AppState) => string | null,
): boolean {
  if (!why || !exitsOn(s, date, pid).length) return false;
  return !recheck(withoutExits(s, date, pid));
}

/** The state without any exit or ΔΝ that covers `date`: the order of the fairness as if nobody had gone out. */
export function withoutAllExits(s: AppState, date: ISODate): AppState {
  const rest = s.statuses.filter((x) => !(!x.pending && TYPES[x.type].cat === 'out' && coversDay(x, date)));
  return rest.length === s.statuses.length ? s : { ...s, statuses: rest };
}
