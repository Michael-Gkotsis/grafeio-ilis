// «Συμπλήρωση σε πίνακα…» (pure): the rows and columns, the typed cells, the paste, «Βάλε σε όλους» and the command.
//
// Purpose: `tableRows`, `filterRows`, `editText`, `readCell`, `setCellRaw`, `tableChanges`, `pasteCells`, `parseTsv`,
//   `fillAll` and `moveCursor`.
// Does NOT: draw anything, hold state (model/useOwnTable.ts) or run a command.
// Owner layer: renderer/features/own-fields. Why: a test can read the rules of the table with no screen.
// Covering test: test/own-fields-many.test.ts.
import type { Command } from '../../../../shared/commands';
import type { OwnPut } from '../../../../core/commands/ownFieldCmds';
import { screenCadre } from '../../../../core/cadre/rankOrder';
import type { OwnField } from '../../../../core/model/ownField';
import type { AppState } from '../../../../core/model/state';
import { upperKey } from '../../../../core/lib/text';
import { dmy } from '../../../../core/lib/dates';
import { readTyped } from '../../../../core/people/ownEntry';
import { ownText, ownValue, splitMany, storedVal, typeOf } from '../../../../core/people/ownFields';
import { rankTxt } from '../../../../shared/ranks';

/** One person of the table. `ref` = 'p:12' / 'c:abc'. */
export interface TableRow {
  ref: string;
  name: string;
  room: number | null;
}

/** The typed cells: person → field id → the text the user left there. Only cells that differ from the saved value. */
export type Draft = Readonly<Record<string, Readonly<Record<string, string>>>>;

const collator = new Intl.Collator('el');
const fullName = (x: { rank: string; origin?: string; last: string; first: string }): string =>
  [rankTxt(x), x.last, x.first].filter(Boolean).join(' ');

/** The people in strength of one side, in the order of the page: soldiers by room and name, cadre by rank and name. */
export function tableRows(s: Pick<AppState, 'people' | 'cadreList' | 'settings'>, who: 'p' | 'c'): TableRow[] {
  if (who === 'c')
    return screenCadre(
      s.cadreList.filter((c) => c.active),
      s.settings.lists,
    ).map((c) => ({ ref: 'c:' + c.id, name: fullName(c), room: null }));
  return s.people
    .filter((p) => p.active)
    .sort(
      (a, b) =>
        (a.room ?? Infinity) - (b.room ?? Infinity) ||
        collator.compare(a.last, b.last) ||
        collator.compare(a.first, b.first),
    )
    .map((p) => ({ ref: 'p:' + p.id, name: fullName(p), room: p.room }));
}

/** The search box, the room and «Μόνο όσοι έχουν κενό» (judged on the SAVED values, so a row does not leave while typing). */
export interface RowFilter {
  q: string;
  room: number | null;
  empty: boolean;
}

export function filterRows(rows: readonly TableRow[], f: RowFilter, cols: readonly OwnField[]): TableRow[] {
  const q = upperKey(f.q.trim());
  return rows.filter(
    (r) =>
      (!q || upperKey(r.name).includes(q)) &&
      (f.room === null || r.room === f.room) &&
      (!f.empty || cols.some((c) => !c.vals[r.ref])),
  );
}

/** The saved value as the user would type it: a date as dd/mm/yyyy, «Ναι» / «Όχι». */
export function editText(f: OwnField, ref: string): string {
  const v = ownValue(f, ref);
  const t = typeOf(f);
  if (v && t === 'date') return dmy(v);
  if (v && t === 'yes') return v === '1' ? 'Ναι' : 'Όχι';
  return v;
}

/** What a typed cell means: the value to store with the new choices, or why it cannot be. */
export function readCell(f: OwnField, ref: string, raw: string): { v: string; add?: string[] } | { error: string } {
  if (typeOf(f) === 'many') {
    // why: a choice that left the list may stay in a value that already has it
    const known = [...(f.items || []), ...splitMany(ownValue(f, ref))];
    if (splitMany(raw).every((p) => known.includes(p))) return { v: storedVal(f, raw) };
  }
  const got = readTyped(f, raw);
  return got.error !== undefined ? { error: got.error } : got;
}

/** The draft with one cell typed; a text equal to the saved one is not a change. */
export function setCellRaw(draft: Draft, f: OwnField, ref: string, raw: string): Draft {
  const row = { ...draft[ref] };
  if (raw === editText(f, ref)) delete row[f.id];
  else row[f.id] = raw;
  const next = { ...draft };
  if (Object.keys(row).length) next[ref] = row;
  else delete next[ref];
  return next;
}

/** The words a cell shows and why it is not right. */
export function cellView(f: OwnField, ref: string, raw: string | undefined): { text: string; error?: string } {
  if (raw === undefined) return { text: ownText(f, ref).replace(/\n+/g, ' ') };
  const got = readCell(f, ref, raw);
  if ('error' in got) return { text: raw, error: got.error };
  const vals: Record<string, string> = got.v ? { [ref]: got.v } : {};
  return { text: ownText({ ...f, items: [...(f.items || []), ...(got.add || [])], vals }, ref).replace(/\n+/g, ' ') };
}

