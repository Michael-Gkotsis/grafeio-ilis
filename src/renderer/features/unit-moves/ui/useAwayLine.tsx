// The line of the legal limit in the move window, with its tick.
// Purpose: `useAwayLine` (ΦΕΚ proposal 12) = the line under the form and the field `more` that `addMove` gets.
// Does NOT: count or word (entities/away-limit), or run the command (MoveDialog does).
// Owner layer: renderer/features/unit-moves. Why: MoveDialog is at its size limit.
// Covering test: test/away-limits-ui.test.ts.
import { useState } from 'react';
import { addDays, type ISODate } from '../../../../core/lib/dates';
import type { AppState } from '../../../../core/model/state';
import { awayKindOfReason } from '../../../../core/statuses/awayDays';
import { AwayLine } from '../../../entities/away-limit';

/** What the form holds. `reason` = '' when the move keeps nobody in the strength. */
export interface AwayLineForm {
  state: AppState;
  pid: number;
  reason: string;
  /** A secondment or a reason that keeps him in the strength. */
  stays: boolean;
  on: ISODate;
  back: string;
}

/** The line (null when it is no απόσπαση or διάθεση) and the mark for the command. */
export function useAwayLine({ state, pid, reason, stays, on, back }: AwayLineForm) {
  const [more, setMore] = useState(false);
  const kind = stays ? awayKindOfReason(reason) : null;
  return {
    mark: kind === 'aps' && more ? { more: true as const } : {},
    line: kind && (
      <AwayLine
        state={state}
        pids={[pid]}
        kind={kind}
        from={on}
        to={back > on ? addDays(back, -1) : on}
        open={!back}
        more={more}
        onMore={setMore}
      />
    ),
  };
}
