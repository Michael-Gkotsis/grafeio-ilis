// The leave check inside the approval window of ONE request (G1 part 3).
// Purpose: `useApproveGate` gives the check (`gate`), the reason the approval is closed (`stop`) and the permission window state.
// Does NOT: approve anything or refuse a command: `decideRequest` never refuses because of a limit; only this window stops.
// Owner layer: renderer/widgets/requests. Why: Michael 17/12: a man without `overOk` is not given a leave over a limit.
// Covering test: test/leave-check-ui.test.ts.
import { useState } from 'react';
import type { PersonRequest } from '../../../../shared/domain';
import { useStore } from '../../../shared/model';
import { requestGate } from './leaveGate';

/** The check of the leave of `r`, read again from the store, so a permission just given opens the approval. `free` = the days not charged, as the window shows them. */
export function useApproveGate(r: PersonRequest, free: number) {
  const { state, today } = useStore();
  const [permit, setPermit] = useState<number | null>(null);
  const gate = requestGate(state, r, today, free);
  const stop = gate?.blocked.length
    ? 'Η άδεια περνά το όριο. Επίτρεψέ του να το περάσει, ή άλλαξε τις μέρες της αίτησης.'
    : '';
  return { gate, stop, permit, setPermit };
}
