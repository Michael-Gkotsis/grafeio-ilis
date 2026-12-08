// Pictures inside Excel sheets (xl/drawings): reading the anchors xdr:oneCellAnchor, twoCellAnchor and absoluteAnchor
//   with an xdr:pic.
//
// Purpose: `parseDrawings` (position in cells or absolute), `sheetRelsPath`, `resolveTarget`, `sniffImage`, `EMU_PX`.
// Does NOT: write pictures (pictures.ts does) or draw them (the print, src/main/print.ts).
// Owner layer: main (architecture), `shared/excel/xlsx`; no Electron.
// Why: the print and its preview show the pictures of a template; the picture writer reuses the same helpers.
//   @decision Michael 13/11: document headers with pictures.
// Covering test: test/print-pictures.test.ts.
import path from 'path';
import type JSZip from 'jszip';

/** 1 px at 96 dpi, in EMU. */
export const EMU_PX = 9525;
/** A cell position: `c`, `r` from 1 (like the cells of the sheet); `co`, `ro` in EMU inside the cell. */
export interface CellPos {
  c: number;
  r: number;
  co: number;
  ro: number;
}
/**
 * One picture of a sheet. one: `from` + size · two: `from` + `to` · abs: `x`, `y` in EMU from the top-left corner of
 * the sheet. `cx`, `cy`: size in EMU (one, abs). `media`: the path of the picture file inside the zip (xl/media/…).
 */
export interface DrawingPic {
  kind: 'one' | 'two' | 'abs';
  from?: CellPos;
  to?: CellPos;
  x?: number;
  y?: number;
  cx: number;
  cy: number;
  media: string;
}
export type ImgMime = 'image/png' | 'image/jpeg' | 'image/gif';

const T = (n: string) => '(?:[\\w.-]+:)?' + n;
const tagRe = (n: string) => new RegExp('<' + T(n) + '\\b([^>]*?)(?:/>|>([\\s\\S]*?)</' + T(n) + '>)', 'g');
const attrOf = (s: string, n: string) => new RegExp('(?:^|\\s)' + n + '="([^"]*)"').exec(s)?.[1];
const numIn = (xml: string, tag: string) => {
  const m = new RegExp('<' + T(tag) + '\\b[^>]*>\\s*(-?\\d+)\\s*</' + T(tag) + '>').exec(xml);
  return m ? +m[1] : 0;
};
const cellPos = (xml: string | undefined): CellPos | undefined =>
  xml
    ? { c: numIn(xml, 'col') + 1, r: numIn(xml, 'row') + 1, co: numIn(xml, 'colOff'), ro: numIn(xml, 'rowOff') }
    : undefined;
const sub = (xml: string, tag: string) =>
  new RegExp('<' + T(tag) + '\\b[^>]*>([\\s\\S]*?)</' + T(tag) + '>').exec(xml)?.[1];

/** «../drawings/drawing1.xml» relative to xl/worksheets/sheet1.xml -> xl/drawings/drawing1.xml */
export const resolveTarget = (baseFile: string, target: string) =>
  target.startsWith('/')
    ? target.slice(1)
    : path.posix.normalize(path.posix.join(path.posix.dirname(baseFile), target));
/** The relationships file of a part: xl/worksheets/_rels/sheet1.xml.rels */
export const sheetRelsPath = (file: string) =>
  path.posix.join(path.posix.dirname(file), '_rels', path.posix.basename(file) + '.rels');
const relsOf = (xml: string) =>
  new Map(
    [...xml.matchAll(/<Relationship\b[^>]*>/g)].flatMap((r): [string, string][] => {
      const id = attrOf(r[0], 'Id');
      const t = attrOf(r[0], 'Target');
      return id && t ? [[id, t]] : [];
    }),
  );

/** The type of a picture from its first bytes (not the extension): PNG, JPEG, GIF; EMF, WMF etc. -> null. */
export function sniffImage(b: Uint8Array): ImgMime | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  return null;
}

const ANCHORS = [
  ['one', 'oneCellAnchor'],
  ['two', 'twoCellAnchor'],
  ['abs', 'absoluteAnchor'],
] as const;

/** One anchor as a picture, or null when it is not a plain visible picture. */
function picOf(kind: DrawingPic['kind'], body: string, dpath: string, drels: Map<string, string>): DrawingPic | null {
  if (/<(?:[\w.-]+:)?grpSp\b/.test(body)) return null;
  const pic = new RegExp('<' + T('pic') + '\\b[^>]*>([\\s\\S]*?)</' + T('pic') + '>').exec(body)?.[1];
  if (!pic) return null;
  if (/<(?:[\w.-]+:)?cNvPr\b[^>]*\shidden="(1|true)"/.test(pic)) return null;
  const emb = /<(?:[\w.-]+:)?blip\b[^>]*?r:embed="([^"]+)"/.exec(pic)?.[1];
  const t = emb && drels.get(emb);
  if (!t) return null;
  const ext = /<(?:[\w.-]+:)?ext\b[^>]*?cx="(\d+)"[^>]*?cy="(\d+)"/.exec(body.replace(pic, ''));
  const cx = ext ? +ext[1] : 0;
  const cy = ext ? +ext[2] : 0;
  const p: DrawingPic = { kind, cx, cy, media: resolveTarget(dpath, t) };
  if (kind === 'abs') {
    const pos = /<(?:[\w.-]+:)?pos\b[^>]*?x="(-?\d+)"[^>]*?y="(-?\d+)"/.exec(body);
    if (!pos) return null;
    p.x = +pos[1];
    p.y = +pos[2];
  } else {
    p.from = cellPos(sub(body, 'from'));
    if (!p.from) return null;
    if (kind === 'two') {
      p.to = cellPos(sub(body, 'to'));
      if (!p.to) return null;
    }
  }
  if (kind !== 'two' && (cx <= 0 || cy <= 0)) return null;
  return p;
}

/**
 * The pictures of a sheet (`sheetPath` = the path of the sheet inside the zip). Whatever is not a plain picture
 * (groups, shapes, hidden ones) is skipped.
 */
export async function parseDrawings(zip: JSZip, sheetPath: string, sheetXml: string): Promise<DrawingPic[]> {
  const rid = /<drawing\s[^>]*?r:id="([^"]+)"/.exec(sheetXml)?.[1];
  if (!rid) return [];
  const relF = zip.file(sheetRelsPath(sheetPath));
  if (!relF) return [];
  const target = relsOf(await relF.async('string')).get(rid);
  if (!target) return [];
  const dpath = resolveTarget(sheetPath, target);
  const dF = zip.file(dpath);
  if (!dF) return [];
  const dxml = await dF.async('string');
  const drel = zip.file(sheetRelsPath(dpath));
  const drels = drel ? relsOf(await drel.async('string')) : new Map<string, string>();
  return ANCHORS.flatMap(([kind, name]) =>
    [...dxml.matchAll(tagRe(name))].flatMap((m) => {
      const p = picOf(kind, m[2] || '', dpath, drels);
      return p ? [p] : [];
    }),
  );
}
