// The ΤΑΠ reminders: after each 2 full months in a border area the days owed must be given within one month (G1).
//
// Purpose: `tapReminders` (every completed 2-month block with days still owed) and `tapNext` (the first one).
// Does NOT: show anything, make a «Λήξεις» row or a job (later PRs read these).
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: ΚΥΑ 2016 article 30 §4: ΤΑΠ is given after each 2 full months of service in the border area, within one month.
// Covering test: test/leave-rules.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import { addMonths } from './months';
import { borderMonthsAt, borderStart, ruleFor, usedDays } from './balance';
import { notServiceParts } from './service';
import { TAP_KEY } from './rules';
import type { AppState } from '../model/state';

/** One block of 2 full months: the last day to give the days (`due`) and how many are still owed counting all blocks so far. */
export interface TapDue {
  due: ISODate;
  owed: number;
}

/**
 * Every completed block of 2 full months with days owed. Block n ends at the last day of the (2n − `borderBefore`)th full month
 * after he started in the border area (the later of his arrival and `border.from`; the days that do not count as service move it
 * later), `due` = that day + 1 month. `owed` = days × 2 × n − the ΤΑΠ days he took (all taken days count, also before the block).
 * Empty with no border, for a resident, for an ΕΠΟΠ or ΟΒΑ, or when the rule of ΤΑΠ does not earn by the border months.
 */
export function tapReminders(
  s: Pick<AppState, 'statuses' | 'people' | 'settings'>,
  p: Person,
  today: ISODate,
): TapDue[] {
  const rule = ruleFor(s, p, TAP_KEY);
  const border = s.settings.border;
  if (!border || p.resident || rule.earn.k !== 'border') return [];
  const before = Math.max(0, p.borderBefore || 0);
  const total = borderMonthsAt(s, p, today);
  const start = borderStart(s, p);
  if (!start) return [];
  const lost = notServiceParts(s, p.id, start, today).typed;
  const used = usedDays(s, p, TAP_KEY, today);
  const out: TapDue[] = [];
  for (let n = 1; 2 * n <= total; n++) {
    const real = 2 * n - before;
    if (real < 1) continue;
    const end = addDays(addMonths(start, real), -1 + lost);
    const owed = rule.earn.days * 2 * n - used;
    if (owed > 0) out.push({ due: addMonths(end, 1), owed });
  }
  return out;
}

/**
 * The block he is owed for now: the LAST completed block (its `owed` counts every block so far, so it holds the days of an
 * earlier block that was not given); its `due` may be before `today` (the days were not given in time). Null when nothing is owed.
 */
export const tapNext = (
  s: Pick<AppState, 'statuses' | 'people' | 'settings'>,
  p: Person,
  today: ISODate,
): TapDue | null => {
  const all = tapReminders(s, p, today);
  return all[all.length - 1] || null;
};
