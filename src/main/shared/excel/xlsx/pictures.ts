// Pictures written into sheets (xl/drawings + xl/media): a designed header, the pictures of an Έντυπο, the pictures of
//   a sheet copied from another book.
//
// Purpose: `PicIn` (one picture to write), `PictureQueue` (the pictures that wait for `Workbook.save`: they get their
//   final place after every row insert), `readPictures` (the plain pictures of a sheet, for a copy), and the sheet
//   edits they need (`shiftPane`, `drawingRid`, `addDrawing`).
// Does NOT: read pictures for the print (drawings.ts) or decide where a header picture goes (core/forms/headLayout.ts).
// Owner layer: main (architecture), `shared/excel/xlsx`. Pure string work on OOXML text; no Electron, no fs.
// Why: new picture code lives here so that workbook.ts and sheet.ts (oversize, ratchet baseline) do not grow.
//   @decision Michael 13/11: document headers with pictures.
// Covering test: test/doc-head-excel.test.ts, test/head-gaps.test.ts, test/report-head-images.test.ts.
import crypto from 'crypto';
import type JSZip from 'jszip';
import { EMU_PX, parseDrawings, resolveTarget, sheetRelsPath } from './drawings';
import { attr, setAttr } from './refs';
import type { Sheet } from './sheet';
import { tailInsert } from './tail';

/**
 * One picture on a sheet: a oneCellAnchor at cell (`col0`, `row0`, from 0) with an offset in EMU and a size in px.
 * `tag`: the part of the paper it belongs to ('head', 'date'); it follows the moves of that part (layout.ts).
 */
export interface PicIn {
  bytes: Uint8Array;
  ext: 'png' | 'jpg';
  col0: number;
  colOff: number;
  row0: number;
  rowOff: number;
  w: number;
  h: number;
  name?: string;
  tag?: string;
}
type Queued = { sheet: Sheet; p: PicIn; rid: string | null };

const REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const REL_DRAWING = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing';
const REL_IMAGE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';
const XDR = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/** n rows went in above row after+1: the frozen area (if it has rows above that point) moves down with them. */
export function shiftPane(ws: Sheet, after: number, n: number): Sheet {
  const { head, tail } = ws.outer;
  const moved = head.replace(/<pane\b[^>]*>/, (p) => {
    const y = Number(attr(p, 'ySplit') || 0);
    if (!y || after >= y) return p;
    return setAttr(p, 'ySplit', String(y + n)).replace(
      /topLeftCell="([A-Z]+)(\d+)"/,
      (_m, c: string, r: string) => `topLeftCell="${c}${Number(r) + n}"`,
    );
  });
  return ws.setOuter(moved, tail);
}
/** The relationship id of the sheet's drawing, or null. */
export const drawingRid = (ws: Sheet): string | null =>
  /<drawing\s[^>]*r:id="([^"]+)"/.exec(ws.outer.tail)?.[1] ?? null;
/** Points the sheet at drawing `rid` (adds the r: namespace when the sheet lacks it). */
export function addDrawing(ws: Sheet, rid: string): Sheet {
  let { head, tail } = ws.outer;
  if (!/<worksheet\b[^>]*\sxmlns:r=/.test(head)) head = head.replace(/<worksheet\b/, `<worksheet xmlns:r="${R}"`);
  tail = tailInsert(tail, 'drawing', `<drawing r:id="${rid}"/>`);
  return ws.setOuter(head, tail);
}

/** The plain pictures of a sheet (one anchor cell and a size) with their bytes, to copy into another book. */
export async function readPictures(zip: JSZip, ws: Sheet): Promise<PicIn[]> {
  const out: PicIn[] = [];
  for (const d of await parseDrawings(zip, ws.path, ws.toXml())) {
    if (d.kind !== 'one' || !d.from || d.cx <= 0 || d.cy <= 0) continue;
    const f = zip.file(d.media);
    if (!f) continue;
    // ordered await: the pictures keep their order in the copy
    out.push({
      bytes: await f.async('nodebuffer'),
      ext: /\.png$/i.test(d.media) ? 'png' : 'jpg',
      col0: d.from.c - 1,
      colOff: d.from.co,
      row0: d.from.r - 1,
      rowOff: d.from.ro,
      w: d.cx / EMU_PX,
      h: d.cy / EMU_PX,
    });
  }
  return out;
}

