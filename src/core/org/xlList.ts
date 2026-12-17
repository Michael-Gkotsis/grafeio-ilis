// The list of soldiers an office with no app may add to its Excel form, and its reading (L6.6, pure).
//
// Purpose: the layout words of the second sheet `LIST_SHEET`, `readListRows` (rows of the sheet to `ListRow`s with the Greek problems),
//   `listCheck` (warnings when the list and the numbers do not agree), `readPeopleFile` (the kept list `people.json`), `withList`.
// Does NOT: write or read a file, build the sheet (main/excelFormList.ts) or open a copy: an office with no app has none.
// Owner layer: core/org (no fs, no Electron, no ExcelJS, no React).
// Why: the office right above keeps the names for the ΑΣΜ check and for «Δυναμολόγιο ανά λόχο». The clerk's cells are never trusted:
//   a bad row is skipped and named, a count that does not agree with the numbers is a warning and never a refusal. The list does NOT
//   travel up the tree (the sums of L6.4 stay numbers only).
// Covering test: test/levels-noapp-list.test.ts.
import { dmy, type ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { asmKey } from './clashes';
import type { OfficeRow } from './sums';
import type { ChildOffice } from './types';
import { stateFromWord, type KnownState } from './xlListStates';

/** The name of the second visible sheet. */
export const LIST_SHEET = 'ΣΤΡΑΤΙΩΤΕΣ';
/** The headings, in order. */
export const LIST_COLS = ['ΑΣΜ', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΚΑΤΑΣΤΑΣΗ'];
/** The rows of the sheet (filled and empty ones). */
export const LIST_MAX = 400;
/** The first row of the soldiers (the title, the hint and the headings come first). */
export const LIST_FIRST_ROW = 4;
/** The words of ΚΑΤΑΣΤΑΣΗ, in order: present, prevented, absent. */
export const LIST_STATES = ['ΠΑΡΩΝ', 'ΚΩΛΥΟΜΕΝΟΣ', 'ΑΠΩΝ'] as const;
/** The line under the title of the sheet. */
export const LIST_HINT = 'Γράψε μία γραμμή για κάθε στρατιώτη στη δύναμη. Άλλαξε μόνο ό,τι άλλαξε.';
/** Problems listed before «και N ακόμα». */
const MAX_PROBLEMS = 20;

/** The state of one soldier in the list: p = ΠΑΡΩΝ, k = ΚΩΛΥΟΜΕΝΟΣ, a = ΑΠΩΝ, u = a word nobody knows (no state, counted in no column). */
export type ListState = KnownState | 'u';

/** One soldier of the list. */
export interface ListRow {
  asm: string;
  rank: string;
  last: string;
  first: string;
  state: ListState;
}

/** The word of a state, for the sheet. */
export const stateWord = (s: ListState): string => (s === 'u' ? '' : LIST_STATES[s === 'p' ? 0 : s === 'k' ? 1 : 2]);

const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim());

/** What `readListRows` gives back. */
export interface ListRead {
  rows: ListRow[];
  problems: string[];
}

// The state of a word; '' = empty (present); a word nobody knows = 'u'.
function stateOf(word: string): ListState {
  return word ? (stateFromWord(word) ?? 'u') : 'p';
}

/**
 * The soldiers of a filled sheet. `rows` = the rows under the headings (ΑΣΜ, ΒΑΘΜΟΣ, ΕΠΩΝΥΜΟ, ΟΝΟΜΑ, ΚΑΤΑΣΤΑΣΗ). An empty row is skipped;
 * a row with names and no ΑΣΜ is a problem and is skipped; the same ΑΣΜ twice keeps the last row; a common word («ΑΔΕΙΑ») is mapped
 * to a state (`stateFromWord`); an unknown ΚΑΤΑΣΤΑΣΗ word is a problem and the soldier gets NO state (`'u'`). At most 20 problems, then «και N ακόμα». Names are in capitals (`upper`).
 * @param _today - the day of the app (kept for the shape of `readFormRows`: a list has no day of its own)
 * @see test/levels-noapp-list.test.ts
 */
export function readListRows(rows: unknown, _today: ISODate): ListRead {
  const found = new Map<string, ListRow>();
  const all: string[] = [];
  const list = Array.isArray(rows) ? rows : [];
  for (const [i, raw] of list.entries()) {
    const c = Array.isArray(raw) ? raw : [];
    const [asm, rank, last, first] = [0, 1, 2, 3].map((k) => text(c[k]));
    if (!asm && !rank && !last && !first) continue;
    const label = 'Γραμμή ' + (i + LIST_FIRST_ROW) + ': ';
    if (!asm) {
      all.push(label + 'λείπει το ΑΣΜ.');
      continue;
    }
    const state = stateOf(text(c[4]));
    const nm = [upper(last), upper(first)].filter(Boolean);
    if (state === 'u')
      all.push(
        'Γραμμή ' + (i + LIST_FIRST_ROW) + (nm.length ? ' (' + nm.join(' ') + ')' : '') + ': η κατάσταση «' + text(c[4]) + '» δεν είναι γνωστή. Μπήκε χωρίς κατάσταση.',
      );
    const key = asmKey(asm);
    if (found.has(key)) all.push(label + 'το ΑΣΜ ' + asm + ' υπάρχει δύο φορές, μένει η τελευταία γραμμή.');
    found.set(key, { asm, rank: upper(rank), last: upper(last), first: upper(first), state });
  }
  const problems =
    all.length > MAX_PROBLEMS ? [...all.slice(0, MAX_PROBLEMS), 'και ' + (all.length - MAX_PROBLEMS) + ' ακόμα'] : all;
  return { rows: [...found.values()], problems };
}

const count = (rows: readonly ListRow[], s: ListState): number => rows.filter((r) => r.state === s).length;

/**
 * Warning lines when the list does not agree with the numbers of the newest filled day (`row`, `day`): the whole list vs ΔΥΝΑΜΗ,
 * ΑΠΩΝ vs ΑΠΟΝΤΕΣ, ΚΩΛΥΟΜΕΝΟΣ vs ΚΩΛΥΟΜΕΝΟΙ. Never a refusal; no line when `row` is missing or everything agrees.
 */
export function listCheck(list: readonly ListRow[], row: OfficeRow | null | undefined, day: ISODate): string[] {
  if (!row || !list.length) return [];
  const d = dmy(day);
  const day2 = (m: number) => 'ενώ στις ' + d + ' είναι ' + m + '.';
  const pairs: [string, number, string][] = [
    [plural(list.length, 'στρατιώτη', 'στρατιώτες'), list.length, 'ενώ η δύναμη στις ' + d + ' είναι ' + row.total + '.'],
    [plural(count(list, 'a'), 'απόντα', 'απόντες'), count(list, 'a'), day2(row.apo)],
    [plural(count(list, 'k'), 'κωλυόμενο', 'κωλυόμενους'), count(list, 'k'), day2(row.kol)],
  ];
  const wanted = [row.total, row.apo, row.kol];
  return pairs
    .filter(([, n], i) => n !== wanted[i])
    .map(([w, n, tail]) => 'Η λίστα έχει ' + n + ' ' + w + ', ' + tail);
}

// Accusative: 1 takes the singular, any other number (also 0) the plural.
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

/** « Λίστα: 52 στρατιώτες.» (1 → «1 στρατιώτης»). */
export const listWords = (n: number): string => ' Λίστα: ' + n + (n === 1 ? ' στρατιώτης.' : ' στρατιώτες.');

/** The kept list of an office with no app: `data/orgs/<id>/people.json`. `day` = the day the list stands for. */
export interface PeopleFile {
  v: 1;
  day: ISODate;
  at: string;
  file: string;
  rows: ListRow[];
}

const rowOf = (x: unknown): ListRow | null => {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const state = o.state === 'k' || o.state === 'a' || o.state === 'u' ? o.state : 'p';
  return typeof o.asm === 'string' && o.asm
    ? { asm: o.asm, rank: text(o.rank), last: text(o.last), first: text(o.first), state }
    : null;
};

/** Reads a kept list. Never throws; junk rows are dropped (at most `LIST_MAX` kept); a wrong shape or version gives null. */
export function readPeopleFile(x: unknown): PeopleFile | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.v !== 1 || typeof o.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.day) || !Array.isArray(o.rows))
    return null;
  const rows = o.rows.flatMap((r) => rowOf(r) ?? []).slice(0, LIST_MAX);
  return { v: 1, day: o.day, at: text(o.at), file: text(o.file), rows };
}

/** The office with the choice «Νούμερα και λίστα στρατιωτών» on or off (off = the key is gone). */
export function withList(c: ChildOffice, on: boolean): ChildOffice {
  const { list: _was, ...rest } = c;
  return on ? { ...rest, list: true } : rest;
}
