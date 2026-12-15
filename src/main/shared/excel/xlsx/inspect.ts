// Reads of a workbook that the importers need and the engine does not write: data validations, sheet states, defined names.
//
// Purpose: `sheetValidations` (the dropdown lists of a sheet, also the Excel 2010 ones that point to another sheet),
//   `sheetStates` (visible, hidden or «very hidden»), `definedNameMap` (name → reference), `cellStyleOf` (the style of a
//   cell, empty ones too) and `sheetComments` (the notes of the cells, a hint on the mapping screen).
// Does NOT: change a workbook, or add to `Sheet` / `Workbook` (both are oversize and only shrink). It reads the XML text they keep.
// Owner layer: main (architecture), `shared/excel/xlsx`. Pure string work on OOXML text; no Electron, no fs.
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»), where these were methods of the two classes.
// Covering test: test/book-model.test.ts.
import { attr, splitRef } from './refs';
import type { Sheet } from './sheet';
import { texts, unesc } from './text';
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

/** The `Sheet` method `cell` (private): the cell's XML parts, or nothing when the cell is not in the file. */
type CellReader = { cell(ref: string, create: boolean): { attrs: string } | undefined };

/**
 * The style number of a cell, empty cells included: `null` = no style, `undefined` = the cell is not in the file.
 * @decision Michael 17/11: the adaptive ΗΚΑΙ copies the look of a blank cell it fills.
 */
export function cellStyleOf(sh: Sheet, ref: string): number | null | undefined {
  const x = (sh as unknown as CellReader).cell(ref, false);
  if (!x) return undefined;
  const s = attr(x.attrs, 's');
  return s == null ? null : Number(s);
}

/** The private fields of `Workbook` that the comment reader needs. */
type BookParts = {
  names: { name: string; path: string }[];
  zip: { file(p: string): { async(t: 'string'): Promise<string> } | null };
};

/** The relative target of a relationship as a package path («../x» and «./x» resolved against `dir`). */
const partPath = (dir: string, target: string): string =>
  target.startsWith('/')
    ? target.slice(1)
    : (dir + '/' + target)
        .split('/')
        .reduce((acc: string[], x) => {
          if (x === '..') acc.pop();
          else if (x !== '.') acc.push(x);
          return acc;
        }, [])
        .join('/');

/**
 * The notes (comments) of the cells of a sheet: `'r:c'` (0-based) → text. Read only: they are a hint on the mapping
 * screen and are never written.
 */
export async function sheetComments(wb: Workbook, name: string): Promise<Record<string, string>> {
  const { names, zip } = wb as unknown as BookParts;
  const out: Record<string, string> = {};
  const e = names.find((x) => x.name === name);
  if (!e) return out;
  const slash = e.path.lastIndexOf('/');
  const dir = e.path.slice(0, slash);
  const rels = zip.file(dir + '/_rels/' + e.path.slice(slash + 1) + '.rels');
  if (!rels) return out;
  for (const m of (await rels.async('string')).matchAll(/<Relationship\b[^>]*>/g)) {
    if (!/\/comments$/.test(attr(m[0], 'Type') || '')) continue;
    const f = zip.file(partPath(dir, attr(m[0], 'Target') || ''));
    if (!f) continue;
    for (const c of (await f.async('string')).matchAll(/<comment\b([^>]*)>([\s\S]*?)<\/comment>/g)) {
      const ref = attr(c[1], 'ref');
      if (!ref) continue;
      const { r, c: cc } = splitRef(ref);
      const text = texts(c[2]).replace(/\s+/g, ' ').trim();
      if (text) out[r - 1 + ':' + (cc - 1)] = text;
    }
  }
  return out;
}
