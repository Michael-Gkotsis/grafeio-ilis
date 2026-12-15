// The four free-text fields that became lists: ΕΣΣΟ, Πόστο, Ρόλος (soldiers) and Θέση (cadre).
//
// Purpose: `heldValues` (what the people already have in the field, one entry per `itemKey`, with a count),
//   `derivedRows` (those values as read-only rows of the list, hidden by `lists[id].hide`) and `fieldOptions` (what the
//   form drop-down offers: the user's items, then the values the people have, none that is hidden).
// Does NOT: write anything. The values are derived at read time and never stored in the settings or in the people;
//   a hidden value is only not proposed, the people who have it keep it. It does not merge or rename spellings.
// Owner layer: core/people (pure; no fs, Electron or React).
// Why: Michael 15/12: the ΕΣΣΟ, post, role and cadre position are lists, so every form offers the same words, and the
//   old free texts are kept: nothing migrates, `Settings.lists` only gets the optional keys `essos`, `posts`, `roles`,
//   `cadreRoles` (an older version ignores them).
// @decision Michael 15/12: «Στρατολογία» and «ΣΤΡΑΤΟΛΟΓΙΑ» are ONE proposal (`itemKey`), shown as the spelling most people use.
// Covering test: test/pf2-lists.test.ts.
import { collator } from '../lib/text';
import type { AppState } from '../model/state';
import type { ListId } from '../model/lists';
import { itemKey, listOf, listRows, type ListRow, type UserLists } from './ranks';

/** The lists that are also read from the people (PF.2). */
export const FIELD_LISTS: readonly ListId[] = ['essos', 'posts', 'roles', 'cadreRoles'];
/** True for one of the four lists of PF.2. */
export const isFieldList = (id: ListId): boolean => FIELD_LISTS.includes(id);

type Held = Pick<AppState, 'people' | 'cadreList'>;
/** One value the people have: its spelling, and how many people have it. */
export interface HeldValue {
  name: string;
  n: number;
}

/** Every (value) written in the field `id`, one per person; empty ones left out. */
function rawValues(s: Held, id: ListId): string[] {
  const pick = (v: string | null | undefined) => (v || '').trim().replace(/\s+/g, ' ');
  const all =
    id === 'essos'
      ? s.people.map((p) => pick(p.essos))
      : id === 'posts'
        ? s.people.map((p) => pick(p.post))
        : id === 'roles'
          ? s.people.map((p) => pick(p.role))
          : id === 'cadreRoles'
            ? (s.cadreList || []).map((c) => pick(c.role))
            : [];
  return all.filter(Boolean);
}

/**
 * The values the people have in the field, one entry per `itemKey` (so «Στρατολογία» and «ΣΤΡΑΤΟΛΟΓΙΑ» are one), with
 * the spelling most of them use (a tie: the first in alphabetical order), sorted alphabetically.
 */
export function heldValues(s: Held, id: ListId): HeldValue[] {
  const groups = new Map<string, Map<string, number>>();
  for (const v of rawValues(s, id)) {
    const k = itemKey(v);
    if (!k) continue;
    const spell = groups.get(k) ?? new Map<string, number>();
    spell.set(v, (spell.get(v) ?? 0) + 1);
    groups.set(k, spell);
  }
  return [...groups.values()]
    .map((spell) => {
      const spellings = [...spell.entries()].sort((a, b) => b[1] - a[1] || collator.compare(a[0], b[0]));
      return { name: spellings[0][0], n: [...spell.values()].reduce((t, x) => t + x, 0) };
    })
    .sort((a, b) => collator.compare(a.name, b.name));
}

/**
 * The rows the people add to the list: the values nobody put in the user's items (an own item of the same key wins),
 * hidden when `lists[id].hide` has the key. They are not stored.
 */
export function derivedRows(s: Held, id: ListId, lists: UserLists | undefined): ListRow[] {
  const own = new Set(listRows(lists, id).map((r) => itemKey(r.name)));
  const hide = new Set((lists?.[id]?.hide || []).map(itemKey));
  return heldValues(s, id)
    .filter((v) => !own.has(itemKey(v.name)))
    .map((v) => ({ name: v.name, builtin: false, hidden: hide.has(itemKey(v.name)), derived: true }));
}

/** What a form drop-down offers for the field: the user's items, then the values the people have; hidden ones left out. */
export function fieldOptions(s: Held, id: ListId, lists: UserLists | undefined): string[] {
  return [
    ...listOf(lists, id),
    ...derivedRows(s, id, lists)
      .filter((r) => !r.hidden)
      .map((r) => r.name),
  ];
}

/**
 * The options of a field with the value the person has already: a hidden or differently written value stays selectable,
 * so a form never opens on «write it by hand» for a value that is on the list.
 */
export function withCurrent(options: string[], value: string | null | undefined): string[] {
  const v = (value || '').trim();
  if (!v) return options;
  const k = itemKey(v);
  const same = options.findIndex((o) => itemKey(o) === k);
  if (same < 0) return [...options, v];
  return options[same] === v ? options : options.map((o, i) => (i === same ? v : o));
}

/**
 * The ΕΣΣΟ a form offers in unit mode: the series of the calendar and the ones the people have (`essoChoices`, newest
 * first), then the other items of the list «ΕΣΣΟ» that are written differently.
 */
export function essoOptions(s: Held, lists: UserLists | undefined, series: string[]): string[] {
  const have = new Set(series.map(itemKey));
  return [...series, ...fieldOptions(s, 'essos', lists).filter((o) => !have.has(itemKey(o)))];
}
