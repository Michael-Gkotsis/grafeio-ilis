// Merge of the style table (and shared strings) of a later file into the first file of a multi-day file.
//
// Purpose: `foldParts` = what a later day needs so that its sheet reads right in the merged file: its cell styles
//   (`xl/styles.xml`) and its shared strings (`xl/sharedStrings.xml`) are put into the base file, and the sheet text is
//   changed to the new numbers.
// Does NOT: open a workbook, touch the sheets of the first file, or change anything when the later file has the same
//   styles and strings as the base (the normal case: the output stays byte for byte the same).
// Owner layer: main (architecture), `shared/excel/xlsx`. Pure string work on OOXML text; no Electron, no fs.
// Why: `mergeFirstSheets` / `mergeSheets` took the styles of the FIRST day only. A later day may have more cell styles
//   (a long name makes a new one), and its cells then pointed at a style that is not in the file (sim P-206): Excel
//   may repair the file or refuse it.
// Covering test: test/merge-styles.test.ts.
import type JSZip from 'jszip';
import { attr } from './refs';

const STYLES = 'xl/styles.xml';
const itemRe = (one: string): RegExp => new RegExp('<' + one + '\\b[^>]*?(?:/>|>[\\s\\S]*?</' + one + '>)', 'g');

/** A table of styles.xml (`<fonts>`, `<cellXfs>`...): its items, or null when the file has no such table. */
function table(xml: string, tag: string, one: string): { items: string[] } | null {
  const m = new RegExp('<' + tag + '\\b[^>]*?(?:/>|>([\\s\\S]*?)</' + tag + '>)').exec(xml);
  return m ? { items: [...(m[1] || '').matchAll(itemRe(one))].map((x) => x[0]) } : null;
}

/** The table `tag` with `add` at its end and the right `count`; a missing table is made before `before`. */
function appended(xml: string, tag: string, add: string[], before: string): string {
  if (!add.length) return xml;
  const m = new RegExp('(<' + tag + '\\b[^>]*?)(/>|>([\\s\\S]*?)</' + tag + '>)').exec(xml);
  if (!m) return xml.replace(before, `<${tag} count="${add.length}">${add.join('')}</${tag}>${before}`);
  const have = (m[3] || '').match(itemRe(tag === 'cellXfs' ? 'xf' : tag.replace(/s$/, ''))) || [];
  const open = m[1].replace(/\scount="\d+"/, '') + ` count="${have.length + add.length}"`;
  return xml.replace(m[0], `${open}>${m[3] || ''}${add.join('')}</${tag}>`);
}

/** Where each item of the later table is in the base table (appended when the base has no equal item). */
function place(base: string[], later: string[], fix: (x: string) => string): { map: number[]; add: string[] } {
  const all = [...base];
  const map = later.map((raw) => {
    const x = fix(raw);
    const at = all.indexOf(x);
    if (at >= 0) return at;
    all.push(x);
    return all.length - 1;
  });
  return { map, add: all.slice(base.length) };
}

const setNum = (tag: string, name: string, to: number): string =>
  tag.replace(new RegExp('(\\s' + name + '=")\\d+(")'), `$1${to}$2`);

