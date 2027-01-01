// What `When.skip` leaves out of the rows of «Λήξεις».
//
// Purpose: `endSkipped` (the whole row: its kind, or its kind of cadre absence) and `endWhoSkipped` (one person: his side).
// Does NOT: find the ends (core/ends) or decide which words are closed (the screen does).
// Owner layer: core/tableview (pure).
// Why: the records of «Λήξη» (things/end.ts) and the day numbers of «Λήξεις» (catalogueDayEnds.ts) must leave out the same rows.
// Covering test: test/day-numbers-equality.test.ts.
import { cadrePageOf } from '../cadre/cadrePage';
import { cadreStatusOf } from '../cadre/cadre';
import type { EndRow, EndWho } from '../ends/types';
import type { AppState } from '../model/state';

/** The words of `when.skip` that leave a row out: its kind, or its kind of cadre absence. */
export function endSkipped(s: AppState, r: EndRow, skip: ReadonlySet<string>): boolean {
  if (skip.has('end:' + r.kind)) return true;
  const id = r.refs.flatMap((x) => (x.t === 'cadreAbs' ? [x.id] : []))[0];
  const abs = id !== undefined && (s.cadreAbs || []).find((a) => a.id === id);
  const lists = s.settings.lists;
  return !!abs && skip.has('end:cadre:' + cadrePageOf(cadreStatusOf(abs, lists).col, lists));
}

/** The side of this person is closed. */
export const endWhoSkipped = (x: EndWho | null, skip: ReadonlySet<string>): boolean =>
  skip.has(x?.cadre ? 'side:c' : 'side:p');
