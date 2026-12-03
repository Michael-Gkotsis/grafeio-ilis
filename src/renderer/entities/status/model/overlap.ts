// «Επικάλυψη αδειών» (Michael, 28/11): the two choices of the question «ποια άδεια φαίνεται στα πλέγματα;».
// Purpose: `newOldOpts` (the choices «Η νέα» / «Η παλιά») and `daysRange` (the overlapping days as shown).
// Does NOT: draw the question (ui/OverlapPick.tsx) or save it (the commands take `top`).
// Owner layer: renderer/entities/status. Why: the same choices in «Δήλωση», «Διόρθωση…» and the request approval.
// Covering test: test/proanaxorisi-overlap.test.ts.
import { dm } from '../../../../shared/dates';
import { HK } from '../../../../shared/unit';
import type { OverlapOpt } from '../ui/OverlapPick';

/** Keys of the two choices: the new leave or the old one(s) shows in the grids. */
export type NewOld = 'new' | 'old';

/**
 * @param mine label of the new leave, e.g. «Αναρρωτική»
 * @param olds labels of the leaves it overlaps (one or more; the same label once)
 */
export function newOldOpts(mine: string, olds: string[]): OverlapOpt[] {
  return [
    {
      key: 'new',
      title: 'Η νέα: ' + mine,
      sub:
        'Ημερολόγιο κωλυομένων, Έλεγχος υπηρεσιών, Δυναμολόγιο αξιολόγησης, στήλη της ' + HK() + ', Δύναμη και Σήμερα',
    },
    {
      key: 'old',
      title: (olds.length > 1 ? 'Οι παλιές' : 'Η παλιά') + ': ' + [...new Set(olds)].join(', '),
      sub: 'Η νέα φαίνεται μόνο στις μέρες που δεν επικαλύπτονται',
    },
  ];
}

/** «03/12» or «03/12–07/12» (ISODates). */
export const daysRange = (from: string, to: string) => (from === to ? dm(from) : dm(from) + '–' + dm(to));