/** The rows of the command (only what differs from the saved values), the count of values and of unreadable cells. */
export function tableChanges(
  fields: readonly OwnField[],
  draft: Draft,
): { rows: OwnPut[]; values: number; errors: number } {
  const by = new Map(fields.map((f) => [f.id, f]));
  const rows: OwnPut[] = [];
  let values = 0;
  let errors = 0;
  for (const [ref, cells] of Object.entries(draft)) {
    const put: OwnPut = { who: ref, vals: {} };
    const add: Record<string, string[]> = {};
    for (const [id, raw] of Object.entries(cells)) {
      const f = by.get(id);
      if (!f) continue;
      const got = readCell(f, ref, raw);
      if ('error' in got) {
        errors++;
        continue;
      }
      if (got.v === ownValue(f, ref)) continue;
      put.vals[id] = got.v || null;
      if (got.add) add[id] = got.add;
      values++;
    }
    if (Object.keys(add).length) put.add = add;
    if (Object.keys(put.vals).length) rows.push(put);
  }
  return { rows, values, errors };
}

/** The command of «Αποθήκευση», or null when nothing changed. */
export function tableCmd(rows: OwnPut[], desk: string): Command | null {
  return rows.length ? { t: 'setOwnMany', rows, desk } : null;
}

/** The cells of a copy from Excel: rows by new line, cells by Tab; a quoted cell may hold both. */
export function parseTsv(text: string): string[][] {
  const out: string[][] = [[]];
  const src = text.replace(/\r\n?/g, '\n').replace(/\n$/, '');
  // why: Excel puts a cell with a new line in quotes and doubles the quotes inside it
  const cell = /"((?:[^"]|"")*)"(?=\t|\n|$)|[^\t\n]*/y;
  let at = 0;
  for (;;) {
    cell.lastIndex = at;
    const m = cell.exec(src) as RegExpExecArray;
    out[out.length - 1].push(m[1] === undefined ? m[0] : m[1].replace(/""/g, '"'));
    at = cell.lastIndex;
    if (at >= src.length) return out;
    if (src[at] === '\n') out.push([]);
    at++;
  }
}

/** A position in the table: row and column of what is SHOWN. */
export interface Cursor {
  r: number;
  c: number;
}

/**
 * A paste from the cell `at` over the rows and columns shown. An empty pasted cell changes nothing (a gap in the Excel must
 * not clear what the card has); what does not fit the table is left out.
 */
export function pasteCells(
  draft: Draft,
  cells: string[][],
  at: Cursor,
  rows: readonly TableRow[],
  cols: readonly OwnField[],
): { draft: Draft; count: number } {
  const puts = cells
    .slice(0, Math.max(0, rows.length - at.r))
    .flatMap((line, i) =>
      line
        .slice(0, Math.max(0, cols.length - at.c))
        .flatMap((text, j) => (text.trim() ? [{ f: cols[at.c + j], ref: rows[at.r + i].ref, raw: text.trim() }] : [])),
    );
  const next = puts.reduce((d, p) => setCellRaw(d, p.f, p.ref, p.raw), draft);
  return { draft: next, count: puts.length };
}

/** «Βάλε σε όλους…»: the text in the column for the rows shown, only where it is empty or everywhere. */
export function fillAll(
  draft: Draft,
  f: OwnField,
  rows: readonly TableRow[],
  raw: string,
  onlyEmpty: boolean,
): { draft: Draft; count: number } {
  const puts = rows.filter(({ ref }) => {
    const now = draft[ref]?.[f.id] ?? editText(f, ref);
    return !(onlyEmpty && now.trim()) && now !== raw;
  });
  return { draft: puts.reduce((d, r) => setCellRaw(d, f, r.ref, raw), draft), count: puts.length };
}

/**
 * The cell after a key, or null when the key leaves the table (Tab at the last cell). `free` = ← → move the cursor too
 * (not while the user writes in the cell).
 */
export function moveCursor(
  at: Cursor,
  key: string,
  shift: boolean,
  size: { rows: number; cols: number },
  free: boolean,
): Cursor | null {
  const clampR = (r: number) => Math.max(0, Math.min(size.rows - 1, r));
  const clampC = (c: number) => Math.max(0, Math.min(size.cols - 1, c));
  if (key === 'Enter' || key === 'ArrowDown') return { r: clampR(at.r + (shift && key === 'Enter' ? -1 : 1)), c: at.c };
  if (key === 'ArrowUp') return { r: clampR(at.r - 1), c: at.c };
  if (free && key === 'ArrowLeft') return { r: at.r, c: clampC(at.c - 1) };
  if (free && key === 'ArrowRight') return { r: at.r, c: clampC(at.c + 1) };
  if (key !== 'Tab') return at;
  const i = at.r * size.cols + at.c + (shift ? -1 : 1);
  if (i < 0 || i >= size.rows * size.cols) return null;
  return { r: Math.floor(i / size.cols), c: i % size.cols };
}
