// The leave check of the requests (G1 part 3, mockup 5): is this leave request over a limit of its man?
// Purpose: `requestGate` (the check of ONE leave request), `requestFree` (its days not charged), `blockedRequests` (which of many the limits stop).
// Does NOT: approve or refuse a request: the commands `decideRequest` and `approveMany` never refuse because of a limit
//   (so an Excel read-back never loses a leave). Only the windows ask, and the clerk can allow the man on his card.
// Owner layer: renderer/widgets/requests. Why: Michael 17/12: a man without `overOk` is not given a leave over a limit.
// Covering test: test/leave-check-ui.test.ts.
import { chargedDays } from '../../../../core/leaves/freeDays';
import type { AppState, PersonRequest } from '../../../../shared/domain';
import { gateOf, keyFor, proposedFree, type Gate } from '../../../entities/leave-limit';

/** The days the leave of `r` does not charge when it is approved with no typed number; 0 for a request with no leave. */
export function requestFree(s: AppState, r: PersonRequest): number {
  const lv = r.leave;
  const key = lv ? keyFor(lv.type, lv.kind) : null;
  return lv && key ? proposedFree(s, [r.pid], key, lv.leaveFrom ?? lv.from, lv.to) : 0;
}

/** «χρεώνονται 5» when some days of the leave of `r` are not charged, else ''. */
export function chargedNote(s: AppState, r: PersonRequest): string {
  const free = requestFree(s, r);
  return free && r.leave ? 'χρεώνονται ' + chargedDays(r.leave.leaveFrom ?? r.leave.from, r.leave.to, free) : '';
}

/**
 * The check of the leave of `r` for its man; null for a request with no leave or a status that has no rule. `free` = the
 * days that are not charged (missing = the proposed number).
 */
export function requestGate(s: AppState, r: PersonRequest, today: string, free?: number): Gate | null {
  const lv = r.leave;
  const key = lv ? keyFor(lv.type, lv.kind) : null;
  if (!lv || !key) return null;
  // `sid` = the leave this request already made (a late answer again): its days are not counted twice
  return gateOf(s, [r.pid], key, lv.leaveFrom ?? lv.from, lv.to, today, r.sid, free ?? requestFree(s, r));
}

/** The requests of `rs` that a limit stops now (a man with no permission). */
export const blockedRequests = (s: AppState, rs: PersonRequest[], today: string): PersonRequest[] =>
  rs.filter((r) => !!requestGate(s, r, today)?.blocked.length);
