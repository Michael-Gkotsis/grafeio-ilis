// «Θέλει υπηρεσία»: may this man go first today?
//
// Purpose: `wantsToday` (he has an «I want» wish for the day and is not over his share).
// Does NOT: order the list (rotation.ts) or check the rules (the list holds only people who can).
// Owner layer: core/duty (no fs, no Electron, no React). Apart from wishes.ts because it reads the plan of the month,
//   and monthPlan.ts reads wishes.ts.
// Covering test: test/wishes-rules.test.ts.
import { dayGuards } from './liveGuards';
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { weightsOf } from './dutyWeight';
import type { Fair } from './fairness';
import { planFor } from './monthPlan';
import { wishYes } from './wishes';

// Over his share: with today he would pass the target of the month (or, with no plan, the due duties) by more than one.
function overShare(s: AppState, date: ISODate, pid: number, f: Fair): boolean {
  const plan = planFor(s, date);
  const e = plan?.m.get(pid);
  // an order question, so in weight when the weights count
  const w = weightsOf(s);
  const target = e?.loadTarget ?? e?.target;
  if (target === undefined) return f.share !== undefined && (f.load ?? f.total) > (f.loadShare ?? f.share);
  let done = 0;
  for (const d of plan!.dates) {
    const g = d === date ? undefined : dayGuards(s, d);
    if (g) for (const k in g) if (g[k] === pid) done += w ? w.key(k) : 1;
  }
  return done > target;
}

/** He asked for a duty on `date` and may go first: not over his share. */
export const wantsToday = (s: AppState, date: ISODate, pid: number, f: Fair): boolean =>
  !!wishYes(s, date, pid) && !overShare(s, date, pid, f);

/** True when he asked for a duty but is over his share (the reason in the warning). */
export const deniedByShare = (s: AppState, date: ISODate, pid: number, f: Fair): boolean => overShare(s, date, pid, f);
