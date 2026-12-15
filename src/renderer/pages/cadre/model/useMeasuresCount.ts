// The number in the tab «Ευεργετικά Μέτρα (5)»: members who have a benefit measure that holds today.
//
// Purpose: `useMeasuresCount` counts them once per change of the cadre, of their options or of the own measures.
// Does NOT: draw anything or hold a rule (core/cadre/measureList.ts `activeMembers`).
// Owner layer: renderer/pages/cadre. Why: PA.4 (Michael 15/12); kept out of `CadreScreen` to keep the screen component short.
// Covering test: test/pa4-measures-screen.test.ts.
import { useMemo } from 'react';
import { activeMembers } from '../../../../core/cadre/measureList';
import { useStore } from '../../../shared/model';

/** How many active members have a measure that holds today (the four built-in ones count too). */
export function useMeasuresCount(): number {
  const { state, today } = useStore();
  return useMemo(
    () => activeMembers(state, today),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.cadreList, state.cadreDutyOf, state.settings.measures, today],
  );
}
