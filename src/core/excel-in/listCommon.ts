// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// What the lists of ANOTHER unit share (unit templates, phase 3b): the planned write, the word helpers, «looks like a rank»,
// the column pick, and the title line with the date.
// Purpose: `Write`, `Sure`, `ColPick`, `rankLike`, `planTitle`, `oursKey`; used by listSvc.ts, listOuts.ts and listRooms.ts.
// Does NOT: read or write any file. Nothing is written here: the plans are lists of `Write` for `safeWrite` (src/main/safeWrite.ts),
//   which never writes over a formula, a label or the child of a merge.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/unitLists.ts, #371), split into four files for the size limit of rule 6.
// Covering test: test/unit-lists.test.ts.
import { Grid, type SheetModel } from './sheetModel';
import { buildLexicon, type Lexicon } from './lexicon';
import { normGreek } from '../lib/text';
import type { ISODate } from '../lib/dates';
import { fullName, type Person } from '../model/person';

/** One planned cell write: `exact` = write as it is (no capitals); `over` = the text the cell holds now and may be replaced. */
export interface Write { sheet: string; r: number; c: number; value: string | number | null; exact?: boolean; over?: string }
export type Sure = 'sure' | 'suggest' | 'unknown';
export const NEW_SVC = '@new:';
export const nk = (v: unknown): string => normGreek(v == null ? '' : v instanceof Date ? '' : String(v)).replace(/\s+/g, ' ').trim();
export const txt = (v: unknown): string => (v == null || v instanceof Date ? (v instanceof Date ? 'DATE' : '') : String(v)).trim();
export const NUM_LABEL = /^(\d{1,2})\s*(Ο|ΟΣ|Η|ΗΣ|ΟΥ|\.)?$/;
export const TIMEY = /\d{1,2}\s*[:.]\s*\d{2}|ΩΡΗ\b|^\d+\s*ΩΡ|^ΗΜΕΡΑ$|^ΝΥΧΤΑ$|ΒΑΡΔΙΑ/;
export const lexOf = (lex?: Lexicon) => lex ?? buildLexicon();
const ORIGIN = /^(ΕΠΟΠ|ΟΒΑ|ΣΜΥ|ΣΣΕ|ΕΜΘ)\s+/;
/** Looks like a rank («ΣΤΡ(ΤΘ)», «ΕΠΟΠ ΑΛΧΙΑΣ», «ΥΠΛΧΟΣ»); the origin prefix and the specialty in brackets do not count. */
export function rankLike(lex: Lexicon, t: string): boolean {
  const x = nk(t).replace(/\(.*?\)/g, ' ').replace(ORIGIN, '').replace(/\s+/g, ' ').trim(); if (!x || x.length > 24 || /\d/.test(x)) return false;
  const m = lex.match(x, { kinds: ['rank'] }); if (m.concept && m.confidence !== 'unknown') return true;
  return /^(ΣΤΡ|ΔΝΕΑΣ|ΥΔΝΕΑΣ|ΛΧΙΑΣ|ΕΠΛΧΙΑΣ|ΕΠΧΙΑΣ|ΑΛΧΙΑΣ|ΑΡΧ|ΑΝΘΣΤΗΣ|ΑΝΘΛΧΟΣ|ΑΝΘΛΓΟΣ|ΑΝΘΥΠΙΛΑΡΧΟΣ|ΥΠΛΧΟΣ|ΥΠΛΧΓΟΣ|ΙΛΧΟΣ|ΛΧΓΟΣ|ΙΛΑΡΧΟΣ|ΕΠΙΛΑΡΧΟΣ|ΤΑΞΧΟΣ|ΣΥΝΤΑΓΜΑΤΑΡΧΗΣ|ΛΓΟΣ|ΑΝΘΛΓ|ΣΜΙΝΑΡΧΟΣ|ΑΡΧΙΛΟΧΙΑΣ|ΛΟΧΙΑΣ|ΔΕΚΑΝΕΑΣ|ΣΤΡΑΤΙΩΤΗΣ)$/.test(x);
}

export type ColHow = 'sure' | 'suggest' | 'unknown';
export interface ColPick { c: number | null; how: ColHow; head: number | null; data: number | null }   // head: from the header; data: from the data
export const mergeStart = (g: Grid, r: number, c: number): number => { const m = g.mergeOf(r, c); return m && m.r1 === r ? m.c1 : c; };

export const oursKey = (sheet: string, r: number, c: number) => sheet + '|' + r + ':' + c;

// The title «ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ <date>»: the old date is replaced, anything else in the title stays
const DATE_TAIL = /\s*(\d{1,2}\s+[Α-Ωα-ωά-ώΑ-ΩA-Za-z]{3,}\s+\d{2,4}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|[_….\s]+)\s*$/u;
const MONTHS = ['ΙΑΝΟΥΑΡΙΟΥ', 'ΦΕΒΡΟΥΑΡΙΟΥ', 'ΜΑΡΤΙΟΥ', 'ΑΠΡΙΛΙΟΥ', 'ΜΑΪΟΥ', 'ΙΟΥΝΙΟΥ', 'ΙΟΥΛΙΟΥ', 'ΑΥΓΟΥΣΤΟΥ', 'ΣΕΠΤΕΜΒΡΙΟΥ', 'ΟΚΤΩΒΡΙΟΥ', 'ΝΟΕΜΒΡΙΟΥ', 'ΔΕΚΕΜΒΡΙΟΥ'];
/** The write for the date in the title line of a list (`row` null = the list has no title: a warning, no write). */
export function planTitle(sh: SheetModel, row: number | null, date: ISODate, re: RegExp = /^ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ/, what = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ'): { write: Write | null; warning: string | null } {
  if (row == null) return { write: null, warning: 'Η λίστα δεν έχει τίτλο «' + what + '»: η ημερομηνία δεν γράφτηκε' };
  const g = new Grid(sh);
  for (let c = 0; c < (sh.rows[row]?.length ?? 0); c++) {
    const raw = sh.rows[row][c]; if (typeof raw !== 'string' || !re.test(nk(raw))) continue;
    if (g.isFormula(row, c)) return { write: null, warning: 'Ο τίτλος είναι τύπος: η ημερομηνία δεν γράφτηκε' };
    const head = raw.replace(/\s+/g, ' ').trim().replace(DATE_TAIL, '').trim();
    if (!/(ΤΗΣ|ΤΗΝ|ΓΙΑ|ΣΤΙΣ|ΗΜΕΡΑΣ)$/.test(nk(head))) return { write: null, warning: 'Ο τίτλος «' + raw.trim().slice(0, 40) + '» έχει κείμενο μετά τις λέξεις του: η ημερομηνία δεν γράφτηκε' };
    const [y, m, d] = date.split('-').map(Number);
    return { write: { sheet: sh.name, r: row, c, value: head + ' ' + d + ' ' + MONTHS[m - 1] + ' ' + y, exact: true, over: raw }, warning: null };
  }
  return { write: null, warning: null };
}

/** Name format in the file of the unit: 'short' = «ΕΠΩΝΥΜΟ Α.» (no father's name); absent = the full name as always. */
export type NameFmt = 'short';
export const nameOf = (p: Person, fmt?: NameFmt): string => (fmt === 'short' ? (p.last + ' ' + (p.first ? p.first.charAt(0) + '.' : '')).trim() : fullName(p));
