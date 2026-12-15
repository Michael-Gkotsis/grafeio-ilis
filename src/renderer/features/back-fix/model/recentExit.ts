// The recent exit or ΔΝ of one man, for «Διόρθωση επιστροφής…» on his card.
// Purpose: `recentExit` finds the exit of today or yesterday that he has not come back from yet and builds the `Back` line
//   the dialog needs (PR 3.1, P-135).
// Does NOT: open the dialog or write (`BackFixDialog`, `setBackFix`) or read the clock.
// Owner layer: renderer/features/back-fix. Why: the only way to the window was Εξοδούχοι › the day of the exit › the list.
// Covering test: test/pr31-returns-core.test.ts.
import { addDays } from '../../../../shared/dates';
import { mins } from '../../../../shared/hours';
import type { AppState } from '../../../../shared/domain';
import { awayOn, hasOut, returnOf, type Back } from '../../../../shared/returns';

/** The exit (`b`) and the day of the exit (`date`) that `BackFixDialog` takes. */
export interface RecentExit {
  b: Back;
  /** ISODate, the day the exit started. */
  date: string;
}

/**
 * The exit or ΔΝ of `pid` on `today` or the day before whose return has not come yet at `nowM`, newest day first.
 * @param nowM - minutes since midnight, local time
 * @returns null when he has none
 */
export function recentExit(s: AppState, pid: number, today: string, nowM: number): RecentExit | null {
  const p = s.people.find((x) => x.id === pid);
  if (!p) return null;
  for (const date of [today, addDays(today, -1)]) {
    const r = returnOf(s, pid, date);
    const st = awayOn(s, pid, date).find(hasOut);
    if (!r || !st) continue;
    const back = !r.open && !r.pending && (r.day < today || (r.day === today && !!r.time && mins(r.time) <= nowM));
    if (!back) return { b: { p, st, r }, date };
  }
  return null;
}
