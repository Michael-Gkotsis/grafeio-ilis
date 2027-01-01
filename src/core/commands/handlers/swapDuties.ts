// Handler: «Ανταλλαγή υπηρεσιών» (main #436, Michael 1/12, 7b).
//
// Purpose: `handleSwapDuties` (the command `swapDuties`): two cells of the calendar exchange duty, one undo.
// Does NOT: decide what changes or which rules break (core/duty/swapDuties.ts `swapPlan`, the same plan the dialog shows).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: a broken rule needs a reason and a past day the unlock, as «Ανταλλαγή» (`swapPosts`) and the Θέσεις.
// Covering test: test/swap-duties-7b.test.ts.
import { dm } from '../../lib/dates';
import { swapOnce, swapPlan, swapText } from '../../duty/swapDuties';
import type { AppState } from '../../model/state';
import type { CommandOf, Ctx, Result } from '../types';

/**
 * Handler of the command `swapDuties`.
 * @see test/swap-duties-7b.test.ts
 */
export function handleSwapDuties(s: AppState, c: CommandOf<'swapDuties'>, ctx: Ctx): Result {
  const pl = swapPlan(s, c.a, c.b, ctx.today);
  if (pl.hard) throw new Error('Δεν γίνεται η ανταλλαγή: ' + pl.hard);
  if (pl.past.length && !c.unlock)
    throw new Error('Δεν γίνεται η ανταλλαγή: ' + pl.past.map(dm).join(', ') + ' πέρασε (ξεκλείδωσέ τη πρώτα)');
  const why = c.force?.trim();
  if (pl.soft.length && !why) throw new Error('Δεν γίνεται η ανταλλαγή: ' + pl.soft.join(' · '));
  const dutyOnce = swapOnce(s, pl.guards!, pl.moves);
  const dates = [...new Set([c.a.date, c.b.date])];
  const tail = pl.soft.length
    ? ' (παρά τον κανόνα: ' + pl.soft.join(' · ') + '. Αιτία: ' + why + ')'
    : why
      ? ' (Λόγος: ' + why + ')'
      : '';
  const wish = pl.warn ? ' (' + pl.warn.join(' · ') + ')' : '';
  return {
    state: { ...s, guards: pl.guards!, ...(dutyOnce !== s.dutyOnce ? { dutyOnce } : {}) },
    text: 'Ανταλλαγή υπηρεσιών: ' + swapText(s, pl.moves) + tail + wish,
    files: dates.map((d) => 'Υπηρεσίες ' + dm(d)).concat('Έλεγχος υπηρεσιών'),
  };
}
