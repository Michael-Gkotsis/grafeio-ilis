// Rules about the shape of the office tree that main and renderer both check.
//
// Purpose: `tierRefusal` (why a tier cannot be chosen), `levelRefusal` (the same for an old level) and `hasTree`
//   (does the office have a parent or children).
// Does NOT: read or write the org file or draw anything.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: main refuses the change at the boundary and the card shows the same Greek text before it asks.
// Covering test: test/levels-screens.test.ts, test/levels-org.test.ts, test/levels-choose-tiers.test.ts.
import type { OrgFile, OrgLevel } from './types';
import { TIERS, tierOf, tierRow } from './tiers';

/**
 * The Greek reason this office cannot become the tier `to`, or null when it can. The tier must stay above the tier of
 * every office below (else they would disappear from the screens) and under the tier of the office above. `org.below`
 * (offices that a later phase may add) is read too when it exists. The main-desk rule is in `patchOrg`, not here.
 * @param to - one of the six tiers; any other number is refused
 */
export function tierRefusal(org: OrgFile, to: number): string | null {
  const row = TIERS.find((r) => r.tier === to);
  if (!row) return 'Αυτό το επίπεδο δεν υπάρχει.';
  const below = [...org.children, ...((org as { below?: OrgFile['children'] }).below ?? [])];
  if (below.some((c) => tierOf(c) >= to)) {
    const n = below.length;
    return (
      'Έχεις ' +
      (n === 1 ? '1 γραφείο' : n + ' γραφεία') +
      ' από κάτω. Αν γίνεις ' +
      row.title +
      ', δεν θα φαίνονται πια. Βγάλ’ τα πρώτα από τη λίστα ή άφησε το επίπεδο όπως είναι.'
    );
  }
  if (org.parent && tierOf(org.parent) <= to) {
    return (
      'Το γραφείο πάνω από εσένα είναι ' +
      tierRow(org.parent).title +
      '. Το δικό σου επίπεδο πρέπει να είναι χαμηλότερο.'
    );
  }
  return null;
}

/**
 * The Greek reason this office cannot change to the old level `to` (it means the default tier of that level), or null.
 * Kept for the callers that know only the three old levels.
 */
export function levelRefusal(org: OrgFile, to: OrgLevel): string | null {
  return tierRefusal(org, tierRow(to).tier);
}

/** True when the office has a parent or children: then the screen «Ανταλλαγή» is in the menu. */
export const hasTree = (org: OrgFile | null): boolean => !!org && (!!org.parent || org.children.length > 0);
