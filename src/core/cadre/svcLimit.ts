// Limit BY DUTY of a cadre service («Λ/Υ ως 6 τον μήνα», PR 2.18, P-030).
//
// Purpose: `svcMonthCount` (the duties of ONE member in ONE
//   service in a month, the schedule and the matching posts of the soldiers) and `svcOver` (would one more duty pass the limit).
//   `overText` writes the reason of any limit as «8 υπηρεσίες, όριο 6» (P-259 e).
// Does NOT: change the group limit (officers / NCOs, `monthLimit`): that one keeps counting everything else, and a service
//   with its own limit is judged ONLY by that limit; it writes nothing.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: the limit is checked in the fill, the reasons of the screens and the picker; one function keeps them the same.
// Covering test: test/pr218-svc-limit.test.ts.
import { daysOfMonth } from './plan';
import { svcLimitOf } from './dutyCfg';
import { dutyIndex } from './dutyCount';
import type { ISODate } from '../lib/dates';
import type { CadreService } from '../model/cadreRecord';
import type { AppState } from '../model/state';

/**
 * How many duties of service `svcId` the member has in month `ym`. A duty of the schedule and a post of the soldiers that
 * counts as the same service count once each (the index already drops the post that the schedule entry covers).
 * `exclude`: the id of a duty of the schedule to leave out (while it is changed).
 */
export function svcMonthCount(s: AppState, cid: string, ym: string, svcId: string, exclude?: string): number {
  const m = dutyIndex(s).get(cid);
  if (!m) return 0;
  let n = 0;
  for (let i = 1, N = daysOfMonth(ym); i <= N; i++) {
    const x = m.get(ym + '-' + String(i).padStart(2, '0'));
    if (!x) continue;
    n += x.roster.filter((y) => y.svc === svcId && y.id !== exclude).length;
    n += x.seat.filter((y) => y.svc?.id === svcId).length;
  }
  return n;
}

/** The answer of `svcOver`: the count with the new duty and the limit. */
export interface SvcOver {
  after: number;
  limit: number;
}
/**
 * Would one more duty of `svc` on `date` pass the own limit of the service? null = no own limit, or still inside it.
 * `extra`: duties of the service that the auto-fill put in this run and that are not in the state yet.
 * `dup`: the member already has this service on that day (a second entry does not count).
 */
export function svcOver(
  s: AppState,
  cid: string,
  svc: Pick<CadreService, 'id' | 'limit'>,
  date: ISODate,
  opt: { ignore?: string; dup?: boolean; extra?: number } = {},
): SvcOver | null {
  const limit = svcLimitOf(svc);
  if (limit == null) return null;
  const after = svcMonthCount(s, cid, date.slice(0, 7), svc.id, opt.ignore) + (opt.dup ? 0 : 1) + (opt.extra ?? 0);
  return after > limit ? { after, limit } : null;
}

/** «8 υπηρεσίες, όριο 6» / «7 υπηρεσίες, όριο 6 + 1 έξτρα» (P-259 e). */
export const overText = (n: number, base: number, extra = 0): string =>
  n + (n === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ', όριο ' + base + (extra ? ' + ' + extra + ' έξτρα' : '');
