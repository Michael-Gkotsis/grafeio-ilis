// The fill-in form for an office below that has no app, and the numbers read back from it (L6.1, pure).
//
// Purpose: the layout of the visible sheet and its hidden meta rows, `readFormRows` (rows of the sheet to day numbers),
// and the file of kept sums (`takeSums`, `readSums`).
// Does NOT: write or read a file, lock cells, make the formula of ΔΙΑΘΕΣΙΜΟΙ (main does, L6.3).
// Owner layer: core/org (no fs, no Electron, no ExcelJS, no React).
// Why: the office above takes the numbers of a small office as a row for each day, the same `OfficeRow` the
// offices with an app give; the clerk's cells are never trusted (ΔΙΑΘΕΣΙΜΟΙ is always recomputed).
// Covering test: test/levels-xl-core.test.ts.
import type { ISODate } from '../lib/dates';
import type { OfficeRow } from './sums';

/** The first row of the days (the title, the hint, an empty row and the headings come first). */
export const FORM_FIRST_ROW = 5;
/** The name of the visible sheet. */
export const XL_FORM_SHEET = 'ΔΥΝΑΜΗ';
/** The visible headings, in order. */
export const FORM_COLS = ['ΗΜΕΡΟΜΗΝΙΑ', 'ΔΥΝΑΜΗ', 'ΑΠΟΝΤΕΣ', 'ΚΩΛΥΟΜΕΝΟΙ', 'ΔΙΑΘΕΣΙΜΟΙ', 'ΣΕ ΥΠΗΡΕΣΙΑ'];
/** Most days one form holds. */
export const FORM_MAX_DAYS = 62;
/** Version of the form meta. */
export const FORM_V = 1;
/** 0-based indexes of the columns the clerk fills. */
export const FORM_FILL_COLS = [1, 2, 3, 5];
/** 0-based index of ΔΙΑΘΕΣΙΜΟΙ (a formula in the file, recomputed on reading). */
export const FORM_AVAIL_COL = 4;
/** Days kept in the file of sums. */
export const SUMS_MAX_DAYS = 400;
/** Problems listed before «και N ακόμα». */
const MAX_PROBLEMS = 20;
const MAX_NUM = 9999;

/** The hidden meta of a form: `to` = the id of the office above, `office` = the id of the office that fills it. */
export interface FormMeta {
  v: 1;
  kind: 'form';
  to: string;
  office: string;
  name: string;
  from: ISODate;
  until: ISODate;
  made: string;
  /** L6.6, additive: the form has the second sheet «ΣΤΡΑΤΙΩΤΕΣ». An older app reads only the first 6 rows and never sees it. */
  list?: true;
}

const META_KEYS = ['to', 'office', 'name', 'from', 'until', 'made'] as const;
const BAD_META = 'Το αρχείο Excel δεν είναι έντυπο της εφαρμογής.';
const NEWER = 'Το αρχείο είναι από νεότερη έκδοση της εφαρμογής.';

/** The rows of the hidden sheet: ['ΓΛ','form','1'], then one key/value row for each field of the meta, then ['list','1'] only with the list sheet. */
export const formMetaCells = (m: FormMeta): string[][] => [
  ['ΓΛ', 'form', String(FORM_V)],
  ...META_KEYS.map((k) => [k, m[k]]),
  ...(m.list ? [['list', '1']] : []),
];

const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

