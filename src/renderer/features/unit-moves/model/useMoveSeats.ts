// The duty seats a move out would empty, for the warning of `MoveDialog` and the toast button «Βρες αντικαταστάτη».
// Purpose: `useMoveSeats` runs `moveSeats` (core/people/moveSeats.ts) for the move being typed; `SeatsAlert` text lives in the dialog.
// Does NOT: save the move or draw anything.
// Owner layer: renderer/features/unit-moves. Why: Michael 4/12 (Q3); keeps `MoveDialog` under the function size limit.
// Covering test: test/move-seats.test.ts.
import { useMemo } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import { moveSeats, type MoveSeat } from '../../../../core/people/moveSeats';
import type { AppState } from '../../../../core/model/state';

/** The move being typed: soldier, direction, reason, place and days. */
export interface MoveDraft {
  pid: number;
  dir: 'out' | 'in';
  why: string;
  where: string;
  on: ISODate;
  back: string;
}

/** The seats the move empties; none while the form is incomplete (`miss`) or for a return. */
export function useMoveSeats(state: AppState, d: MoveDraft, miss: string, today: ISODate): MoveSeat[] {
  return useMemo(
    () =>
      miss || d.dir !== 'out'
        ? []
        : moveSeats(
            state,
            {
              t: 'addMove',
              pid: d.pid,
              dir: d.dir,
              why: d.why,
              where: d.where.trim() || undefined,
              on: d.on,
              back: d.back || undefined,
            },
            today,
          ),
    [state, d.pid, d.dir, d.why, d.where, d.on, d.back, miss, today],
  );
}
