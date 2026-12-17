// Purpose: `ownColumnKinds` = the own ΗΚΑΙ columns («Δικές μου στήλες») that are also cadre statuses.
// Does NOT: draw anything or store anything. Called by `cadreAbsKinds` in kinds.ts.
// Owner layer: core/people. Why: user report 17/12, an own column was missing from the status dropdowns.
// Covering test: test/own-col-cadre-status.test.ts
import type { UserLists } from '../model/lists';
import { hkColsOf } from './hkRows';
import { itemKey, listRows } from './ranks';

/**
 * Every own ΗΚΑΙ column («Δικές μου στήλες») that no row of «Καταστάσεις στελεχών» already uses is a cadre status of its own,
 * derived at read time and never stored (user report 17/12: an own column was missing from the status dropdowns). The code is
 * the column name, like an own item. A column whose name an item already has is left out; «Απόκρυψη» of that name hides it.
 */
export function ownColumnKinds(lists: UserLists | undefined, all: boolean): [string, string, string][] {
  const own = hkColsOf(lists);
  if (!own.length) return [];
  const rows = listRows(lists, 'cadreAbs');
  const names = new Set(rows.map((r) => itemKey(r.name)));
  const cols = new Set(rows.map((r) => r.col).filter(Boolean));
  const hidden = new Set((lists?.cadreAbs?.hide || []).map(itemKey));
  return own
    .filter((x) => !cols.has(x.key) && !names.has(itemKey(x.name)) && (all || !hidden.has(itemKey(x.name))))
    .map((x) => [x.name, x.name, x.key] as [string, string, string]);
}
