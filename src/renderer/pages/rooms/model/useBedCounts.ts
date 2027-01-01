// What the office buttons of «Θάλαμοι» count: the beds of each office.
//
// Purpose: `useBedCounts` = the `count` of `OfficeRow`.
// Does NOT: count beds by itself (core/rooms/coverage.ts) or draw the buttons (widgets/office-row).
// Owner layer: renderer/pages/rooms. Why: a button says the number that the page under it shows.
// Covering test: test/rooms-total.test.ts.
import { useCallback } from 'react';
import { coverageOf } from '../../../../core/rooms/coverage';
import { roomStates } from '../../../../core/rooms/offices';
import type { AppState } from '../../../../core/model/state';

/** @param kind - only this side; undefined = both */
export function useBedCounts(kind: 's' | 'c' | undefined) {
  return useCallback(
    (joined: AppState) => new Map(roomStates(joined).map((o) => [o.id, coverageOf(o.state).total[kind ?? 'all'].beds])),
    [kind],
  );
}
