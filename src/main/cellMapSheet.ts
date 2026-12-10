// What the screens «Χάρτης…» read of one sheet of a unit's file.
//
// Purpose: `visibleSheets` = the sheets the user sees; `cellTexts` = the texts of the cells and the cells with a
//   formula; `mergeKids` = the cells inside a merge; `mergeSpans` = how many rows and columns every merge takes;
//   `sheetText` = the first three, the shape the ΗΚΑΙ rules
//   (core/excel-in/cellMapHk.ts) and the comparison of two files (core/excel-in/cellMapMove.ts) read.
// Does NOT: write a file, or know what a map is.
// Owner layer: main (architecture).
// Why: cellMapModel.ts (the model of the screen) and cellMapCarry.ts («Το αρχείο άλλαξε») both read sheets this way;
//   the functions moved here from cellMapModel.ts so the two files do not import each other.
// Covering test: test/cell-map-screen.test.ts, test/cell-map-hk.test.ts, test/cell-map-move.test.ts.
import { rcRef } from '../core/excel-in/cellMapEdit';
import type { HkSheet } from '../core/excel-in/cellMapHk';
import { valueText, type SheetModel } from '../core/excel-in/sheetModel';
import { modelOfBuffer } from './bookModel';

/** The sheets of a workbook that the user sees. */
export async function visibleSheets(data: Buffer): Promise<SheetModel[]> {
  return (await modelOfBuffer(data)).filter((sheet) => sheet.state === 'visible');
}

/** The texts of the cells (cut to 120 characters) and the cells with a formula, by A1 reference. */
export function cellTexts(sheet: SheetModel): { texts: Record<string, string>; fx: string[] } {
  const texts = Object.fromEntries(
    sheet.rows.flatMap((row, r) =>
      (row || []).flatMap((value, c): [string, string][] => {
        const text = valueText(value).trim();
        return text ? [[rcRef(r + 1, c + 1), text.slice(0, 120)]] : [];
      }),
    ),
  );
  const fx = [...sheet.fx].map((key) => {
    const [r, c] = key.split(':').map(Number);
    return rcRef(r + 1, c + 1);
  });
  return { texts, fx };
}

/** The cells inside a merge, without its first cell (only the ones inside the part of the sheet that was read). */
export function mergeKids(sheet: SheetModel): string[] {
  const lastRow = sheet.rows.length - 1;
  const lastCol = sheet.rows.reduce((max, row) => Math.max(max, row ? row.length : 0), 0) - 1;
  const span = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
  return sheet.merges.flatMap((m) =>
    span(m.r1, Math.min(m.r2, lastRow)).flatMap((r) =>
      span(m.c1, Math.min(m.c2, lastCol)).flatMap((c) => (r === m.r1 && c === m.c1 ? [] : [rcRef(r + 1, c + 1)])),
    ),
  );
}

/** The first cell of every merge → how many rows and how many columns the merge takes. */
export function mergeSpans(sheet: SheetModel): Record<string, [number, number]> {
  return Object.fromEntries(
    sheet.merges.map((m): [string, [number, number]] => [
      rcRef(m.r1 + 1, m.c1 + 1),
      [m.r2 - m.r1 + 1, m.c2 - m.c1 + 1],
    ]),
  );
}

/** The texts, the formula cells and the cells inside merges of one sheet (not the boxes of single lines: `cellMapBoxes.ts`). */
export const sheetText = (sheet: SheetModel): Required<Omit<HkSheet, 'boxes'>> => ({
  ...cellTexts(sheet),
  kids: mergeKids(sheet),
});
