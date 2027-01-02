// ΗΚΑΙ back page, «Όργανα υπηρεσίας › Υπαξιωματικοί»: the cadre NCOs on duty of the day.
//
// Purpose: `dutyNcos` = the cadre members of the other ranks (not the officers, not the civilian rows) who count on the
//   front page as «Υπηρεσία εντός στρατοπέδου» on the day (a cadre duty like ΕΕΑΣ or ΑΥΔΜ), as «rank last first, …».
// Does NOT: write the lines of Λ/Υ and Δ/Υ (`hkOrgans` says who is on them; who is there is left out here) or anything.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: @decision Michael 11/12 (PR 2.23, Q12 / P-063): the NCO of the day counted on the front but was not on the back.
//   The rule is the one of `dutyOfficers` (same column `yp`), for the other group of rows.
// Covering test: test/pr223-hkai-form.test.ts.
import { cadreOn } from '../people/strengthDay';
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { rosterCol, seatMap } from '../duty/indexes';
import { hkOrganLists } from '../hkai/hkOrgans';
import { sideOfListed } from '../people/rankSide';
import { rankTxt } from '../people/ranks';
import { cadreStatusOn, orderedCadre } from './cadre';

/**
 * The cadre NCOs with «Υπηρεσία εντός στρατοπέδου» on day `d`, in the order of the sheet «Στελέχη», as
 * «rank last first» joined by «, ». Empty text = nobody.
 */
export function dutyNcos(s: AppState, d: ISODate): string {
  const organs = hkOrganLists(s, d);
  const people = seatMap(s);
  // already on a line of their own: a member of the cadre who serves as Λ/Υ or Δ/Υ
  const named = new Set([...organs.ly, ...organs.dy].map((id) => people.get(id)?.cid));
  return orderedCadre(s.cadreList || [])
    .filter(
      (c) =>
        !named.has(c.id) &&
        cadreOn(c, d) &&
        sideOfListed(s.settings.lists, c) === 'nco' &&
        (cadreStatusOn(s, c.id, d)?.col || rosterCol(s, c.id, d)) === 'yp',
    )
    .map((c) => [rankTxt(c), c.last, c.first].filter(Boolean).join(' '))
    .join(', ');
}
