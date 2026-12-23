// The rows of the «Ατομική καρτέλα»: the paper as plain data (core/card) laid out on 48 narrow columns.
//
// Purpose: `layoutCard` = head (unit lines and date), title, the name band (repeated on every page), then one group of
//   rows for every block, with the rows that may not be parted marked `keep`.
// Does NOT: draw into ExcelJS (excelCard.ts), put signatures (signMade) or cut pages (excelCardPages.ts).
// Owner layer: main (architecture); pure.
// Why: the look of the approved design (designs/atomiki-kartela-2026-12-23); the sizes are those of the design for the
//   default letters (12) and follow Ρυθμίσεις › Γράμματα Excel in proportion.
// Covering test: test/person-card-book.test.ts.
import type { CardBlock, CardCol, CardDoc } from '../core/card';
import { buildRows, COLS, fitCell, textWidth, type Align, type CardCell, type CardRow } from './excelCardFit';

/** The letters of the card: the font name and the size factor (1 = the approved design). */
export interface CardLook {
  font: string;
  k: number;
}
/** The head of the paper: the unit lines (left) and «τόπος, ημερομηνία» (right). */
export interface CardHead {
  unit: string[];
  date: string;
}
/** The rows and where the parts are (1-based row numbers). `band` = the first of the repeated name rows (`BAND_ROWS`). */
export interface CardLayout {
  rows: CardRow[];
  head: number;
  title: number;
  band: number;
  bandText: string;
}

type Style = Partial<CardCell>;
interface Ctx extends CardLook {
  cell: (c: number, span: number, text: string | number, sz: number, o?: Style) => CardCell;
  rows: (cells: CardCell[], minH: number, keep?: boolean) => CardRow[];
  gap: (h: number, keep?: boolean) => CardRow;
}

function contextOf(look: CardLook): Ctx {
  const size = (n: number) => Math.round(n * look.k * 2) / 2;
  return {
    ...look,
    cell: (c, span, text, sz, o) => ({ c, span, text, sz: size(sz), ...o }),
    rows: (cells, minH, keep) => buildRows(cells, Math.round(minH * look.k), look.font, keep),
    gap: (h, keep = true) => ({ h: Math.round(h * look.k), cells: [], keep }),
  };
}

function headRows(x: Ctx, head: CardHead): CardRow[] {
  const lines = head.unit.length ? head.unit : [''];
  return lines.flatMap((line, i) => {
    const unit = x.cell(1, 28, line, 10, { b: true, u: true, h: 'left' });
    const date = x.cell(29, 20, head.date, 10, { b: true, h: 'right' });
    return x.rows(i ? [unit] : [unit, date], 14, true);
  });
}

/** The rows of the name band that repeat on every page: name, second line, free row. */
export const BAND_ROWS = 3;
/** Free points under the name band, on every page. */
const BAND_GAP = 5;

function bandRows(x: Ctx, doc: CardDoc): CardRow[] {
  const name = x.cell(1, COLS, doc.name, 13, { b: true, h: 'center', top: 'medium' });
  const sub = x.cell(1, COLS, doc.sub || ' ', 9.5, { h: 'center', bottom: 'medium' });
  // the free row repeats too: on the next pages the rows do not touch the line of the band
  return [...x.rows([name], 21, true), ...x.rows([sub], 17, true), x.gap(BAND_GAP)];
}

const SEC_GAP = 9;

function secRows(x: Ctx, b: Extract<CardBlock, { t: 'sec' }>): CardRow[] {
  const title = x.cell(1, b.right ? 24 : COLS, b.title, 10.5, { b: true, h: 'left', bottom: 'thin' });
  const right = b.right ? [x.cell(25, 24, b.right, 9.5, { h: 'right', bottom: 'thin' })] : [];
  return [x.gap(SEC_GAP), ...x.rows([title, ...right], 17, true)];
}

const WIDE_LABEL = 8;
const KV_VALUE = 16;

function wideRows(x: Ctx, label: string, text: string): CardRow[] {
  return x.rows(
    [
      x.cell(1, WIDE_LABEL, label, 8.5, { h: 'left', bottom: 'hair' }),
      x.cell(1 + WIDE_LABEL, COLS - WIDE_LABEL, text, 10, { b: true, h: 'left', bottom: 'hair' }),
    ],
    16,
  );
}

/** A value of more than two lines in half the page goes to a row of its own. */
function fitsHalf(x: Ctx, value: string): boolean {
  const font = { name: x.font, sz: x.cell(1, 1, '', 10).sz, b: true };
  return fitCell(value, font, textWidth(KV_VALUE)).lines.length <= 2;
}

function pairCells(x: Ctx, half: number, pair: [string, string] | null): CardCell[] {
  const c = 1 + half * 24;
  return [
    x.cell(c, WIDE_LABEL, pair?.[0] ?? '', 8.5, { h: 'left', bottom: 'hair' }),
    x.cell(c + WIDE_LABEL, KV_VALUE, pair?.[1] ?? '', 10, { b: true, h: 'left', bottom: 'hair' }),
  ];
}

