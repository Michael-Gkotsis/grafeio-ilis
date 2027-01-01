// Handler: «Δικά μου πεδία» (L3.8): `saveOwnField`, `moveOwnField` and `setOwnVals`.
//
// Purpose: each command changes `state.ownFields` (kv «ownFields») and nothing else; one command = one undo.
// Does NOT: check which desk owns a field (main's desk guard judges the result, `ownFieldRefusal`), delete values (a field
//   is only hidden) or write a paper (a form that names `of:<id>` reads the field).
// Owner layer: core/commands (pure: no fs, no Electron, no React). A refusal is a thrown Greek error.
// Covering test: test/levels-own-fields.test.ts, test/own-fields-types.test.ts.
import { upperKey } from '../../lib/text';
import type { OwnField } from '../../model/ownField';
import type { AppState } from '../../model/state';
import {
  OWN_MAX,
  canChangeType,
  fieldProblem,
  isKnownPair,
  isListType,
  orderKey,
  setVal,
  splitMany,
  storedVal,
  typeOf,
  valueProblem,
} from '../../people/ownFields';
import { movedField } from '../../people/ownOrder';
import type { OwnFieldDraft } from '../ownFieldCmds';
import type { CommandOf, Ctx, Result } from '../types';

const quote = (n: string): string => '«' + n + '»';

/** The `as` to store. A word of a later version stays when the window (which cannot send it) keeps the kind. */
function asOf(d: OwnFieldDraft, old: OwnField | undefined): string | undefined {
  if (!isKnownPair(d.kind, d.as)) throw new Error('Το είδος του πεδίου δεν είναι γνωστό');
  if (d.as !== undefined) return d.as;
  return old && old.kind === d.kind && old.as !== undefined && !isKnownPair(old.kind, old.as) ? old.as : undefined;
}

/** The renames that hold: from a choice of the old list to one of the new. */
const renamesOf = (d: OwnFieldDraft, old: OwnField | undefined, items: readonly string[]): Map<string, string> =>
  new Map(Object.entries(d.renames || {}).filter(([a, b]) => old?.items?.includes(a) && items.includes(b)));

/** Choices, hidden ones and «may not add» of a list type. */
function putList(next: OwnField, d: OwnFieldDraft, old: OwnField | undefined): Map<string, string> {
  if (!isListType(typeOf(next))) return new Map();
  const items = (d.items || []).map((i) => i.trim()).filter(Boolean);
  const renames = renamesOf(d, old, items);
  const off = d.off ?? (old?.off || []).map((o) => renames.get(o) ?? o);
  next.items = items;
  const hidden = items.filter((i) => off.includes(i));
  if (hidden.length) next.off = hidden;
  if ((d.grow ?? old?.grow !== false) === false) next.grow = false;
  return renames;
}

/** The values after a rename or a new order; one pass, so two names may swap. */
function newVals(next: OwnField, renames: Map<string, string>): Record<string, string> {
  const t = typeOf(next);
  if (!isListType(t)) return next.vals;
  const name = (v: string): string => renames.get(v) ?? v;
  return Object.fromEntries(
    Object.entries(next.vals).map(([k, v]) => [
      k,
      t === 'many' ? storedVal(next, splitMany(v).map(name).join(', ')) : name(v),
    ]),
  );
}

function checkType(old: OwnField, next: OwnField): void {
  const [from, to] = [typeOf(old), typeOf(next)];
  if (from === to || !Object.keys(old.vals).length) return;
  if (!canChangeType(from, to))
    throw new Error('Το είδος δεν αλλάζει όταν το πεδίο έχει ήδη τιμές. Κρύψ’ το και φτιάξε νέο.');
  if (to === 'many' && Object.values(old.vals).some((v) => v.includes(',')))
    throw new Error('Μια τιμή έχει κόμμα: το πεδίο δεν γίνεται «Πολλές από λίστα».');
}

/** The tab and the place of a saved field: both stay unless the draft says a tab; a new field goes last. */
function placeOf(
  d: OwnFieldDraft,
  old: OwnField | undefined,
  list: readonly OwnField[],
): Pick<OwnField, 'tab' | 'ord'> {
  const tab = d.tab === undefined ? old?.tab : (d.tab ?? undefined);
  const top = Math.max(-1, ...list.map(orderKey));
  const ord = old ? old.ord : top >= list.length ? top + 1 : undefined;
  return { ...(tab ? { tab } : {}), ...(ord === undefined ? {} : { ord }) };
}

