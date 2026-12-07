// «Πρόσθεσε στο έντυπο» of the ΗΚΑΙ (template map, step 4b): the rules for the TEXT of a formula.
//
// Purpose: `ownRefs` = the formula of a cell of the old line, written for the cell of the new line; `takeIn` = a formula
//   outside the old and the new lines that counts the new lines where it counted the old ones; `shiftAll` = a formula as
//   Excel writes it when its cell moves (for shared formulas).
// Does NOT: touch a sheet (cellGrow.ts does) or read formulas of another sheet: a reference with another sheet name
//   stays as it is.
// Owner layer: main (architecture), `shared/forms`. Pure string work.
// Why: a new row or column must be counted by the totals of the form, else the form is wrong without a sign. Only two
//   cases are certain and are changed: a range that ends at the old line grows to the new line (SUM(C5:C9) →
//   SUM(C5:C10)), and a term of a sum gets a new term next to it with the same sign (C5+C9 → C5+C9+C10, B5-E5 →
//   B5-E5-F5). A range that passes over the new place grows by itself when the lines go in (the xlsx engine). A formula
//   that only shows one cell of the old line («=C9») does not count: it stays. Anything that is not a sum (C9*2,
//   IF(C9>0…), VLOOKUP(C9…)) stays too; its cell goes to the notes and the screen tells the user.
//   Ported from main (step 4b, src/main/cellGrow.ts).
// Covering test: test/cell-map-grow.test.ts.
import { colName } from '../excel/xlsx';

/** Rows or columns. */
export type Dim = 'r' | 'c';
/** One end of a reference: `ac` / `ar` = «$» when the column / row is fixed. */
interface End {
  ac: string;
  c: number;
  ar: string;
  r: number;
}
/** One reference of a formula: its place in the text (`i`…`j`), the sheet prefix with «!» (`q`) and its ends. */
interface Hit {
  i: number;
  j: number;
  q: string;
  a: End;
  b: End | null;
}
/** The changes of one formula: for every reference the new text, or null = it stays. */
type Texts = (string | null)[];

const QUOTED = /("(?:[^"]|"")*")/;
const REF =
  /(?<![\p{L}\p{N}_.$])((?:'(?:[^']|'')+'|[\p{L}\p{N}_.]+)!)?(\$?)([A-Z]{1,3})(\$?)(\d+)(?::(\$?)([A-Z]{1,3})(\$?)(\d+))?(?![\p{L}\p{N}_(!])/gu;
const colNo = (col: string): number => col.split('').reduce((sum, ch) => sum * 26 + ch.charCodeAt(0) - 64, 0);
const endText = (end: End): string => end.ac + colName(end.c) + end.ar + end.r;
const hitText = (hit: Pick<Hit, 'q' | 'a' | 'b'>): string =>
  hit.q + endText(hit.a) + (hit.b ? ':' + endText(hit.b) : '');
const sheetOf = (q: string): string =>
  (q.startsWith("'") ? q.slice(1, -2).replace(/''/g, "'") : q.slice(0, -1)).toLowerCase();
const line = (end: End, dim: Dim): number => (dim === 'r' ? end.r : end.c);
const fixed = (end: End, dim: Dim): boolean => (dim === 'r' ? end.ar : end.ac) === '$';
const moved = (end: End, dim: Dim, n: number): End =>
  dim === 'r' ? { ...end, r: end.r + n } : { ...end, c: end.c + n };
const okEnd = (end: End): boolean => end.r >= 1 && end.r <= 1048576 && end.c >= 1 && end.c <= 16384;

function toHit(m: RegExpMatchArray, base: number): Hit {
  const a: End = { ac: m[2], c: colNo(m[3]), ar: m[4], r: Number(m[5]) };
  const b: End | null = m[7] ? { ac: m[6] || '', c: colNo(m[7]), ar: m[8] || '', r: Number(m[9]) } : null;
  const i = base + (m.index || 0);
  return { i, j: i + m[0].length, q: m[1] || '', a, b };
}

