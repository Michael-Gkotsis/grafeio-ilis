// Two duties on the same day (unit mode only).
//
// Purpose: `twoMode` (never / only if nobody else / freely), `twoGapMin`, `twoFits` (no overlap and enough gap),
//   `secondDuty` (the ⚠ text) and the call-scoped auto-fill flags `duringAutoFill` / `duringSecondPass` that
//   `alreadyOn` reads.
// Does NOT: pick the person for a second duty (autofillRepair.ts `secondPass`) or judge the other rules (dutyCheck.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Michael 13/11: in a unit a soldier may take a 2nd duty on the same duty day, only without overlap and
//   with a gap. Same day = the same duty cycle (s.guards[date]). A training centre is always 'never' (hard block).
// Covering tests: test/unit-duties.test.ts.
import type { ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import type { Rules } from '../model/dutyRules';
import { isUnit } from '../model/mode';
import type { AppState } from '../model/state';
import { rosterSameDay } from './cadreSeat';
import { personPostsOn, twoSpans } from './posts';

/** 'never' = hard block; 'last' = a 2nd duty only if nobody else; 'free' = whenever needed. */
export type TwoMode = 'never' | 'last' | 'free';

/** The mode in force: the rule in a unit (missing = 'last'), always 'never' in a training centre. */
export const twoMode = (s: Pick<AppState, 'settings' | 'rules'>): TwoMode =>
  isUnit(s.settings) ? (s.rules.twoPerDay ?? 'last') : 'never';

/** The least gap between the two duties, in minutes (rule in hours, default 2). */
export const twoGapMin = (r: Pick<Rules, 'twoGap'>): number => Math.max(0, r.twoGap ?? 2) * 60;

/** The two posts do not overlap and have at least `gap` minutes between them; unknown hours: false. */
export function twoFits(a: Post, b: Post, gap: number): boolean {
  const x = twoSpans(a);
  const y = twoSpans(b);
  if (!x || !y) return false;
  return x.every((p) => y.every((q) => p.end + gap <= q.start || q.end + gap <= p.start));
}

/**
 * ⚠ «2η υπηρεσία σήμερα: Μαγειρεία 06:00-08:00» (the other duty of the same cycle); null = one duty or training centre.
 */
export function secondDuty(s: AppState, date: ISODate, pid: number, k: string | null): string | null {
  const rs = rosterSameDay(s, date, pid);
  if (rs) return rs;
  if (twoMode(s) === 'never') return null;
  const o = personPostsOn(s, date, pid, k || undefined)[0];
  return o ? '2η υπηρεσία σήμερα: ' + o.label + (o.hours ? ' ' + o.hours.replace(/ · /g, ', ') : '') : null;
}

// Call-scoped, set and reset with try/finally (like roster.ts `OV`), so not ambient state: in the auto-fill a 2nd
// duty is allowed only in the second pass (everyone gets one first); by hand it is always allowed (with ⚠).
const fillScope = { depth: 0, second: false };

/** Runs one auto-fill; while it runs `alreadyOn` refuses a 2nd duty unless the second pass is on. */
export function duringAutoFill<T>(run: () => T): T {
  fillScope.depth++;
  try {
    return run();
  } finally {
    fillScope.depth--;
  }
}

/** Runs the second pass of an auto-fill, where a 2nd duty of the same day is allowed. */
export function duringSecondPass<T>(run: () => T): T {
  fillScope.second = true;
  try {
    return run();
  } finally {
    fillScope.second = false;
  }
}

/** True when a 2nd duty may be judged now: not inside an auto-fill, or inside its second pass. */
export const twoAllowedNow = (): boolean => !fillScope.depth || fillScope.second;
