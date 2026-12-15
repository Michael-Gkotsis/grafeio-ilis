// The departure hour asked when a leave request is approved (PR 2.19, Q1, P-117).
// Purpose: `needsHour` (does this request need the question?) and `usualHour` (the hour written in the field to start with).
// Does NOT: approve anything (the command `decideRequest` / `approveMany` with `fromTime` does) or check the hour (`normTime`).
// Owner layer: renderer/widgets/requests. Why: a leave from a request has no departure hour, so the rule «no duty that ends
//   after he leaves» had nothing to check, and a man was offered a 24-hour duty that ends on the morning of his leave.
// Covering test: test/pr219-leave-hour.test.ts.
import { dayTimes } from '../../../../core/outs/dayTimes';
import { hasTimes } from '../../../../core/statuses/hours';
import type { AppState, PersonRequest } from '../../../../shared/domain';

/** A leave request that takes a time, has no departure hour yet and is not decided. */
export const needsHour = (r: PersonRequest): boolean =>
  !!r.leave && !r.decision && !r.leave.fromTime && hasTimes(r.leave.type);

/** The usual hour of a leave: the start of the exits on its first day («Αρχή εξόδου»). */
export const usualHour = (s: AppState, r: PersonRequest): string => dayTimes(s, r.leave!.from).out;
