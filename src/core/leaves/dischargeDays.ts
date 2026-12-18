// The discharge day of many soldiers together, grouped by day (G2 part 5).
//
// Purpose: `dischargeDays` gives each man his `dischargeDay`, the groups «18/10: 42 · 25/10: 3» and whether EVERY man has a day.
// Does NOT: plan or write any move (the command `dischargeEsso` does) or show anything.
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: Michael 17/12: «Απόλυση ΕΣΣΟ» can give each man his own day; the window and the command read one answer.
// Covering test: test/leave-discharge-ui.test.ts.
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { dischargeDay } from './discharge';

/** One day and how many men leave on it; `extra` = some of them go later because of days that do not count as service. */
export interface DayGroup {
  on: ISODate;
  n: number;
  extra: boolean;
}

/** The answer for a list of men. */
export interface DischargeDays {
  /** Man id → his day (only the men whose day can be told). */
  days: Record<number, ISODate>;
  /** True when the list is not empty and every man has a day. */
  all: boolean;
  /** The groups, earliest day first. */
  groups: DayGroup[];
}

/** The lines of `dischargeDay` that say a day was added for an absence (not the hand day, not the first line). */
const addsAbsence = (why: string[]): boolean => why.slice(1).some((w) => !w.includes('με το χέρι'));

/**
 * The days of `people` (the ones the caller means, e.g. the men of one ΕΣΣΟ in strength).
 * @param s - the app state
 * @param people - the soldiers
 */
export function dischargeDays(
  s: Pick<AppState, 'statuses' | 'people' | 'settings'>,
  people: readonly Person[],
): DischargeDays {
  const days: Record<number, ISODate> = {};
  const groups = new Map<ISODate, DayGroup>();
  for (const p of people) {
    const d = dischargeDay(s, p);
    if (!d) continue;
    days[p.id] = d.on;
    const g = groups.get(d.on) || { on: d.on, n: 0, extra: false };
    g.n++;
    g.extra = g.extra || addsAbsence(d.why);
    groups.set(d.on, g);
  }
  return {
    days,
    all: people.length > 0 && Object.keys(days).length === people.length,
    groups: [...groups.values()].sort((a, b) => a.on.localeCompare(b.on)),
  };
}
