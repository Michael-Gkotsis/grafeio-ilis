// «Δικά μου πεδία» in an Excel table of the unit (pure): which column holds a field, reading a cell, setting the values.
//
// Purpose: `ownHeads` (heading → field), `fromCell` (a cell for the type of the field), `sameAsPaper` (the cell already says
//   the value), `ownReader` (the cells of one row), `applyOwn` (the values of an import), `ownNote` (the preview line).
// Does NOT: find rows or people (core/excel-in/ownColumns.ts), or add a column: the app writes a field only where the
//   user's file has a column with its name.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: the app writes CAPITALS, so reading its own file back must never change «Αγγλικά» into «ΑΓΓΛΙΚΑ».
// Covering test: test/own-fields-excel.test.ts.
import { cellText, parseDate } from '../excel-in/cellText';
import { dmy } from '../lib/dates';
import { upperKey } from '../lib/text';
import { normTime } from '../lib/time';
import type { CellValue } from '../model/cells';
import type { OwnField } from '../model/ownField';
import type { AppState } from '../model/state';
import { fieldsFor, setVal } from './ownFields';
import { OWN_MAX, isListType, typeOf } from './ownTypes';
import { canonNum, ownPaper, ownValue, storedVal, valueProblem } from './ownValues';

/** A column of a table that holds an own field. `c` counts from 0. */
export interface OwnCol {
  f: OwnField;
  c: number;
}
/** The key of a field in the memory of a sync (next to the fields of a person). */
export const ownKey = (id: string): string => 'of:' + id;

const flat = (t: string): string => upperKey(t.replace(/\s+/g, ' ').trim());

/**
 * The columns of a table that hold an own field: the heading equals the name of a visible field of this kind of person.
 * `taken` = the columns the app reads as its own (they keep that meaning). The same name twice = the first column.
 */
export function ownHeads(
  s: Pick<AppState, 'ownFields'>,
  who: 'p' | 'c',
  headings: readonly CellValue[],
  taken: ReadonlySet<number>,
): OwnCol[] {
  const names = new Map(fieldsFor(s, who).map((f) => [flat(f.name), f]));
  const found = new Map<string, OwnCol>();
  // why: `Array.from` also visits the holes of a sparse row
  Array.from(headings).map((h, c) => {
    const f = taken.has(c) ? undefined : names.get(flat(cellText(h)));
    if (f && !found.has(f.id)) found.set(f.id, { f, c });
    return null;
  });
  return [...found.values()];
}

/** A cell read for a field: the value to keep ('' = empty cell) with the choices it adds to the list, or unreadable. */
export type CellRead = { v: string; add?: string[]; bad?: undefined } | { bad: true; v?: undefined; add?: undefined };

const BAD: CellRead = { bad: true };
const YES = ['ΝΑΙ', 'Χ', 'X', '✓', '✔', '1', 'TRUE'];
const NO = ['ΟΧΙ', '0', 'FALSE'];
const two = (n: number): string => String(n).padStart(2, '0');

function timeOf(cell: CellValue): string {
  if (cell instanceof Date) return two(cell.getUTCHours()) + ':' + two(cell.getUTCMinutes());
  if (typeof cell === 'number' && cell >= 0 && cell < 1) {
    const min = Math.round(cell * 1440) % 1440;
    return two(Math.floor(min / 60)) + ':' + two(min % 60);
  }
  return normTime(cellText(cell)) || '';
}

/** A choice of the list, or a new one when the field lets the list grow; null when it cannot be. */
function choice(f: OwnField, items: readonly string[], text: string): { name: string; added: boolean } | null {
  const have = items.find((i) => flat(i) === flat(text));
  if (have) return { name: have, added: false };
  const may = f.grow !== false && text.length <= OWN_MAX.item && items.length < OWN_MAX.items;
  return may ? { name: text, added: true } : null;
}

function listRead(f: OwnField, text: string): CellRead {
  const items = f.items || [];
  const many = typeOf(f) === 'many';
  const whole = items.find((i) => flat(i) === flat(text));
  if (whole) return { v: whole };
  // why: «,», «;» and «/» separate choices only where the text is not a choice by itself («Γ/Ε» stays one)
  const known = (p: string) => items.some((i) => flat(i) === flat(p));
  const parts = many
    ? text
        .split(/[,;]/)
        .flatMap((p) => (known(p) ? [p] : p.split('/')))
        .map((p) => p.trim())
    : [text];
  const chosen: string[] = [];
  const add: string[] = [];
  for (const part of parts.filter(Boolean)) {
    const x = choice(f, [...items, ...add], part);
    if (!x || (many && x.name.includes(','))) return BAD;
    chosen.push(x.name);
    if (x.added) add.push(x.name);
  }
  if (!chosen.length) return BAD;
  const v = many ? storedVal({ ...f, items: [...items, ...add] }, chosen.join(', ')) : chosen[0];
  return add.length ? { v, add } : { v };
}

function scalar(f: OwnField, cell: CellValue): string {
  const t = typeOf(f);
  const text = cellText(cell);
  if (t === 'date') return parseDate(cell) || '';
  if (t === 'time') return timeOf(cell);
  if (t === 'yes') return YES.includes(flat(text)) ? '1' : NO.includes(flat(text)) ? '0' : '';
  if (t === 'num')
    return canonNum(typeof cell === 'number' ? String(Math.round(cell * 1e4) / 1e4).replace('.', ',') : text) || '';
  // a date that sits in a text field says what the sheet shows
  if (cell instanceof Date) return dmy(text);
  return t === 'long' ? storedVal(f, String(cell)) : text;
}

