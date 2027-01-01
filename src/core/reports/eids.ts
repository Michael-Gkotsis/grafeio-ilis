// Specialty choices of a form's «Ειδικότητα» filter (Έντυπα).
// Purpose: `eidOptions` (the buttons shown) and `byEid` (the filter). The click (`toggleReligion`) and the test «is it picked» (`isPicked`) are the
//   same as for the religion (religions.ts), because both work on a list of names compared with `itemKey`.
// Does NOT: choose who is in a form (candidates.ts calls `byEid`) or draw the buttons (renderer/pages/reports/ui/EidChips.tsx).
// Owner layer: core/reports (pure). Why: the same keys (`itemKey`) must decide "same specialty" in the buttons and in the filter.
// Covering test: test/eidikotita.test.ts.
import type { RepPick } from '../model/reportTypes';
import { itemKey, listOf, type UserLists } from '../people/ranks';
import { isPicked } from './religions';
import { eidsOf } from './ownConds';

/**
 * The specialties to show as buttons: those some person (soldier, or cadre member in the cadre forms) has and those already
 * picked, in the order of the list, then those written another way.
 * @decision Michael 24/11
 */
export function eidOptions(
  who: { eid?: string }[],
  lists: UserLists | undefined,
  picked: string[] | undefined,
): string[] {
  const used = new Set(who.filter((p) => p.eid).map((p) => itemKey(p.eid as string)));
  const base = listOf(lists, 'eids');
  const have = new Set(base.map(itemKey));
  const extra: string[] = [];
  for (const g of [...who.map((p) => p.eid), ...(picked ?? [])]) {
    if (!g || have.has(itemKey(g))) continue;
    have.add(itemKey(g));
    extra.push(g);
  }
  return [...base, ...extra].filter((g) => used.has(itemKey(g)) || isPicked(picked, g));
}

/** Keeps the soldiers or the cadre with a picked specialty (a filter that is not set keeps everybody). */
export function byEid<T extends { eid?: string }>(list: T[], pk: Pick<RepPick, 'eids' | 'own'>): T[] {
  const eids = eidsOf(pk);
  if (!eids?.length) return list;
  const el = new Set(eids.map(itemKey));
  return list.filter((p) => !!p.eid && el.has(itemKey(p.eid)));
}