/** Every cell or range reference of a formula, in order; a text in quotes is never read. */
function hitsOf(f: string): Hit[] {
  const parts = f.split(QUOTED);
  const starts = parts.map((_, k) => parts.slice(0, k).reduce((sum, part) => sum + part.length, 0));
  return parts.flatMap((part, k) => (k % 2 ? [] : [...part.matchAll(REF)].map((m) => toHit(m, starts[k]))));
}

/** The formula with every reference replaced by its new text. */
function rewrite(f: string, hits: Hit[], texts: Texts): string {
  const pieces = hits.map((hit, k) => f.slice(k ? hits[k - 1].j : 0, hit.i) + (texts[k] ?? f.slice(hit.i, hit.j)));
  return pieces.join('') + f.slice(hits.length ? hits[hits.length - 1].j : 0);
}

/**
 * The formula as Excel writes it when its cell goes `dr` rows down and `dc` columns right (references with $ stay).
 * @returns null when a reference would leave the sheet
 */
export function shiftAll(f: string, dr: number, dc: number): string | null {
  const move = (end: End): End => ({ ...end, r: end.ar ? end.r : end.r + dr, c: end.ac ? end.c : end.c + dc });
  const hits = hitsOf(f);
  const there = hits.map((hit) => ({ q: hit.q, a: move(hit.a), b: hit.b ? move(hit.b) : null }));
  if (there.some((hit) => !okEnd(hit.a) || (hit.b && !okEnd(hit.b)))) return null;
  return rewrite(f, hits, there.map(hitText));
}

/**
 * The formula of a cell of the old line for the new cell: the references to the old lines `first`…`first+n-1` point to
 * the new lines (`n` lower / to the right), the others stay.
 * @param sheet the name of the sheet of the formula
 * @returns `other` = the formula also reads other lines without $, so the user must see it
 */
export function ownRefs(f: string, dim: Dim, first: number, n: number, sheet: string): { f: string; other: boolean } {
  const name = sheet.toLowerCase();
  const mine = (end: End): boolean => line(end, dim) >= first && line(end, dim) < first + n;
  const move = (end: End): End => (!fixed(end, dim) && mine(end) ? moved(end, dim, n) : end);
  const away = (end: End | null): boolean => !!end && !fixed(end, dim) && !mine(end);
  const hits = hitsOf(f);
  const here = hits.map((hit) => !hit.q || sheetOf(hit.q) === name);
  const texts = hits.map((hit, k) =>
    here[k] ? hitText({ q: hit.q, a: move(hit.a), b: hit.b ? move(hit.b) : null }) : null,
  );
  return { f: rewrite(f, hits, texts), other: hits.some((hit, k) => here[k] && (away(hit.a) || away(hit.b))) };
}

/** Functions in which a term «C9» can become «C9+C10» with no change of meaning. */
const SUM_LIKE = new Set(['', 'SUM', 'ABS', 'INT', 'ROUND', 'ROUNDUP', 'ROUNDDOWN', 'IFERROR', 'N']);
/** The formula with spaces in the place of texts and sheet names, so that the brackets can be counted. */
const masked = (f: string): string => f.replace(/"(?:[^"]|"")*"|'(?:[^']|'')+'/g, (x) => ' '.repeat(x.length));
const fnBefore = (mask: string, k: number): string =>
  (/([\p{L}\p{N}_.]+)\s*$/u.exec(mask.slice(0, k)) || ['', ''])[1].toUpperCase();

/**
 * The reference at `i`…`j` is a term of a sum: before and after it there is only + - ( ) , ; and every function around
 * it is a sum.
 */
