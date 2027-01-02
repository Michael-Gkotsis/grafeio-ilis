// The numbers of the day on the «Υπηρεσίες» screen: the month counts, who is excluded and «Γιατί αυτός;».
// Purpose: `useGuardData`, the memoised reads of the screen, each computed once per change of what it reads.
// Does NOT: change anything or draw (ui/).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); hook order is unchanged
//   (month, excluded, ΕΠΟΠ hint, why).
//   The reasons and the excluded men are made after the first picture of the seats (`useSeatsDrawn`): they took a third
//   of the time the screen needed to open.
// Covering test: test/screens-main.test.ts, test/guard-page-view.test.ts, test/guard-first-picture.test.ts.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { Person } from '../../../../shared/domain';
import { activePeople, monthTxt, whyAll } from '../../../../shared/rules';
import { excludedOn } from './guardView';
import { twinShorts } from '../../../../core/duty/seatNames';
import type { GuardBase } from './useGuardBase';
import { useDutyMonth } from './useDutyMonth';

const never = () => () => {};

/** False until the seats are on the screen once, then true for as long as the page is open (true when drawn to text). */
function useSeatsDrawn(): boolean {
  const [drawn, setDrawn] = useState(false);
  const toText = useSyncExternalStore(
    never,
    () => false,
    () => true,
  );
  useEffect(() => {
    // the frame first, then the work: a timer alone may run before the paint
    let t: ReturnType<typeof setTimeout> | undefined;
    const f = requestAnimationFrame(() => {
      t = setTimeout(() => setDrawn(true), 0);
    });
    return () => {
      cancelAnimationFrame(f);
      clearTimeout(t);
    };
  }, []);
  return drawn || toText;
}

/**
 * @param b the base hooks of the screen
 * @returns `mon` (month state), `st` (its stats), `people`, `excluded` (null before the first picture), `epopHint`
 *   and `why` (undefined before the first picture)
 */
export function useGuardData(b: GuardBase) {
  const { state, date } = b;
  const mon = useDutyMonth();
  const st = mon.st;
  const people = activePeople(state);
  const twins = useMemo(() => twinShorts(people), [state.people]); // PR 2.19: short names two men share
  const drawn = useSeatsDrawn();
  const excluded = useMemo(
    () => (drawn ? excludedOn(state, date, people) : null),
    [drawn, state.statuses, state.caps, state.people, state.cadreList, state.settings, date],
  );
  const epopHint = useCallback(
    (p: Person) => monthTxt(state, date, p),
    [state.guards, state.dutyLog, state.settings, state.cadreList, state.cadreDuties, date],
  ); // eslint-disable-line react-hooks/exhaustive-deps
  // «Γιατί αυτός;» once per change, not on every render (e.g. while you type a reason in the «παρά τον κανόνα» window).
  const why = useMemo(
    () => (drawn ? whyAll(state, date) : undefined),
    [
      drawn,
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
