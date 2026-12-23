// The limits of the law for the αποσπάσεις, διαθέσεις and absences, and the unit's own numbers.
//
// Purpose: `AWAY_LAW` (the ONE place with the numbers) and `awayLimitsOf` (the numbers that hold in this unit).
// Does NOT: count days (awayDays.ts, absenceLimit.ts) or draw the card.
// Owner layer: core/statuses (no fs, no Electron, no React).
// Why: the clerk can change each number or empty it (no reminder).
// Law: απόσπαση 45 days, 60 with a decision, διάθεση 15 (ν. 5265/2026, ΦΕΚ Α΄ 3/2026, άρθρο 258); absence 6 days, 15 for a
//   soldier with less than 3 months of service or after a leave, a secondment or a move (ν. 2287/1995, ΦΕΚ Α΄ 20/1995,
//   άρθρο 33).
// @decision Michael 23/12 (ΦΕΚ proposals 12 and 13).
// Covering tests: test/away-days.test.ts, test/absence-limit.test.ts.
import type { AwayLimits } from '../model/awayLimits';
import type { Settings } from '../model/settings';

export type AwayKey = keyof AwayLimits;

export const AWAY_LAW: Readonly<Record<AwayKey, number>> = { aps: 45, apsMore: 60, dia: 15, abs: 6, absNew: 15 };
export const AWAY_KEYS = Object.keys(AWAY_LAW) as AwayKey[];

/** The biggest number the card takes. */
export const AWAY_MAX = 999;

/** The limits that hold: a stored whole number of days, `null` when emptied, else the law. Never throws. */
export function awayLimitsOf(s: Pick<Settings, 'awayLimits'>): Record<AwayKey, number | null> {
  const own: unknown = s.awayLimits;
  const stored = own && typeof own === 'object' ? (own as Partial<Record<AwayKey, unknown>>) : {};
  return Object.fromEntries(
    AWAY_KEYS.map((k) => {
      const v = stored[k];
      const ok = typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= AWAY_MAX;
      return [k, v === null ? null : ok ? (v as number) : AWAY_LAW[k]];
    }),
  ) as Record<AwayKey, number | null>;
}
