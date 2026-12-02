// Reads of a workbook that the importers need and the engine does not write: data validations, sheet states, defined names.
//
// Purpose: `sheetValidations` (the dropdown lists of a sheet, also the Excel 2010 ones that point to another sheet),
//   `sheetStates` (visible, hidden or «very hidden») and `definedNameMap` (name → reference).
// Does NOT: change a workbook, or add to `Sheet` / `Workbook` (both are oversize and only shrink). It reads the XML text they keep.
// Owner layer: main (architecture), `shared/excel/xlsx`. Pure string work on OOXML text; no Electron, no fs.
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»), where these were methods of the two classes.
// Covering test: test/book-model.test.ts.
import { attr } from './refs';
import type { Sheet } from './sheet';
import { unesc } from './text';
import type { Workbook } from './workbook';

/** The part of a worksheet after `<sheetData>` (a private field of `Sheet`). */
const tailOf = (sh: Sheet): string => (sh as unknown as { tail: string }).tail;
/** The text of `xl/workbook.xml` (a private field of `Workbook`). */
const workbookXmlOf = (wb: Workbook): string => (wb as unknown as { workbookXml: string }).workbookXml;

/** One data validation as written: the cells, the type and `formula1` (a single value, «Α,Β» or a reference). */
export interface SheetValidation {
  sqref: string;
  type: string;
  f1: string;
}

/**
 * The data validations of a sheet (dropdown lists). Excel 2010+ writes a list that points to another sheet in `extLst`
 * (`x14:dataValidation` with `xm:f` and `xm:sqref`); those come after the plain ones.
 */
export function sheetValidations(sh: Sheet): SheetValidation[] {
  const tail = tailOf(sh);
  const plain = [...tail.matchAll(/<dataValidation\b([^>]*?)(?:\/>|>([\s\S]*?)<\/dataValidation>)/g)].map((m) => ({
    sqref: attr(m[1], 'sqref') || '',
    type: attr(m[1], 'type') || '',
    f1: unesc(/<formula1>([\s\S]*?)<\/formula1>/.exec(m[2] || '')?.[1] || ''),
  }));
  const x14 = [...tail.matchAll(/<x14:dataValidation\b([^>]*?)(?:\/>|>([\s\S]*?)<\/x14:dataValidation>)/g)].map(
    (m) => ({
      sqref: unesc(/<xm:sqref>([\s\S]*?)<\/xm:sqref>/.exec(m[2] || '')?.[1] || ''),
      type: attr(m[1], 'type') || '',
      f1: unesc(/<x14:formula1>\s*<xm:f>([\s\S]*?)<\/xm:f>/.exec(m[2] || '')?.[1] || ''),
    }),
  );
  return plain.concat(x14);
}

/** The state of every sheet: visible, hidden, or «very hidden» (Excel does not open it without a macro). */
export function sheetStates(wb: Workbook): Record<string, 'visible' | 'hidden' | 'veryHidden'> {
  const out: Record<string, 'visible' | 'hidden' | 'veryHidden'> = {};
  for (const m of workbookXmlOf(wb).matchAll(/<sheet\b[^>]*>/g)) {
    const name = unesc(attr(m[0], 'name') || '');
    const st = attr(m[0], 'state');
    out[name] = st === 'hidden' ? 'hidden' : st === 'veryHidden' ? 'veryHidden' : 'visible';
  }
  return out;
}

/** The names of the book that are not print settings (e.g. the lists data validations use): name → reference. */
export function definedNameMap(wb: Workbook): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of workbookXmlOf(wb).matchAll(/<definedName\b([^>]*)>([^<]*)<\/definedName>/g)) {
    const n = attr(m[1], 'name');
    if (n && !/^_xlnm\./.test(n) && attr(m[1], 'localSheetId') == null) out[n] = unesc(m[2]);
  }
  return out;
}
