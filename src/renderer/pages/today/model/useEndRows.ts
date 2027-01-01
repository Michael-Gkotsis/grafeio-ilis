// The ends of «Λήξεις» for «Σήμερα»: one scan (30 days) per change of the records.
// Purpose: `useEndRows` = `endsOf(state, today, 30)`, kept until a status, person, cadre record, cadre absence, duty, setting, own field or the day changes.
// Does NOT: choose which rows become jobs (endJobs.ts) or draw the card.
// Owner layer: renderer/pages/today. Why: PE.1: the jobs and the card «Λήγουν» read the same rows; kept out of useToday (size limit).
// Covering test: test/pe1-ends-today.test.ts.
import { useMemo } from 'react';
import { endsOf } from '../../../../core/ends/ends';
import type { EndRow } from '../../../../core/ends/types';
import type { AppState } from '../../../../shared/domain';

/** The ends of the next 30 days and the late ones. */
export const useEndRows = (state: AppState, today: string): EndRow[] =>
  useMemo(
    () => endsOf(state, today, 30),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      state.statuses,
      state.people,
      state.cadreList,
      state.cadreAbs,
      state.cadreDutyOf,
      // the απαλλαγές: what the duties gave and what was taken
      state.cadreDuties,
      state.cadreGrants,
      state.guards,
      state.dutyLog,
      state.settings,
      state.ownFields,
      today,
    ],
  );