/** The anchor XML of one picture; `id` is its image relationship, `idn` its shape id. */
function anchorXml(p: PicIn, id: string, idn: number): string {
  const cx = Math.round(p.w * EMU_PX);
  const cy = Math.round(p.h * EMU_PX);
  const name = (p.name || 'Εικόνα ' + idn).replace(/[<>&"]/g, '');
  return (
    `<xdr:oneCellAnchor xmlns:xdr="${XDR}" xmlns:a="${A}" xmlns:r="${R}">` +
    `<xdr:from><xdr:col>${p.col0}</xdr:col><xdr:colOff>${Math.round(p.colOff)}</xdr:colOff><xdr:row>${p.row0}</xdr:row><xdr:rowOff>${Math.round(p.rowOff)}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/>` +
    `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${idn}" name="${name}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>` +
    `<xdr:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`
  );
}

/**
 * The pictures that wait for `Workbook.save`. Their place is final only after every row insert, so they are written
 * last: `plan` before the sheets' XML is written (each sheet gets its `<drawing r:id>`), `write` after the existing
 * drawings moved with the inserted rows.
 */
export class PictureQueue {
  private pics: Queued[] = [];
  constructor(private zip: JSZip) {}
  add(ws: Sheet, p: PicIn) {
    this.pics.push({ sheet: ws, p, rid: null });
  }
  /** The waiting pictures of sheet `ws` with mark `tag`. */
  of(ws: Sheet, tag: string): PicIn[] {
    return this.pics.filter((x) => x.sheet === ws && x.p.tag === tag).map((x) => x.p);
  }
  /** The pictures of a part of the paper move with it (by rows `dr`, columns `dc`). */
  move(ws: Sheet, tag: string, dr: number, dc: number) {
    for (const p of this.of(ws, tag)) {
      p.row0 = Math.max(0, p.row0 + dr);
      p.col0 = Math.max(0, p.col0 + dc);
    }
  }
  /** Rows went in above a waiting picture: it moves down (`cols`: columns went in to its left: it moves right). */
  shift(from: Sheet, after: number, n: number, cols = false) {
    for (const x of this.pics)
      if (x.sheet === from && (cols ? x.p.col0 : x.p.row0) >= after) x.p[cols ? 'col0' : 'row0'] += n;
  }
  /** Step 1: every sheet that gets pictures and has no drawing gets `<drawing r:id>`. */
  async plan() {
    for (const x of this.pics) {
      const had = drawingRid(x.sheet);
      if (had) {
        x.rid = had;
        continue;
      }
      const mate = this.pics.find((y) => y.sheet === x.sheet && y.rid);
      if (mate) {
        x.rid = mate.rid;
        continue;
      }
      // ordered await: each new id depends on the relationships written before
      const rel = (await this.zip.file(sheetRelsPath(x.sheet.path))?.async('string')) || '';
      const used = [...rel.matchAll(/\sId="rId(\d+)"/g)].map((m) => +m[1]);
      x.rid = 'rId' + (Math.max(0, ...used) + 1);
      addDrawing(x.sheet, x.rid);
    }
  }
  private freeNum(re: RegExp) {
    return Object.keys(this.zip.files).reduce((n, p) => {
      const m = re.exec(p);
      return m ? Math.max(n, +m[1] + 1) : n;
    }, 1);
  }
  /** The drawing part of a sheet: the existing one, or a new one with its relationship (and content type). */
  private async drawingOf(sheet: Sheet, rid: string, types: string[]): Promise<string> {
    const relP = sheetRelsPath(sheet.path);
    const rel = (await this.zip.file(relP)?.async('string')) || `<Relationships xmlns="${REL_NS}"></Relationships>`;
    const have = new RegExp(`<Relationship\\b[^>]*\\sId="${rid}"[^>]*>`).exec(rel)?.[0];
    if (have) return resolveTarget(sheet.path, attr(have, 'Target') || '');
    const dpath = 'xl/drawings/drawing' + this.freeNum(/^xl\/drawings\/drawing(\d+)\.xml$/) + '.xml';
    const link = `<Relationship Id="${rid}" Type="${REL_DRAWING}" Target="../drawings/${dpath.split('/').pop()}"/>`;
    this.zip.file(relP, rel.replace('</Relationships>', link + '</Relationships>'));
    types.push(
      `<Override PartName="/${dpath}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`,
    );
    return dpath;
  }
  /** Step 2: relationships, drawings, picture files (one file per same picture) and content types. */
  async write() {
    if (!this.pics.length) return;
    const bySheet = this.pics.reduce(
      (m, x) => m.set(x.sheet, [...(m.get(x.sheet) || []), x]),
      new Map<Sheet, Queued[]>(),
    );
    const media = new Map<string, string>(); // sha1 → path
    let ct = await this.zip.file('[Content_Types].xml')!.async('string');
    const types: string[] = [];
    for (const [sheet, list] of bySheet) {
      const dpath = await this.drawingOf(sheet, list[0].rid!, types);
      let dx =
        (await this.zip.file(dpath)?.async('string')) ||
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="${XDR}" xmlns:a="${A}"></xdr:wsDr>`;
      const drP = sheetRelsPath(dpath);
      let dr = (await this.zip.file(drP)?.async('string')) || `<Relationships xmlns="${REL_NS}"></Relationships>`;
      let rn = Math.max(0, ...[...dr.matchAll(/\sId="rId(\d+)"/g)].map((m) => +m[1]));
      let idn = Math.max(1, ...[...dx.matchAll(/<(?:\w+:)?cNvPr\b[^>]*\sid="(\d+)"/g)].map((m) => +m[1]));
      const anchors = list.map(({ p }) => {
        const sha = crypto.createHash('sha1').update(p.bytes).digest('hex');
        let mp = media.get(sha);
        const ext = p.ext === 'png' ? 'png' : 'jpeg';
        if (!mp) {
          mp = 'xl/media/image' + this.freeNum(/^xl\/media\/image(\d+)\.\w+$/) + '.' + ext;
          this.zip.file(mp, p.bytes);
          media.set(sha, mp);
        }
        const id = 'rId' + ++rn;
        dr = dr.replace(
          '</Relationships>',
          `<Relationship Id="${id}" Type="${REL_IMAGE}" Target="../media/${mp.split('/').pop()}"/></Relationships>`,
        );
        if (!ct.includes(`Extension="${ext}"`) && !types.some((t) => t.includes(`Extension="${ext}"`)))
          types.push(`<Default Extension="${ext}" ContentType="image/${ext}"/>`);
        return anchorXml(p, id, ++idn);
      });
      dx = dx.replace(/<\/(?:\w+:)?wsDr>\s*$/, anchors.join('') + '$&');
      this.zip.file(dpath, dx);
      this.zip.file(drP, dr);
    }
    if (types.length) ct = ct.replace('</Types>', types.join('') + '</Types>');
    this.zip.file('[Content_Types].xml', ct);
    this.pics = [];
  }
}
