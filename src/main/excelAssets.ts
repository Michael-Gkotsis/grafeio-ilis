// The Excel books «ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ» (register of weapons and material) and «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ» (vehicles).
//
// Purpose: `assetBook` and `vehicleBook` write a NEW file from the sheet models of core/assets: one sheet per weapon type,
//   per material category or per vehicle category, plus the totals. All text in CAPITALS, A4 landscape, one page wide.
// Does NOT: choose the rows (the screen does) or compute the sheets (core/assets/assetSheets.ts, vehicleSheets.ts).
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: ported from main (#346–#348, Michael 17/11): new files, apart from the weapons file.
// Covering tests: test/assets.test.ts, test/vehicles.test.ts.
import type ExcelJS from 'exceljs';
import type { ISODate } from '../core/lib/dates';
import { upperOrd } from '../core/lib/text';
import { assetSheets } from '../core/assets/assetSheets';
import type { AssetSheet } from '../core/assets/assetSheets';
import { vehicleSheets } from '../core/assets/vehicleSheets';
import type { AssetRow } from '../core/assets/assets';
import type { AppState } from '../core/model/state';
import { fileNameOf } from '../core/forms/fileNames';
import { fitBook } from './xlsx';
import { border, lookOf, newBook, type Made } from './excelKit';

type Look = ReturnType<typeof lookOf>;

const SETUP = {
  paperSize: 9,
  orientation: 'landscape' as const,
  fitToPage: true,
  fitToWidth: 1,
  fitToHeight: 0,
  margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
};

/** Columns written at the left of the cell (text); the others are centred. Which ones depends on the kind of sheet. */
function leftColumn(kind: AssetSheet['kind'], i: number): boolean {
  switch (kind) {
    case 'totals':
      return i < 2;
    case 'weapon':
      return i === 2 || i === 5 || i >= 9;
    case 'vehicle':
      return i === 1 || i === 3 || i === 4 || i === 6 || i >= 7;
    case 'fuel':
      return i === 2;
    case 'maint':
      return i === 2 || i === 4;
    default:
      return i === 1 || i === 2 || i === 5 || i === 6 || i >= 10;
  }
}

function writeSheet(wb: ExcelJS.Workbook, s: AppState, sh: AssetSheet, look: Look): Made['marks'][number] {
  const { F, Z, al, colWidth, FT } = look;
  const W = sh.head.length;
  const ws = wb.addWorksheet(sh.name, { pageSetup: SETUP, views: [{ state: 'frozen', ySplit: 3 }] });
  ws.mergeCells(1, 1, 1, W);
  const t = ws.getCell(1, 1);
  t.value = upperOrd(sh.title + ' · ' + s.settings.unitName);
  t.font = FT.title;
  t.alignment = { horizontal: 'center' };
  for (const [i, h] of sh.head.entries()) {
    const c = ws.getRow(3).getCell(i + 1);
    c.value = h;
    c.font = FT.head;
    c.alignment = { ...al, wrapText: true };
    c.border = border;
  }
  for (const [j, r] of sh.rows.entries()) {
    for (const [i, v] of r.entries()) {
      const c = ws.getRow(4 + j).getCell(i + 1);
      c.value = v;
      c.border = border;
      c.font = sh.kind === 'totals' && j === sh.rows.length - 1 ? { ...FT.data, bold: true } : FT.data;
      c.alignment = leftColumn(sh.kind, i) ? { ...al, horizontal: 'left' as const, wrapText: true } : al;
    }
  }
  if (!sh.rows.length) {
    ws.mergeCells(4, 1, 4, W);
    const c = ws.getCell(4, 1);
    c.value = 'ΚΑΝΕΝΑ ΕΙΔΟΣ';
    c.alignment = { horizontal: 'center' };
    c.font = { name: F, italic: true, size: Z };
  }
  const foot = 4 + Math.max(1, sh.rows.length) + 1;
  ws.mergeCells(foot, 1, foot, W);
  const note = ws.getCell(foot, 1);
  note.value = sh.note;
  note.font = { name: F, size: Math.max(7, Z - 2), italic: true };
  note.alignment = { horizontal: 'left', wrapText: true };
  for (const [i, h] of sh.head.entries()) {
    ws.getColumn(i + 1).width = Math.min(
      i === 0 ? 6 : 34,
      colWidth(
        i === 0 ? 4 : 8,
        h,
        sh.rows.map((r) => r[i]),
      ),
    );
  }
  ws.pageSetup.printTitlesRow = '3:3';
  return { sheet: ws.name, key: 'main', head: [], date: [], title: ['A1'], foot, cols: W };
}

async function sheetBook(
  s: AppState,
  sheets: AssetSheet[],
  d: ISODate,
  id: 'assets' | 'vehicles',
  nameDate: ISODate | null,
): Promise<Made> {
  const wb = newBook(d);
  const look = lookOf(s);
  const marks = sheets.map((sh) => writeSheet(wb, s, sh, look));
  return {
    name: fileNameOf(s.settings, id, nameDate),
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer())),
    marks,
  };
}

/** The register of weapons and material: `rows` are what the screen shows (category, filter, search). */
export async function assetBook(s: AppState, rows: AssetRow[], d: ISODate): Promise<Made> {
  return sheetBook(s, assetSheets(s, rows, d), d, 'assets', null);
}
/** The state of the vehicles: a sheet per category, ΚΑΥΣΙΜΑ and ΣΥΝΤΗΡΗΣΕΙΣ. */
export async function vehicleBook(s: AppState, d: ISODate): Promise<Made> {
  return sheetBook(s, vehicleSheets(s, d), d, 'vehicles', d);
}