function move(s: AppState, c: CommandOf<'moveOwnField'>): Result {
  const list = s.ownFields || [];
  const f = list.find((x) => x.id === c.id);
  if (!f || f.hidden) throw new Error('Το πεδίο δεν υπάρχει');
  if (f.desk !== c.desk) throw new Error('Αυτό το πεδίο το αλλάζει άλλο γραφείο.');
  const next = movedField(list, c.id, c.by, c.desk);
  if (next === list) return { state: s, text: '', files: [] };
  return { state: { ...s, ownFields: [...next] }, text: `Δικό μου πεδίο ${quote(f.name)}: άλλαξε σειρά`, files: [] };
}

function save(s: AppState, c: CommandOf<'saveOwnField'>, ctx: Ctx): Result {
  const list = s.ownFields || [];
  const d = c.field;
  const old = d.id ? list.find((f) => f.id === d.id) : undefined;
  if (d.id && !old) throw new Error('Το πεδίο δεν υπάρχει');
  if (!old && list.length >= OWN_MAX.fields) throw new Error(`Έως ${OWN_MAX.fields} δικά μου πεδία`);
  const name = d.name.trim();
  const as = asOf(d, old);
  const next: OwnField = {
    id: old ? old.id : 'f' + ctx.newId(),
    desk: old ? old.desk : d.desk,
    name,
    kind: d.kind,
    ...(as === undefined ? {} : { as }),
    who: d.who,
    ...placeOf(d, old, list),
    vals: old ? old.vals : {},
  };
  const renames = putList(next, d, old);
  if (d.hidden) next.hidden = true;
  const bad = fieldProblem(next, list);
  if (bad) throw new Error(bad);
  if (old) checkType(old, next);
  next.vals = newVals(next, renames);
  const ownFields = old ? list.map((f) => (f === old ? next : f)) : [...list, next];
  const what = !old ? 'νέο' : d.hidden && !old.hidden ? 'κρύφτηκε' : !d.hidden && old.hidden ? 'επανήλθε' : 'άλλαξε';
  return { state: { ...s, ownFields }, text: `Δικό μου πεδίο ${quote(name)}: ${what}`, files: [] };
}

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

/** One field after the command: new choices first, then the value of the person. */
function fieldAfter(f: OwnField, c: CommandOf<'setOwnVals'>): OwnField {
  const typed = c.add?.[f.id];
  const next = typed ? grown(f, typed) : f;
  if (!(f.id in c.vals)) return next;
  const raw = c.vals[f.id];
  const old = f.vals[c.who] || '';
  const v = raw === null ? '' : storedVal(next, typed ? asListed(next, typed, raw) : raw);
  if (v === old) return next;
  const bad = v ? valueProblem(next, v, old) : '';
  if (bad) throw new Error(`${quote(f.name)}: ${bad}`);
  return setVal(next, c.who, v);
}

function setVals(s: AppState, c: CommandOf<'setOwnVals'>): Result {
  if (!/^[pc]:.+$/.test(c.who)) throw new Error('Το άτομο δεν είναι σωστό');
  const list = s.ownFields || [];
  const ids = [...new Set([...Object.keys(c.vals), ...Object.keys(c.add || {})])];
  const changed = new Map(
    ids.flatMap((id): [string, OwnField][] => {
      const f = list.find((x) => x.id === id);
      if (!f || f.hidden) throw new Error('Το πεδίο δεν υπάρχει');
      if (f.who !== 'pc' && f.who !== c.who[0])
        throw new Error(`Το πεδίο ${quote(f.name)} δεν είναι γι’ αυτό το άτομο`);
      const next = fieldAfter(f, c);
      return next === f ? [] : [[id, next]];
    }),
  );
  if (!changed.size) return { state: s, text: '', files: [] };
  const ownFields = list.map((f) => changed.get(f.id) || f);
  const names = [...changed.values()].map((f) => quote(f.name)).join(', ');
  return { state: { ...s, ownFields }, text: `Δικά μου πεδία: ${names}`, files: [] };
}

/** Handler of `saveOwnField`, `moveOwnField` and `setOwnVals`. */
export function handleOwnField(
  s: AppState,
  c: CommandOf<'saveOwnField' | 'moveOwnField' | 'setOwnVals'>,
  ctx: Ctx,
): Result {
  if (c.t === 'moveOwnField') return move(s, c);
  return c.t === 'saveOwnField' ? save(s, c, ctx) : setVals(s, c);
}
