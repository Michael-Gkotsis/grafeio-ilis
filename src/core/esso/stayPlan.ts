// «Νέα ΕΣΣΟ…»: what the window says goes, and the arrival day of the men of the new file (PR 2.2, P-245, P-250).
//
// Purpose: `leavePlan` / `leaveText` (who goes, seats emptied from today: «Φεύγουν 112 στρατιώτες. Αδειάζουν 14 θέσεις από
//   σήμερα (9 σήμερα).»), `markArrivals` (the men of the new file get the first day of the series as arrival day, and the ΕΣΣΟ).
// Does NOT: decide what the men who stay keep (stayers.ts) or change a state by itself.
// Owner layer: core/esso (pure: no fs, no Electron, no React); reuses `seatsOf` of core/commands/leaveSeats.
// Why: the ΗΚΑΙ/ΗΚΑΛ «ΕΓΓΡΑΦΕΣ» of the first day must name the men who arrive, not the men who stay (P-250); apart from
//   stayers.ts because `esso.ts` imports that file and this one imports `esso.ts` (no import cycle).
// Covering test: test/pr22-esso-stay.test.ts.
import { seatsOf } from '../commands/leaveSeats';
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { essoPersonTxt, type Esso } from './esso';

/** What the window says about the men who go. */
export interface LeavePlan {
  /** Soldiers in strength who are not ticked. */
  going: number;
  /** Seats of those men from `today` on that become empty. */
  seats: number;
  /** Of those, the seats of `today`. */
  seatsToday: number;
}

/**
 * «Φεύγουν 112 στρατιώτες. Αδειάζουν 14 θέσεις από σήμερα (9 σήμερα).»: the numbers.
 * @param stay ids of the men ticked as staying
 */
export function leavePlan(s: AppState, stay: ReadonlySet<number>, today: ISODate): LeavePlan {
  const go = new Set(s.people.filter((p) => p.active && !stay.has(p.id)).map((p) => p.id));
  const seats = seatsOf(s, go, today);
  return { going: go.size, seats: seats.length, seatsToday: seats.filter((x) => x.d === today).length };
}

/** The sentence of the window for a `LeavePlan`. `withSeats` false = the office has no duties: only who goes. */
export function leaveText(p: LeavePlan, withSeats = true): string {
  const men = p.going === 1 ? 'Φεύγει 1 στρατιώτης' : 'Φεύγουν ' + p.going + ' στρατιώτες';
  if (!withSeats) return men + '.';
  if (!p.seats) return men + '. Δεν αδειάζει καμία θέση από σήμερα.';
  const seats = p.seats === 1 ? 'Αδειάζει 1 θέση' : 'Αδειάζουν ' + p.seats + ' θέσεις';
  return men + '. ' + seats + ' από σήμερα (' + p.seatsToday + ' σήμερα).';
}

/**
 * The men of the new file (everyone in strength who was not there before) get the first day of the series as
 * arrival day, and the ΕΣΣΟ of the wizard when the file did not say one. Men who stay keep their own data.
 * @param before the ids that were in the state before the file came in
 */
export function markArrivals(s: AppState, before: ReadonlySet<number>, e: Esso, day: ISODate): AppState {
  const mark = (p: Person): Person =>
    before.has(p.id) || !p.active
      ? p
      : { ...p, ...(p.inOn ? {} : { inOn: day }), ...(p.essos ? {} : { essos: essoPersonTxt(e) }) };
  return { ...s, people: s.people.map(mark) };
}
