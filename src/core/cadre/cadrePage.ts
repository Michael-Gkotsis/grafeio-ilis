// Which status page a cadre status belongs to (PA.2).
// Purpose: `cadrePageOf` maps the ΗΚΑΙ column of a cadre status kind to one of the four status pages
//   «Ιατρικά», «Ποινές», «Άδειες», «Κινήσεις».
// Does NOT: read the state, list the statuses or know the screens; it changes no ΗΚΑΙ count or paper.
// Owner layer: core/cadre (pure; no fs, no Electron, no React).
// Why: the cadre have no medical, penalty or leave records of their own, only the kinds of `CADRE_ABS` (and the user's
//   own kinds) that sit in a ΗΚΑΙ column. The status pages show them next to the soldiers by this one rule.
// Covering test: test/pa2-cadre-page.test.ts.
import type { UserLists } from '../model/lists';

/** The four status pages that can show cadre statuses (the cadre have no requests). */
export type CadrePage = 'med' | 'pun' | 'leave' | 'kin';

const MED_COLS: readonly string[] = ['ey', 'nos'];
const PUN_COLS: readonly string[] = ['tim'];
const LEAVE_COLS: readonly string[] = ['ka', 'an', 'eid'];

/**
 * The page of a cadre status.
 * @param col - the ΗΚΑΙ column of the kind (`CadreStatus.col`; '' for a kind with no column)
 * @param _lists - kept for the callers that have the lists at hand; the rule does not read them: an own column of the
 *   user is never a medical, penalty or leave column, so it falls in the last case like the rest
 * @returns `ey`, `nos` = 'med'; `tim` = 'pun'; `ka`, `an`, `eid` = 'leave'; every other column (os, mag, sid, kin, prat,
 *   fp, fyl, apal, ekp, allh, yp, adik, own columns, '') = 'kin'
 * @decision Michael 15/12 (PA.2, Q9): what is not medical, penalty or leave says where the member is now, so it is a move.
 */
export function cadrePageOf(col: string | undefined, _lists?: UserLists): CadrePage {
  const c = col || '';
  if (MED_COLS.includes(c)) return 'med';
  if (PUN_COLS.includes(c)) return 'pun';
  if (LEAVE_COLS.includes(c)) return 'leave';
  return 'kin';
}