// A real calendar day: 'YYYY-MM-DD' that survives a round trip through UTC.
function validIso(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** Reads the hidden meta rows. Never throws; a newer version is refused. */
export function readFormMeta(cells: unknown): { ok: true; meta: FormMeta } | { ok: false; error: string } {
  if (!Array.isArray(cells)) return { ok: false, error: BAD_META };
  const rows = cells as unknown[][];
  const head = rows[0];
  if (!Array.isArray(head) || text(head[0]).trim() !== 'ΓΛ' || text(head[1]).trim() !== 'form') {
    return { ok: false, error: BAD_META };
  }
  const v = Number(text(head[2]).trim());
  if (!Number.isFinite(v) || v < 1) return { ok: false, error: BAD_META };
  if (v > FORM_V) return { ok: false, error: NEWER };
  const got = META_KEYS.map((k, i) => {
    const row = rows[i + 1];
    return Array.isArray(row) && text(row[0]).trim() === k ? text(row[1]).trim() : null;
  });
  if (got.some((g) => g === null)) return { ok: false, error: BAD_META };
  const [to, office, name, from, until, made] = got as string[];
  if (!to || !office || !validIso(from) || !validIso(until) || until < from) return { ok: false, error: BAD_META };
  const tail = rows[META_KEYS.length + 1];
  const list = Array.isArray(tail) && text(tail[0]).trim() === 'list' && text(tail[1]).trim() === '1';
  return { ok: true, meta: { v: 1, kind: 'form', to, office, name, from, until, made, ...(list && { list: true as const }) } };
}

const two = (n: number): string => String(n).padStart(2, '0');
const dmy = (d: ISODate): string => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const isoOfUtc = (t: number): ISODate => {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}`;
};
const DAY_MS = 86400000;
const utcOf = (d: ISODate): number => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));

/** The visible sheet as data: a title, the headings and one row for each day `from`…`until`. */
export type FormLayout =
  | { ok: true; title: string; heads: string[]; rows: { day: ISODate; label: string }[] }
  | { ok: false; error: string };

/** One row for each day from `from` to `until` (both in). Refused when `until` is before `from` or there are more than `FORM_MAX_DAYS` days. */
export function formLayout(title: string, from: ISODate, until: ISODate): FormLayout {
  if (!validIso(from) || !validIso(until)) return { ok: false, error: 'Οι ημερομηνίες δεν είναι σωστές.' };
  if (until < from) return { ok: false, error: 'Η τελευταία μέρα είναι πριν από την πρώτη.' };
  const n = (utcOf(until) - utcOf(from)) / DAY_MS + 1;
  if (n > FORM_MAX_DAYS) return { ok: false, error: `Το έντυπο έχει το πολύ ${FORM_MAX_DAYS} μέρες.` };
  const rows = Array.from({ length: n }, (_, i) => {
    const day = isoOfUtc(utcOf(from) + i * DAY_MS);
    return { day, label: dmy(day) };
  });
  return { ok: true, title, heads: [...FORM_COLS], rows };
}

// The day of column 0: a Date (UTC midnight from a reader), an Excel serial (1900 system) or dd/mm/yyyy text.
function dayOf(v: unknown): ISODate | null {
  if (v instanceof Date)
    return Number.isNaN(v.getTime()) ? null : isoOfUtc(Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()));
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v < 1 || v > 2958465) return null;
    // 1899-12-30 is serial 0 once the false 29/02/1900 is passed (serials from 61 on)
    return v < 61 ? null : isoOfUtc(Date.UTC(1899, 11, 30) + Math.floor(v) * DAY_MS);
  }
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text(v).trim());
  if (!m) return null;
  const iso = `${m[3]}-${two(+m[2])}-${two(+m[1])}`;
  return validIso(iso) ? iso : null;
}

const blank = (v: unknown): boolean => text(v).trim() === '';

// A whole number 0..9999 (a number or a text of digits), else null.
function whole(v: unknown): number | null {
  const s = text(v).trim();
  if (!/^\d{1,5}$/.test(s) && !(typeof v === 'number' && Number.isInteger(v) && v >= 0)) return null;
  const n = typeof v === 'number' ? v : Number(s);
  return n >= 0 && n <= MAX_NUM ? n : null;
}

/** What `readFormRows` gives back. */
export interface FormRead {
  days: Record<ISODate, OfficeRow>;
  problems: string[];
}

type Cells = { total: number; apo: number; kol: number; guardsN: number };

// The numbers of one row, or the reason it is refused. An empty ΑΠΟΝΤΕΣ, ΚΩΛΥΟΜΕΝΟΙ or ΣΕ ΥΠΗΡΕΣΙΑ is 0.
function numbersOf(row: unknown[], label: string): Cells | string {
  const total = whole(row[1]);
  if (total === null) return `${label}: η δύναμη λείπει ή δεν είναι σωστός αριθμός.`;
  const rest = [2, 3, 5].map((i) => (blank(row[i]) ? 0 : whole(row[i])));
  if (rest.some((n) => n === null)) return `${label}: οι αριθμοί πρέπει να είναι ακέραιοι από 0 ως ${MAX_NUM}.`;
  const [apo, kol, guardsN] = rest as number[];
  if (apo + kol > total) return `${label}: απόντες και κωλυόμενοι είναι περισσότεροι από τη δύναμη.`;
  return { total, apo, kol, guardsN };
}

// One sheet row: null = nothing to read, a string = the problem, else the day and its numbers.
function oneRow(
  meta: FormMeta,
  row: unknown[],
  i: number,
  today: ISODate,
): { day: ISODate; row: OfficeRow } | string | null {
  const filled = [1, 2, 3, 5].some((c) => !blank(row[c]));
  const day = dayOf(row[0]);
  if (day === null) return filled || !blank(row[0]) ? `Γραμμή ${i + 1}: η ημερομηνία δεν διαβάζεται.` : null;
  if (!filled) return null;
  const label = dmy(day);
  if (day > today) return `${label}: η μέρα δεν έχει έρθει ακόμα.`;
  if (day < meta.from || day > meta.until) return `${label}: η μέρα είναι έξω από το έντυπο.`;
  const got = numbersOf(row, label);
  if (typeof got === 'string') return got;
  return {
    day,
    row: { total: got.total, apo: got.apo, kol: got.kol, avail: got.total - got.apo, guardsN: got.guardsN },
  };
}

/**
 * The days of a filled form. `rows` = the visible rows under the headings as a reader gives them. ΔΙΑΘΕΣΙΜΟΙ is always
 * total − apo. A bad row is skipped and named in `problems` (at most 20, then «και N ακόμα»); the last row of a day wins.
 * @see test/levels-xl-core.test.ts
 */
export function readFormRows(meta: FormMeta, rows: unknown, today: ISODate): FormRead {
  const days: Record<ISODate, OfficeRow> = {};
  const all: string[] = [];
  const list = Array.isArray(rows) ? rows : [];
  for (const [i, raw] of list.entries()) {
    const got = oneRow(meta, Array.isArray(raw) ? raw : [], i, today);
    if (got === null) continue;
    if (typeof got === 'string') {
      all.push(got);
      continue;
    }
    if (days[got.day]) all.push(`${dmy(got.day)}: η μέρα υπάρχει δύο φορές, μένει η τελευταία γραμμή.`);
    days[got.day] = got.row;
  }
  const problems =
    all.length > MAX_PROBLEMS ? [...all.slice(0, MAX_PROBLEMS), `και ${all.length - MAX_PROBLEMS} ακόμα`] : all;
  return { days, problems };
}

/** The sums of an office kept by the office above: the newest take wins for each day. */
export interface SumsFile {
  v: 1;
  days: Record<ISODate, OfficeRow>;
  at: string;
  file: string;
}

const rowOf = (x: unknown): OfficeRow | null => {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const [total, apo, kol, avail, guardsN] = ['total', 'apo', 'kol', 'avail', 'guardsN'].map((k) => whole(o[k]));
  if (total === null || apo === null || kol === null || avail === null || guardsN === null) return null;
  return { total, apo, kol, avail, guardsN };
};

const daysOf = (x: unknown): Record<ISODate, OfficeRow> =>
  Object.fromEntries(
    Object.entries(x && typeof x === 'object' ? (x as Record<string, unknown>) : {}).flatMap(([d, r]) => {
      const row = validIso(d) ? rowOf(r) : null;
      return row ? [[d, row]] : [];
    }),
  );

/** Reads a kept file of sums. Never throws; junk days and bad rows are dropped; wrong shape or version gives null. */
export function readSums(x: unknown): SumsFile | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.v !== 1) return null;
  return { v: 1, days: daysOf(o.days), at: text(o.at), file: text(o.file) };
}

/** The old sums with the new days over them (the newest take wins), at most the newest 400 days. */
export function takeSums(old: unknown, days: Record<ISODate, OfficeRow>, at: string, file: string): SumsFile {
  const merged = { ...(readSums(old)?.days ?? {}), ...daysOf(days) };
  const keep = Object.keys(merged).sort().slice(-SUMS_MAX_DAYS);
  return { v: 1, days: Object.fromEntries(keep.map((d) => [d, merged[d]])), at, file };
}
