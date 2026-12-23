// The three leave numbers of a soldier that Έντυπα and Αναλύσεις show as columns (G1 part 3).
//
// Purpose: `leaveFacts` = what is left of the Κανονική and of the ΤΑΠ, and his full months in the border area.
// Does NOT: judge a leave (check.ts), draw anything or write settings.
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: one place makes the numbers, so a paper column and an analysis field never disagree with the card.
// Covering test: test/leave-rules.test.ts.
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { borderMonths, rightOf, ruleFor, usedDays, yearFor } from './balance';
import { kindKey, TAP_KEY } from './rules';

/** The Κανονική kind: the one the clerk counts first. */
export const KAN_KEY = kindKey('Κανονική');

/** The numbers; `null` = the man has no such right (no unit border switch, a permanent resident, a kind with no rule to earn days). */
export interface LeaveFacts {
  /** Days of Κανονική left (earned so far, else the whole service, minus taken; an ΕΠΟΠ or ΟΒΑ: of this leave year; never below 0). */
  lvKan: number | null;
  /** Days of ΤΑΠ left (2 per full border month, minus taken). */
  lvTap: number | null;
  /** Full months in the border area until `today`. */
  bMonths: number | null;
}

const leftOf = (s: Pick<AppState, 'statuses' | 'people' | 'settings'>, p: Person, key: string, today: ISODate) => {
  const r = rightOf(s, p, key, today);
  const have = r.now ?? r.total;
  return have === null ? null : Math.max(0, have - usedDays(s, p, key, today, undefined, yearFor(s, p, key, today)));
};

/** The three numbers of `p` on `today`. */
export function leaveFacts(
  s: Pick<AppState, 'statuses' | 'people' | 'settings'>,
  p: Person,
  today: ISODate,
): LeaveFacts {
  const border = !!s.settings.border && !p.resident && ruleFor(s, p, TAP_KEY).earn.k === 'border';
  return {
    lvKan: leftOf(s, p, KAN_KEY, today),
    lvTap: border ? leftOf(s, p, TAP_KEY, today) : null,
    bMonths: s.settings.border && !p.resident ? borderMonths(s, p, today) : null,
  };
}
