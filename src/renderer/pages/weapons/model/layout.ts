// Column grids and row heights of the two tables of the «Οπλισμός» screen.
// Purpose: `ROW_H`, `ROW_COMPACT`, `WHEAD` (tab «Όπλα») and `MV_GRID`, `MV_MIN`, `MV_HEAD`, `MV_ROW` (tab
//   «Κινήσεις»), shared by the rows, the headers, the virtual lists and the «go to row» helper.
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

/** Columns of the «Κινήσεις» tab: fit 1366 px, names, reasons and buttons are not cut (Michael, 24/10). */
export const MV_GRID =
  '36px minmax(150px,1.4fr) 104px minmax(150px,1fr) 116px minmax(120px,1fr) 116px minmax(100px,.6fr) 212px';
/** Minimum width of the «Κινήσεις» table in px. */
export const MV_MIN = 1104;
/** Header height of the «Κινήσεις» table in px. */
export const MV_HEAD = 40;
/** Row height of the «Κινήσεις» table in px. */
export const MV_ROW = 50;
