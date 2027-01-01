// Row and header heights of the two tables of the «Οπλισμός» screen.
// Purpose: `ROW_H`, `ROW_COMPACT`, `WHEAD` (tab «Όπλα») and `MV_HEAD` (tab «Κινήσεις»), shared by the rows, the
//   headers, the virtual lists and the «go to row» helper.
// Does NOT: draw anything or hold state.
// Owner layer: renderer/pages/weapons. Why: moved verbatim from screens/weapons.ts and screens/weaponMoves.ts
//   (Phase 6); the values are measured for the 1366 px screen.
// Covering test: test/perf.test.ts (rows in the page), test/screens-main.test.ts (markup).

/** Row height of «Όπλα ανά άτομο» in px, and in the compact density. The columns are in ui/weaponsTable.css. */
export const ROW_H = 36;
/** Row height in the compact density (px). */
export const ROW_COMPACT = 32;
/** Header height of «Όπλα ανά άτομο» in px. */
export const WHEAD = 32;

/** Header height of the «Κινήσεις» table in px (its rows are as high as those of «Όπλα ανά άτομο»). */
export const MV_HEAD = 32;
