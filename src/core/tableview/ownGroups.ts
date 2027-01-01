// The groups of a table: the words of every group, and the lines made by a field of the unit («ανά Δίπλωμα»).
//
// Purpose: `groupWords` (the ONE list of the words of a group), `groupFields` (the fields that can make lines),
//   `ownPlace` (the line of one soldier), `renamedDef` (a stored line of a choice that got a new name) and
//   `ownGroupError` (the field of the lines is not there).
// Does NOT: split the soldiers (groups.ts) or count anything.
// Owner layer: core/tableview (pure).
// Why: the key `of:<field>` is a group like «Θάλαμος»; only a field with one value for a soldier can be one.
// Covering test: test/own-fields-tableview.test.ts.
import { upperKey, collator } from '../lib/text';
import type { OwnField } from '../model/ownField';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { choiceKey } from '../people/ownChoice';
import { fieldsFor, ownValue, typeOf } from '../people/ownFields';
import type { LineGroup, OwnKey, ReadyGroup, RowSpec, TableDef } from './types';

/** The words of a group: the heading of the first column, the button, and what follows «ανά». */
export interface GroupWords {
  head: string;
  many: string;
  per: string;
}

const w = (head: string, many: string, per: string): GroupWords => ({ head, many, per });

/** The ready groups, in the order of the buttons of the page. */
export const READY_GROUPS: Record<ReadyGroup, GroupWords> = {
  platoon: w('Ουλαμός', 'Ουλαμοί', 'ουλαμό'),
  room: w('Θάλαμος', 'Θάλαμοι', 'θάλαμο'),
  esso: w('ΕΣΣΟ', 'ΕΣΣΟ', 'ΕΣΣΟ'),
  rank: w('Βαθμός', 'Βαθμοί', 'βαθμό'),
  si: w('Σ.Ι.', 'Σ.Ι.', 'Σ.Ι.'),
  eid: w('Ειδικότητα', 'Ειδικότητες', 'ειδικότητα'),
  spec: w('Ο/Σ', 'Ο/Σ', 'Ο/Σ'),
  post: w('Πόστο', 'Πόστα', 'πόστο'),
  role: w('Ρόλος', 'Ρόλοι', 'ρόλο'),
};

/** True for the key of lines made by an own field. */
export const isOwnKey = (key: string): key is OwnKey => key.startsWith('of:') && key.length > 3;

type Fields = Partial<Pick<AppState, 'ownFields'>>;

/** The types with one value for a soldier; «πολλές από λίστα» would count a soldier twice. */
const GROUPABLE: ReadonlySet<string> = new Set(['one', 'yes', 'text']);

/** The fields of soldiers that can make the lines of a table, in the order of the card. */
export const groupFields = (s: Fields): OwnField[] =>
  fieldsFor({ ownFields: s.ownFields }, 'p').filter((f) => GROUPABLE.has(typeOf(f)));

/** The key of the lines of a field. */
export const ownKeyOf = (f: OwnField): OwnKey => `of:${f.id}`;

/** The field of a key, when it can make lines now. */
export const groupField = (s: Fields, key: string): OwnField | undefined =>
  groupFields(s).find((f) => ownKeyOf(f) === key);

/** The field of a key even when it is hidden or changed type: for its name. */
const anyField = (s: Fields, key: string): OwnField | undefined => (s.ownFields || []).find((f) => ownKeyOf(f) === key);

/** The words of the group `key`; with no state an own field has no name of its own. */
export function groupWords(s: Fields | undefined, key: LineGroup): GroupWords {
  if (!isOwnKey(key)) return READY_GROUPS[key];
  const name = (s && anyField(s, key)?.name) || 'Δικό μου πεδίο';
  return w(name, name, name);
}

/** The line of a soldier with no value. */
const NONE = { id: '', label: 'Χωρίς τιμή', order: Number.MAX_SAFE_INTEGER };

