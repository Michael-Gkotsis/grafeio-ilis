// Own fields that cross from one office to another (own fields stage 5a, pure): definitions down, values with a soldier.
//
// Purpose: `SentField` + `sentFields` (the definitions the office above sends with «Κοινές ρυθμίσεις»), `takeFields` (the
//   office below merges them), `CarriedValue` + `carriedValues` (the values that travel with a soldier who moves) and
//   `planCarry` (what the office he comes to can keep).
// Does NOT: decide which fields are «the same» (`sameField` of ownCommon.ts), run a command or send anything.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: a definition never carries a value, and a merge never loses one. A field or value that cannot go in is named with its
//   reason; it never stops the other fields or the man.
// Covering test: test/own-fields-common.test.ts, test/own-fields-move.test.ts.
import { upperKey } from '../lib/text';
import type { OwnField } from '../model/ownField';
import { choiceKey, nextWas } from './ownChoice';
import { commonValue, fieldKey, sameField } from './ownCommon';
import {
  OWN_MAX,
  canChangeType,
  fieldProblem,
  livingVals,
  type Deleted,
  fieldsFor,
  inOrder,
  isListType,
  orderKey,
  ownText,
  ownValue,
  readOwnFields,
  splitMany,
  storedVal,
  typeOf,
  valueProblem,
} from './ownFields';

/** The definition of a field as it is sent: `key` = `fieldKey`. Never values, desk, place or hidden fields. */
export type SentField = Pick<
  OwnField,
  'name' | 'kind' | 'who' | 'as' | 'items' | 'off' | 'was' | 'tab' | 'inNew' | 'warn'
> & {
  key: string;
};

/** The definitions of the visible fields of `list`, in their order. */
export const sentFields = (list: readonly OwnField[] | undefined): SentField[] =>
  inOrder(list ?? [])
    .filter((f) => !f.hidden)
    .map((f) => ({
      key: fieldKey(f),
      name: f.name,
      kind: f.kind,
      who: f.who,
      ...(f.as !== undefined && { as: f.as }),
      ...(f.items && { items: [...f.items] }),
      ...(f.off && { off: [...f.off] }),
      ...(f.was && { was: { ...f.was } }),
      ...(f.tab && { tab: f.tab }),
      ...(f.inNew && { inNew: f.inNew }),
      ...(f.warn !== undefined && { warn: f.warn }),
    }));

/** What `takeFields` did: `list` is the SAME array when nothing changed, and an unchanged field is the same object. */
export interface FieldsTaken {
  list: readonly OwnField[];
  left: { name: string; why: string }[];
  /** Fields whose type stayed as it was here, because they have values. */
  kept: string[];
}

/** A sent definition read as safely as a stored field (it comes from a file); null = junk. */
const asField = (x: SentField): OwnField | null =>
  readOwnFields([{ ...x, id: x.key, up: undefined, desk: 'main', hidden: false, vals: {} }])[0] ?? null;

function typeMayChange(f: OwnField, x: OwnField, living?: Deleted): boolean {
  const [from, to] = [typeOf(f), typeOf(x)];
  const values = Object.values(living ? livingVals(f, living) : f.vals);
  if (from === to || !values.length) return true;
  return canChangeType(from, to) && !(to === 'many' && values.some((v) => v.includes(',')));
}

/** The choices after the merge: the sent ones in the sent order, then this office's own; a renamed one takes its values. */
function mergeChoices(next: OwnField, f: OwnField, x: OwnField): void {
  const sent = x.items ?? [];
  const renames = new Map<string, string>();
  for (const old of f.items ?? []) {
    if (sent.includes(old)) continue;
    const key = choiceKey(x, upperKey(old));
    const now = sent.find((i) => upperKey(i) === key);
    if (now !== undefined) renames.set(old, now);
  }
  const own = (f.items ?? []).filter((o) => !renames.has(o) && !sent.includes(o));
  next.items = [...sent, ...own];
  const off = [...(x.off ?? []), ...(f.off ?? []).filter((o) => own.includes(o))];
  delete next.off;
  if (off.length) next.off = off;
  const was = nextWas(f.was, next.items, renames);
  delete next.was;
  if (was) next.was = was;
  if (!renames.size) return;
  const name = (v: string): string => renames.get(v) ?? v;
  const value = (v: string): string =>
    typeOf(next) === 'many' ? storedVal(next, splitMany(v).map(name).join(', ')) : name(v);
  next.vals = Object.fromEntries(Object.entries(f.vals).map(([k, v]) => [k, value(v)]));
}

