// The day choice of the dialog «Απόλυση ΕΣΣΟ» (G2 part 5): each man his own day, or one day for everybody.
//
// Purpose: `useDischargeDays` (the days of the men of the series and of the ticked ones, the mode and whether the own days are used),
//   `MODES` (the two choices) and `groupsText` («18/10: 42 · 25/10: 3 (απουσίες)»).
// Does NOT: run the command (the dialog does) or count a day (core/leaves/discharge.ts).
// Owner layer: renderer/features/unit-moves. Why: the dialog function is over its size limit; the default is one rule.
// Covering test: test/leave-discharge-ui.test.ts.
import { useMemo, useState } from 'react';
import { dm, dmy } from '../../../../shared/dates';
import type { AppState, Person } from '../../../../shared/domain';
import type { Command } from '../../../../core/commands/types';
import type { ISODate } from '../../../../shared/dates';
import { leaveSetOf } from '../../../../core/leaves/sets';
import { dischargeDays, type DayGroup, type DischargeDays } from '../../../../core/leaves/dischargeDays';

/** The two ways to give the day. */
export type DayMode = 'own' | 'same';
/** The choices of the `Segmented`. */
export const MODES = [
  { value: 'own' as const, label: 'Ο καθένας τη δική του μέρα' },
  { value: 'same' as const, label: 'Όλοι την ίδια μέρα' },
];

/** «18/10/2027: 42 · 25/10/2027: 3 (απουσίες)»: the year too, because the days of one ΕΣΣΟ can fall in two years. */
export const groupsText = (groups: readonly DayGroup[]): string =>
  groups.map((g) => dmy(g.on) + ': ' + g.n + (g.extra ? ' (απουσίες)' : '')).join(' · ');

/** The men of a series who do their θητεία; an ΕΠΟΠ or ΟΒΑ keeps the ΕΣΣΟ of his old one and is not discharged with it. */
export const conscriptsOf = (state: AppState, people: Person[]): Person[] =>
  people.filter((p) => leaveSetOf(p, state.settings.lists) === 'con');

/**
 * The days of the series and of the ticked men. `own` = the own days are used: the choice is «δική του μέρα» and every ticked
 * man has one. The default is «δική του μέρα» only when EVERY man of the series has a day.
 * @param people - the conscripts of the series in strength (`conscriptsOf`)
 * @param ticked - the ones that leave
 */
export function useDischargeDays(state: AppState, people: Person[], ticked: Person[]) {
  const plan = useMemo(
    () => dischargeDays(state, people),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.statuses, state.settings, people],
  );
  const [pick, setPick] = useState<DayMode | null>(null);
  const mode: DayMode = pick ?? (plan.all ? 'own' : 'same');
  const mine: DischargeDays = useMemo(
    () => dischargeDays(state, ticked),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.statuses, state.settings, ticked],
  );
  return { plan, mode, setPick, mine, own: plan.all && mode === 'own' && mine.all };
}

/**
 * The command of the dialog and the words of its toast. With the own days the command carries `days` (and `on` = the first day);
 * without them it is the old one-day command, byte for byte.
 * @param mine - the days of the ticked men (`useDischargeDays`)
 * @param own - the own days are used
 */
export function dischargeRun(
  esso: string,
  { own, mine, on, today }: { own: boolean; mine: DischargeDays; on: ISODate; today: ISODate },
  pids: number[],
): { cmd: Command; text: string } {
  if (own)
    return {
      cmd: { t: 'dischargeEsso', esso, on: mine.groups[0].on, pids, days: mine.days },
      text: 'ΕΣΣΟ ' + esso + ': απολύονται ' + pids.length + ' (' + groupsText(mine.groups) + ')',
    };
  return {
    cmd: { t: 'dischargeEsso', esso, on, pids },
    text: 'ΕΣΣΟ ' + esso + ': ' + (on <= today ? 'απολύθηκαν ' : 'απολύονται στις ' + dm(on) + ': ') + pids.length,
  };
}