/** The name of a choice as it is now; '' for no such line. */
function lineLabel(f: OwnField, id: string): string {
  if (typeOf(f) === 'yes') return id === '1' ? 'Ναι' : id === '0' ? 'Όχι' : '';
  return typeOf(f) === 'one' && !f.items?.includes(id) ? id + ' (παλιό)' : id;
}

/** The order of a line: choices as in the list, then old names by name; «Ναι» before «Όχι»; text by name. */
function lineOrder(f: OwnField, id: string): number | string {
  if (typeOf(f) === 'yes') return id === '1' ? 0 : 1;
  if (typeOf(f) !== 'one') return id;
  const at = (f.items || []).indexOf(id);
  return at < 0 ? (f.items?.length ?? 0) : at;
}

/** The line of one soldier by an own field; everybody is in «Χωρίς τιμή» when the field is gone. */
export const ownPlace =
  (f: OwnField | undefined) =>
  (p: Person): { id: string; label: string; order: number | string } => {
    const v = f ? ownValue(f, 'p:' + p.id) : '';
    return f && v ? { id: v, label: lineLabel(f, v), order: lineOrder(f, v) } : NONE;
  };

/** The name of a line that exists with nobody in it (a choice of the list, «Ναι», «Όχι»), else null. */
export function emptyLine(s: Fields, key: OwnKey, id: string): string | null {
  const f = groupField(s, key);
  if (!f) return null;
  const known = typeOf(f) === 'yes' ? id === '1' || id === '0' : !!f.items?.includes(id);
  return known ? lineLabel(f, id) : null;
}

/** The values the lines of a field can have: the choices, or what the soldiers hold. */
export function lineIds(s: Fields & Pick<AppState, 'people'>, key: OwnKey): { key: string; label: string }[] {
  const f = groupField(s, key);
  if (!f) return [];
  const held = s.people.flatMap((p) => (p.active ? ownValue(f, 'p:' + p.id) || [] : []));
  const first = typeOf(f) === 'yes' ? ['1', '0'] : (f.items ?? []);
  const rest = [...new Set(held)].filter((v) => !first.includes(v)).sort(collator.compare);
  return [...first, ...rest].map((id) => ({ key: id, label: lineLabel(f, id) }));
}

/** The id of a line after a choice got a new name. */
function lineNow(f: OwnField, id: string): string {
  if (typeOf(f) !== 'one' || f.items?.includes(id)) return id;
  const key = choiceKey(f, upperKey(id));
  return f.items?.find((i) => upperKey(i) === key) ?? id;
}

const ownKeyOfRow = (row: RowSpec): OwnKey | undefined => {
  const key = row.by === 'group' ? row.key : row.by === 'person' ? row.under : undefined;
  return key && isOwnKey(key) ? key : undefined;
};

/** `def` with its stored lines (hidden and compared ones) under the names the choices have now. */
export function renamedDef(s: Fields, def: TableDef): TableDef {
  const key = ownKeyOfRow(def.row);
  const f = key && groupField(s, key);
  if (!f?.was || def.row.by !== 'group') return def;
  const row = (k: string) => (k.startsWith('g:') ? 'g:' + lineNow(f, k.slice(2)) : k);
  const cmp = def.cmp?.by === 'group' ? { ...def.cmp, ids: def.cmp.ids.map((id) => lineNow(f, id)) } : def.cmp;
  return { ...def, ...(def.hide ? { hide: def.hide.map(row) } : {}), ...(cmp ? { cmp } : {}) };
}

/** Why the lines of `def` cannot be made, '' when they can: never other lines without a word. */
export function ownGroupError(s: Fields, def: TableDef): string {
  const key = ownKeyOfRow(def.row);
  if (!key || groupField(s, key)) return '';
  return 'Η στήλη «' + (anyField(s, key)?.name || 'χωρίς όνομα') + '» δεν υπάρχει πια';
}
