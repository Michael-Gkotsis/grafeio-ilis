// Religion choices of a form's «Θρήσκευμα» filter (Έντυπα).
// Purpose: `religionOptions` (the buttons shown) and `toggleReligion` (the picked list after a click).
// Does NOT: filter the people (candidates.ts) or draw the buttons (renderer/pages/reports/ui/ReligionChips.tsx).
// Owner layer: core/reports (pure). Why: the same keys (`itemKey`) must decide "same religion" in the buttons and in the filter.
// Covering test: test/religion.test.ts.
import type { Person } from '../model/person';
import type { RepPick } from '../model/reportTypes';
import { itemKey, listOf, type UserLists } from '../people/ranks';

/**
 * The religions to show as buttons: those some person has (and those already picked), in the order of the list, then
 * those written another way.
 * @decision Michael 18/11
 */
export function religionOptions(
  people: Person[],
  lists: UserLists | undefined,
  picked: string[] | undefined,
): string[] {
  const used = new Set(people.filter((p) => p.religion).map((p) => itemKey(p.religion as string)));
  const base = listOf(lists, 'religions');
  const have = new Set(base.map(itemKey));
  const extra: string[] = [];
  const unseen = [...people.map((p) => p.religion), ...(picked ?? [])];
  for (const g of unseen) {
    if (!g || have.has(itemKey(g))) continue;
    have.add(itemKey(g));
    extra.push(g);
  }
  return [...base, ...extra].filter((g) => used.has(itemKey(g)) || isPicked(picked, g));
}

/** True when the religion is in the picked list (same key). */
export const isPicked = (picked: string[] | undefined, g: string): boolean =>
  !!picked?.some((x) => itemKey(x) === itemKey(g));

/** The picked list after a click on `g`: removed when it is in, added when not. */
export const toggleReligion = (picked: string[] | undefined, g: string): string[] =>
  isPicked(picked, g) ? (picked ?? []).filter((x) => itemKey(x) !== itemKey(g)) : [...(picked ?? []), g];

/** Keeps the people in the picked rooms and with a picked religion (a filter that is not set keeps everybody). */
export function byPlace(list: Person[], pk: Pick<RepPick, 'rooms' | 'religions'>): Person[] {
  const rooms = pk.rooms?.length ? new Set(pk.rooms) : null;
  const religions = pk.religions?.length ? new Set(pk.religions.map(itemKey)) : null;
  return list.filter(
    (p) =>
      (!rooms || (p.room != null && rooms.has(p.room))) &&
      (!religions || (!!p.religion && religions.has(itemKey(p.religion)))),
  );
}
