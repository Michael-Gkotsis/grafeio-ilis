// The order of the Στελέχη SCREEN: by rank, then name.
//
// Purpose: `byRankName` and `screenCadre`: the list of the Στελέχη page goes from the highest rank down (Επίλαρχος … ΣΤΡ),
//   then surname and name, not by the ΗΚΑΙ row the member was put in.
// Does NOT: change `orderedCadre` (the order of the papers: the Excel «Δυναμικό στελεχών», the officers of the ΗΚΑΙ, the
//   cells of a form) or touch a manual order (`Cadre.pos`): that one wins here too.
// Owner layer: core/cadre (no fs, no Electron, no React).
// Why: P-014: after the import the ΥΠΛΧΟΣ stood between two ΑΝΘΛΧΟΙ, because his ΗΚΑΙ row is the same. The papers keep
//   their own order (hard rule 1), so only the screen changes.
// Covering test: test/pr228-cadre-order.test.ts.
import { collator } from '../lib/text';
import type { Cadre } from '../model/cadreRecord';
import { itemKey } from '../people/ranks';
import { byCadreRank, isManualOrder, orderedCadre } from './cadre';

// The weight of each rank of the app, lowest first. Ranks of one level share a weight (the cavalry and the infantry name:
// ΑΝΘΛΧΟΣ = ΑΝΘΛΓΟΣ, ΥΠΛΧΟΣ = ΥΠΛΓΟΣ, ΙΛΧΟΣ = ΛΓΟΣ, ΕΠΛΧΟΣ = ΤΧΗΣ); ΔΕΑ stands between ΑΛΧΙΑΣ and ΑΝΘΣΤΗΣ like its ΗΚΑΙ row.
const WEIGHT: Record<string, number> = Object.fromEntries(
  (
    [
      [['ΣΤΡ'], 0],
      [['ΔΝΕΑΣ'], 1],
      [['ΛΧΙΑΣ'], 2],
      [['ΕΠΛΧΙΑΣ'], 3],
      [['ΑΛΧΙΑΣ'], 4],
      [['ΔΕΑ'], 5],
      [['ΑΝΘΣΤΗΣ'], 6],
      [['ΑΝΘΛΧΟΣ', 'ΑΝΘΛΓΟΣ'], 7],
      [['ΥΠΛΧΟΣ', 'ΥΠΛΓΟΣ'], 8],
      [['ΙΛΧΟΣ', 'ΛΓΟΣ'], 9],
      [['ΕΠΛΧΟΣ', 'ΤΧΗΣ'], 10],
    ] as [string[], number][]
  ).flatMap(([names, w]) => names.map((n) => [itemKey(n), w])),
);
/** The weight of the rank (0 = lowest), or -1 for a rank the app does not list. */
const placeOf = (c: Cadre): number => WEIGHT[itemKey(c.rank)] ?? -1;

/**
 * Highest rank first, then surname and name; a rank that is not in the list of the app comes after the known ones, in the
 * order of its ΗΚΑΙ row.
 */
export function byRankName(a: Cadre, b: Cadre): number {
  const pa = placeOf(a);
  const pb = placeOf(b);
  if (pa < 0 || pb < 0) return pa < 0 && pb < 0 ? byCadreRank(a, b) : pa < 0 ? 1 : -1;
  return pb - pa || collator.compare(a.last, b.last) || collator.compare(a.first, b.first);
}

/** The cadre as the Στελέχη page lists them: the manual order when somebody was moved, else rank then name. */
export function screenCadre(list: Cadre[]): Cadre[] {
  return isManualOrder(list) ? orderedCadre(list) : [...list].sort(byRankName);
}
