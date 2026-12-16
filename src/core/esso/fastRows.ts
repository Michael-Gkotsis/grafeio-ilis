// «Νέα ΕΣΣΟ…» step «Στρατιώτες», the choice «Γράψε τους γρήγορα» (PB.4b, Michael 15/12, mockup A23): the table, its paste and
//   its rows as `ImportRow`.
//
// Purpose: `FastRow`, `setCell` (typing keeps ONE empty row at the end), `pasteRows` (tab-separated rows from Excel),
//   `fastMen` / `toImportRows` (the filled rows as the rows of the Excel import), `cleanRows` (main: the rows the window
//   sent, checked), `fastGaps` and the sentence under the table.
// Does NOT: draw the table, import anything or write an Excel file: the rows go in through `importPeople`, like the rows of a file.
// Owner layer: core/esso (pure: no fs, no Electron, no React). Reuses `rowGaps` of the import for the sentence; the paste is
//   positional from the cell (the columns of this table differ from the quick add of `core/people/quickAdd.ts`).
// Why: the same checks for typed and file rows: a typed row is an `ImportRow` and goes through the same command.
// Covering test: test/pb4b-esso-rooms.test.ts.
import { rowGaps } from '../commands/importFilter';
import { greekLook } from '../lib/latinNames';
import { normGreek, upperKey } from '../lib/text';
import type { ImportRow } from '../model/importRow';
import { essoPersonTxt, type Esso } from './esso';

/** The columns of the table, in screen order. */
export const FAST_COLS = [
  { key: 'asm', label: 'ΑΣΜ' },
  { key: 'last', label: 'ΕΠΩΝΥΜΟ' },
  { key: 'first', label: 'ΟΝΟΜΑ' },
  { key: 'father', label: 'ΠΑΤΡΩΝΥΜΟ' },
  { key: 'spec', label: 'ΕΙΔΙΚΟΤΗΤΑ' },
  { key: 'room', label: 'ΘΑΛΑΜΟΣ' },
  { key: 'phone', label: 'ΤΗΛΕΦΩΝΟ' },
] as const;
/** The key of a column. */
export type FastKey = (typeof FAST_COLS)[number]['key'];
/** One row of the table: every cell is text. */
export type FastRow = Record<FastKey, string>;

/** At most this many rows (the table is a plain list of inputs: light on a 2 GB PC). */
export const MAX_FAST = 300;
const MAX_CELL = 60;

/** An empty row. */
export const emptyFast = (): FastRow => ({ asm: '', last: '', first: '', father: '', spec: '', room: '', phone: '' });

/** A row with a soldier: it has an ΕΠΩΝΥΜΟ (a row with none is ignored, whatever else it has). */
export const isFastMan = (r: Pick<FastRow, 'last'>): boolean => r.last.trim() !== '';

const clean = (v: string) => v.replace(/\s+/g, ' ').trim();
/** A name as the roster import reads it: capitals, no accents, Greek look-alike letters. */
const nameOf = (v: string) => greekLook(upperKey(clean(v)));
const digits = (v: string) => v.replace(/\s/g, '');
const roomOf = (v: string) => {
  const m = /\d+/.exec(v);
  return m && +m[0] > 0 && +m[0] <= 99 ? +m[0] : null;
};

/** The table with an empty last row (and no more than `MAX_FAST` rows). */
export function withTail(rows: readonly FastRow[]): FastRow[] {
  const list = rows.slice(0, MAX_FAST);
  const last = list[list.length - 1];
  return !last || (Object.values(last).some(Boolean) && list.length < MAX_FAST) ? [...list, emptyFast()] : list;
}

/** One cell typed: the table gets a new empty row when the last row is no longer empty. */
export function setCell(rows: readonly FastRow[], r: number, key: FastKey, value: string): FastRow[] {
  return withTail(rows.map((x, i) => (i === r ? { ...x, [key]: value.slice(0, MAX_CELL) } : x)));
}

/**
 * Tab-separated text (from Excel) pasted at cell (`r`, `c`): the first cell goes there, the next to its right, the next
 * line one row down; rows are added. A first line that is the headings (it has «ΕΠΩΝΥΜΟ») is dropped.
 * @returns the new table, or null when the text is one plain cell (the browser pastes it)
 */
