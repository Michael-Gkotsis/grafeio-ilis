// The numbers of the day on the «Υπηρεσίες» screen: the month counts, who is excluded and «Γιατί αυτός;».
// Purpose: `useGuardData`, the memoised reads of the screen, each computed once per change of what it reads.
// Does NOT: change anything or draw (ui/).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); hook order is unchanged
//   (month, excluded, ΕΠΟΠ hint, why).
// Covering test: test/screens-main.test.ts, test/guard-page-view.test.ts.
import { useCallback, useMemo } from 'react';
import type { Person } from '../../../../shared/domain';
import { activePeople, monthTxt, whyAll } from '../../../../shared/rules';
import { excludedOn } from './guardView';
import { twinShorts } from '../../../../core/duty/seatNames';
import type { GuardBase } from './useGuardBase';
import { useDutyMonth } from './useDutyMonth';

/**
 * @param b the base hooks of the screen
 * @returns `mon` (month state), `st` (its stats), `people`, `excluded`, `epopHint` and `why`
 */
export function useGuardData(b: GuardBase) {
  const { state, date } = b;
  const mon = useDutyMonth();
  const st = mon.st;
  const people = activePeople(state);
  const twins = useMemo(() => twinShorts(people), [state.people]); // PR 2.19: short names two men share
  const excluded = useMemo(
    () => excludedOn(state, date, people),
    [state.statuses, state.caps, state.people, state.cadreList, state.settings, date],
  );
  const epopHint = useCallback(
    (p: Person) => monthTxt(state, date, p),
    [state.guards, state.dutyLog, state.settings, state.cadreList, state.cadreDuties, date],
  ); // eslint-disable-line react-hooks/exhaustive-deps
  // «Γιατί αυτός;» once per change, not on every render (e.g. while you type a reason in the «παρά τον κανόνα» window).
  const why = useMemo(
    () => whyAll(state, date),
    [
      state.guards,
      state.dutyLog,
      state.people,
      state.settings,
      state.baseline,
      state.statuses,
      state.caps,
      state.rules,
      date,
    ],
  );
  return { mon, st, people, twins, excluded, epopHint, why };
}

/** What {@link useGuardData} returns. */
export type GuardData = ReturnType<typeof useGuardData>;
