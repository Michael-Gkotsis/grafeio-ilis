// Rules about the shape of the office tree that main and renderer both check.
//
// Purpose: `levelRefusal` (why a level cannot be chosen) and `hasTree` (does the office have a parent or children).
// Does NOT: read or write the org file or draw anything.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: main refuses the change at the boundary and the card shows the same Greek text before it asks.
// Covering test: test/levels-screens.test.ts, test/levels-org.test.ts.
import type { OrgFile, OrgLevel } from './types';

/**
 * The Greek reason this office cannot change to `to`, or null when it can. An office with offices below cannot become
 * «Λόχος / Ίλη»: they would disappear from the screens.
 */
export function levelRefusal(org: OrgFile, to: OrgLevel): string | null {
  if (to === 'company' && org.children.length > 0) {
    const n = org.children.length;
    return (
      'Έχεις ' +
      (n === 1 ? '1 γραφείο' : n + ' γραφεία') +
      ' από κάτω. Αν γίνεις Λόχος / Ίλη, δεν θα φαίνονται πια. Βγάλ’ τα πρώτα από τη λίστα ή άφησε το επίπεδο όπως είναι.'
    );
  }
  return null;
}

/** True when the office has a parent or children: then the screen «Ανταλλαγή» is in the menu. */
export const hasTree = (org: OrgFile | null): boolean => !!org && (!!org.parent || org.children.length > 0);
