// The designed header (Settings › Επικεφαλίδες εγγράφων) in the Word of the «Ημερήσια Διαταγή».
//
// Purpose: `putDocxHead` (a 3-column table without borders: column widths by the width of the text of each box (P-089), one paragraph per item,
//   pictures inline in word/media) and `makeHdDocx` (the filled Word, with the designed header when there is one).
//   The table goes in place of the paragraph with the tag {ΚΕΦΑΛΙΔΑ}, else first in the body.
// Does NOT: fill the other tags (hdDocx.ts `fillDocx` does) or choose the header (core/forms/docHead.ts `headFor`).
// Owner layer: main (architecture). Uses jszip and shared/images.
// Why: the same header as the Excel files and the HTML page (core/forms/hdHead.ts); an empty box takes no place.
//   The HTML page (hdHead.ts) still uses equal boxes: only the Word and the print (Excel) follow the text (PR 2.12).
//   @decision Michael 13/11: document headers with pictures.
// Covering test: test/doc-head-docx.test.ts, test/head-pick.test.ts, test/pr212-text-fits.test.ts.
import JSZip from 'jszip';
import type { DocHead, HeadAl, HeadItem } from '../core/model/docHead';
import { CM_PX } from '../core/forms/headLayout';
import { textPx } from './textfit';
import { upperOrd } from '../core/lib/text';
import { loadHeadImage } from './shared/images';
import { FREE_TAG } from '../core/forms/hd';
import { HEAD_TAG, builtinTemplate, fillDocx, zipOut } from './hdDocx';

/** The text `fillDocx` puts at {ΚΕΦΑΛΙΔΑ}; `putDocxHead` then replaces its paragraph. */
export const HEAD_MARK = '\u0001ΚΕΦΑΛΙΔΑ\u0001';
const EMU_CM = 360000; // 1 cm in EMU
const TW_PX = 15; // 1 px (96 dpi) = 15 twips
const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_PIC = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const JC: Record<HeadAl, string> = { l: 'left', c: 'center', r: 'right' };
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** `dateText`: the place and date; `font`; `sz`: letter size in points when an item has none of its own. */
export interface DocxHeadOpts {
  dateText: string;
  font?: string;
  sz?: number;
  /** The fixed title «ΙΛΧΟΣ / ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ» of the built-in template (`weekOfficer`). */
  week?: string;
}
type ImgItem = Extract<HeadItem, { k: 'img' }>;
type Pic = { run: string; tw: number };
/** What the pictures add to the package while the table is built (the counter names them in order). */
type Ctx = { zip: JSZip; rels: string; ct: string; n: number; font: string; defSz: number; dateText: string };