/** For whom the field is after the merge: the sent answer, and also those who have a value of it here. */
function whoOf(f: OwnField, x: OwnField): OwnField['who'] {
  const other = x.who === 'p' ? 'c:' : 'p:';
  return x.who !== 'pc' && Object.keys(f.vals).some((k) => k.startsWith(other)) ? 'pc' : x.who;
}

/**
 * The field of this office after the office above: its id, desk, place, values and `hidden` stay, and so do a warning and
 * «Ζητιέται στο νέο άτομο» that this office turned on and the office above did not.
 */
function merged(f: OwnField, x: OwnField, kept: string[], living?: Deleted): OwnField {
  const next: OwnField = { ...f, up: x.id, name: x.name, who: whoOf(f, x) };
  delete next.tab;
  if (x.tab) next.tab = x.tab;
  if (x.inNew) next.inNew = true;
  if (typeMayChange(f, x, living)) {
    // a new type: the stored values of deleted people go
    if (living && typeOf(f) !== typeOf(x)) next.vals = livingVals(f, living);
    next.kind = x.kind;
    delete next.as;
    if (x.as !== undefined) next.as = x.as;
  } else kept.push(x.name);
  if (typeOf(next) !== 'date') delete next.warn;
  else if (x.warn !== undefined) next.warn = x.warn;
  if (!isListType(typeOf(next))) {
    delete next.items;
    delete next.off;
    delete next.was;
    delete next.grow;
  } else if (isListType(typeOf(x))) mergeChoices(next, f, x);
  return next;
}

/** A field this office does not have yet: last in the order, of the main desk, with no values. */
function created(list: readonly OwnField[], x: OwnField): OwnField {
  const top = Math.max(-1, ...list.map(orderKey));
  const id = list.some((f) => f.id === x.id) ? x.id + '-up' : x.id;
  return { ...x, id, up: x.id, ...(top >= list.length && { ord: top + 1 }) };
}

const sameStored = (a: OwnField, b: OwnField): boolean =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every(
    (k) => JSON.stringify(a[k as keyof OwnField]) === JSON.stringify(b[k as keyof OwnField]),
  );

/** Why the merged field cannot be kept, or ''. */
function problemOf(next: OwnField, list: readonly OwnField[]): string {
  const twin = list.find((o) => o.id !== next.id && !o.hidden && upperKey(o.name) === upperKey(next.name));
  if (twin && !next.hidden && typeOf(twin) !== typeOf(next)) return 'υπάρχει πεδίο με αυτό το όνομα και άλλο είδος';
  const bad = fieldProblem(next, list);
  return bad && bad.charAt(0).toLocaleLowerCase('el') + bad.slice(1);
}

/**
 * The fields of an office after the definitions of the office above. Found by `sameField` = updated; else new, unless the
 * office has `OWN_MAX.fields` already. Linked fields go first, so a name that one of them gives up is free for a new one.
 */
export function takeFields(
  own: readonly OwnField[],
  sent: readonly SentField[],
  living?: Deleted,
): FieldsTaken {
  const list = [...own];
  const left: FieldsTaken['left'] = [];
  const kept: string[] = [];
  let changed = false;
  const linked = (x: OwnField) => (own.some((f) => fieldKey(f) === x.id) ? 0 : 1);
  const clean = sent.flatMap((s) => asField(s) ?? []).sort((a, b) => linked(a) - linked(b));
  for (const x of clean) {
    const found = sameField(list, x);
    if (!found && list.length >= OWN_MAX.fields) {
      left.push({ name: x.name, why: `υπάρχουν ήδη ${OWN_MAX.fields} πεδία` });
      continue;
    }
    const held: string[] = [];
    const next = found ? merged(found, x, held, living) : created(list, x);
    const why = problemOf(next, list);
    if (why) {
      left.push({ name: x.name, why });
      continue;
    }
    kept.push(...held);
    if (found && sameStored(found, next)) continue;
    changed = true;
    if (found) list[list.indexOf(found)] = next;
    else list.push(next);
  }
  return { list: changed ? list : own, left, kept };
}

