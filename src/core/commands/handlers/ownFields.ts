// Handler: «Δικά μου πεδία» (L3.8): `saveOwnField`, `moveOwnField`, `setOwnVals` and `setOwnMany`.
//
// Purpose: each command changes `state.ownFields` (kv «ownFields») and nothing else; one command = one undo.
// Does NOT: check which desk owns a field (main's desk guard judges the result, `ownFieldRefusal`), delete values (a field
//   is only hidden) or write a paper (a form that names `of:<id>` reads the field).
// Owner layer: core/commands (pure: no fs, no Electron, no React). A refusal is a thrown Greek error.
// Covering test: test/levels-own-fields.test.ts, test/own-fields-types.test.ts.
import type { OwnField } from '../../model/ownField';
import type { AppState } from '../../model/state';
import {
  OWN_MAX,
  canChangeType,
  fieldProblem,
  isKnownPair,
  isListType,
  isWarnDays,
  livingVals,
  orderKey,
  splitMany,
  storedVal,
  typeOf,
} from '../../people/ownFields';
import { nextWas } from '../../people/ownChoice';
import { movedField } from '../../people/ownOrder';
import type { OwnFieldDraft } from '../ownFieldCmds';
import type { CommandOf, Ctx, Result } from '../types';
import { putOwnVals } from './ownValsPut';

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
  const was = nextWas(old?.was, items, renames);
  if (was) next.was = was;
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

/** The days of warning of a saved field: only a date field has them. */
function warnOf(d: OwnFieldDraft, next: OwnField, old: OwnField | undefined): number | undefined {
  if (typeOf(next) !== 'date' || d.warn === null) return undefined;
  if (d.warn === undefined) return old?.warn;
  if (!isWarnDays(d.warn)) throw new Error('Οι μέρες της ειδοποίησης δεν είναι σωστές');
  return d.warn;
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
  // a new type: the stored values of deleted people do not stop it, and they go
  const retyped = !!old && typeOf(old) !== typeOf(next);
  if (old && retyped) next.vals = livingVals(old, s);
  const renames = putList(next, d, old);
  if (d.inNew ?? old?.inNew) next.inNew = true;
  const warn = warnOf(d, next, old);
  if (warn !== undefined) next.warn = warn;
  if (d.hidden) next.hidden = true;
  const bad = fieldProblem(next, list);
  if (bad) throw new Error(bad);
  if (old) checkType({ ...old, vals: retyped ? next.vals : old.vals }, next);
  next.vals = newVals(next, renames);
  const ownFields = old ? list.map((f) => (f === old ? next : f)) : [...list, next];
  const what = !old ? 'νέο' : d.hidden && !old.hidden ? 'κρύφτηκε' : !d.hidden && old.hidden ? 'επανήλθε' : 'άλλαξε';
  return { state: { ...s, ownFields }, text: `Δικό μου πεδίο ${quote(name)}: ${what}`, files: [] };
}

function setVals(s: AppState, c: CommandOf<'setOwnVals'>): Result {
  const put = putOwnVals(s.ownFields || [], [c]);
  if (!put.changed.length) return { state: s, text: '', files: [] };
  const names = put.changed.map((f) => quote(f.name)).join(', ');
  return { state: { ...s, ownFields: put.list }, text: `Δικά μου πεδία: ${names}`, files: [] };
}

function setMany(s: AppState, c: CommandOf<'setOwnMany'>): Result {
  const list = s.ownFields || [];
  const ids = new Set(c.rows.flatMap((r) => [...Object.keys(r.vals), ...Object.keys(r.add || {})]));
  if (list.some((f) => ids.has(f.id) && f.desk !== c.desk)) throw new Error('Αυτό το πεδίο το αλλάζει άλλο γραφείο.');
  const put = putOwnVals(list, c.rows);
  if (!put.changed.length) return { state: s, text: '', files: [] };
  const values = put.values === 1 ? '1 τιμή' : `${put.values} τιμές`;
  const people = put.people === 1 ? '1 άτομο' : `${put.people} άτομα`;
  return { state: { ...s, ownFields: put.list }, text: `Δικά μου πεδία: ${values} σε ${people}`, files: [] };
}

/** Handler of `saveOwnField`, `moveOwnField`, `setOwnVals` and `setOwnMany`. */
export function handleOwnField(
  s: AppState,
  c: CommandOf<'saveOwnField' | 'moveOwnField' | 'setOwnVals' | 'setOwnMany'>,
  ctx: Ctx,
): Result {
  if (c.t === 'moveOwnField') return move(s, c);
  if (c.t === 'setOwnMany') return setMany(s, c);
  return c.t === 'saveOwnField' ? save(s, c, ctx) : setVals(s, c);
}
