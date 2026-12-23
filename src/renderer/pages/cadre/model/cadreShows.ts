// What the Στελέχη pages may speak about.
//
// Purpose: `cadreShows` says whether the ΗΚΑΙ, the duties of the soldiers and the duties of the cadre are named.
// Does NOT: hide a tab (shown.ts does that) or change a rule or a stored value.
// Owner layer: renderer/pages/cadre/model. Why: a closed function is not named or asked about (@decision Michael 23/12).
// Covering test: test/closed-inside.test.ts.
import type { Settings } from '../../../../shared/domain';
import { fnShown, sideShown } from '../../../shared/lib/functions';

/** `soldiers`: the seats of the soldiers may be named. `duty`: the duties of the cadre. */
export function cadreShows(st: Pick<Settings, 'hide'>) {
  return {
    hkai: fnShown(st, 'hkai'),
    soldiers: fnShown(st, 'guard') && sideShown(st, 'p'),
    duty: fnShown(st, 'cadre.duty'),
  };
}

/** What {@link cadreShows} returns. */
export type CadreShows = ReturnType<typeof cadreShows>;
