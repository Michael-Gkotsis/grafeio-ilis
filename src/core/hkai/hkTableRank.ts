// «Μετρά ως» in the own ΗΚΑΙ table: the order of its rank rows and the people of each one (PR 3 of the 2027 ranks).
//
// Purpose: `movedRowsOf` = the ΗΚΑΙ rows of the day, moved as on the app's form; `peopleOfRow` = who is in one of them.
// Does NOT: count or draw anything (hkTable.ts) or decide the group (core/people/rankSide.ts).
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: @decision Michael 22/12: the own table follows the choice like the app's form; hkTable.ts is at its size limit.
// Covering test: test/ranks-side.test.ts.
import { type HkWho, movedOf } from '../duty/hkaiCount';
import type { UserLists } from '../model/lists';
import type { AppState } from '../model/state';
import { type HkRows, hkRowsOf } from '../people/hkRows';
import { isMoved } from '../people/rankSide';
import { baseRow, secondKey, withMovedRows } from './hkMovedRows';

/**
 * The rows of the ΗΚΑΙ on that day (only rank rows have the group sums, so only they move). `fixed` = the typed cadre
 * numbers of each row, which keep a row from leaving whole.
 */
export function movedRowsOf(s: AppState, by: string, who: HkWho[], fixed: Record<string, number>): HkRows {
  const R = hkRowsOf(s.settings.lists);
  const moved = by === 'rank' ? movedOf(s.settings.lists, who) : undefined;
  if (!moved) return R;
  const size = (row: string) => (fixed[row] || 0) + who.filter((w) => w.row === row).length;
  const rank = Object.fromEntries(Object.keys(moved).map((r) => [r, { n: size(r), attached: 0, c: {} }]));
  return withMovedRows(R, rank, moved).R;
}

/** The people of the row `key` among `rows`: all of its ΗΚΑΙ row, or only the moved / not moved half of a split one. */
export function peopleOfRow(lists: UserLists | undefined, who: HkWho[], rows: string[], key: string): HkWho[] {
  const row = baseRow(key);
  const split = rows.includes(secondKey(row));
  return who.filter((w) => w.row === row && (!split || isMoved(lists, w) === (key !== row)));
}
