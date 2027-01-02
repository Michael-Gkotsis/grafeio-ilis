// «Δικά μου πεδία» of the soldier and cadre cards (L3.8, pure): the reader, the limits and the words of a value.
//
// Purpose: `readOwnFields` (the reader of kv «ownFields»: never throws, drops junk), `inOrder`, `fieldsFor`, `cardTab`,
//   `fieldProblem`, `setVal`, `livingVals`, `canEdit`, `ownFieldRefusal`. The types are ownTypes.ts and the values ownValues.ts (both re-exported here).
// Does NOT: run commands (core/commands/handlers/ownFields.ts), read org.json (the desk ids come from the screen) or draw.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: the data is new and additive (an older app ignores the kv key). A field is owned by the desk that made it; with no desks
//   every field is of the desk 'main'.
// Covering test: test/levels-own-fields.test.ts.
import { END_MAX } from '../ends/endDays';
import { upperKey } from '../lib/text';
import { deskNoun } from '../org/officeWord';
import type { AppState } from '../model/state';
import type { OwnField, OwnKind, OwnTab, OwnWho } from '../model/ownField';
import { OWN_MAX, isListType, typeOf } from './ownTypes';
import { readVal } from './ownValues';

export * from './ownTypes';
export * from './ownValues';

const KINDS: readonly OwnKind[] = ['text', 'date', 'yes', 'list'];
const WHOS: readonly OwnWho[] = ['p', 'c', 'pc'];
const TABS: readonly OwnTab[] = ['admin', 'pers'];
const KEY = /^[pc]:.+$/;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): x is string => typeof x === 'string';

const names = (x: unknown): string[] =>
  (Array.isArray(x) ? x : [])
    .filter(str)
    .map((i) => i.trim())
    .filter(Boolean)
    .slice(0, OWN_MAX.items)
    .map((i) => i.slice(0, OWN_MAX.item));

/** The choices, the hidden ones and «may not add»: only for a type with a list. */
function readList(x: Record<string, unknown>, f: OwnField): void {
  if (!isListType(typeOf(f))) return;
  f.items = names(x.items);
  const off = [...new Set(names(x.off))].filter((o) => f.items?.includes(o));
  if (off.length) f.off = off;
  if (x.grow === false) f.grow = false;
  const was = Object.entries(isObj(x.was) ? x.was : {}).filter((e): e is [string, string] => str(e[1]));
  if (was.length) f.was = Object.fromEntries(was);
}

/** True for a number of days of warning: a whole number 0..`END_MAX`. */
export const isWarnDays = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= END_MAX;

/** The place in the order and the tab of the card; another word or a number that is not finite is dropped. */
function readPlace(x: Record<string, unknown>, f: OwnField): void {
  if (typeof x.ord === 'number' && Number.isFinite(x.ord)) f.ord = x.ord;
  const tab = TABS.find((t) => t === x.tab);
  if (tab) f.tab = tab;
}

function readOne(x: unknown): OwnField | null {
  if (!isObj(x) || !str(x.id) || !x.id || !str(x.desk) || !x.desk || !str(x.name)) return null;
  const name = x.name.trim();
  if (!name || name.length > OWN_MAX.name) return null;
  const kind = KINDS.find((k) => k === x.kind);
  const who = WHOS.find((w) => w === x.who);
  if (!kind || !who) return null;
  const f: OwnField = { id: x.id, desk: x.desk, name, kind, who, vals: {} };
  if (str(x.up) && x.up) f.up = x.up;
  if (str(x.as) && x.as) f.as = x.as;
  readList(x, f);
  readPlace(x, f);
  if (x.inNew === true) f.inNew = true;
  if (typeOf(f) === 'date' && isWarnDays(x.warn)) f.warn = x.warn;
  if (x.hidden === true) f.hidden = true;
  const vals = isObj(x.vals) ? x.vals : {};
  f.vals = Object.fromEntries(
    Object.keys(vals)
      .map((k): [string, string] => [k, KEY.test(k) ? readVal(f, vals[k]) : ''])
      .filter(([, v]) => v),
  );
  return f;
}

/** The fields of kv «ownFields»: never throws; a bad entry or a repeated id is dropped; at most `OWN_MAX.fields`. */
export function readOwnFields(raw: unknown): OwnField[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw
    .flatMap((x): OwnField[] => {
      const f = readOne(x);
      if (!f || seen.has(f.id)) return [];
      seen.add(f.id);
      return [f];
    })
    .slice(0, OWN_MAX.fields);
}

/** The sort key of a field: `ord`, else its index in the stored list. */
export const orderKey = (f: OwnField, index: number): number => f.ord ?? index;