function isTerm(mask: string, i: number, j: number): boolean {
  const prev = mask.slice(0, i).trimEnd().slice(-1);
  const next = mask.slice(j).trimStart().slice(0, 1);
  if (!['', '+', '-', '(', ',', ';'].includes(prev) || !['', '+', '-', ')', ',', ';'].includes(next)) return false;
  const open = mask
    .slice(0, i)
    .split('')
    .reduce<string[]>((stack, ch, k) => {
      if (ch === '(') return [...stack, fnBefore(mask, k)];
      return ch === ')' ? stack.slice(0, -1) : stack;
    }, []);
  return open.every((fn) => SUM_LIKE.has(fn));
}

/** What `takeIn` does with one reference: its new text (null = it stays) and whether the user must see the cell. */
interface Taken {
  text: string | null;
  left: boolean;
}
const STAYS: Taken = { text: null, left: false };

function takeHit(hit: Hit, mask: string, dim: Dim, first: number, n: number): Taken {
  const last = first + n - 1;
  if (hit.b) {
    // the far end is the second end when both ends are on the same line: SUM(C9:H9) grows to SUM(C9:H10)
    const far = line(hit.b, dim) >= line(hit.a, dim) ? 'b' : 'a';
    const end = far === 'b' ? hit.b : hit.a;
    if (line(end, dim) !== last) return STAYS;
    const grown = moved(end, dim, n);
    return { text: hitText(far === 'b' ? { ...hit, b: grown } : { ...hit, a: grown }), left: false };
  }
  if (line(hit.a, dim) < first || line(hit.a, dim) > last) return STAYS;
  // «=C9» alone shows one cell, it does not count: it stays and the user sees it
  const alone = ['', '+', '-'].includes((mask.slice(0, hit.i) + mask.slice(hit.j)).replace(/[\s()]/g, ''));
  if (alone || !isTerm(mask, hit.i, hit.j)) return { text: null, left: true };
  const minus = mask.slice(0, hit.i).trimEnd().slice(-1) === '-';
  return { text: hitText(hit) + (minus ? '-' : '+') + hitText({ ...hit, a: moved(hit.a, dim, n) }), left: false };
}

/**
 * The formula of a cell OUTSIDE the old and the new lines, after the new lines went in: it counts the new lines where
 * it counted the old lines `first`…`first+n-1`.
 * @param sheet the name of the sheet of the formula
 * @returns `left` = it has a reference to the old lines that is no term of a sum and stayed as it was
 */
export function takeIn(f: string, dim: Dim, first: number, n: number, sheet: string): { f: string; left: boolean } {
  const name = sheet.toLowerCase();
  const mask = masked(f);
  const hits = hitsOf(f);
  const taken = hits.map((hit) => (hit.q && sheetOf(hit.q) !== name ? STAYS : takeHit(hit, mask, dim, first, n)));
  return {
    f: rewrite(
      f,
      hits,
      taken.map((x) => x.text),
    ),
    left: taken.some((x) => x.left),
  };
}

/**
 * The formula with every range that ENDS at row `last` (and starts above it) grown by `add` rows: SUM(C10:C28) →
 * SUM(C10:C33) for 5 rows copied below row 28. Nothing else changes: a term of a sum, a single cell, a range of another sheet.
 * @param sheet the name of the sheet of the formula
 */
export function takeRanges(f: string, last: number, add: number, sheet: string): string {
  const name = sheet.toLowerCase();
  const hits = hitsOf(f);
  const texts = hits.map((hit): string | null => {
    if (!hit.b || (hit.q && sheetOf(hit.q) !== name)) return null;
    const far = hit.b.r >= hit.a.r ? 'b' : 'a';
    const [end, near] = far === 'b' ? [hit.b, hit.a] : [hit.a, hit.b];
    if (end.r !== last || near.r >= last || !okEnd(moved(end, 'r', add))) return null;
    const grown = moved(end, 'r', add);
    return hitText(far === 'b' ? { ...hit, b: grown } : { ...hit, a: grown });
  });
  return rewrite(f, hits, texts);
}
