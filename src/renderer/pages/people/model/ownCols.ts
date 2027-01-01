// The own columns of the list («Στήλες…»): their keys and widths.
//
// Purpose: `OWN_COL` (the prefix of a column key `own:<fieldId>`) and the widths of such a column.
// Does NOT: choose which fields are columns (features/own-find `useOwnCols`) or draw them.
// Owner layer: renderer/pages/people. Why: view.ts (grid) and sort.ts (headings) share them.
// Covering test: test/own-fields-find.test.ts.

export const OWN_COL = 'own:';
/** `[css track, minimum px]` of an own column on a wide screen. */
export const OWN_W: [string, number] = ['minmax(100px,1fr)', 100];
/** The same below 1280px. */
export const OWN_WN: [string, number] = ['minmax(80px,1fr)', 80];
