// The words of the two directions of a sort, for the column menu and the tab «Ταξινόμηση».
//
// Purpose: `sortDirs(col)` = the two directions in the order they are offered, in words that fit the column.
// Does NOT: sort (core/tableview does).
// Owner layer: renderer/features/table-conds (pure). Why: «Αναλύσεις» and Έντυπα say the same thing.
// Covering test: test/tableview-headmenu.test.ts.
import type { ColDef, TableDef } from '../../../../core/tableview';

/** One direction of a sort with its words. */
export interface SortDir {
  dir: NonNullable<TableDef['sort']>['dir'];
  label: string;
}

/** Words are A to Ω first, dates and numbers the newest and the largest first for numbers, the oldest first for dates. */
export function sortDirs(col: ColDef): SortDir[] {
  if (col.date)
    return [
      { dir: 'up', label: 'Από την πιο παλιά μέρα' },
      { dir: 'down', label: 'Από την πιο νέα μέρα' },
    ];
  if (col.val === 'text')
    return [
      { dir: 'up', label: 'Α → Ω' },
      { dir: 'down', label: 'Ω → Α' },
    ];
  return [
    { dir: 'down', label: 'Από το μεγαλύτερο' },
    { dir: 'up', label: 'Από το μικρότερο' },
  ];
}
