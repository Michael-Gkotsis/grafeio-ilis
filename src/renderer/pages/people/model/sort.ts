// The order of the soldiers list: the sorted column and its heading marks.
//
// Purpose: `sortRows`, `nextSort`, `ariaSort`, `sortArrow`.
// Does NOT: filter (view.ts) or keep the choice (the route param `sort`).
// Owner layer: renderer/pages/people. Why: moved out of view.ts (file size) when own columns got a sort.
// Covering test: test/people-page-view.test.ts, test/own-fields-find.test.ts.
import type { Person } from '../../../../shared/domain';
import type { UserLists } from '../../../../shared/ranks';
import { siOf } from '../../../../shared/si';
import { collator } from '../../../../shared/text';
import type { OwnField } from '../../../../core/model/ownField';
import { ownCompare } from '../../../../core/people/ownFilter';
import { OWN_COL } from './ownCols';

/** The sort kept in the route params: column key and direction (1 up, -1 down). */
export type SortState = { k: string; dir: number };
/** Sort of a fresh screen: by last name, A to Z. */
export const DEF_SORT: SortState = { k: 'last', dir: 1 };

/** The value a column sorts by (room 99 = none, ΔΝ yes first, the Σ.Ι. as written). */
const sortValue = (p: Person, k: string, lists?: UserLists): string => {
  if (k === 'room') return String(p.room ?? 99).padStart(2, '0');
  if (k === 'dn') return p.dn ? '0' : '1';
  if (k === 'si') return siOf(p, lists).text;
  return String((p as unknown as Record<string, unknown>)[k] ?? '');
};

/**
 * The rows in the chosen order. A search on the default sort keeps the order the search gave (best match first).
 * @param list - the filtered people
 * @param sort - column and direction
 * @param searching - true while the search box has text
 */
export function sortRows(
  list: Person[],
  sort: SortState,
  searching: boolean,
  lists?: UserLists,
  own: readonly OwnField[] = [],
): Person[] {
  if (searching && sort.k === 'last' && sort.dir === 1) return list;
  const field = own.find((f) => OWN_COL + f.id === sort.k);
  const main = (a: Person, b: Person): number =>
    field
      ? ownCompare(field, 'p:' + a.id, 'p:' + b.id, sort.dir)
      : collator.compare(sortValue(a, sort.k, lists), sortValue(b, sort.k, lists)) * sort.dir;
  return [...list].sort(
    (a, b) => main(a, b) || (collator.compare(a.last, b.last) || collator.compare(a.first, b.first)) * sort.dir,
  );
}

/** The sort after a click on a heading: same column flips the direction, another column starts upwards. */
export const nextSort = (sort: SortState, k: string): SortState =>
  sort.k === k ? { k, dir: -sort.dir } : { k, dir: 1 };

/** `aria-sort` of a heading button. */
export const ariaSort = (sort: SortState, k: string): 'ascending' | 'descending' | 'none' =>
  sort.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none';

/** The ▲ / ▼ after the heading of the sorted column. */
export const sortArrow = (sort: SortState, k: string): string => (sort.k === k ? (sort.dir > 0 ? ' ▲' : ' ▼') : '');