/** One value that travels with a soldier, with enough of its field to find the same one in another office. */
export type CarriedValue = Pick<OwnField, 'name' | 'kind' | 'as'> & { key: string; val: string };

// why: an order holds at most `MAX_CMD_BYTES`; the man must always arrive, so values past this do not go (and are said)
const CARRY_MAX = 40_000;

/** The values of the visible soldier fields of the man `pid`; `over` = fields whose value does not fit in the order. */
export function carriedValues(
  list: readonly OwnField[] | undefined,
  pid: number,
): { own: CarriedValue[]; over: string[] } {
  const own: CarriedValue[] = [];
  const over: string[] = [];
  let size = 0;
  for (const f of fieldsFor({ ownFields: [...(list ?? [])] }, 'p')) {
    const val = ownValue(f, 'p:' + pid);
    if (!val) continue;
    const c = { key: fieldKey(f), name: f.name, kind: f.kind, ...(f.as !== undefined && { as: f.as }), val };
    size += JSON.stringify(c).length;
    if (size > CARRY_MAX) over.push(f.name);
    else own.push(c);
  }
  return { own, over };
}

/** What the office a man comes to keeps of his values: `vals` / `add` by ITS field ids (as `OwnNew`), and the names. */
export interface CarryPlan {
  vals: Record<string, string>;
  add: Record<string, string[]>;
  /** Fields that get a value, that are not here, and whose value does not fit (the names of the office he leaves). */
  go: string[];
  missing: string[];
  bad: string[];
}

/** The value as the field here writes it, with the choices to add; null when it does not fit. */
function fitted(to: OwnField, from: OwnField, val: string): { v: string; typed: string[] } | null {
  const words = ['yes', 'date'].includes(typeOf(from)) && ['text', 'long'].includes(typeOf(to));
  const v = commonValue(to, from, words ? ownText({ ...from, vals: { x: val } }, 'x') : val);
  if (!v) return null;
  const t = typeOf(to);
  const parts = t === 'many' ? splitMany(v) : t === 'one' ? [v] : [];
  const typed = parts.filter((p) => !to.items?.includes(p));
  const items = [...(to.items ?? []), ...typed];
  const tooMany = typed.length > 0 && (to.grow === false || items.length > OWN_MAX.items);
  if (tooMany || typed.some((p) => p.length > OWN_MAX.item || (typeOf(from) === 'many' && p.includes(','))))
    return null;
  const next = typed.length ? { ...to, items } : to;
  return valueProblem(next, storedVal(next, v)) ? null : { v, typed };
}

/** Matches the carried values with the soldier fields of `list` (`sameField`, then the value rules). Makes no field. */
export function planCarry(list: readonly OwnField[] | undefined, carried: readonly CarriedValue[]): CarryPlan {
  const plan: CarryPlan = { vals: {}, add: {}, go: [], missing: [], bad: [] };
  const fields = fieldsFor({ ownFields: [...(list ?? [])] }, 'p');
  for (const c of carried) {
    const from = asField({ key: c.key, name: c.name, kind: c.kind, as: c.as, who: 'p' });
    if (!from) continue;
    const to = sameField(fields, from);
    if (!to || to.id in plan.vals) {
      // a field with this name but another type is there: the value does not fit it, the field is not missing
      const named = fields.some((f) => upperKey(f.name.trim()) === upperKey(c.name.trim()));
      (named && !to ? plan.bad : plan.missing).push(c.name);
      continue;
    }
    const fit = fitted(to, from, c.val);
    if (!fit) {
      plan.bad.push(c.name);
      continue;
    }
    plan.vals[to.id] = fit.v;
    if (fit.typed.length) plan.add[to.id] = fit.typed;
    plan.go.push(c.name);
  }
  return plan;
}

/** «Α, Β, Γ και 2 ακόμα»: at most three, for a line of the history or of a window. */
export const threeOf = (words: readonly string[]): string =>
  words.slice(0, 3).join(', ') + (words.length > 3 ? ` και ${words.length - 3} ακόμα` : '');