/** The paragraph with the mark (`from`..`to`, -1 when absent) and where the table goes (`at`). */
function placeOf(xml: string) {
  const mi = xml.indexOf(HEAD_MARK);
  let from = -1;
  let to = -1;
  if (mi >= 0) {
    from = xml.lastIndexOf('<w:p', mi);
    while (from >= 0 && !/^<w:p[\s>]/.test(xml.slice(from, from + 6))) from = xml.lastIndexOf('<w:p', from - 1);
    to = xml.indexOf('</w:p>', mi) + 6;
  }
  const body = /<w:body[^>]*>/.exec(xml);
  const at = from >= 0 ? from : body ? body.index + body[0].length : 0;
  return { from, to, at };
}
/** The width in twips: the cell of the tag, else the text width of the page. */
function widthOf(xml: string, from: number): number {
  if (from >= 0) {
    const open = xml.lastIndexOf('<w:tc>', from);
    const close = xml.lastIndexOf('</w:tc>', from);
    const w = open > close ? Number(/<w:tcW[^>]*w:w="(\d+)"/.exec(xml.slice(open, from))?.[1]) || 0 : 0;
    if (w) return w;
  }
  const pg = [...xml.matchAll(/<w:pgSz\b[^>]*w:w="(\d+)"/g)].pop()?.[1];
  const mar = [...xml.matchAll(/<w:pgMar\b[^>]*>/g)].pop()?.[0] || '';
  const l = Number(/w:left="(\d+)"/.exec(mar)?.[1] ?? 1800);
  const r = Number(/w:right="(\d+)"/.exec(mar)?.[1] ?? 1800);
  return pg ? Number(pg) - l - r : 9000;
}
const rpr = (x: Ctx, it: { sz?: number; b?: boolean; u?: boolean; i?: boolean } | null) => {
  const sz = Math.round((it?.sz ?? x.defSz) * 2);
  return `<w:rPr><w:rFonts w:ascii="${x.font}" w:hAnsi="${x.font}" w:cs="${x.font}"/>${it?.b ? '<w:b/>' : ''}${it?.i ? '<w:i/>' : ''}${it?.u ? '<w:u w:val="single"/>' : ''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;
};
const para = (inner: string, al: HeadAl, r = '') =>
  `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="${JC[al]}"/>${r}</w:pPr>${inner}</w:p>`;
/** One picture as an inline run, not wider than `maxTw` twips; null without a file. Adds the file and its rel. */
function picture(x: Ctx, it: ImgItem, maxTw: number): Pic | null {
  const img = it.id ? loadHeadImage(it.id, !!it.gray) : null;
  if (!img) return null;
  let cy = it.h * EMU_CM;
  let cx = (cy * img.w) / img.h;
  // 1 twip = 635 EMU
  const maxEmu = Math.max(1, maxTw - 100) * 635;
  if (cx > maxEmu) {
    cx = maxEmu;
    cy = (cx * img.h) / img.w;
  }
  cx = Math.round(cx);
  cy = Math.round(cy);
  x.n++;
  const n = x.n;
  const rid = 'rIdHead' + n;
  const name = 'head' + n + '.' + img.ext;
  x.zip.file('word/media/' + name, img.bytes);
  x.rels = x.rels.replace(
    '</Relationships>',
    `<Relationship Id="${rid}" Type="${NS_R}/image" Target="media/${name}"/></Relationships>`,
  );
  if (!new RegExp('<Default\\b[^>]*Extension="' + img.ext + '"', 'i').test(x.ct))
    x.ct = x.ct.replace(/(<Types\b[^>]*>)/, `$1<Default Extension="${img.ext}" ContentType="${img.mime}"/>`);
  const run = `<w:r><w:drawing><wp:inline xmlns:wp="${NS_WP}" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${9000 + n}" name="Εικόνα ${n}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="${NS_A}" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="${NS_A}"><a:graphicData uri="${NS_PIC}"><pic:pic xmlns:pic="${NS_PIC}"><pic:nvPicPr><pic:cNvPr id="${n}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="${NS_R}" r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  return { run, tw: Math.round(cx / 635) };
}
const textPara = (x: Ctx, it: Extract<HeadItem, { k: 'text' }> | { k: 'date' }) => {
  const isDate = it.k === 'date';
  const t = isDate ? x.dateText : it.t;
  const st = isDate ? { b: true } : it;
  const run = t ? `<w:r>${rpr(x, st)}<w:t xml:space="preserve">${esc(upperOrd(t))}</w:t></w:r>` : '';
  return para(run, (isDate ? 'c' : it.al) || 'c', rpr(x, st));
};
/** The items of a box, one after the other (an empty box still needs one paragraph). */
const bodyOf = (x: Ctx, list: HeadItem[], ww: number) =>
  list
    .map((it) => {
      if (it.k === 'gap') return para('', 'c', rpr(x, null));
      if (it.k === 'img') {
        const p = picture(x, it, ww);
        return p ? para(p.run, it.al || 'c') : '';
      }
      return textPara(x, it);
    })
    .join('') || para('', 'c');
