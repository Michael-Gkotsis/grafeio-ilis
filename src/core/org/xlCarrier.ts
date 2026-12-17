// The hidden data sheet that carries a package inside an .xlsx (L6.1, pure).
//
// Purpose: `carrierCells` (rows of the hidden sheet), `readCarrier` (the rows back to the base64 text), the names
// `isCarrierName` / `carrierName`.
// Does NOT: hash, encode base64, read or write a file (the caller gives base64 and the sha1 of the RAW bytes; main
// checks the sha1 because only main has the bytes).
// Owner layer: core/org (no fs, no Electron, no ExcelJS, no React).
// Why: an office with Excel but no app below the unit still sends and takes a package as a normal .xlsx; an Excel
// cell holds at most 32 767 characters, so the text is cut into parts.
// Covering test: test/levels-xl-core.test.ts.

/** The name of the hidden sheet. */
export const XL_DATA_SHEET = '_ΓΛ';
/** Characters in one part (an Excel cell holds at most 32 767). */
export const XL_CHUNK = 30000;
/** Version of the layout of the hidden sheet. */
export const XL_CARRIER_V = 1;

const MARK = 'ΓΛ';
const KIND = 'carrier';
const HEAD_ROWS = 7;
const NEWER = 'Το αρχείο είναι από νεότερη έκδοση της εφαρμογής.';
const BROKEN = 'Το αρχείο Excel δεν έχει όλο το πακέτο.';
const NOT_CARRIER = 'Το αρχείο Excel δεν είναι πακέτο της εφαρμογής.';

/** Who and when a package is for. `at` = 'YYYY-MM-DDTHH:MM:SS'. */
export interface CarrierMeta {
  from: string;
  to: string;
  at: string;
}

/** What `readCarrier` gives back. */
export type CarrierRead = ({ ok: true; b64: string; sha1: string } & CarrierMeta) | { ok: false; error: string };

/**
 * The rows of the hidden sheet: 7 heading rows (marker, from, to, at, len, sha1, parts), then one row per part of at most
 * `XL_CHUNK` characters. An empty `b64` has 0 parts.
 * @see test/levels-xl-core.test.ts
 */
export function carrierCells(b64: string, sha1: string, meta: CarrierMeta): string[][] {
  const parts = Array.from({ length: Math.ceil(b64.length / XL_CHUNK) }, (_, i) => [
    b64.slice(i * XL_CHUNK, (i + 1) * XL_CHUNK),
  ]);
  return [
    [MARK, KIND, String(XL_CARRIER_V)],
    ['from', meta.from],
    ['to', meta.to],
    ['at', meta.at],
    ['len', String(b64.length)],
    ['sha1', sha1],
    ['parts', String(parts.length)],
    ...parts,
  ];
}

const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

/** The value of a key row (`['from', 'x']`); a row with another key gives null. */
function keyed(rows: unknown[][], at: number, key: string): string | null {
  const row = rows[at];
  return Array.isArray(row) && text(row[0]).trim() === key ? text(row[1]).trim() : null;
}

/** A whole number written as digits, else null. */
function count(s: string | null): number | null {
  return s !== null && /^\d{1,9}$/.test(s) ? Number(s) : null;
}

/**
 * Reads the rows of the hidden sheet as a reader gives them (numbers, null and text all allowed). Never throws.
 * A newer version is refused; missing parts or a joined length that is not `len` = «Το αρχείο Excel δεν έχει όλο το πακέτο.».
 * The sha1 is returned for main to compare with the bytes.
 */
export function readCarrier(cells: unknown): CarrierRead {
  if (!Array.isArray(cells)) return { ok: false, error: NOT_CARRIER };
  const rows = cells as unknown[][];
  const head = rows[0];
  if (!Array.isArray(head) || text(head[0]).trim() !== MARK || text(head[1]).trim() !== KIND) {
    return { ok: false, error: NOT_CARRIER };
  }
  const v = Number(text(head[2]).trim());
  if (!Number.isFinite(v) || v < 1) return { ok: false, error: NOT_CARRIER };
  if (v > XL_CARRIER_V) return { ok: false, error: NEWER };
  const [from, to, at, len, sha1, parts] = ['from', 'to', 'at', 'len', 'sha1', 'parts'].map((k, i) =>
    keyed(rows, i + 1, k),
  );
  const n = count(parts);
  const size = count(len);
  if (from === null || to === null || at === null || sha1 === null || n === null || size === null) {
    return { ok: false, error: BROKEN };
  }
  if (rows.length < HEAD_ROWS + n) return { ok: false, error: BROKEN };
  const b64 = rows
    .slice(HEAD_ROWS, HEAD_ROWS + n)
    .map((r) => (Array.isArray(r) ? text(r[0]) : ''))
    .join('');
  if (b64.length !== size) return { ok: false, error: BROKEN };
  return { ok: true, b64, sha1, from, to, at };
}

/** True for a name that ends in `.xlsx` (any case) and holds « προς »: the poll never opens other papers. */
export const isCarrierName = (name: string): boolean => /\.xlsx$/i.test(name) && name.includes(' προς ');

// Same rule as `fileSafe` of main/features/org/names.ts (Windows forbids these characters)
const safe = (name: string): string =>
  [...name].map((c) => (c.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(c) ? '_' : c)).join('');

const two = (n: number): string => String(n).padStart(2, '0');

/**
 * `<from> προς <to> dd-mm-yyyy HHMMSS.xlsx`: the name of a `.gil` package, with the other extension.
 * `at` is read with its LOCAL parts, like the time the package carries.
 */
export function carrierName(from: string, to: string, at: Date): string {
  const day = `${two(at.getDate())}-${two(at.getMonth() + 1)}-${at.getFullYear()}`;
  const time = `${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}`;
  return safe(`${from} προς ${to} ${day} ${time}.xlsx`);
}
