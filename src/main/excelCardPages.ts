// The pages of the «Ατομική καρτέλα»: where each page ends, set in the finished file.
//
// Purpose: `planPages` (greedy, from real row heights, with the rows that may not be parted) and `finishCard`: after the
//   header and the signatures are in the file, write the manual row breaks and the repeated name rows.
// Does NOT: change a cell, a height or the engine of the print window.
// Owner layer: main (architecture); light: only the app's own Workbook (no ExcelJS).
// Why: with fit-to-page Excel ignores manual breaks, so the sheet has a fixed `scale` and our own breaks; then Excel, the
//   print window and the PDF show the same pages.
// Covering test: test/person-card-book.test.ts.
import { Workbook } from './shared/excel/xlsx';
import { tailInsert } from './shared/excel/xlsx/tail';
import { COLS } from './excelCardFit';
import { BAND_ROWS } from './excelCardLayout';

/**
 * The scale of the page set-up: 48 columns of 15 px on A4 portrait with 0.45 in margins. Excel draws them 540 pt wide;
 * LibreOffice about 573 pt, so the scale leaves room for both.
 */
export const CARD_SCALE = 91;
/** The margins of the sheet, inches. */
export const CARD_MARGINS = { left: 0.45, right: 0.45, top: 0.45, bottom: 0.55, header: 0.2, footer: 0.25 };
const A4_H_PT = 841.9;
const SPARE_PT = 6;
/** The points of sheet rows that one page holds. */
export const PAGE_PT =
  Math.floor((A4_H_PT - (CARD_MARGINS.top + CARD_MARGINS.bottom) * 72) / (CARD_SCALE / 100)) - SPARE_PT;

/** What `finishCard` needs from the layout: the keep flag of each row (row 1 first) and the name band. */
export interface CardMeta {
  keep: boolean[];
  band: number;
  bandText: string;
  /** The height of a signature row with words: signMade writes them in the letters of the settings. */
  sigH: number;
}

export interface PageRow {
  h: number;
  keep: boolean;
}

/**
 * The rows (0-based) after which a page ends. `first` = the points of page 1, `rest` = of the next pages (less the
 * repeated rows). A page ends at the last row that may end one; with none, where it is full.
 */
export function planPages(rows: PageRow[], first: number, rest: number): number[] {
  const breaks: number[] = [];
  let start = 0;
  let cap = first;
  let used = 0;
  for (let i = 0; i < rows.length; i++) {
    used += rows[i].h;
    if (used <= cap || i === start) continue;
    let end = i - 1;
    while (end >= start && rows[end].keep) end--;
    if (end < start) end = i - 1;
    breaks.push(end);
    start = end + 1;
    cap = rest;
    used = 0;
    i = start - 1;
  }
  return breaks;
}

const breakXml = (ids: number[]) =>
  `<rowBreaks count="${ids.length}" manualBreakCount="${ids.length}">` +
  ids.map((id) => `<brk id="${id}" max="16383" man="1"/>`).join('') +
  '</rowBreaks>';

/**
 * The keep flags of the rows of the finished file: the header rows above the band (a designed header may be longer),
 * the card's rows (`offset` further down) and the signature rows under them.
 */
function pageRows(heights: number[], meta: CardMeta, offset: number): PageRow[] {
  const mine = meta.keep.length + offset;
  const signed = heights.length > mine;
  return heights.map((h, i) => {
    const r = i + 1;
    const own = meta.keep[r - offset - 1];
    const keep = r < meta.band + offset || r > mine || (signed && r === mine) || !!own;
    return { h, keep };
  });
}

/**
 * Sets the pages of the made card: `data` is the file after signMade. Finds the name band (the header above may have
 * moved it), writes the print titles, the row breaks and the page number at the bottom. One page: no break and no number.
 */
export async function finishCard(data: Buffer, meta: CardMeta): Promise<Buffer> {
  const wb = await Workbook.open(data);
  const name = wb.sheetNames()[0];
  const ws = await wb.sheet(name);
  const values = await wb.values(name, 5000, COLS);
  const found = values.findIndex((r) => r?.[0] === meta.bandText);
  if (found < 0) throw new Error('Δεν βρέθηκε η γραμμή του ονόματος στην καρτέλα');
  const offset = found + 1 - meta.band;
  const last = values.reduce((n, r, i) => (r?.some((v) => v != null && v !== '') ? i + 1 : n), 0);
  // the names under the signatures are in the print area; the posts with no name must be too
  wb.printDownTo(name, last);
  // signature rows come with the default height, too low for big letters
  const mine = meta.keep.length + offset;
  values
    .slice(mine, last)
    .flatMap((row, i) => (row?.some((v) => v != null && v !== '') ? [mine + i + 1] : []))
    .filter((r) => ws.rowHeight(r) < meta.sigH)
    .map((r) => ws.setRowHeight(r, meta.sigH));
  const heights = Array.from({ length: last }, (_x, i) => ws.rowHeight(i + 1));
  const band = meta.band + offset;
  wb.setPrintTitles(name, band, band + BAND_ROWS - 1, true);
  const repeated = heights.slice(band - 1, band - 1 + BAND_ROWS).reduce((n, h) => n + h, 0);
  const breaks = planPages(pageRows(heights, meta, offset), PAGE_PT, PAGE_PT - repeated);
  if (breaks.length) {
    const { head, tail } = ws.outer;
    const plain = tail.replace(/<rowBreaks\b[\s\S]*?<\/rowBreaks>|<rowBreaks\b[^>]*\/>/, '');
    ws.setOuter(head, tailInsert(plain, 'rowBreaks', breakXml(breaks.map((b) => b + 1))));
    // the number is in the file too, so Excel prints the same page as the app and the PDF
    ws.setFooter('ΣΕΛΙΔΑ &P ΑΠΟ &N');
  }
  return wb.save({ lowerOrd: true });
}