/** One box of `w` twips. A picture «next to» the text: a table of two cells (picture | text, or text | picture). */
function cellOf(x: Ctx, items: HeadItem[], w: number): string {
  const side = items.filter((it): it is ImgItem => it.k === 'img' && !!it.side);
  if (!side.length) return bodyOf(x, items, w);
  const rest = items.filter((it) => !(it.k === 'img' && it.side));
  const right = side[0].al === 'r';
  const pics = side.map((it) => picture(x, it, Math.round(w / 2))).filter((p): p is Pic => !!p);
  if (!pics.length) return bodyOf(x, rest, w);
  const iw = Math.min(Math.round(w / 2), Math.max(...pics.map((p) => p.tw)) + 100);
  const tw = w - iw;
  const tc = (cw: number, inner: string) =>
    `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${inner}</w:tc>`;
  const ic = tc(iw, pics.map((p) => para(p.run, right ? 'r' : 'l')).join(''));
  const xc = tc(tw, bodyOf(x, rest, tw));
  return `<w:tbl><w:tblPr><w:tblW w:w="${w}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${right ? tw : iw}"/><w:gridCol w:w="${right ? iw : tw}"/></w:tblGrid><w:tr>${right ? xc + ic : ic + xc}</w:tr></w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>`;
}
/** The room a box asks for, in twips: its longest text line, a picture above the text, or a picture beside it plus the text. */
function needTw(x: Ctx, items: HeadItem[]): number {
  const px = (it: HeadItem) => {
    if (it.k === 'date') return textPx(upperOrd(x.dateText), { name: x.font, sz: x.defSz, b: true });
    return it.k === 'text' && it.t ? textPx(upperOrd(it.t), { name: x.font, sz: it.sz ?? x.defSz, b: !!it.b }) : 0;
  };
  const pic = (it: ImgItem) => {
    const img = it.id ? loadHeadImage(it.id, !!it.gray) : null;
    return img ? (it.h * CM_PX * img.w) / img.h : 0;
  };
  const text = Math.max(0, ...items.map(px));
  const above = Math.max(0, ...items.filter((it): it is ImgItem => it.k === 'img' && !it.side).map(pic));
  const beside = Math.max(0, ...items.filter((it): it is ImgItem => it.k === 'img' && !!it.side).map(pic));
  return Math.round((Math.max(text + beside, above) + 8) * TW_PX) + 120; // 120 = the two cell margins
}
/** The header table of `width` twips, or null when no box has anything. */
function tableOf(x: Ctx, head: DocHead, width: number): string | null {
  // each box with something in it gets the width of its text (P-089): the free room is shared in the same ratio, so the
  // boxes keep their order and an empty box takes no place
  const used = [0, 1, 2].map((z) =>
    (head.z[z] || []).some((it) => (it.k === 'text' ? !!it.t : it.k === 'img' ? !!it.id : it.k === 'date')),
  );
  const asks = [0, 1, 2].map((z) => (used[z] ? needTw(x, head.z[z] || []) : 0));
  const all = asks.reduce((a, b) => a + b, 0) || 1;
  const tw = asks.map((a) => Math.round((a * width) / all));
  const live = [0, 1, 2].filter((z) => tw[z] > 0 && (head.z[z] || []).length);
  const grid = live.map((z) => tw[z]);
  if (!grid.length) return null;
  grid[grid.length - 1] += width - grid.reduce((a, b) => a + b, 0);
  const cells = live
    .map(
      (z, i) =>
        `<w:tc><w:tcPr><w:tcW w:w="${grid[i]}" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>${cellOf(x, head.z[z], grid[i] - 120)}</w:tc>`,
    )
    .join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${width}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid.map((g) => `<w:gridCol w:w="${g}"/>`).join('')}</w:tblGrid><w:tr>${cells}</w:tr></w:tbl>`;
}

/** Puts the designed header into the Word `buf` (see the file header); unchanged when it has nothing to show. */
export async function putDocxHead(buf: Buffer, head: DocHead, o: DocxHeadOpts): Promise<Buffer> {
  const zip = await JSZip.loadAsync(buf);
  const f = zip.file('word/document.xml');
  if (!f) return buf;
  let xml = await f.async('string');
  const { from, to, at } = placeOf(xml);
  const width = widthOf(xml, from);
  const rels =
    (await zip.file('word/_rels/document.xml.rels')?.async('string')) ||
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
  const ct = await zip.file('[Content_Types].xml')!.async('string');
  const x: Ctx = { zip, rels, ct, n: 0, font: o.font || 'Arial', defSz: o.sz || 12, dateText: o.dateText };
  const tbl = tableOf(x, head, width);
  if (!tbl) return buf;
  // a last item without a paragraph inside a cell needs a paragraph after the table
  const after = from >= 0 && /^\s*<\/w:tc>/.test(xml.slice(to)) ? '<w:p/>' : '';
  xml =
    from >= 0
      ? xml.slice(0, from) + tbl + after + xml.slice(to)
      : xml.slice(0, at) + tbl + '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>' + xml.slice(at);
  zip.file('word/document.xml', xml);
  zip.file('word/_rels/document.xml.rels', x.rels);
  zip.file('[Content_Types].xml', x.ct);
  return zipOut(zip);
}

/** The Word of the «Ημερήσια Διαταγή»: the user's template (`own`) or the built-in one, filled, with header `hd`. */
export async function makeHdDocx(
  own: Buffer | null,
  tags: Record<string, string>,
  hd: DocHead | null,
  o: DocxHeadOpts,
): Promise<Buffer> {
  // an own Word that has the free-line word and an empty line: the word goes out empty, not as «{…}» on the paper
  const filled = own ? { [FREE_TAG]: '', ...tags } : tags;
  const data = await fillDocx(
    own || (await builtinTemplate(!!hd, FREE_TAG in tags, o.week)),
    hd ? { ...filled, [HEAD_TAG]: HEAD_MARK } : filled,
  );
  return hd ? putDocxHead(data, hd, o) : data;
}