function kvRows(x: Ctx, pairs: [string, string][]): CardRow[] {
  const out: CardRow[] = [];
  let left: [string, string] | null = null;
  const flush = (right: [string, string] | null) => {
    out.push(...x.rows([...pairCells(x, 0, left), ...pairCells(x, 1, right)], 16));
    left = null;
  };
  for (const p of pairs) {
    if (!fitsHalf(x, p[1])) {
      if (left) flush(null);
      out.push(...wideRows(x, p[0], p[1]));
    } else if (left) flush(p);
    else left = p;
  }
  if (left) flush(null);
  return out;
}

const BOX: Style = { top: 'thin', bottom: 'thin', left: 'thin', right: 'thin' };
const alignOf = (c: CardCol): Align => (c.align === 'l' ? 'left' : 'center');

function lineCells(
  x: Ctx,
  cols: CardCol[],
  values: (string | number)[],
  sz: number,
  o: (c: CardCol) => Style,
): CardCell[] {
  let at = 1;
  return cols.map((col, i) => {
    const cell = x.cell(at, col.span, values[i] ?? '', sz, { ...BOX, ...o(col) });
    at += col.span;
    return cell;
  });
}

/** A last cell with more lines than this goes to a row of its own, over the whole width. */
const LONG_LINES = 4;

/**
 * One row of a table. A long remark does not stay in its narrow column: it goes under the row, over the whole width,
 * with the heading of its column in front.
 */
function bodyRow(x: Ctx, cols: CardCol[], values: (string | number)[], bold: boolean): CardRow[] {
  const style = (c: CardCol): Style => ({ h: alignOf(c), indent: c.align === 'l', b: bold });
  const last = cols[cols.length - 1];
  const text = String(values[cols.length - 1] ?? '');
  const font = { name: x.font, sz: x.cell(1, 1, '', 9).sz, b: bold };
  const long =
    last.align === 'l' &&
    last.span < COLS / 2 &&
    fitCell(text, font, textWidth(last.span, true)).lines.length > LONG_LINES;
  if (!long) return x.rows(lineCells(x, cols, values, 9, style), 15);
  const under = x.cell(1, COLS, last.head + ': ' + text, 9, { ...BOX, h: 'left', indent: true });
  return [...x.rows(lineCells(x, cols, [...values.slice(0, -1), ''], 9, style), 15, true), ...x.rows([under], 15)];
}

function tableRows(x: Ctx, b: Extract<CardBlock, { t: 'table' }>): CardRow[] {
  const heads = x.rows(
    lineCells(
      x,
      b.cols,
      b.cols.map((c) => c.head),
      8.5,
      () => ({ b: true, h: 'center', fill: true }),
    ),
    16,
    true,
  );
  const data = [...b.rows, ...(b.totalRow ? [b.totalRow] : [])];
  const body = data.map((values, i) => {
    const bold = !!b.totalRow && i === data.length - 1;
    return bodyRow(x, b.cols, values, bold);
  });
  // the heading stays with two rows; the last row is not carried alone
  for (const i of [0, data.length - 2]) {
    const last = body[i]?.[body[i].length - 1];
    if (last && data.length > 1) last.keep = true;
  }
  return [...heads, ...body.flat()];
}

function blockRows(x: Ctx, b: CardBlock, prev: CardBlock | undefined): CardRow[] {
  if (b.t === 'sec') return secRows(x, b);
  // a table never touches what is above or below it
  const apart = (b.t === 'table' && prev && prev.t !== 'sec') || prev?.t === 'table';
  return [...(apart ? [x.gap(5)] : []), ...plainRows(x, b)];
}

function plainRows(x: Ctx, b: Exclude<CardBlock, { t: 'sec' }>): CardRow[] {
  if (b.t === 'wide') return wideRows(x, b.label, b.text);
  if (b.t === 'none') return x.rows([x.cell(1, COLS, b.text, 9.5, { h: 'left' })], 16);
  if (b.t === 'kv') {
    const rows = kvRows(x, b.pairs);
    if (rows.length > 1) rows[0].keep = true;
    return rows;
  }
  return tableRows(x, b);
}

/** The rows of the card. Signatures are not here: signMade puts them under the last row. */
export function layoutCard(doc: CardDoc, head: CardHead, look: CardLook): CardLayout {
  const x = contextOf(look);
  const top = headRows(x, head);
  const title = x.rows([x.cell(1, COLS, doc.title, 14, { b: true, h: 'center' })], 22, true);
  const before = [...top, x.gap(6), ...title, x.gap(4)];
  const band = bandRows(x, doc);
  const body = doc.blocks.flatMap((b, i) => blockRows(x, b, doc.blocks[i - 1]));
  return {
    rows: [...before, ...band, ...body],
    head: top.length,
    title: top.length + 2,
    band: before.length + 1,
    bandText: String(band[0].cells[0].text),
  };
}
