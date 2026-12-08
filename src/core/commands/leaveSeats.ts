// Seats of people who leave the strength: empty them from a day on.
//
// Purpose: `seatsOf` (which seats a set of people hold from a day on) and `leaveSeats` (empties them).
// Does NOT: change the person (the caller sets `active`), touch past days or the exits (`outs`).
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model and `guards.ts`.
// Why: the card «Εκτός δύναμης» (`updatePerson`) and the roster import must empty the same seats the same way;
//   one function keeps them equal (P-240: men put out by the import kept their seats).
// Covering test: test/pr12-import-never-deletes.test.ts, test/out-from-card.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { setGuard } from './guards';

/** The seats `{ d, k }` held by the given people on `from` and later days (past days stay as they were). */
export function seatsOf(
  s: Pick<AppState, 'guards'>,
  ids: ReadonlySet<number>,
  from: ISODate,
): { d: ISODate; k: string }[] {
  return Object.keys(s.guards)
    .filter((d) => d >= from)
    .flatMap((d) =>
      Object.entries(s.guards[d] || {})
        .filter(([, pid]) => ids.has(pid))
        .map(([k]) => ({ d, k })),
    );
}

/** Empties the seats of the given people from `from` on. @returns the new state and the number of seats emptied */
export function leaveSeats(s: AppState, ids: ReadonlySet<number>, from: ISODate): { state: AppState; count: number } {
  const gone = seatsOf(s, ids, from);
  return { state: gone.reduce((st, x) => setGuard(st, x.d, x.k, null), s), count: gone.length };
}
