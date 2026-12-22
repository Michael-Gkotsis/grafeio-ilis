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
import type { UserLists } from '../model/lists';
import { guessHkKnown } from '../people/hkRows';
import { itemKey } from '../people/ranks';
import { byCadreRank, isManualOrder, orderedCadre, rankSub } from './cadre';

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
// the same levels by ΗΚΑΙ row, for a rank the app does not list but whose row it can tell
const ROW_WEIGHT: Record<string, number> = {
  Δεκανείς: 1,
  Λοχίες: 2,
  Επιλοχίες: 3,
  Αρχιλοχίες: 4,
  ΔΕΑ: 5,
  Ανθυπασπιστές: 6,
  'Ανθυπίλαρχοι-Ανθλγοι': 7,
  Ίλαρχοι: 9,
  Επίλαρχοι: 10,
  'ΕΠΟΠ Στρατιώτης': 0,
  'ΟΒΑ Στρατιώτης': 0,
  Στρατιώτες: 0,
};
/**
 * The place of a member by his rank (higher = higher): the level times 10 plus the place inside the level (Β΄, Α΄, by
 * selection); -1 when not even the ΗΚΑΙ row of the rank is known.
 */
function placeOf(c: Cadre, lists?: UserLists): number {
  const sub = rankSub(c.rank);
  const step = sub ? itemKey(c.rank).split(' ')[0] : itemKey(c.rank);
  const own = WEIGHT[step];
  if (own != null) return own * 10 + sub;
  const row = guessHkKnown(c.rank, lists, c.origin);
  const w = row == null ? undefined : ROW_WEIGHT[row];
  return w == null ? -1 : w * 10;
}

/**
 * Highest rank first, then surname and name. A rank the app does not list stands with its ΗΚΑΙ row; one with no row
 * comes after all others, in the order of the row the member was put in.
 */
export function byRankName(a: Cadre, b: Cadre, lists?: UserLists): number {
  const pa = placeOf(a, lists);
  const pb = placeOf(b, lists);
  if (pa < 0 || pb < 0) return pa < 0 && pb < 0 ? byCadreRank(a, b) : pa < 0 ? 1 : -1;
  return pb - pa || collator.compare(a.last, b.last) || collator.compare(a.first, b.first);
}

/** The cadre as the Στελέχη page lists them: the manual order when somebody was moved, else rank then name. */
export function screenCadre(list: Cadre[], lists?: UserLists): Cadre[] {
  return isManualOrder(list) ? orderedCadre(list) : [...list].sort((a, b) => byRankName(a, b, lists));
}
