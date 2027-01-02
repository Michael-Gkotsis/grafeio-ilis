// «Λήξεις» of a total: the ends of each office, found as that office finds them, in one list.
//
// Purpose: `joinedEnds` = the rows of each office of a joined state (`officeStates`), sorted like `endsOf`, each with
//   its office.
// Does NOT: find ends itself (ends.ts) or join states (core/org/merge.ts).
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: the names of the lists and the days of warning belong to an office, so one `endsOf` on the joined state would
//   judge an office by the rules of another.
// Covering test: test/levels-total-ends.test.ts.
import { officeStates } from '../cadre/officeOf';
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { compareEnds, endsOf } from './ends';
import type { EndRow } from './types';

export { officeStates };

const cache = new WeakMap<AppState, Map<string, EndRow[]>>();

/** The rows of every office of `joined` from `today` up to `today + days`, and the late ones; kept for the same state. */
export function joinedEnds(joined: AppState, today: ISODate, days: number): EndRow[] {
  const byRange = cache.get(joined) ?? new Map<string, EndRow[]>();
  cache.set(joined, byRange);
  const k = today + '|' + days;
  let rows = byRange.get(k);
  if (!rows) {
    const parts = joined.joined!.parts;
    rows = officeStates(joined)
      .flatMap((state, i) => {
        const office = { id: parts[i].id, name: parts[i].name };
        return endsOf(state, today, days).map((r): EndRow => ({ ...r, key: office.id + '|' + r.key, office }));
      })
      .sort(compareEnds);
    byRange.set(k, rows);
  }
  return rows;
}
