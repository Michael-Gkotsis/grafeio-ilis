// The Excel paper «ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ» of one person.
//
// Purpose: `personCardBook`: a NEW file, one sheet (A4 portrait), from the paper of core/card laid out by
//   excelCardLayout.ts; the marks let signMade add the header and the signatures.
// Does NOT: count or choose anything (core/card does), put signatures (signMade) or set the pages (excelCardPages.ts,
//   after signMade).
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: unit lines stay on the left and the date on the right, as on the ΗΚΑΙ (the approved design).
// Covering test: test/person-card-book.test.ts.
import type ExcelJS from 'exceljs';
import { cardDoc, type CardPick, type CardWho } from '../core/card';
import { cardFileName } from '../core/forms/fileNames';
import { dmy, type ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import { upper } from '../core/lib/text';
import { sheetSafe } from './xlsx';
import { lookOf, newBook, type Made } from './excelKit';
import { COL_W, COLS, type CardCell, type CardRow, type Line } from './excelCardFit';
import { layoutCard, type CardLayout } from './excelCardLayout';
import { CARD_MARGINS, CARD_SCALE, type CardMeta } from './excelCardPages';

const SHEET = 'ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ';
const FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDEDED' } };
/** The approved design is drawn for the default letters. */
const SAMPLE_SZ = 12;

const side = (style?: Line) => (style ? { style } : undefined);

function styleOf(cell: CardCell, font: string): Partial<ExcelJS.Style> {
  return {
    font: { name: font, size: cell.sz, bold: !!cell.b, underline: !!cell.u },
    alignment: {
      horizontal: cell.h ?? 'left',
      vertical: cell.low ? 'bottom' : 'middle',
      wrapText: true,
      ...(cell.indent ? { indent: 1 } : {}),
    },
    border: { top: side(cell.top), bottom: side(cell.bottom), left: side(cell.left), right: side(cell.right) },
    ...(cell.fill ? { fill: FILL } : {}),
  };
}

/** One sheet row: the height, then each cell (merged over its columns, the same style on every column of it). */
function putRow(ws: ExcelJS.Worksheet, r: number, row: CardRow, font: string): void {
  const xr = ws.getRow(r);
  xr.height = row.h;
  for (const cell of row.cells) {
    const style = styleOf(cell, font);
    const master = xr.getCell(cell.c);
    master.value = cell.text === '' ? null : cell.text;
    for (let c = cell.c; c < cell.c + cell.span; c++) xr.getCell(c).style = style;
    if (cell.span > 1) ws.mergeCells(r, cell.c, r, cell.c + cell.span - 1);
  }
}

function sheetOf(wb: ExcelJS.Workbook, layout: CardLayout, font: string): ExcelJS.Worksheet {
  const ws = wb.addWorksheet(sheetSafe(SHEET), {
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      scale: CARD_SCALE,
      fitToPage: false,
      horizontalCentered: true,
      margins: CARD_MARGINS,
    },
    views: [{ showGridLines: false }],
  });
  for (let c = 1; c <= COLS; c++) ws.getColumn(c).width = COL_W;
  for (const [i, row] of layout.rows.entries()) putRow(ws, i + 1, row, font);
  // finishCard stretches it to the signatures
  ws.pageSetup.printArea = 'A$1:AV$' + layout.rows.length;
  return ws;
}

/**
 * The book «ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ» of `who` with the ticked rows of `pick`, as of the day `date`. Writes no signature and
 * sets no page: signMade and then `finishCard` do (`card` = what the latter needs).
 * @see test/person-card-book.test.ts
 */
export async function personCardBook(
  s: AppState,
  who: CardWho,
  pick: CardPick,
  date: ISODate,
): Promise<Made & { card: CardMeta; signed: boolean }> {
  const doc = cardDoc(s, who, pick, date);
  const look = lookOf(s);
  const place = s.settings.place ? upper(s.settings.place) + ', ' : '';
  const layout = layoutCard(
    doc,
    { unit: s.settings.unit.map((u) => upper(u)), date: place + dmy(date) },
    { font: look.F, k: look.Z / SAMPLE_SZ },
  );
  const wb = newBook(date);
  const ws = sheetOf(wb, layout, look.F);
  return {
    name: cardFileName(s.settings, doc.person, date),
    data: Buffer.from(await wb.xlsx.writeBuffer()),
    marks: [
      {
        sheet: ws.name,
        key: 'main',
        head: Array.from({ length: layout.head }, (_x, i) => 'A' + (i + 1)),
        date: ['AC1'],
        title: ['A' + layout.title],
        foot: layout.rows.length,
        cols: COLS,
      },
    ],
    card: {
      keep: layout.rows.map((r) => r.keep),
      band: layout.band,
      bandText: layout.bandText,
      sigH: Math.ceil(look.Z * 1.25) + 2,
    },
    signed: doc.signed,
  };
}
