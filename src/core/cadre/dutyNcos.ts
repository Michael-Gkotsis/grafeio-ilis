// ΗΚΑΙ back page, «Όργανα υπηρεσίας › Υπαξιωματικοί»: the cadre NCOs on duty of the day.
//
// Purpose: `dutyNcos` = the cadre members of the other ranks (not the officers, not the civilian rows) who count on the
//   front page as «Υπηρεσία εντός στρατοπέδου» on the day (a cadre duty like ΕΕΑΣ or ΑΥΔΜ), as «rank last first, …».
// Does NOT: judge the soldiers Λ/Υ and Δ/Υ (`hkOrgans`) or write anything.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: @decision Michael 11/12 (PR 2.23, Q12 / P-063): the NCO of the day counted on the front but was not on the back.
//   The rule is the one of `dutyOfficers` (same column `yp`), for the other group of rows.
// Covering test: test/pr223-hkai-form.test.ts.
import { cadreOn } from '../people/strengthDay';
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { rosterCol } from '../duty/indexes';
import { sideOfListed } from '../people/rankSide';
import { rankTxt } from '../people/ranks';
import { cadreStatusOn, orderedCadre } from './cadre';

/**
 * The cadre NCOs with «Υπηρεσία εντός στρατοπέδου» on day `d`, in the order of the sheet «Στελέχη», as
 * «rank last first» joined by «, ». Empty text = nobody.
 */
export function dutyNcos(s: Pick<AppState, 'cadreList' | 'cadreAbs' | 'settings' | 'cadreDuties'>, d: ISODate): string {
  return orderedCadre(s.cadreList || [])
    .filter(
      (c) =>
        cadreOn(c, d) &&
        sideOfListed(s.settings.lists, c) === 'nco' &&
        (cadreStatusOn(s, c.id, d)?.col || rosterCol(s, c.id, d)) === 'yp',
    )
    .map((c) => [rankTxt(c), c.last, c.first].filter(Boolean).join(' '))
    .join(', ');
}
