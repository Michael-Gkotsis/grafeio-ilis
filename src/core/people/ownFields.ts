// «Δικά μου πεδία» of the soldier and cadre cards (L3.8, pure): the reader, the limits and the words of a value.
//
// Purpose: `readOwnFields` (the reader of kv «ownFields»: never throws, drops junk), `fieldsFor`, `ownValue`, `ownText` (screen
//   words), `ownPaper` (the words of a paper: CAPITALS), `fieldProblem`, `valueProblem`, `setVal`, `canEdit`, `ownFieldRefusal`.
// Does NOT: run commands (core/commands/handlers/ownFields.ts), read org.json (the desk ids come from the screen) or draw.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: the data is new and additive (an older app ignores the kv key). A field is owned by the desk that made it; with no desks
//   every field is of the desk 'main'.
// Covering test: test/levels-own-fields.test.ts.
import { dmy } from '../lib/dates';
import { upper, upperKey } from '../lib/text';
import type { AppState } from '../model/state';
import type { OwnField, OwnKind, OwnWho } from '../model/ownField';

/** The limits of the fields. */
export const OWN_MAX = { fields: 30, name: 40, items: 20, item: 40, text: 120 } as const;
const KINDS: readonly OwnKind[] = ['text', 'date', 'yes', 'list'];
const WHOS: readonly OwnWho[] = ['p', 'c', 'pc'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[pc]:.+$/;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): x is string => typeof x === 'string';

/** The value as stored, or '' when it is not right for the kind (a list value is only checked to be text). */
function cleanVal(kind: OwnKind, v: unknown): string {
  if (!str(v)) return '';
  if (kind === 'yes') return v === '1' ? '1' : '';
  if (kind === 'date') return ISO.test(v) ? v : '';
  return v.trim().slice(0, kind === 'list' ? OWN_MAX.item : OWN_MAX.text);
}

function readOne(x: unknown): OwnField | null {
  if (!isObj(x) || !str(x.id) || !x.id || !str(x.desk) || !x.desk || !str(x.name)) return null;
  const name = x.name.trim();
  if (!name || name.length > OWN_MAX.name) return null;
  const kind = KINDS.find((k) => k === x.kind);
  const who = WHOS.find((w) => w === x.who);
  if (!kind || !who) return null;
  const f: OwnField = { id: x.id, desk: x.desk, name, kind, who, vals: {} };
  if (kind === 'list') {
    const raw = Array.isArray(x.items) ? x.items : [];
    f.items = raw
      .filter(str)
      .map((i) => i.trim())
      .filter(Boolean)
      .slice(0, OWN_MAX.items)
      .map((i) => i.slice(0, OWN_MAX.item));
  }
  if (x.hidden === true) f.hidden = true;
  const vals = isObj(x.vals) ? x.vals : {};
  f.vals = Object.fromEntries(
    Object.keys(vals)
      .map((k): [string, string] => [k, KEY.test(k) ? cleanVal(kind, vals[k]) : ''])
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

/** The fields shown for a kind of person: not hidden, in order. `who` 'p' = soldiers, 'c' = cadre. */
export const fieldsFor = (s: Pick<AppState, 'ownFields'>, who: 'p' | 'c'): OwnField[] =>
  (s.ownFields || []).filter((f) => !f.hidden && (f.who === 'pc' || f.who === who));

/** The stored value of a person (`p:<pid>` / `c:<cid>`), '' = not set. */
export const ownValue = (f: OwnField, key: string): string => f.vals[key] || '';

/** The words of a value on a screen: date dd/mm/yyyy, yes «Ναι», a list item (an old one says «(παλιό)»), '' = not set. */
export function ownText(f: OwnField, key: string): string {
  const v = ownValue(f, key);
  if (!v) return '';
  if (f.kind === 'date') return dmy(v);
  if (f.kind === 'yes') return 'Ναι';
  if (f.kind === 'list' && !(f.items || []).includes(v)) return v + ' (παλιό)';
  return v;
}

/** The words of a paper: CAPITALS (`upper`, so an ordinal keeps its ending), a date dd/mm/yyyy, «ΝΑΙ», '' = not set. */
export function ownPaper(f: OwnField, key: string): string {
  const v = ownValue(f, key);
  if (!v) return '';
  if (f.kind === 'date') return dmy(v);
  if (f.kind === 'yes') return 'ΝΑΙ';
  return upper(v);
}

/** True when this desk may change the field. */
export const canEdit = (f: OwnField, desk: string): boolean => f.desk === desk;

/** The Greek reason a value is not right for the field, or '' when it is. */
export function valueProblem(f: OwnField, v: string): string {
  if (f.kind === 'yes') return v === '1' ? '' : 'Το «Ναι» γράφεται μόνο ως ναι';
  if (f.kind === 'date') return ISO.test(v) ? '' : 'Η ημερομηνία δεν είναι σωστή';
  if (f.kind === 'list') return (f.items || []).includes(v) ? '' : 'Η τιμή δεν είναι στη λίστα';
  return v.trim() && v.trim().length <= OWN_MAX.text ? '' : `Το κείμενο θέλει 1 ως ${OWN_MAX.text} γράμματα`;
}

/** The value as stored for the field (text trimmed), or '' for «clear». */
export const storedVal = (f: OwnField, v: string): string => (f.kind === 'text' || f.kind === 'list' ? v.trim() : v);

/** A copy of the field with the value of one person set (`v` '' = cleared). */
export function setVal(f: OwnField, key: string, v: string): OwnField {
  const vals = { ...f.vals };
  if (v) vals[key] = v;
  else delete vals[key];
  return { ...f, vals };
}

/** The Greek reason a field is not right (name, items, repeated name among the not hidden fields), or ''. */
export function fieldProblem(
  f: Pick<OwnField, 'id' | 'name' | 'kind' | 'items' | 'hidden'>,
  all: readonly OwnField[],
): string {
  const name = f.name.trim();
  if (!name) return 'Γράψε το όνομα του πεδίου';
  if (name.length > OWN_MAX.name) return `Το όνομα θέλει το πολύ ${OWN_MAX.name} γράμματα`;
  if (!f.hidden && all.some((o) => o.id !== f.id && !o.hidden && upperKey(o.name) === upperKey(name)))
    return 'Υπάρχει ήδη πεδίο με αυτό το όνομα';
  if (f.kind === 'list') {
    const items = (f.items || []).map((i) => i.trim()).filter(Boolean);
    if (!items.length) return 'Γράψε τις επιλογές της λίστας';
    if (items.length > OWN_MAX.items) return `Η λίστα θέλει το πολύ ${OWN_MAX.items} επιλογές`;
    if (items.some((i) => i.length > OWN_MAX.item)) return `Κάθε επιλογή θέλει το πολύ ${OWN_MAX.item} γράμματα`;
    if (new Set(items.map(upperKey)).size !== items.length) return 'Μια επιλογή υπάρχει δύο φορές';
  }
  return '';
}

/** A short word of a kind, for lists. */
export const KIND_WORD: Record<OwnKind, string> = {
  text: 'Κείμενο',
  date: 'Ημερομηνία',
  yes: 'Ναι / όχι',
  list: 'Λίστα',
};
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
  return `Αυτό το πεδίο το αλλάζει το ${names[owner] || owner}.`;
}
