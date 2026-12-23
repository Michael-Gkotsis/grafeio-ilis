// «Επικάλυψη αδειών» (Michael, 28/11): the two choices of the question «ποια άδεια φαίνεται στα πλέγματα;».
// Purpose: `newOldOpts` (the choices «Η νέα» / «Η παλιά») and `daysRange` (the overlapping days as shown).
// Does NOT: draw the question (ui/OverlapPick.tsx) or save it (the commands take `top`).
// Owner layer: renderer/entities/status. Why: the same choices in «Δήλωση», «Διόρθωση…» and the request approval.
// Covering test: test/proanaxorisi-overlap.test.ts.
import { dm } from '../../../../shared/dates';
import type { Settings } from '../../../../shared/domain';
import { HK } from '../../../../shared/unit';
import { fnShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import type { OverlapOpt } from '../ui/OverlapPick';

/** Keys of the two choices: the new leave or the old one(s) shows in the grids. */
export type NewOld = 'new' | 'old';

/**
 * @param mine label of the new leave, e.g. «Αναρρωτική»
 * @param olds labels of the leaves it overlaps (one or more; the same label once)
 * @param close PR 2.5 (P-257): when the overlap is an open hospital, when it can be closed («28/01 15:00»); then
 *   «Κλείσε το νοσοκομείο…» is the first choice and the other two read «Κράτα και τα δύο · φαίνεται …»
 * @param st the help lines name no closed function; missing = everything is open
 */
export function newOldOpts(
  mine: string,
  olds: string[],
  close?: string,
  st: Pick<Settings, 'hide'> = {},
): OverlapOpt[] {
  const hkai = fnShown(st, 'hkai');
  const places = [
    'Ημερολόγιο κωλυομένων',
    fnShown(st, 'guard') && 'Έλεγχος υπηρεσιών',
    'Δυναμολόγιο αξιολόγησης',
    hkai && 'στήλη της ' + HK(),
    'Δύναμη',
    'Σήμερα',
  ];
  const same = 'τα πλέγματα και οι λίστες των εντύπων («ΝΟΣΟΚΟΜΕΙΟ») δείχνουν το ίδιο.';
  const both = close ? 'Κράτα και τα δύο · φαίνεται ' : '';
  const first: OverlapOpt[] = close
    ? [
        {
          key: 'close',
          title: 'Κλείσε το νοσοκομείο στις ' + close,
          sub: hkai ? 'Η ' + HK() + ', ' + same : 'Τα' + same.slice(2),
        },
      ]
    : [];
  return [
    ...first,
    {
      key: 'new',
      title: close ? both + 'η ' + mine : 'Η νέα: ' + mine,
      sub: joinWords(places, 'και'),
    },
    {
      key: 'old',
      title: close
        ? both + 'το ' + [...new Set(olds)].join(', ')
        : (olds.length > 1 ? 'Οι παλιές' : 'Η παλιά') + ': ' + [...new Set(olds)].join(', '),
      sub: 'Η νέα φαίνεται μόνο στις μέρες που δεν επικαλύπτονται',
    },
  ];
}

/** «03/12» or «03/12–07/12» (ISODates). */
export const daysRange = (from: string, to: string) => (from === to ? dm(from) : dm(from) + '–' + dm(to));