export function pasteRows(rows: readonly FastRow[], r: number, c: number, text: string): FastRow[] | null {
  if (!/[\t\n]/.test(text.replace(/\r?\n$/, ''))) return null;
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.split('\t').map(clean));
  while (lines.length && lines[lines.length - 1].every((x) => !x)) lines.pop();
  if (lines[0]?.some((x) => normGreek(x) === 'ΕΠΩΝΥΜΟ')) lines.shift();
  if (!lines.length) return null;
  const out = rows.map((x) => ({ ...x }));
  for (const [i, cells] of lines.entries()) {
    while (out.length <= r + i && out.length < MAX_FAST) out.push(emptyFast());
    if (!out[r + i]) break;
    const put = cells.flatMap((v, j) =>
      FAST_COLS[c + j] ? [[FAST_COLS[c + j].key, v.slice(0, MAX_CELL)] as const] : [],
    );
    out[r + i] = { ...out[r + i], ...Object.fromEntries(put) };
  }
  return withTail(out);
}

/** The filled rows of the table, in order: the men the start reads (their index is `NewMan.k`). */
export const fastMen = (rows: readonly FastRow[]): FastRow[] => rows.filter(isFastMan);

/** The filled rows as rows of the Excel import: rank ΣΤΡ, Σ.Ι. Ι1 and the ΕΣΣΟ, like a new soldier of the quick add. */
export function toImportRows(rows: readonly FastRow[], e: Esso): ImportRow[] {
  return fastMen(rows).map((r) => ({
    rank: 'ΣΤΡ',
    spec: normGreek(clean(r.spec)),
    last: nameOf(r.last),
    first: nameOf(r.first),
    father: nameOf(r.father),
    asm: digits(r.asm),
    phone: digits(r.phone),
    room: roomOf(r.room),
    si: 'Ι1',
    role: null,
    essos: essoPersonTxt(e),
  }));
}

const text = (v: unknown, max = MAX_CELL): string => (typeof v === 'string' ? clean(v).slice(0, max) : '');

/**
 * The rows the window sent, as rows that are safe to import: the first `MAX_FAST` objects that have an ΕΠΩΝΥΜΟ;
 * every field is text cut to a sane length (the room a whole number 1..99 or null); anything else is dropped. Never throws.
 * @param essos the `essos` text of the new series («2027 Β΄»); the one the window sent is not trusted
 */
export function cleanRows(raw: unknown, essos: string): ImportRow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_FAST * 4) // junk in front does not count, but the scan is bounded
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
    .map((r) => ({
      rank: 'ΣΤΡ',
      spec: normGreek(text(r.spec)),
      last: nameOf(text(r.last)),
      first: nameOf(text(r.first)),
      father: nameOf(text(r.father)),
      asm: digits(text(r.asm, 20)),
      phone: digits(text(r.phone, 20)),
      room: typeof r.room === 'number' && Number.isInteger(r.room) && r.room >= 1 && r.room <= 99 ? r.room : null,
      si: 'Ι1',
      role: null,
      essos,
    }))
    .filter((r) => r.last)
    .slice(0, MAX_FAST);
}

/** «5 στρατιώτες. 3 χωρίς θάλαμο, 2 χωρίς ΑΣΜ. Μπαίνουν κανονικά· …» (the sentence under the table). */
export function fastText(men: ImportRow[], withRooms: boolean): string {
  if (!men.length) return 'Γράψε ή επικόλλησε στρατιώτες· μια γραμμή χωρίς ΕΠΩΝΥΜΟ δεν μετράει.';
  const g = rowGaps(men);
  const parts = [...(withRooms ? [g.noRoom.length + ' χωρίς θάλαμο'] : []), g.noAsm.length + ' χωρίς ΑΣΜ'];
  return (
    men.length +
    (men.length === 1 ? ' στρατιώτης. ' : ' στρατιώτες. ') +
    parts.join(', ') +
    '. Μπαίνουν κανονικά' +
    (withRooms ? '· τους δίνεις θάλαμο στο βήμα «Θάλαμοι».' : '.')
  );
}
