// The fold rule of the menu groups «Καταστάσεις» (PA.1) and «Χαρτιά και υλικό».
// Purpose: pure functions: `fitsWindow` (does the OPEN menu fit the height of its column?), `isFolded` (user choice, else
//   the fit), `foldAfterRoute` (the route going to a page of the group opens it) and `foldTotal` (the number on the folded row).
// Does NOT: measure anything or hold state (useNavFold.ts does) and never saves the fold (screen state only, no storage key).
// Owner layer: renderer/app. Why: the rule must be testable without a layout; the measuring hook only feeds it numbers.
// Covering test: test/pa1-menu-group.test.ts.

/** What the column looks like when the group is OPEN: `needed` = its scroll height, `available` = its client height (both px). */
export interface FoldMeasure {
  needed: number;
  available: number;
}

/**
 * The open menu fits when its content is not taller than its column (no scroll bar).
 * @decision Michael 15/12 (card, «Group folds on small windows»): fits = open, does not fit = folded (1366×698 and 1024×768 fold).
 */
export const fitsWindow = ({ needed, available }: FoldMeasure): boolean => needed <= available;

/**
 * The group is folded when the user said so for this run of the app, else when the open menu does not fit and the page
 * shown is not one of the group (on a short window the group opens while you are on its pages and folds again after).
 * @param user - the user's last press on the title (true = folded), or null when he never pressed it
 * @param fits - {@link fitsWindow} of the open menu
 * @param inGroup - the route is a page of the group
 */
export const isFolded = (user: boolean | null, fits: boolean, inGroup = false): boolean => user ?? (!fits && !inGroup);

/**
 * The user's choice after the route changed: going to a page of the group forgets a fold the user made (so the group
 * opens); an «open» press stays; a route outside the group leaves the choice as it is.
 * @param user - the choice before the change
 * @param inGroup - the new route is one of the pages of the group
 */
export const foldAfterRoute = (user: boolean | null, inGroup: boolean): boolean | null =>
  inGroup && user === true ? null : user;

/**
 * The number on the folded row: the sum of the counts of the rows that are shown.
 * @param counts - number by row key (a missing key is 0)
 * @param shownKeys - the keys of the rows the menu draws (a hidden tab does not count)
 */
export const foldTotal = (counts: Readonly<Record<string, number>> | undefined, shownKeys: readonly string[]): number =>
  shownKeys.reduce((sum, key) => sum + (counts?.[key] ?? 0), 0);
