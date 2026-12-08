// The question before the duty form (ΣΒΕΝ / ΣΠΕΝ / own) is changed.
// Purpose: `phaseAsk` makes the words of the question «Αλλαγή σε <ΦΑΣΗ>;» with the seats a day gets in each form.
// Does NOT: run the command `setPhase` (GuardBar.tsx does, after «Άλλαξε σε …») or keep the open question (useGuardState).
// Owner layer: renderer/pages/guard. Why: the phase has no date, so one press changed EVERY day, also the past ones,
//   with no question (P-191; plan sim-fixes-r3 2b).
// Covering test: test/guard-phase-ask.test.ts.
import type { ISODate } from '../../../../shared/dates';
import { phaseName, type Phase, type Settings } from '../../../../shared/domain';
import { postsOn } from '../../../../shared/rules';

/** The words of the question and of its yes button. */
export interface PhaseAsk {
  title: string;
  text: string;
  yes: string;
}

/**
 * The question for changing from the form in force to `to`.
 * @param day the open day (ISODate): the seats of each form are counted for it
 */
export function phaseAsk(st: Settings, day: ISODate, to: Phase): PhaseAsk {
  const now = phaseName(st);
  const next = 'ΦΡΟΥΡΑ ' + phaseName(st, to);
  const seats = (n: number) => n + (n === 1 ? ' θέση' : ' θέσεις') + ' τη μέρα';
  return {
    title: 'Αλλαγή σε ' + next + ';',
    text:
      'Αλλάζει το σύνολο των υπηρεσιών για ΟΛΕΣ τις μέρες, και τις περασμένες. ' +
      now +
      ': ' +
      seats(postsOn(st, day).length) +
      '. ' +
      phaseName(st, to) +
      ': ' +
      seats(postsOn({ ...st, phase: to }, day).length) +
      '. Τα ονόματα μένουν· ξαναφαίνονται αν γυρίσεις σε ' +
      now +
      '. Τα χαρτιά της σήμερα δεν ξαναγράφονται μόνα τους.',
    yes: 'Άλλαξε σε ' + phaseName(st, to),
  };
}
