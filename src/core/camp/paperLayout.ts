// The measures of the paper of the sketch of the camp (A4 landscape).
//
// Purpose: `campLayout` = the columns of the sheet, the room of the drawing, and the rows of the table on each page.
// Does NOT: write a file (main/excelCamp.ts) or draw (renderer/widgets/camp/model/paperSvg.ts).
// Owner layer: core/camp (pure).
// Why: the drawing is made in the window and placed in main, so both must know the same box, else the letters of the
//   drawing would not have the size they were made for.
// Covering test: test/camp-paper.test.ts.
import type { CampSpace, CampRow, CampTable } from './paper';

/** The printable width of A4 landscape with the margins of the sheet, in px of Excel (96 dpi). */
export const PAGE_W = 1040;
/** Between the drawing and the table. */
export const GAP_PT = 8;
const PT = 0.75;
/** A4 landscape less the top and bottom margins of the sheet, in points. */
const PRINT_H = 545;
/** The title and the space under it; each line of the unit adds `LINE_PT`. */
const TITLE_PT = 30;
const LINE_PT = 14;
/** The signatures under the table: the empty row and two rows, or seven rows in all when a name stands under a post. */
const SIG_PT = { plain: 45, named: 105 };
/** Room left over, so that a printer with wider margins does not make the page smaller. */
const SPARE_PT = 4;
/** The drawing keeps at least this share of the body. */
const PIC_SHARE = 0.45;
const ROW = { min: 12, max: 15 };
/** The column ΘΕΣΗ, in px. */
const PLACE = { min: 120, max: 280 };
/** What a cell keeps for its edges and its left indent, in px. */
const PAD = 12;

/** The height of the drawing and the table, in points, between the head and the signatures. */
export const bodyPt = ({ lines, named }: CampSpace): number =>
  PRINT_H - TITLE_PT - LINE_PT * lines - SIG_PT[named ? 'named' : 'plain'] - SPARE_PT;

// Widths of Arial capitals in hundredths of the letter size; any other character is `WIDE`.
// why these numbers: the figures of `main/textfit.ts`, which shrinks a text that it finds wider than its cell
const WIDTHS: Record<number, string> = {
  28: ' .,:;ΙI/',
  33: '()-',
  50: 'J',
  55: 'Γ',
  56: '0123456789–_?L',
  61: 'ΖΤFTZ',
  62: 'Σ',
  65: 'Ξ',
  72: 'ΗΝΠCDHNRU',
  75: 'Ω',
  78: 'ΘΟGOQ',
  80: 'Φ',
  83: 'ΜM',
  84: 'Ψ',
  94: 'W',
};
const WIDE = 67;
const AT = new Map(Object.entries(WIDTHS).flatMap(([w, chars]) => [...chars].map((c) => [c, Number(w)] as const)));

/** About the width of `text` in px at `sz` points of Arial, with no canvas; never less than signing measures. */
export const capsPx = (text: string, sz: number, bold = false): number =>
  ([...text].reduce((sum, c) => sum + (AT.get(c) ?? WIDE), 0) / 100) * (sz / PT) * (bold ? 1.13 : 1.04);

// How many lines `text` takes in `px`, broken between words as Excel does.
function linesIn(text: string, px: number, sz: number, bold = false): number {
  const room = Math.max(1, px - PAD);
  const space = capsPx(' ', sz, bold);
  let lines = 1;
  let used = 0;
  for (const word of text.split(' ')) {
    const wide = capsPx(word, sz, bold);
    if (used && used + space + wide > room) {
      lines++;
      used = 0;
    }
    // a word wider than the cell breaks inside
    lines += Math.max(0, Math.ceil(wide / room) - 1);
    used += (used ? space : 0) + Math.min(wide, room);
  }
  return lines;
}

export interface CampPage {
  /** The rows [from, to) of the table. */
  from: number;
  to: number;
  /** The height of each of these rows, in points. */
  heights: number[];
}

export interface CampLayout {
  /** The columns of the sheet in px. */
  cols: number[];
  /** The columns of the sheet that one column of hours takes. */
  span: number;
  /** The box of the drawing on the first page, in points. */
  box: { w: number; h: number };
  /** The height of the head row of the table, in points. */
  rowH: number;
  /** Letter size of the table. */
  sz: number;
  /** The first has the drawing; the others only the rest of the table. */
  pages: CampPage[];
}

