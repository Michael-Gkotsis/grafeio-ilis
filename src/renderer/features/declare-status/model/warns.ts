// Whether the «Προσοχή» of step 3 has anything to say.
//
// Purpose: `warnsSomething`: overlaps always count; exits and «no out» only while «Εξοδούχοι» is open.
// Does NOT: write the warning (ui/warning.tsx).
// Owner layer: renderer/features/declare-status. Why: the buttons (model) and the warning (ui) ask the same.
// Covering test: test/closed-cards.test.ts.
import type { DeclareError } from './types';

/** @returns false = nothing is left to say */
export const warnsSomething = (w: Exclude<DeclareError, string>, outsOpen: boolean): boolean =>
  w.overlaps.length > 0 || (outsOpen && (w.outs.length > 0 || w.blocked.length > 0));
