// The value of an own field for each type (pure): reading, writing, checking and the words of it.
//
// Purpose: `readVal` (the reader), `storedVal` (what is typed → what is kept), `valueProblem`, `ownValue`, `ownNum`, `ownMany`,
//   `ownDecimals`, `ownText` / `ownLine` (screen words) and `ownPaper` (the words of a paper: CAPITALS).
// Does NOT: read a field (ownFields.ts) or run a command (core/commands/handlers/ownFields.ts).
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: values are readable text, so an older version that knows only the `kind` still shows them.
// Covering test: test/own-fields-types.test.ts.
import { dmy } from '../lib/dates';
import { upper } from '../lib/text';
import { normTime } from '../lib/time';
import type { OwnField } from '../model/ownField';
import { OWN_MAX, isKnownPair, typeOf } from './ownTypes';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const PHONE = /^[0-9 +\-/()]+$/;
const NUMBER = /^(-?)(\d+)(?:[.,](\d+))?$/;
// why: a value of a type a LATER version wrote must not be cut by this one
const ANY_MAX = 5000;

const lines = (v: string): string =>
  v
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** The canonical Greek text of a number («41», «1,75», «-3»), or null: comma or dot, at most 12 digits and 4 decimals. */
export function canonNum(raw: string): string | null {
  // «1.750» is a thousand and more to a Greek clerk, not 1,75: a dot before three digits is refused, never guessed
  if (/\.\d{3}$/.test(raw.trim())) return null;
  const m = NUMBER.exec(raw.trim());
  if (!m) return null;
  const whole = m[2].replace(/^0+(?=\d)/, '');
  const part = (m[3] || '').replace(/0+$/, '');
  if (part.length > 4 || whole.length + part.length > 12) return null;
  const text = whole + (part ? ',' + part : '');
  return text === '0' ? text : m[1] + text;
}

/** The choices of a «many» value, without the empty parts. */
export const splitMany = (v: string): string[] =>
  v
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

/** «many»: the chosen choices in the order of the list, then the ones that are no longer in it. */
const joinMany = (items: readonly string[], parts: readonly string[]): string => {
  const chosen = [...new Set(parts)];
  return [...items.filter((i) => chosen.includes(i)), ...chosen.filter((p) => !items.includes(p))].join(', ');
};

/** A stored value as the reader keeps it, or '' when it cannot be shown. */
export function readVal(f: Pick<OwnField, 'kind' | 'as'>, v: unknown): string {
  if (typeof v !== 'string') return '';
  const t = typeOf(f);
  if (f.as !== undefined && !isKnownPair(f.kind, f.as) && t !== 'yes' && t !== 'date')
    return v.trim().slice(0, ANY_MAX);
  if (t === 'yes') return v === '1' || v === '0' ? v : '';
  if (t === 'date') return ISO.test(v) ? v : '';
  if (t === 'long') return lines(v).slice(0, OWN_MAX.long);
  if (t === 'many') return v.trim().slice(0, ANY_MAX);
  // num, time and phone keep what the reader of a text keeps
  return v.trim().slice(0, t === 'one' ? OWN_MAX.item : OWN_MAX.text);
}

/** What is kept for the typed value `v`; '' = clear. A value that is not right comes back trimmed, for `valueProblem`. */
export function storedVal(f: OwnField, v: string): string {
  const t = typeOf(f);
  if (t === 'yes' || t === 'date') return v;
  if (t === 'long') return lines(v);
  if (t === 'many') return joinMany(f.items || [], splitMany(v));
  if (t === 'num') return canonNum(v) ?? v.trim();
  if (t === 'time') return (v.trim() && normTime(v)) || v.trim();
  return v.trim();
}

/**
 * The Greek reason a value is not right for the field, or '' when it is. `old` = the value the person has now: a choice
 * that left the list may stay in a «many» value.
 */
export function valueProblem(f: OwnField, v: string, old = ''): string {
  const t = typeOf(f);
  const items = f.items || [];
  if (t === 'yes') return v === '1' || v === '0' ? '' : 'Η τιμή είναι «Ναι» ή «Όχι»';
  if (t === 'date') return ISO.test(v) ? '' : 'Η ημερομηνία δεν είναι σωστή';
  if (t === 'one') return items.includes(v) ? '' : 'Η τιμή δεν είναι στη λίστα';
  if (t === 'many') {
    const had = splitMany(old);
    return splitMany(v).every((p) => items.includes(p) || had.includes(p)) ? '' : 'Η τιμή δεν είναι στη λίστα';
  }
  if (t === 'num') return canonNum(v) === null ? 'Γράψε έναν αριθμό, π.χ. 41 ή 1,75' : '';
  if (t === 'time') return /^\d{2}:\d{2}$/.test(v) && normTime(v) === v ? '' : 'Γράψε την ώρα, π.χ. 14:00';
  if (t === 'phone') {
    const ok = PHONE.test(v) && v.length <= OWN_MAX.phone && v.replace(/\D/g, '').length >= 5;
    return ok ? '' : 'Το τηλέφωνο δεν είναι σωστό';
  }
  const max = t === 'long' ? OWN_MAX.long : OWN_MAX.text;
  return v.trim() && v.trim().length <= max ? '' : `Το κείμενο θέλει 1 ως ${max} γράμματα`;
}

/** The stored value of a person (`p:<pid>` / `c:<cid>`), '' = not set. */
export const ownValue = (f: OwnField, key: string): string => f.vals[key] || '';

/** The number of a «Αριθμός» value; null = not set or not a number. */
export function ownNum(f: OwnField, key: string): number | null {
  const n = canonNum(ownValue(f, key));
  return n === null ? null : Number(n.replace(',', '.'));
}

/** The chosen choices of a «Πολλές από λίστα» value. */
export const ownMany = (f: OwnField, key: string): string[] => splitMany(ownValue(f, key));

/** The decimals a column of this number field needs, at most 2. */
export const ownDecimals = (f: OwnField): 0 | 1 | 2 =>
  Object.values(f.vals).reduce<number>((max, v) => Math.max(max, Math.min(2, v.split(',')[1]?.length ?? 0)), 0) as
    | 0
    | 1
    | 2;

/** The words of a value on a screen: date dd/mm/yyyy, «Ναι» / «Όχι», a choice that left the list says «(παλιό)». */
export function ownText(f: OwnField, key: string): string {
  const v = ownValue(f, key);
  if (!v) return '';
  const t = typeOf(f);
  const choice = (c: string): string => ((f.items || []).includes(c) ? c : c + ' (παλιό)');
  if (t === 'date') return dmy(v);
  if (t === 'yes') return v === '1' ? 'Ναι' : 'Όχι';
  if (t === 'one') return choice(v);
  if (t === 'many') return splitMany(v).map(choice).join(', ');
  return v;
}

/** `ownText` on one line, for a cell of a table. */
export const ownLine = (f: OwnField, key: string): string => ownText(f, key).replace(/\n+/g, ' ');

/** The words of a paper: CAPITALS (`upper`, so an ordinal keeps its ending), dd/mm/yyyy, «ΝΑΙ» / «ΟΧΙ», one line. */
export function ownPaper(f: OwnField, key: string): string {
  const v = ownValue(f, key);
  if (!v) return '';
  const t = typeOf(f);
  if (t === 'date') return dmy(v);
  if (t === 'yes') return v === '1' ? 'ΝΑΙ' : 'ΟΧΙ';
  return upper(v.replace(/\n+/g, ' '));
}