// `avail` px shared so that every column holds its longest text when the total allows it: the short ones share what is left.
function level(needs: readonly number[], avail: number): number[] {
  const total = needs.reduce((a, b) => a + b, 0);
  if (total >= avail) return needs.map((n) => Math.floor((n / total) * avail));
  let rest = avail;
  let open = needs.length;
  for (const need of [...needs].sort((a, b) => b - a)) {
    if (need <= rest / open) break;
    rest -= need;
    open--;
  }
  const each = open ? rest / open : 0;
  return needs.map((n) => Math.floor(Math.max(n, each)));
}

// why no column is left alone: the head of the sheet writes the date over the last three columns, so there must be four
function columns(table: CampTable | null): { cols: number[]; span: number } {
  if (!table) return { cols: [PAGE_W - 400, 100, 100, 100, 100], span: 1 };
  const groups = table.head.length - 1;
  const span = Math.ceil(3 / groups);
  // the widest letters of the table: the columns are set before the rows
  const sz = sizeFor(ROW.max);
  const needOf = (texts: string[], bold: boolean) => Math.max(...texts.map((t) => capsPx(t, sz, bold))) + PAD;
  const places = needOf([table.head[0]!, ...table.rows.map((r) => r.place)], true);
  const place = Math.ceil(Math.min(PLACE.max, Math.max(PLACE.min, places)));
  // why whole px that `span` divides: a column cut by a fraction of a px takes a second line
  const needs = table.head.slice(1).map((head, i) => {
    const need = Math.max(
      needOf([head], true),
      needOf(
        table.rows.map((r) => r.cells[i] ?? ''),
        false,
      ),
    );
    return Math.ceil(need / span) * span;
  });
  const each = level(needs, PAGE_W - place).flatMap((w) => Array<number>(span).fill(Math.floor(w / span)));
  return { cols: [place, ...each], span };
}

const SMALL = 9;
const sizeFor = (rowH: number) => (rowH >= 13.5 ? 10 : SMALL);

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

// How many lines the longest cell of a row takes.
function linesOf(row: CampRow, cols: readonly number[], span: number, sz: number): number {
  // why 9 pt: signing shrinks a long «ΟΛΗ ΤΗ ΜΕΡΑ» text to it before it adds a line; 5 px = what it takes off each column
  const wide = sum(cols.slice(1)) - 5 * (cols.length - 2);
  const merged = row.merged === undefined ? [] : [linesIn(row.merged, wide, Math.min(sz, SMALL))];
  const cells = row.cells.map((c, i) => linesIn(c, sum(cols.slice(1 + i * span, 1 + (i + 1) * span)), sz));
  return Math.max(linesIn(row.place, cols[0]!, sz, true), ...cells, ...merged);
}

// The highest rows with which the whole table fits in `most`; the lowest rows when none does.
function rowsFor(table: CampTable, cols: readonly number[], span: number, most: number) {
  const at = (rowH: number) => {
    const sz = sizeFor(rowH);
    const heights = table.rows.map((r) => rowH + (linesOf(r, cols, span, sz) - 1) * sz * 1.25);
    return { rowH, sz, heights };
  };
  // hot path: at most 7 heights of a table of a few dozen rows
  for (let rowH = ROW.max; rowH > ROW.min; rowH -= 0.5) {
    const tried = at(rowH);
    if (rowH + sum(tried.heights) <= most) return tried;
  }
  return at(ROW.min);
}

// The rows of one page: as many as fit in `room`, at least one; the two rows of a place stay together.
function take(heights: readonly number[], rows: readonly CampRow[], from: number, room: number): number {
  let used = 0;
  let to = from;
  while (to < rows.length && (to === from || used + heights[to]! <= room)) used += heights[to++]!;
  return to < rows.length && rows[to]!.place === '' && to - 1 > from ? to - 1 : to;
}

/**
 * @param table null = no table: the drawing takes the body
 * @param space what the head and the signatures take (`campSpace` of paper.ts)
 */
export function campLayout(table: CampTable | null, space: CampSpace): CampLayout {
  const { cols, span } = columns(table);
  const w = PAGE_W * PT;
  const body = bodyPt(space);
  if (!table) return { cols, span, box: { w, h: body }, rowH: ROW.max, sz: sizeFor(ROW.max), pages: [] };
  const most = body * (1 - PIC_SHARE) - GAP_PT;
  const { rowH, sz, heights: all } = rowsFor(table, cols, span, most);
  const pages: CampPage[] = [];
  for (let from = 0; from < all.length; ) {
    const to = take(all, table.rows, from, (pages.length ? body : most) - rowH);
    pages.push({ from, to, heights: all.slice(from, to) });
    from = to;
  }
  const first = rowH + sum(pages[0]!.heights);
  return { cols, span, box: { w, h: body - GAP_PT - first }, rowH, sz, pages };
}
