// How a text of the «Ατομική καρτέλα» sits in its cell: the lines, the letter size and the height of the row.
//
// Purpose: `fitCell` (wrap a text inside a width, never cut), `buildRows` (one logical row → one or more sheet rows with
//   a height that holds every cell), the cell and row shapes of the card.
// Does NOT: know the card (excelCardLayout.ts does) or write a file.
// Owner layer: main (architecture); pure.
// Why: nothing may be cut or overlap (Michael, 23/12): the app wraps the text itself with `textfit.ts`, so `fitBook`
//   and Excel find every cell already wide and tall enough.
// Covering test: test/person-card-book.test.ts.
import { lineH, textPx, type FontSpec } from './textfit';

/** Physical columns of the sheet and their width in characters (15 px each). */
export const COLS = 48;
export const COL_W = 2.15;
export const COL_PX = 15;
/** The smallest letters of a single word that is wider than its cell. */
const MIN_SZ = 6.5;
/** A logical row taller than this is split, one sheet row for each line (Excel's own limit is 409 pt). */
const CHUNK_PT = 200;
/** Free points above and below the text of a row. */
const PAD_PT = 2;

export type Line = 'thin' | 'medium' | 'hair';
export type Align = 'left' | 'center' | 'right';

/** One cell (merged over `span` columns from column `c`, 1-based). */
export interface CardCell {
  c: number;
  span: number;
  text: string | number;
  sz: number;
  b?: boolean;
  u?: boolean;
  h?: Align;
  indent?: boolean;
  fill?: boolean;
  top?: Line;
  bottom?: Line;
  left?: Line;
  right?: Line;
  /** The text sits at the bottom of the row: a line of a split row, so that all its lines have the same distance. */
  low?: boolean;
}

/** One sheet row. `keep` = no page may end after it. */
export interface CardRow {
  h: number;
  cells: CardCell[];
  keep: boolean;
}

/**
 * The height of one line of a cell for the row: textfit's figure, or Excel's own for wrapped Arial (about 1.25 of the
 * size) when that is more, so the last line of a long text is never cut.
 */
export const rowLineH = (f: FontSpec): number => Math.max(lineH(f), f.sz * 1.25);

/** The pixels a text may take in a cell of `span` columns. */
export const textWidth = (span: number, indent?: boolean): number => span * COL_PX - 8 - (indent ? 10 : 0);

/** Splits a paragraph at spaces and after hyphens, as Excel does. */
const tokens = (p: string): string[] => p.split(/(?<= )|(?<=-)/);

/** Cuts a word wider than `max` into pieces that fit. */
function breakWord(word: string, font: FontSpec, max: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of word) {
    if (cur && textPx(cur + ch, font) > max) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  return cur ? [...out, cur] : out;
}

/** The lines of one paragraph inside `max` px. */
function wrapPara(p: string, font: FontSpec, max: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const tok of tokens(p)) {
    if (textPx((cur + tok).trimEnd(), font) <= max) {
      cur += tok;
      continue;
    }
    if (cur.trimEnd()) out.push(cur.trimEnd());
    cur = '';
    if (textPx(tok.trimEnd(), font) <= max) {
      cur = tok;
      continue;
    }
    const pieces = breakWord(tok.trimEnd(), font, max);
    out.push(...pieces.slice(0, -1));
    cur = pieces[pieces.length - 1] + (tok.endsWith(' ') ? ' ' : '');
  }
  return [...out, cur.trimEnd()];
}

/** The lines of a text and its letter size: smaller letters only for one word that is wider than the cell. */
export function fitCell(text: string, font: FontSpec, max: number): { lines: string[]; sz: number } {
  const paras = text.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').split('\n');
  const widest = Math.max(0, ...paras.flatMap(tokens).map((t) => textPx(t.trimEnd(), font)));
  const sz = widest > max ? Math.max(MIN_SZ, Math.floor(((font.sz * max) / widest) * 2) / 2) : font.sz;
  return { lines: paras.flatMap((p) => wrapPara(p, { ...font, sz }, max)), sz };
}

interface Fitted {
  cell: CardCell;
  lines: string[];
}

/** Line `i` of `n` of a split row: the borders close only at the first and the last. */
function lineOf(f: Fitted, i: number, n: number): CardCell {
  const number = typeof f.cell.text === 'number';
  return {
    ...f.cell,
    text: number && i === 0 ? f.cell.text : (f.lines[i] ?? ''),
    // the last one stays in the middle: its row has the free points below the text
    low: i < n - 1,
    top: i === 0 ? f.cell.top : undefined,
    bottom: i === n - 1 ? f.cell.bottom : undefined,
  };
}

/**
 * The sheet rows of one logical row: every text wrapped in its cell, the row as tall as its tallest cell (at least
 * `minH`), and one row for each line when it is very long (`keep` then counts for the last of them).
 */
export function buildRows(cells: CardCell[], minH: number, font: string, keep = false): CardRow[] {
  const fitted = cells.map((cell) => {
    const spec: FontSpec = { name: font, sz: cell.sz, b: !!cell.b };
    const fit = fitCell(String(cell.text), spec, textWidth(cell.span, cell.indent));
    return { cell: { ...cell, sz: fit.sz }, lines: fit.lines };
  });
  const lh = (c: CardCell) => rowLineH({ name: font, sz: c.sz, b: !!c.b });
  const tallest = Math.max(1, ...fitted.map((f) => f.lines.length * lh(f.cell)));
  if (tallest + 2 * PAD_PT <= CHUNK_PT) {
    const row = fitted.map((f) => ({
      ...f.cell,
      text: typeof f.cell.text === 'number' ? f.cell.text : f.lines.join('\n'),
    }));
    return [{ h: Math.max(minH, Math.ceil(tallest + 2 * PAD_PT)), cells: row, keep }];
  }
  // one sheet row for each line: the lines keep one distance, and a page may end between any two
  const n = Math.max(...fitted.map((f) => f.lines.length));
  const line = Math.max(...fitted.map((f) => lh(f.cell)));
  return Array.from({ length: n }, (_x, i) => ({
    h: Math.ceil(line + (i === 0 || i === n - 1 ? PAD_PT : 0)),
    cells: fitted.map((f) => lineOf(f, i, n)),
    keep: i === n - 1 && keep,
  }));
}
