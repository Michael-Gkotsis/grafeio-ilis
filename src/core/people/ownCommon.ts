// Which own fields are «the same» in several offices (own fields stage 5, pure).
//
// Purpose: `fieldKey` / `sameField` (the ONE rule that says two offices have the same field), `commonFields` (the fields of
//   a total: of the own office, or of 2 or more offices) and `commonValue` (a value of one office as the total writes it).
// Does NOT: move any value (core/org/joinOwn.ts for the joined state, tableRun of main for «Αναλύσεις», core/org/pool.ts for
//   the pooled soldiers) and stores nothing.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: every office makes its own field ids, so the total and the unit's services need one rule to match them.
// Covering test: test/own-fields-total.test.ts.
import { upperKey } from '../lib/text';
import type { OwnField } from '../model/ownField';
import { choiceKey } from './ownChoice';
import { isListType, typeOf, type OwnType } from './ownTypes';
import { splitMany, storedVal, valueProblem } from './ownValues';

/** The id of the field in the office above, else its own id. */
export const fieldKey = (f: Pick<OwnField, 'id' | 'up'>): string => f.up ?? f.id;

/**
 * The field of `list` that is the same as `x`: one with the same `fieldKey`, else a VISIBLE one with the same name and
 * type that is not linked (`up`) to another field.
 */
export function sameField(
  list: readonly OwnField[],
  x: Pick<OwnField, 'id' | 'up' | 'name' | 'kind' | 'as'>,
): OwnField | undefined {
  const key = fieldKey(x);
  const linked = list.find((f) => fieldKey(f) === key);
  if (linked) return linked;
  const name = upperKey(x.name.trim());
  const type = typeOf(x);
  return list.find((f) => !f.hidden && !f.up && typeOf(f) === type && upperKey(f.name.trim()) === name);
}

/** One field of a total: its definition (no values) and, for each office, the field that feeds it. */
export interface CommonField {
  field: OwnField;
  from: (OwnField | undefined)[];
}

// a text shows any value that is written as text
const AS_TEXT: readonly OwnType[] = ['text', 'long', 'num', 'time', 'phone', 'one', 'many'];

/** Whether every value of `other` can be read as a value of `rep`. */
function readsAs(rep: OwnField, other: OwnField): boolean {
  const [to, from] = [typeOf(rep), typeOf(other)];
  if (to === from || (to === 'many' && from === 'one')) return true;
  if (to === 'text' || to === 'long') return AS_TEXT.includes(from);
  return Object.values(other.vals).every((v) => !valueProblem(rep, storedVal(rep, v)));
}

/** The field of an office that feeds `rep`: matched in either direction, so the order of the offices does not matter. */
function feeder(list: readonly OwnField[], rep: OwnField): OwnField | undefined {
  const found = sameField(list, rep) ?? list.find((f) => sameField([rep], f));
  return found && readsAs(rep, found) ? found : undefined;
}

/** The choices of all feeders: the first office first, each name once. */
function joinChoices(field: OwnField, feeders: readonly OwnField[]): void {
  if (!isListType(typeOf(field))) return;
  const was = Object.assign({}, ...feeders.map((f) => f.was).reverse(), field.was) as Record<string, string>;
  const items: string[] = [];
  const held = new Set<string>();
  for (const item of [field, ...feeders].flatMap((f) => f.items ?? [])) {
    const key = choiceKey({ items: field.items, was }, upperKey(item));
    if (held.has(key) || held.has(upperKey(item))) continue;
    held.add(upperKey(item));
    items.push(item);
  }
  field.items = items;
  if (Object.keys(was).length) field.was = was;
}

function totalField(rep: OwnField, id: string, feeders: readonly OwnField[], isOwn: boolean): OwnField {
  const all = isOwn ? [rep, ...feeders] : feeders;
  const p = all.some((f) => f.who !== 'c');
  const c = all.some((f) => f.who !== 'p');
  const field: OwnField = { ...rep, id, who: p && c ? 'pc' : c ? 'c' : 'p', vals: {} };
  if (all.length > 1) field.common = true;
  joinChoices(field, feeders);
  return field;
}

/**
 * The fields of a total: each visible field of the own office, then each that 2 or more of `offices` have. The id is the
 * own field's id when the own office has it (so its saved views keep working), else the `fieldKey`. A field whose values
 * cannot be read as those of the first one of its key is left out.
 * `offices` = the fields of the offices below, in their order; `from` has one place for each.
 */
export function commonFields(
  own: readonly OwnField[] | undefined,
  offices: readonly (readonly OwnField[] | undefined)[],
): CommonField[] {
  const free = offices.map((list) => (list ?? []).filter((f) => !f.hidden));
  const out: CommonField[] = [];
  const taken = new Set<string>();
  const add = (rep: OwnField, isOwn: boolean, after: number): void => {
    const id = isOwn ? rep.id : fieldKey(rep);
    const from = free.map((list, i) => (i > after ? feeder(list, rep) : i === after ? rep : undefined));
    const feeders = from.filter((f): f is OwnField => !!f);
    for (const [i, f] of from.entries()) if (f) free[i].splice(free[i].indexOf(f), 1); // taken: it feeds one field only
    if (taken.has(id) || (!isOwn && feeders.length < 2)) return;
    taken.add(id);
    out.push({ field: totalField(rep, id, feeders, isOwn), from });
  };
  for (const f of own ?? []) if (!f.hidden) add(f, true, -1);
  for (const [i, list] of free.entries()) for (const f of [...list]) if (list.includes(f)) add(f, false, i);
  return out;
}

/** A value of the office field `from` as the total field writes it; '' when it cannot be read. */
export function commonValue(field: OwnField, from: OwnField, value: string): string {
  if (!value) return '';
  const type = typeOf(field);
  const choice = (c: string): string => {
    const key = choiceKey(field, choiceKey(from, upperKey(c)));
    return field.items?.find((i) => upperKey(i) === key) ?? c;
  };
  if (type === 'one') return choice(value);
  if (type === 'many') return splitMany(value).map(choice).join(', ');
  const stored = storedVal(field, value);
  return valueProblem(field, stored) && type !== 'text' && type !== 'long' ? '' : stored || value;
}
