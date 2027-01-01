// The values of own fields written into the fields (L3.8): one code for a card, a new person and the table.
//
// Purpose: `putOwnVals` (values and new choices of one or many people into the list of fields, checked) and `withOwnNew`
//   (the own values of a person a command has just made, in the SAME result, so one undo takes back both).
// Does NOT: check the desk (the callers and main's guard do) or make history text.
// Owner layer: core/commands (pure: no fs, no Electron, no React). A refusal is a thrown Greek error: nothing is saved.
// Covering test: test/own-fields-new.test.ts, test/own-fields-many.test.ts.
import { upperKey } from '../../lib/text';
import type { OwnField } from '../../model/ownField';
import type { AppState } from '../../model/state';
import { OWN_MAX, isListType, splitMany, storedVal, typeOf, valueProblem } from '../../people/ownFields';
import type { OwnNew, OwnPut } from '../ownFieldCmds';

const quote = (n: string): string => '«' + n + '»';

/** The field with the typed choices in its list: a hidden one with the same name shows again, an existing one is used. */
function grown(f: OwnField, typed: readonly string[]): OwnField {
  const t = typeOf(f);
  if (!isListType(t)) throw new Error(`Το πεδίο ${quote(f.name)} δεν έχει λίστα`);
  if (f.grow === false) throw new Error(`Στο πεδίο ${quote(f.name)} δεν προστίθενται επιλογές`);
  const items = [...(f.items || [])];
  const off = new Set(f.off || []);
  for (const name of typed.map((n) => n.trim()).filter(Boolean)) {
    const have = items.find((i) => upperKey(i) === upperKey(name));
    if (have) {
      off.delete(have);
      continue;
    }
    if (name.length > OWN_MAX.item) throw new Error(`Κάθε επιλογή θέλει το πολύ ${OWN_MAX.item} γράμματα`);
    if (t === 'many' && name.includes(',')) throw new Error('Μια επιλογή δεν μπορεί να έχει κόμμα');
    if (items.length >= OWN_MAX.items) throw new Error(`Η λίστα θέλει το πολύ ${OWN_MAX.items} επιλογές`);
    items.push(name);
  }
  if (items.length === f.items?.length && off.size === (f.off?.length ?? 0)) return f;
  const { off: _, ...rest } = f;
  return { ...rest, items, ...(off.size ? { off: [...off] } : {}) };
}

/** A typed name written in another case becomes the choice of the list. */
function asListed(f: OwnField, typed: readonly string[], value: string): string {
  const added = new Set(typed.map((n) => upperKey(n.trim())));
  const name = (v: string): string =>
    (added.has(upperKey(v)) && f.items?.find((i) => upperKey(i) === upperKey(v))) || v;
  return typeOf(f) === 'many' ? splitMany(value).map(name).join(', ') : name(value.trim());
}

/** What one person does to one field: new choices first, then his value. `vals` is this run's own copy. */
function putOne(f: OwnField, vals: Record<string, string>, p: OwnPut): { f: OwnField; value: boolean } {
  const typed = p.add?.[f.id];
  const next = typed ? grown(f, typed) : f;
  if (!(f.id in p.vals)) return { f: next, value: false };
  const raw = p.vals[f.id];
  const old = vals[p.who] || '';
  const v = raw === null ? '' : storedVal(next, typed ? asListed(next, typed, raw) : raw);
  if (v === old) return { f: next, value: false };
  const bad = v ? valueProblem(next, v, old) : '';
  if (bad) throw new Error(`${quote(f.name)}: ${bad}`);
  if (v) vals[p.who] = v;
  else delete vals[p.who];
  return { f: next, value: true };
}

/** A field during a run: `was` = as stored, `f` = with the new choices, `vals` = its own copy of the values. */
interface Work {
  was: OwnField;
  f: OwnField;
  vals: Record<string, string>;
  changed: boolean;
}

/** What `putOwnVals` did: the fields (the same objects where nothing changed), the changed ones, and the counts. */
export interface OwnPutResult {
  list: OwnField[];
  changed: OwnField[];
  values: number;
  people: number;
}

function workOf(list: readonly OwnField[], works: Map<string, Work>, id: string, who: string): Work {
  const have = works.get(id);
  const f = have?.f ?? list.find((x) => x.id === id);
  if (!f || f.hidden) throw new Error('Το πεδίο δεν υπάρχει');
  if (f.who !== 'pc' && f.who !== who[0]) throw new Error(`Το πεδίο ${quote(f.name)} δεν είναι γι’ αυτό το άτομο`);
  if (have) return have;
  // why: one copy of the values for each field in a run, not one for each value (300 people in a paste)
  const work = { was: f, f, vals: { ...f.vals }, changed: false };
  works.set(id, work);
  return work;
}

/** Puts the values of each row into the fields. A wrong value or field throws: nothing is changed. */
export function putOwnVals(list: readonly OwnField[], rows: readonly OwnPut[]): OwnPutResult {
  const works = new Map<string, Work>();
  const people = new Set<string>();
  let values = 0;
  for (const row of rows) {
    if (!/^[pc]:.+$/.test(row.who)) throw new Error('Το άτομο δεν είναι σωστό');
    for (const id of new Set([...Object.keys(row.vals), ...Object.keys(row.add || {})])) {
      const work = workOf(list, works, id, row.who);
      const done = putOne(work.f, work.vals, row);
      if (done.value) {
        values++;
        people.add(row.who);
      }
      work.changed = work.changed || done.value || done.f !== work.f;
      work.f = done.f;
    }
  }
  const after = new Map([...works.values()].filter((w) => w.changed).map((w) => [w.was.id, { ...w.f, vals: w.vals }]));
  return {
    list: list.map((f) => after.get(f.id) ?? f),
    changed: [...after.values()],
    values,
    people: people.size,
  };
}

/** The state with the own values of the new person `who` ('p:12' / 'c:abc'); the same state when he has none. */
export function withOwnNew(s: AppState, who: string, own: OwnNew | undefined): AppState {
  if (!own) return s;
  const put = putOwnVals(s.ownFields || [], [{ who, ...own }]);
  return put.changed.length ? { ...s, ownFields: put.list } : s;
}
