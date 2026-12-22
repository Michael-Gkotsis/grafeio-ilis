// The choices of a text column.
//
// Purpose: `optionsOf` = the groups of the soldiers of the strength on a day, with how many are in each.
// Does NOT: read other fields than the group of the column.
// Owner layer: core/tableview (pure).
// Why: a condition «is» compares the group id; the screen shows the label.
// Covering test: test/tableview-filter.test.ts.
import { strengthOn } from '../duty/indexes';
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { colById } from './catalogue';
import { canSplit, splitBy } from './groups';

/** One choice; `id` '' = the soldiers with no value. */
export interface Option {
  id: string;
  label: string;
  n: number;
}

/** The choices of the column `colId` on `day`, in the order of the groups; none when the column is not a text one. */
export function optionsOf(s: AppState, colId: string, day: ISODate): Option[] {
  const key = colById(s, colId)?.group;
  if (!key || !canSplit(s, key)) return [];
  return splitBy(s, key, strengthOn(s, day)).map((g) => ({ id: g.id, label: g.label, n: g.members.length }));
}