/** The styles of `later` folded into `baseXml`: the new styles.xml and the number each later cell style gets. */
function foldStyles(baseXml: string, laterXml: string): { xml: string; xf: number[] } {
  const code = (xml: string) =>
    new Map(
      [...xml.matchAll(/<numFmt\b[^>]*>/g)].map((m) => [
        Number(attr(m[0], 'numFmtId')),
        attr(m[0], 'formatCode') || '',
      ]),
    );
  const baseFmt = code(baseXml);
  const laterFmt = code(laterXml);
  let nextFmt = Math.max(163, ...baseFmt.keys()) + 1;
  const fmtMap = new Map<number, number>();
  const newFmts: string[] = [];
  for (const [id, fc] of laterFmt) {
    const same = [...baseFmt].find(([, c]) => c === fc);
    if (same) fmtMap.set(id, same[0]);
    else {
      fmtMap.set(id, nextFmt);
      newFmts.push(`<numFmt numFmtId="${nextFmt++}" formatCode="${fc}"/>`);
    }
  }
  let xml = appended(baseXml, 'numFmts', newFmts, '<fonts');
  const parts = (['fonts', 'fills', 'borders'] as const).map((tag) => {
    const one = tag.slice(0, -1);
    const b = table(baseXml, tag, one)?.items || [];
    const l = table(laterXml, tag, one)?.items || [];
    const p = place(b, l, (x) => x);
    xml = appended(xml, tag, p.add, tag === 'fonts' ? '<fills' : tag === 'fills' ? '<borders' : '<cellStyleXfs');
    return p.map;
  });
  const baseXfs = table(baseXml, 'cellXfs', 'xf')?.items || [];
  const laterXfs = table(laterXml, 'cellXfs', 'xf')?.items || [];
  const remap = (xf: string): string => {
    const end = xf.indexOf('>') + 1;
    let open = xf.slice(0, end);
    const fmt = Number(attr(open, 'numFmtId') || 0);
    open = setNum(open, 'numFmtId', fmtMap.get(fmt) ?? fmt);
    open = (['fontId', 'fillId', 'borderId'] as const).reduce((tag, name, i) => {
      const old = Number(attr(tag, name) || 0);
      return setNum(tag, name, parts[i][old] ?? old);
    }, open);
    return open + xf.slice(end);
  };
  const xfs = place(baseXfs, laterXfs, remap);
  return { xml: appended(xml, 'cellXfs', xfs.add, '<cellStyles'), xf: xfs.map };
}

/** `s="N"` / `style="N"` of cells, rows and columns through `xf` (a cell with no style is style 0). */
function remapSheet(sheet: string, xf: number[]): string {
  const to = (n: string): string => String(xf[Number(n)] ?? n);
  const named = (name: string) => (tag: string) =>
    tag.replace(new RegExp('(\\s' + name + '=")(\\d+)(")'), (_m, a, n, c) => a + to(n) + c);
  const cell = (tag: string): string => {
    if (/\ss="\d+"/.test(tag)) return named('s')(tag);
    return xf[0] ? tag.replace(/\/?>$/, (e) => ` s="${xf[0]}"${e}`) : tag;
  };
  return sheet
    .replace(/<c\b[^>]*>/g, cell)
    .replace(/<row\b[^>]*>/g, named('s'))
    .replace(/<col\b[^>]*>/g, named('style'));
}

const sstOf = async (z: JSZip): Promise<string | null> => {
  const f = z.file('xl/sharedStrings.xml') || z.file(/sharedStrings\.xml$/i)[0];
  return f ? f.async('string') : null;
};

/** Shared-string cells of a later sheet as inline strings (its numbers mean other strings than the base ones). */
function inlineStrings(sheet: string, sst: string): string {
  const items = [...sst.matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map((m) => m[1] || '');
  return sheet.replace(/<c\b([^>]*?)\st="s"([^>]*)><v>(\d+)<\/v><\/c>/g, (m, a: string, b: string, n: string) =>
    items[Number(n)] == null ? m : `<c${a} t="inlineStr"${b}><is>${items[Number(n)] || '<t></t>'}</is></c>`,
  );
}

/**
 * What the sheet of a later file needs to be read with the styles and strings of the base file. When the later file has the
 * same `styles.xml` and shared strings as the base, nothing changes and the returned function gives the sheet back as it is.
 * With another style table, the styles of the later file (with the fonts, fills, borders and number formats they use) are
 * added to `base` (an equal style is not added twice) and the returned function changes the style numbers of a sheet.
 * @param base the zip of the merged file (its `xl/styles.xml` grows)
 * @param z the zip of the later file
 * @returns a function from the text of a sheet of `z` to the text that is right inside `base`
 */
export async function foldParts(base: JSZip, z: JSZip): Promise<(sheet: string) => string> {
  const steps: ((sheet: string) => string)[] = [];
  const baseStyles = await base.file(STYLES)?.async('string');
  const laterStyles = await z.file(STYLES)?.async('string');
  if (baseStyles && laterStyles && baseStyles !== laterStyles) {
    const folded = foldStyles(baseStyles, laterStyles);
    base.file(STYLES, folded.xml);
    steps.push((sheet) => remapSheet(sheet, folded.xf));
  }
  const [baseSst, laterSst] = [await sstOf(base), await sstOf(z)];
  if (laterSst && laterSst !== baseSst) steps.push((sheet) => inlineStrings(sheet, laterSst));
  return (sheet) => steps.reduce((x, step) => step(x), sheet);
}
