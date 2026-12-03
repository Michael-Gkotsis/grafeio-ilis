// The ordinal ending of text that came from a form («2Η ΕΠΧΙΑ») gets its lower case when an output copy is saved.
//
// Purpose: `lowerOrdParts` rewrites the visible texts of a workbook zip: cell texts, shared strings, drawing texts
//   and the quoted lists of choice cells; «2Η ΕΠΧΙΑ» becomes «2η ΕΠΧΙΑ», like everything else the app writes.
// Does NOT: touch formulas, change a book that has EXACT / FIND / SUBSTITUTE / REPLACE in a formula, or run for a
//   file of the user that the app writes in place (sources, `placeSheets`): only `Workbook.save({ lowerOrd: true })` calls it.
// Owner layer: main (architecture), `shared/excel/xlsx`. Pure string work on OOXML text; no Electron, no fs.
// Why: Excel does not tell upper from lower case in «=», VLOOKUP, MATCH and COUNTIF, so the change is safe there; the four
//   functions above do tell them apart, so the book stays as it is when one of them is present (main #505).
// Covering test: test/ordinals.test.ts («save lowerOrd»).
import type JSZip from 'jszip';
import { lowerOrd } from '../../../../core/lib/text';
import { esc, unesc } from './text';

const TEXT_PARTS = /^xl\/(worksheets\/[^/]+|sharedStrings|drawings\/[^/]+)\.xml$/i;
const CASE_FUNCTION = /\b(EXACT|FIND|SUBSTITUTE|REPLACE)\s*\(/i;

/** One text node: the same text with a lower case ending (the string itself when nothing changes). */
const fix = (t: string, quoted = false): string => {
  const plain = unesc(t);
  if (quoted && !plain.startsWith('"')) return t;
  const lowered = lowerOrd(plain);
  return lowered === plain ? t : esc(lowered);
};

/**
 * Lowers the ordinal endings in the text parts of `zip`.
 * @param zip  the opened book, about to be written; changed in place
 */
export async function lowerOrdParts(zip: JSZip): Promise<void> {
  const texts = new Map<string, string>();
  for (const f of zip.file(TEXT_PARTS)) texts.set(f.name, await f.async('string'));
  for (const xml of texts.values())
    for (const m of xml.matchAll(/<f\b[^>]*>([^<]*)<\/f>/g)) if (CASE_FUNCTION.test(unesc(m[1]))) return;
  for (const [name, xml] of texts) {
    const out = xml
      .replace(
        /(<(?:a:)?t(?:\s[^>]*)?>)([^<]*)(<\/(?:a:)?t>)/g,
        (_m, a: string, t: string, z: string) => a + fix(t) + z,
      )
      .replace(/(<formula1>)([^<]*)(<\/formula1>)/g, (_m, a: string, t: string, z: string) => a + fix(t, true) + z);
    if (out !== xml) zip.file(name, out);
  }
}
