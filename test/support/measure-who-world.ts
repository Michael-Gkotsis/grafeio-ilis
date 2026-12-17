// A small world for the people of a measure: a state with 3 cadre members and known absences (frozen day TODAY).
// Purpose: `cadreWorld()` gives the state; the leaves are listed below so the tests count by hand.
// Does NOT: render anything.
import type { AppState } from '../../src/shared/domain';
import { fakeState } from '../fixtures';

/** The day of the world. */
export const WORLD_DAY = '2026-10-15';
/**
 * Cadre: ΛΓΟΣ Α (two leaves: ka 05/10–08/10 and ka 12/10–13/10, so 6 days and ONE person), ΕΠΧΙΑΣ Β (ey 14/10–15/10),
 * ΑΝΘΣΤΗΣ Γ (only «Δεν θέλει υπηρεσία»: never an absence).
 */
export function cadreWorld(): AppState {
  const s = fakeState(16);
  const m = (id: string, rank: string, last: string) => ({ id, rank, hk: 'off', last, first: 'Χ', active: true });
  const abs = (id: string, cid: string, kind: string, from: string, to: string) => ({ id, cid, kind, from, to });
  return {
    ...s,
    cadreList: [m('1', 'ΛΓΟΣ', 'ΑΛΦΑ'), m('2', 'ΕΠΧΙΑΣ', 'ΒΗΤΑ'), m('3', 'ΑΝΘΣΤΗΣ', 'ΓΑΜΜΑ')],
    cadreAbs: [
      abs('a1', '1', 'ka', '2026-10-05', '2026-10-08'),
      abs('a2', '1', 'ka', '2026-10-12', '2026-10-13'),
      abs('a3', '2', 'ey', '2026-10-14', '2026-10-15'),
    ],
    cadreNoDuty: [abs('n1', '3', 'x', '2026-10-01', '2026-10-31')],
  } as unknown as AppState;
}
