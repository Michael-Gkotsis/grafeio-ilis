// Which leaves can end right now with «Γύρισε».
// Purpose: `canEnd` (one status) and `endableOf` (the leave of one man), the one rule for the button «Γύρισε…» of the soldier
//   card and of the list «Ποιοι γυρίζουν και πότε» (PR 3.1, P-130, P-132).
// Does NOT: read the store or the clock (the caller passes `today` and `nowM`) or write anything.
// Owner layer: renderer/features/leave-end. Why: the card, the list and the dialogs must agree on who is «on leave now».
// Covering test: test/pr31-returns-core.test.ts.
import { TYPES, type Status } from '../../../../shared/domain';
import { hasTimes } from '../../../../shared/hours';
import { awayNow } from '../../../../shared/rules';

/**
 * A leave (category `abs`, with times) that has started and has not ended yet at `nowM`.
 * @param today - ISODate, local app time
 * @param nowM - minutes since midnight, local time
 */
export const canEnd = (s: Status, today: string, nowM: number): boolean =>
  TYPES[s.type].cat === 'abs' &&
  hasTimes(s.type) &&
  !s.pending &&
  (s.from < today || (s.from === today && (!s.fromTime || s.fromTime <= hm(nowM)))) &&
  awayNow(s, today, nowM);

const hm = (m: number): string => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

/** The leave of man `pid` that can end now, or undefined. */
export const endableOf = (statuses: Status[], pid: number, today: string, nowM: number): Status | undefined =>
  statuses.find((s) => s.pid === pid && canEnd(s, today, nowM));
