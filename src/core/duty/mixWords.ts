// The words of the weapon badges of a service: «Ένοπλη · χαλαρά», «1 άοπλη θέση · αυστηρά», «Αυστηρά άοπλη».
// Purpose: ONE pure source for the row badges of Υπηρεσίες › Ρύθμιση and the head of a Σ.Ι. column (PD.1 left-over).
// Does NOT: change any rule (`buildPosts` and `unarmed.ts` decide what «Αυστηρά» / «Χαλαρά» do) or any paper.
// Owner layer: core/duty. Why: both the guard page and the duty-blocks feature may import core; a page may not be
//   imported by a feature.
// Choice (stream P review, 17/12): the default (strict armed seats, loose unarmed seats) adds no word, so the badges of
//   every existing unit stay as they were; only «χαλαρά» on armed seats and «αυστηρά» on unarmed seats of an armed duty are said.
// Covering test: test/pg3-badges.test.ts.
import type { BlockDef } from '../model/duty';

/** The fields of a service the words read. */
export type MixBlock = Pick<BlockDef, 'armed'> &
  Partial<Pick<BlockDef, 'only' | 'who' | 'kind' | 'armLoose' | 'unarmedStrict'>>;

/** Tooltip of «χαλαρά» on the armed seats. */
export const LOOSE_TIP =
  'Χαλαρά: μπαίνουν πρώτα οι ένοπλοι. Αν δεν υπάρχει ελεύθερος ένοπλος, μπαίνει άοπλος, με προειδοποίηση.';
/** Tooltip of «αυστηρά» on the unarmed seats of an armed duty. */
export const STRICT_TIP =
  'Αυστηρά: οι άοπλες θέσεις γεμίζουν πρώτα με άοπλους. Ένοπλος μπαίνει μόνο αν δεν υπάρχει ελεύθερος άοπλος, με προειδοποίηση.';

/** PD.1 counts the two flags only in an armed duty of soldiers that is not the Λ/Υ block. */
const counts = (b: MixBlock): boolean => !!b.armed && b.kind !== 'ly' && b.who !== 'cadre';

/** «Αυστηρά άοπλη» (main #527): only an unarmed duty of soldiers; a stale `only` of an armed duty means nothing. */
export const strictUnarmed = (b: MixBlock): boolean => b.only === 'unarmed' && !b.armed && b.who !== 'cadre';

/** The weapon badge of a row: «Ένοπλη», «Ένοπλη · χαλαρά», «Αυστηρά άοπλη» or «Άοπλη», with the tip for a new word. */
export function weaponBadge(b: MixBlock): { text: string; tone: 'info' | 'ok' | 'outline'; tip?: string } {
  if (b.armed) {
    return counts(b) && b.armLoose
      ? { text: 'Ένοπλη · χαλαρά', tone: 'info', tip: LOOSE_TIP }
      : { text: 'Ένοπλη', tone: 'info' };
  }
  return strictUnarmed(b) ? { text: 'Αυστηρά άοπλη', tone: 'ok' } : { text: 'Άοπλη', tone: 'outline' };
}

/** The badge of the unarmed seats of an armed duty: «1 άοπλη θέση», «2 άοπλες θέσεις · αυστηρά». */
export function unarmedSeatsBadge(b: MixBlock, n: number): { text: string; tip?: string } {
  const base = n + (n === 1 ? ' άοπλη θέση' : ' άοπλες θέσεις');
  return counts(b) && b.unarmedStrict ? { text: base + ' · αυστηρά', tip: STRICT_TIP } : { text: base };
}

/** The word of the column head in the Σ.Ι. tables: «ένοπλη», «ένοπλη · χαλαρά», «αυστηρά άοπλη» or `''`. */
export function headWord(b: MixBlock): string {
  if (b.armed) return counts(b) && b.armLoose ? 'ένοπλη · χαλαρά' : 'ένοπλη';
  return strictUnarmed(b) ? 'αυστηρά άοπλη' : '';
}
