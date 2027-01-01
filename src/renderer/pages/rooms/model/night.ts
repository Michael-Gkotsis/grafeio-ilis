// «Απόψε» in words: the colour of a bed, the short word next to a name and the whole line of a man.
//
// Purpose: `nightState`, `nightTag`, `nightLine` and the keys of the colours `NIGHT_KEYS`.
// Does NOT: decide where somebody sleeps (core/rooms/tonight.ts) or draw (ui/).
// Owner layer: renderer/pages/rooms (pure). Why: the bed, its tip and the side column say the same thing.
// @decision Michael 1/1/2027: a state is never shown by colour alone.
// Covering test: test/rooms-cover.test.ts.
import { dm } from '../../../../core/lib/dates';
import { TYPES } from '../../../../core/model/status';
import type { Tonight } from '../../../../core/rooms/tonight';

/** The class of a bed with a man in «Απόψε». */
export type NightState = 'in' | 'leave' | 'duty' | 'hosp' | 'away';

/** The colours and their words, in the order of the line above the drawing. */
export const NIGHT_KEYS: readonly (readonly [NightState | 'free', string])[] = [
  ['in', 'Κοιμάται εδώ'],
  ['leave', 'Άδεια, έξοδος'],
  ['duty', 'Υπηρεσία'],
  ['hosp', 'Νοσοκομείο'],
  ['away', 'Λείπει'],
  ['free', 'Ελεύθερο'],
];

/** A man who sleeps in because of a duty is `duty`, not `in`. */
export function nightState(t: Tonight): NightState {
  if (t.in) return t.why === 'duty' ? 'duty' : 'in';
  if (t.why === 'leave' || t.why === 'exit') return 'leave';
  return t.why === 'hospital' ? 'hosp' : 'away';
}

// why 8: «Θ2β» or «ΑΥΔΜ» fit next to a name, a long duty name does not
const SHORT = 8;

/** The word next to the name; '' for a man who is simply in. */
export function nightTag(t: Tonight): string {
  const state = nightState(t);
  if (state === 'in') return '';
  if (state === 'duty') return t.txt && t.txt.length <= SHORT ? t.txt : 'Υπηρεσία';
  if (state === 'leave') return t.why === 'exit' ? 'Έξοδος' : 'Άδεια';
  return state === 'hosp' ? 'Νοσοκ.' : 'Λείπει';
}

// The short labels of the badges as whole words.
const LONG: Record<string, string> = { [TYPES.LEAVE.label]: TYPES.LEAVE.long, [TYPES.DN.label]: TYPES.DN.long };

/** The whole state: «Κανονική άδεια ως 05/01», «Υπηρεσία: Θ2β», «Κοιμάται εδώ». */
export function nightLine(t: Tonight): string {
  const txt = t.txt ? (LONG[t.txt] ?? t.txt) : '';
  if (nightState(t) === 'duty') return `Υπηρεσία: ${txt}`;
  if (!txt) return t.in ? 'Κοιμάται εδώ' : 'Λείπει';
  return t.until ? `${txt} ως ${dm(t.until)}` : txt;
}
