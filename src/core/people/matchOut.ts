// Finding the man a row of the sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» means.
//
// Purpose: `matchOutRow`: one man by surname + name (+ rank when the row has one), the father's name on a tie.
// Does NOT: match by ΑΣΜ (the sheet has none) or change anything.
// Owner layer: core/people (pure: no fs, no Electron, no React); imports core/lib.
// Why: P-240: such a row made a second person. The file reader (core/excel-in/roster.ts) and the import (core/commands)
//   must find the same man, so both use this one function.
// Covering test: test/pr12-import-never-deletes.test.ts.
import { normGreek } from '../lib/text';

interface Named {
  rank: string;
  last: string;
  first: string;
  father: string;
}

/**
 * The man in `list` that the row `r` means: same surname and name (and the same rank when the row has one); with two
 * or more, the father's name decides.
 * @returns the man, or `null` when none or two match
 */
export function matchOutRow<T extends Named>(list: T[], r: Named): T | null {
  const nm = (x: Named) => normGreek(x.last + '|' + x.first);
  const same = list.filter((p) => nm(p) === nm(r) && (!r.rank || normGreek(p.rank) === normGreek(r.rank)));
  if (same.length === 1) return same[0];
  const byFather = r.father ? same.filter((p) => normGreek(p.father) === normGreek(r.father)) : [];
  return byFather.length === 1 ? byFather[0] : null;
}
