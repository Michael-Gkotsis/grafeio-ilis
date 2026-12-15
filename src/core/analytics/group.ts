// The groups of a question: the key, the Greek label and the order of each group.
//
// Purpose: `groupOf` (the group a value falls in), `byOrder` (the order of the groups), `EMPTY_KEY`.
// Does NOT: read rows or count (query.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: the order is part of the answer: a date in time order, a weekday Δευ..Κυρ, numbers as numbers, Greek text
//   by `localeCompare('el')`, and the empty group «—» always last.
// Covering test: test/analytics-query.test.ts.
import { addDays, dmy, DOW_FULL, MON_MIL, weekday, type ISODate } from '../lib/dates';
import { roomName, type RoomsIn } from '../model/roomNames';
import type { DateBy, FieldDef, Key, Val } from './types';

/** The key of the group of an empty value. */
export const EMPTY_KEY = '';
const EMPTY_LABEL = '—';
/** A group with the value that sorts it (a number, a text, or null for the empty group). */
export interface Group extends Key {
  sort: number | string | null;
  /** True when the text sorts as written (an ISO day or month), not in Greek order. */
  plain?: true;
}
/** Monday (as an ISO day) of the week of `d`. */
const mondayOf = (d: ISODate): ISODate => addDays(d, -((weekday(d) + 6) % 7));

/** The group of value `v` of field `def`; `by` cuts a date. */
export function groupOf(def: FieldDef, by: DateBy, v: Val | undefined, st?: RoomsIn): Group {
  if (v == null || v === '') return { key: EMPTY_KEY, label: EMPTY_LABEL, sort: null };
  if (def.type === 'bool') return { key: v ? '1' : '0', label: v ? 'Ναι' : 'Όχι', sort: v ? 1 : 0 };
  if (def.type === 'date') return dateGroup(String(v), by);
  if (def.key === 'room' && typeof v === 'number') return { key: String(v), label: roomName(st, v), sort: v };
  if (typeof v === 'number') return { key: String(v), label: (def.pre || '') + String(v), sort: v };
  return { key: String(v), label: String(v), sort: String(v) };
}
function dateGroup(d: ISODate, by: DateBy): Group {
  if (by === 'weekday') {
    const w = ((weekday(d) + 6) % 7) + 1;
    return { key: String(w), label: DOW_FULL[w % 7], sort: w };
  }
  if (by === 'month') {
    const key = d.slice(0, 7);
    return { key, label: MON_MIL[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4), sort: key, plain: true };
  }
  if (by === 'week') {
    const m = mondayOf(d);
    return { key: m, label: 'Εβδ. ' + dmy(m).slice(0, 5), sort: m, plain: true };
  }
  return { key: d, label: dmy(d), sort: d, plain: true };
}
const collator = new Intl.Collator('el');
/** Compares two groups: the empty one last, numbers before text and as numbers, text in Greek order. */
export function byOrder(a: Group, b: Group): number {
  if (a.sort === null || b.sort === null) return a.sort === b.sort ? 0 : a.sort === null ? 1 : -1;
  if (typeof a.sort === 'number' && typeof b.sort === 'number') return a.sort - b.sort;
  if (typeof a.sort === 'number') return -1;
  if (typeof b.sort === 'number') return 1;
  if (a.plain && b.plain) return a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0;
  return collator.compare(a.sort, b.sort);
}
