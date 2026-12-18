// The leave check of the requests (G1 part 3, mockup 5): is this leave request over a limit of its man?
// Purpose: `requestGate` (the check of ONE leave request), `blockedRequests` (which of many the limits stop).
// Does NOT: approve or refuse a request: the commands `decideRequest` and `approveMany` never refuse because of a limit
//   (so an Excel read-back never loses a leave). Only the windows ask, and the clerk can allow the man on his card.
// Owner layer: renderer/widgets/requests. Why: Michael 17/12: a man without `overOk` is not given a leave over a limit.
// Covering test: test/leave-check-ui.test.ts.
import type { AppState, PersonRequest } from '../../../../shared/domain';
import { gateOf, keyFor, type Gate } from '../../../entities/leave-limit';

/** The check of the leave of `r` for its man; null for a request with no leave or a status that has no rule. */
export function requestGate(s: AppState, r: PersonRequest, today: string): Gate | null {
  const lv = r.leave;
  const key = lv ? keyFor(lv.type, lv.kind) : null;
  if (!lv || !key) return null;
  // `sid` = the leave this request already made (a late answer again): its days are not counted twice
  return gateOf(s, [r.pid], key, lv.leaveFrom ?? lv.from, lv.to, today, r.sid);
}

/** The requests of `rs` that a limit stops now (a man with no permission). */
export const blockedRequests = (s: AppState, rs: PersonRequest[], today: string): PersonRequest[] =>
  rs.filter((r) => !!requestGate(s, r, today)?.blocked.length);
