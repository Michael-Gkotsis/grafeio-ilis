// The note next to a person in the picker of a seat: the ΕΠΟΠ hint and, on the 1st day of «Ίδια άτομα», ⚠ «μόνο N από X μέρες».
// Purpose: `seatHint`, the text the old person picker showed under a name (moved from GuardBlocks, same text).
// Does NOT: decide who is allowed. Owner layer: renderer/pages/guard. Covering test: test/ux-seat-pick.test.ts.
import type { Person, Post } from '../../../../shared/domain';
import { stayPos } from '../../../../core/duty/stay';
import { stayHint } from './stayView';
import type { Guard } from './useGuard';

/** @returns the hint of person `p` for seat `x`, or an empty text. */
export function seatHint(G: Guard, x: Post, p: Person): string {
  if (!(x.stay && stayPos(x.stay, G.date)?.n === 1)) return String(G.epopHint(p) || '');
  return [G.epopHint(p), stayHint(G.state, x, G.date, p.id)].filter(Boolean).join(' · ');
}
