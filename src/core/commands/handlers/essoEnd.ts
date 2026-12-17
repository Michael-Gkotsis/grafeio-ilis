// «Τέλος ΕΣΣΟ» of a hosted series (PD.2d, Michael 15/12, mockup A28): the part of `leaveStrength` that closes the guest entry.
//
// Purpose: `endGuest` takes the result of the normal group leave and writes, in the SAME result, `stay` and `to` of the guest
//   entry of the series in `settings.guests`, and puts the series and the counts at the head of the text.
// Does NOT: move any man, empty seats, remove exits or hand in weapons: that is `leaveStrength` (PR 2.1), run first.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: ONE command = ONE undo for the leave and for the guest entry. The men who stay become organic (`guestOf`) at once.
// Covering test: test/pd2d-end.test.ts.
import type { ISODate } from '../../lib/dates';
import { guestWord, readGuests } from '../../esso/guests';
import type { GuestEsso } from '../../model/documents';
import type { Result } from '../types';

/** The `esso` field of the command `leaveStrength`. */
export interface EssoEnd {
  s: string;
  y: number;
  stay: number[];
}

/**
 * Closes the guest entry of `esso` on day `on`. Throws a Greek message when the series is not hosted or a man is both
 * leaving and staying. Men in `stay` who are not in the app are dropped.
 * @see test/pd2d-end.test.ts
 */
export function endGuest(r: Result, esso: EssoEnd, on: ISODate, leaving: number[]): Result {
  const list = readGuests(r.state.settings.guests);
  const at = list.findIndex((g) => g.s === esso.s && g.y === esso.y);
  if (at < 0) throw new Error('Αυτή η ΕΣΣΟ δεν είναι στη μονάδα ως φιλοξενούμενη');
  if (esso.stay.some((id) => leaving.includes(id)))
    throw new Error('Ένας στρατιώτης δεν μπορεί να φεύγει και να μένει');
  const known = new Set(r.state.people.map((p) => p.id));
  const stay = [...new Set(esso.stay)].filter((id) => known.has(id));
  // `stay` is written even when empty: it says the series was ended
  const g: GuestEsso = { ...list[at], to: on, stay };
  const guests = list.map((x, i) => (i === at ? g : x));
  const head =
    'Τέλος ' + guestWord(g) + ': φεύγουν ' + leaving.length + ', μένουν στην οργανική ' + stay.length + ' · ';
  return { ...r, state: { ...r.state, settings: { ...r.state.settings, guests } }, text: head + r.text };
}
