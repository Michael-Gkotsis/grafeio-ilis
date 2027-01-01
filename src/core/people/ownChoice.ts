// A choice of a list field after it got a new name (pure).
//
// Purpose: `choiceKey` (the key of a choice as it is named now) and `nextWas` (the old names a field keeps after a rename).
// Does NOT: change the people's values (core/commands/handlers/ownFields.ts does) or the lists and forms that name a choice.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: saved lists, forms and rules keep the NAME of a choice, and some belong to another desk, so a rename cannot rewrite
//   them. The field keeps the old names instead, and each reader asks `choiceKey`. An older version drops `was` when it
//   rewrites the field: such a list then matches nobody, as before.
// Covering test: test/own-fields-find.test.ts.
import { upperKey } from '../lib/text';
import type { OwnField } from '../model/ownField';

/** `key` = an `upperKey`. A name that is in the list now means itself; else an old name gives the new one. */
export function choiceKey(f: Pick<OwnField, 'items' | 'was'>, key: string): string {
  const now = f.was?.[key];
  return now === undefined || f.items?.some((i) => upperKey(i) === key) ? key : upperKey(now);
}

/** The old names after `renames` (old → new, one pass). Names that are in the list now, or that lead nowhere, go. */
export function nextWas(
  was: OwnField['was'],
  items: readonly string[],
  renames: ReadonlyMap<string, string>,
): OwnField['was'] {
  const held = new Set(items.map(upperKey));
  const all = [
    ...Object.entries(was ?? {}).map(([old, now]): [string, string] => [old, renames.get(now) ?? now]),
    ...[...renames].map(([old, now]): [string, string] => [upperKey(old), now]),
  ].filter(([old, now]) => !held.has(old) && held.has(upperKey(now)));
  return all.length ? Object.fromEntries(all) : undefined;
}
