// The guest ΕΣΣΟ and the unit's own Δυναμολόγιο Excel: the guests are not in that file (Michael 29/12).
//
// Purpose: `leftAsGuest` (a man who left with «Τέλος ΕΣΣΟ…»), `organicState` (the state without the guest soldiers, for the
//   totals under the table) and `moreOrganic` (a change of the settings made a guest organic, so he needs a row).
// Does NOT: plan a cell (core/excel-in does), delete a row that a guest already has, or touch the lists of statuses and posts.
// Owner layer: core/esso (pure: no fs, no Electron, no React).
// Why: the card «Λειτουργεί και ως Κέντρο» says that the Δυναμολόγιο of the unit does not change; the writer added a row for
//   every man in the strength, so also for the guests.
// Covering test: test/hybrid-roster.test.ts.
import { normGreek } from '../lib/text';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { guestOf, guestsOn, readGuests } from './guests';

/** The reason every leaver of «Τέλος ΕΣΣΟ…» gets (the command stores it in capitals). */
export const GUEST_END_WHY = 'Τέλος ΕΣΣΟ';

/** True for a man out of the strength who left with «Τέλος ΕΣΣΟ…», also after the series was taken off the settings. */
export const leftAsGuest = (p: Pick<Person, 'active' | 'outWhy' | 'moves'>): boolean => {
  if (p.active) return false;
  const why = p.outWhy || [...(p.moves || [])].reverse().find((m) => m.dir === 'out')?.why || '';
  return normGreek(why) === normGreek(GUEST_END_WHY);
};

/** The state with only the organic soldiers and their statuses; the same object when the unit hosts nobody. */
export function organicState(s: AppState): AppState {
  if (!guestsOn(s.settings)) return s;
  const out = new Set(s.people.filter((p) => guestOf(s.settings, p)).map((p) => p.id));
  if (!out.size) return s;
  return { ...s, people: s.people.filter((p) => !out.has(p.id)), statuses: s.statuses.filter((x) => !out.has(x.pid)) };
}

/** True when a hosted series of `next` has a man in `own` or `stay` that the same series of `prev` did not have. */
export function moreOrganic(prev: AppState['settings'], next: AppState['settings']): boolean {
  if (prev.guests === next.guests) return false;
  const was = readGuests(prev.guests);
  return readGuests(next.guests).some((g) => {
    const old = was.find((x) => x.s === g.s && x.y === g.y);
    const had = new Set([...(old?.own ?? []), ...(old?.stay ?? [])]);
    return !!old && [...(g.own ?? []), ...(g.stay ?? [])].some((id) => !had.has(id));
  });
}