/** Reads one cell for the type of the field. An empty cell is `{ v: '' }`; what does not fit is `{ bad: true }`. */
export function fromCell(f: OwnField, cell: CellValue): CellRead {
  const text = cellText(cell);
  if (!text) return { v: '' };
  if (isListType(typeOf(f))) return listRead(f, text);
  const v = scalar(f, cell);
  return v && !valueProblem(f, v) ? { v } : BAD;
}

/** The words the app would write for the stored value `v`. */
export const paperOf = (f: OwnField, v: string): string => ownPaper({ ...f, vals: { _: v } }, '_');

/** A cell as the app would write it ('' = empty); null when it cannot be read. */
export function cellPaper(f: OwnField, cell: CellValue): string | null {
  const r = fromCell(f, cell);
  return r.bad ? null : paperOf(f, r.v);
}

/** True when the cell already says the present value of the person: no change, in either direction. */
export function sameAsPaper(f: OwnField, key: string, cell: CellValue): boolean {
  const now = flat(ownPaper(f, key));
  if (flat(cellText(cell)) === now) return true;
  const read = cellPaper(f, cell);
  return read !== null && flat(read) === now;
}

/** The fields of the columns that this desk may change, and the names of the others. */
export function splitDesk(cols: readonly OwnCol[], desk: string | null): { mine: OwnCol[]; others: string[] } {
  const ok = (x: OwnCol) => desk === null || x.f.desk === desk;
  return { mine: cols.filter(ok), others: cols.filter((x) => !ok(x)).map((x) => x.f.name) };
}

/**
 * Reads the own cells of the rows of one table, one row at a time. A new choice counts against the limit of the list
 * for the rows after it. `bad` = the sheet rows (from 1), once for each unreadable cell.
 */
export function ownReader(cols: readonly OwnCol[]) {
  const fields = new Map(cols.map((x) => [x.f.id, x.f]));
  const bad: number[] = [];
  const read = (row: readonly CellValue[], r: number): Record<string, string> =>
    Object.fromEntries(
      cols.flatMap(({ f: { id }, c }): [string, string][] => {
        const f = fields.get(id) as OwnField;
        const x = fromCell(f, row[c] ?? null);
        if (x.bad) {
          bad.push(r + 1);
          return [];
        }
        if (x.add) fields.set(id, { ...f, items: [...(f.items || []), ...x.add] });
        return [[id, x.v]];
      }),
    );
  return { read, bad };
}

/** The line of the preview: which own columns were found and what was not read; '' when there are none. */
export function ownNote(found: readonly string[], bad: readonly number[], others: readonly string[]): string {
  const rows = [...new Set(bad)].sort((a, b) => a - b);
  const unread = bad.length
    ? (bad.length === 1 ? '1 τιμή δεν διαβάστηκε' : bad.length + ' τιμές δεν διαβάστηκαν') +
      ' (' +
      (rows.length === 1 ? 'γραμμή ' : 'γραμμές ') +
      rows.slice(0, 12).join(', ') +
      (rows.length > 12 ? '…' : '') +
      ')'
    : '';
  const parts = [
    found.length ? 'Δικά μου πεδία: ' + found.join(', ') : '',
    unread,
    others.length ? 'Τα αλλάζει άλλο γραφείο, δεν διαβάζονται: ' + others.join(', ') : '',
  ];
  return parts.filter(Boolean).join(' · ');
}

/** The values of one person from a file. `held`: what the file held at the last sync (`of:<id>` → words). */
export interface OwnEntry {
  key: string;
  own?: Record<string, string>;
  held?: Record<string, string>;
}

/** The field after one value of the file; the same object when nothing changes. */
function taken(f: OwnField, key: string, v: string, held: string | undefined): OwnField {
  // why: an empty cell clears only what the file held before; a column the user just added must not empty the cards
  if (v === '') return held && ownValue(f, key) ? setVal(f, key, '') : f;
  // the file did not change since the last sync: a newer value of the card stays
  if (held !== undefined && flat(paperOf(f, v)) === flat(held)) return f;
  if (sameAsPaper(f, key, v)) return f;
  const x = fromCell(f, v);
  if (x.bad) return f;
  const next = x.add ? { ...f, items: [...(f.items || []), ...x.add] } : f;
  return setVal(next, key, x.v);
}

/** The fields after the values of an import; the same array when nothing changes. */
export function applyOwn(fields: OwnField[] | undefined, entries: readonly OwnEntry[]): OwnField[] | undefined {
  if (!fields) return fields;
  const by = new Map(fields.map((f) => [f.id, f]));
  let changed = false;
  for (const e of entries)
    for (const [id, v] of Object.entries(e.own || {})) {
      const f = by.get(id);
      if (!f || f.hidden) continue;
      const next = taken(f, e.key, v, e.held?.[ownKey(id)]);
      if (next === f) continue;
      by.set(id, next);
      changed = true;
    }
  return changed ? fields.map((f) => by.get(f.id) as OwnField) : fields;
}

/** The names of the fields an entry would change, for a preview. */
export const ownChanges = (fields: OwnField[] | undefined, e: OwnEntry): string[] => {
  const next = applyOwn(fields, [e]);
  return (next || []).filter((f, i) => f !== fields?.[i]).map((f) => f.name);
};
