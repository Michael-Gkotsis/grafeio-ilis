// Which lists belong to which page of «Καταστάσεις» (PA.1).
// Purpose: `KIND_LISTS` (page → list ids), `kindListsOf` (those of the open sides), `MOVED_LISTS` (the ids that left
//   Ρυθμίσεις), `SETTINGS_LISTS` (what Ρυθμίσεις still offers), `LISTS_TAB` (the value of the inner tab «Λίστες») and the
//   words and route of the links to them.
// Does NOT: draw anything, read the store or change a list (useLists.ts and its plans do).
// Owner layer: renderer/features/list-edit. Why: the page, the Ρυθμίσεις card and Ctrl+K must agree on the same table.
// Covering test: test/pa1-lists-tab.test.ts.
import type { ListId } from '../../../../shared/ranks';
import type { RouteParams } from '../../../shared/model/route';
import { IDS } from './listsView';

/** The pages of «Καταστάσεις» that have the inner tab «Λίστες» (not «Αιτήσεις»). */
export type ListKind = 'med' | 'pun' | 'leave' | 'kin';

/** Value of the inner-tab route param (`recTab`, `punTab`, `leaveTab`, `movePhase`) that opens the lists. */
export const LISTS_TAB = 'lists';

/**
 * The lists of each page. «Άδειες» has two: the leave kinds (with the base leave rows) and the cadre absences.
 * @decision Michael 15/12 (mockups B1–B7): the lists that name a status live next to that status.
 */
export const KIND_LISTS: Record<ListKind, readonly ListId[]> = {
  med: ['medKinds'],
  pun: ['punKinds'],
  leave: ['leaveKinds', 'cadreAbs'],
  kin: ['moveWhys'],
};

/** Every list id that moved out of Ρυθμίσεις › Λίστες. */
export const MOVED_LISTS: readonly ListId[] = Object.values(KIND_LISTS).flat();

/** The lists Ρυθμίσεις › Λίστες still offers (`siUnarmed` and all the others stay there). */
export const SETTINGS_LISTS: readonly ListId[] = IDS.filter((id) => !MOVED_LISTS.includes(id));

/** The route param that holds the inner tab of each page. */
export const INNER_PARAM: Record<ListKind, string> = {
  med: 'recTab',
  pun: 'punTab',
  leave: 'leaveTab',
  kin: 'movePhase',
};

/** The route that opens «Λίστες» of a page (the `ListKind` is also its `stTab` value): `{ records, stTab, <inner param>: 'lists' }`. */
export const listsRoute = (kind: ListKind, list?: ListId): { view: 'records'; params: RouteParams } => ({
  view: 'records',
  params: { stTab: kind, [INNER_PARAM[kind]]: LISTS_TAB, ...(list ? { list } : {}) },
});

/** The page (kind) that now holds a list, or undefined for a list that stayed in Ρυθμίσεις. */
export const kindOfList = (id: ListId): ListKind | undefined =>
  (Object.keys(KIND_LISTS) as ListKind[]).find((k) => KIND_LISTS[k].includes(id));

/**
 * The lists of a page for the open side: `cadreAbs` needs the cadre, every other list the soldiers. Empty = the page has
 * no tab «Λίστες».
 */
export const kindListsOf = (page: keyof typeof KIND_LISTS, sides: 'all' | 'p' | 'c'): ListId[] =>
  KIND_LISTS[page].filter((id) => sides === 'all' || (id === 'cadreAbs') === (sides === 'c'));

/**
 * The inner tabs of a page for the open side. With only the cadre open the soldiers' tabs go (the first one stays,
 * without its count of soldiers) and «Λίστες» stays only with a list to show.
 * @param items - the tabs as with everything open; the first is «Ισχύουν τώρα»
 */
export function openTabs<T extends { value: string; label: string }>(
  page: keyof typeof KIND_LISTS,
  sides: 'all' | 'p' | 'c',
  items: T[],
): T[] {
  if (sides !== 'c') return items;
  const lists = kindListsOf(page, sides).length ? items.filter((it) => it.value === LISTS_TAB) : [];
  return [{ ...items[0], label: 'Ισχύουν τώρα' }, ...lists];
}