/** The fields in their order; equal keys keep the stored order. A new array: the stored list is never rearranged. */
export const inOrder = (list: readonly OwnField[]): OwnField[] =>
  list
    .map((f, i) => ({ f, key: orderKey(f, i) }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.f);

/** The fields shown for a kind of person: not hidden, in order. `who` 'p' = soldiers, 'c' = cadre. */
export const fieldsFor = (s: Pick<AppState, 'ownFields'>, who: 'p' | 'c'): OwnField[] =>
  inOrder(s.ownFields || []).filter((f) => !f.hidden && (f.who === 'pc' || f.who === who));

/** The tab of the card that shows the field: the cadre card has no «Διοικητικά», so such a field is in «Στοιχεία». */
export const cardTab = (f: OwnField, who: 'p' | 'c'): 'info' | OwnTab =>
  !f.tab || (who === 'c' && f.tab === 'admin') ? 'info' : f.tab;

/** True when this desk may change the field. */
export const canEdit = (f: OwnField, desk: string): boolean => f.desk === desk;

/** A copy of the field with the value of one person set (`v` '' = cleared). */
export function setVal(f: OwnField, key: string, v: string): OwnField {
  const vals = { ...f.vals };
  if (v) vals[key] = v;
  else delete vals[key];
  return { ...f, vals };
}

/** Who was deleted: soldiers are kept in `gone`; a cadre member just leaves `cadreList`. Missing list = not judged. */
export type Deleted = Partial<Pick<AppState, 'cadreList' | 'gone'>>;

/**
 * The values of the people who were not deleted. Only these stop a change of type: a deleted person leaves his value
 * stored (another desk may own the field, so a delete does not touch it).
 */
export function livingVals(f: Pick<OwnField, 'vals'>, s: Deleted): Record<string, string> {
  const gone = new Set((s.gone || []).map((p) => 'p:' + p.id));
  const cadre = s.cadreList && new Set(s.cadreList.map((c) => 'c:' + c.id));
  const alive = (k: string): boolean => (k.startsWith('c:') ? !cadre || cadre.has(k) : !gone.has(k));
  return Object.fromEntries(Object.entries(f.vals).filter(([k]) => alive(k)));
}

/** The Greek reason a field is not right (name, choices, repeated name among the not hidden fields), or ''. */
export function fieldProblem(
  f: Pick<OwnField, 'id' | 'name' | 'kind' | 'as' | 'items' | 'hidden'>,
  all: readonly OwnField[],
): string {
  const name = f.name.trim();
  if (!name) return 'Γράψε το όνομα του πεδίου';
  if (name.length > OWN_MAX.name) return `Το όνομα θέλει το πολύ ${OWN_MAX.name} γράμματα`;
  if (!f.hidden && all.some((o) => o.id !== f.id && !o.hidden && upperKey(o.name) === upperKey(name)))
    return 'Υπάρχει ήδη πεδίο με αυτό το όνομα';
  const t = typeOf(f);
  if (!isListType(t)) return '';
  const items = (f.items || []).map((i) => i.trim()).filter(Boolean);
  if (!items.length) return 'Γράψε τις επιλογές της λίστας';
  if (items.length > OWN_MAX.items) return `Η λίστα θέλει το πολύ ${OWN_MAX.items} επιλογές`;
  if (items.some((i) => i.length > OWN_MAX.item)) return `Κάθε επιλογή θέλει το πολύ ${OWN_MAX.item} γράμματα`;
  if (t === 'many' && items.some((i) => i.includes(','))) return 'Μια επιλογή δεν μπορεί να έχει κόμμα';
  if (new Set(items.map(upperKey)).size !== items.length) return 'Μια επιλογή υπάρχει δύο φορές';
  return '';
}

/** A short word of a `who`, for lists. */
export const WHO_WORD: Record<OwnWho, string> = { p: 'Στρατιώτες', c: 'Στελέχη', pc: 'Όλοι' };

/**
 * The desk guard (L3.8): the Greek refusal when a change touches a field of ANOTHER desk, or adds a new field with another
 * desk's name on it; '' when every changed field is this desk's. `desks` = id → name (for the sentence). With no desks
 * (`hasDesks` false) nothing is checked.
 */
export function ownFieldRefusal(
  prev: readonly OwnField[] | undefined,
  next: readonly OwnField[] | undefined,
  desk: string,
  names: Readonly<Record<string, string>>,
  hasDesks: boolean,
): string {
  if (!hasDesks) return '';
  const was = new Map((prev || []).map((f) => [f.id, f]));
  const now = new Map((next || []).map((f) => [f.id, f]));
  const ids = new Set([...was.keys(), ...now.keys()]);
  const bad = [...ids]
    .map((id) => ({ a: was.get(id), b: now.get(id) }))
    .find(({ a, b }) => {
      if (a && b && a === b) return false;
      if (a && b && JSON.stringify(a) === JSON.stringify(b)) return false;
      return (a ? a.desk : b?.desk) !== desk;
    });
  if (!bad) return '';
  const owner = (bad.a || bad.b)?.desk || '';
  return `Αυτό το πεδίο το αλλάζει το ${deskNoun(names[owner] || owner)}.`;
}
