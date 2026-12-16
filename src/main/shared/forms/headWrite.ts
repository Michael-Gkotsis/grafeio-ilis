// Writes a designed header (core/forms/docHead.ts, headLayout.ts) on a sheet: clears the cells of today's header and of
//   the place/date, makes room (rows at the top) when needed, writes the text lines merged across their box and puts
//   the pictures (Workbook.addPicture). All texts in CAPITALS, like everything the app writes into Excel.
//
// Purpose: `applyHead` (the header on a sheet), `placeImages` (the own pictures of an Έντυπο), `headBlocks` (the
//   «head» and «date» parts for «Θέσεις στο χαρτί»), `colPxOf`.
// Does NOT: decide where things go (headLayout.ts does) or pick the header (core/forms/docHead.ts `headFor`).
// Owner layer: main (architecture), `shared/forms`. Imports core, shared/excel/xlsx, shared/images, main/layout.
// Why: every Excel writer (forms, own books, Έντυπα) writes the header the same way.
//   @decision Michael 13/11: document headers with pictures.
// Covering test: test/doc-head-excel.test.ts, test/doc-head-templates.test.ts, test/head-gaps.test.ts,
//   test/report-head-images.test.ts.
import type { AppState } from '../../../core/model/state';
import { hkDate, type ISODate } from '../../../core/lib/dates';
import { headFor } from '../../../core/forms/docHead';
import { headWords } from '../../../core/forms/textWords';
import type { SigForm } from '../../../core/model/documents';
import { upper } from '../../../core/lib/text';
import { formPart, xlLook } from '../../../core/model/xlLook';
import type { DocHead } from '../../../core/model/docHead';
import { CM_PX, layoutHead, type HeadLayout } from '../../../core/forms/headLayout';
import type { RepImage } from '../../../core/model/reportTypes';
import type { Block } from '../../../core/forms/layout';
import { EMU_PX, colName, shiftPane, splitRef, unesc, type PicIn, type Sheet, type Workbook } from '../excel/xlsx';
import { loadHeadImage } from '../images';
import { blockOf } from '../../layout';
import { textPx } from '../../textfit';
import type { SheetPart } from './types';

/** The width of a column in px from its Excel width (characters), as Excel draws it at 96 dpi. */
export const colPxOf = (w: number) => Math.trunc(((256 * w + Math.trunc(128 / 7)) / 256) * 7);
/** Where the header goes on a sheet. */
export interface HeadAt {
  /** how many columns (from A) the printed page has */
  cols: number;
  /** the cells of today's header (cleared); empty = the header goes at the top */
  old: string[];
  /** the cells of the place/date: those next to the header take part in its room, those far away (e.g. under the
   * table) are only cleared */
  dates?: string[];
  /** the place and date of the document, as written today */
  dateText: string;
  /** the style of today's date cell (else of the header) */
  dateStyle?: number | null;
  /** `old` empty: the header goes below this row (else at the top) */
  at?: number;
  /** true: each part of the header gets the width of its text when the columns allow it (Ημερήσια Διαταγή, P-060) */
  fit?: boolean;
  /** the day of the paper: the value words of the header texts (`{date}`…) are filled for it; missing = left as typed */
  day?: ISODate;
}
/** What `applyHead` did. */
export interface HeadDone {
  /** `by` rows went in below row `after` (0 = none) */
  after: number;
  by: number;
  /** the header takes rows top…top+rows-1 */
  top: number;
  rows: number;
  /** its cells (for «Θέσεις στο χαρτί») */
  head: string[];
  date: string[];
  /** where a row that was below `after` went */
  shift: (r: number) => number;
  layout: HeadLayout;
}
const ok = (r: string) => /^[A-Z]+\d+$/.test(r);
const H = { l: 'left', c: 'center', r: 'right' } as const;
const clearCell = (ws: Sheet, r: string) => {
  const m = ws.mergeAt(r);
  if (m) ws.removeMerge(m);
  ws.set(r, null);
};
// The =ROW()-k numbering below the new header (ROW() does not follow the rows that went in)
const shiftRowNumbers = (ws: Sheet, after: number, by: number) => {
  for (const x of [...ws.cells()].filter((y) => y.r > after + by)) {
    const ref = colName(x.c) + x.r;
    const f = /^ROW\(\)\s*-\s*(\d+)$/.exec(unesc(ws.formula(ref) || ''));
    if (f) ws.setFormula(ref, 'ROW()-' + (+f[1] + by));
  }
};

/** Writes the designed header `head` on sheet `ws` (see `HeadAt`). */
export async function applyHead(wb: Workbook, ws: Sheet, s: AppState, head0: DocHead, o: HeadAt): Promise<HeadDone> {
  const head = o.day ? headWords(head0, o.day, s) : head0;
  const L = xlLook(s.settings);
  const hdrSz = (formPart(L, 'hdr') || {}).sz ?? L.sz;
  const colPx = Array.from({ length: Math.max(1, o.cols) }, (_, i) => colPxOf(ws.colWidth(i + 1)));
  const lay = layoutHead({
    head,
    colPx,
    hdrSz,
    dateText: o.dateText,
    fit: o.fit,
    textPx: (x, sz, b) => textPx(x, { name: L.font, sz, b }),
    img: (id) => {
      const x = loadHeadImage(id, false);
      return x ? { w: x.w, h: x.h } : null;
    },
  });
  // today's header leaves (and its merges)
  const heads = o.old.filter(ok);
  const hRows = heads.map((r) => splitRef(r).r);
  const dts = (o.dates || []).filter(ok);
  const near = (r: string) => {
    const n = splitRef(r).r;
    return hRows.length ? hRows.some((x) => Math.abs(x - n) <= 3) : n <= 8;
  };
  const olds = [...heads, ...dts.filter(near)];
  const far = dts.filter((r) => !near(r));
  const dateStyle =
    o.dateStyle ?? (olds.length ? ws.style(olds[olds.length - 1]) : far.length ? ws.style(far[0]) : null);
  for (const r of far) clearCell(ws, r);
  const rowsOld = olds.map((r) => splitRef(r).r);
  for (const r of olds) clearCell(ws, r);
  const top = rowsOld.length ? Math.min(...rowsOld) : (o.at ?? 0) + 1;
  const bottom = rowsOld.length ? Math.max(...rowsOld) : 0;
  const avail = rowsOld.length ? bottom - top + 1 : 0;
  const by = Math.max(0, lay.rows - avail);
  const after = rowsOld.length ? bottom : (o.at ?? 0);
  if (by) {
    ws.insertRows(after, by, 0, wb);
    shiftPane(ws, after, by);
    if (!after) wb.printFromRow(ws.name, 1);
    shiftRowNumbers(ws, after, by);
  }
  const done: HeadDone = {
    after,
    by,
    top,
    rows: lay.rows,
    head: [],
    date: [],
    shift: (r) => (r > after ? r + by : r),
    layout: lay,
  };
  for (const [i, pt] of lay.rowPt.entries()) ws.setRowHeight(top + i, pt);
  await writeCells(wb, ws, lay, { top, hdrSz, font: L.font, dateText: o.dateText, dateStyle }, done);
  const dateZones = new Set(lay.cells.filter((c) => c.date).map((c) => c.zone));
  for (const p of lay.pics) {
    const img = loadHeadImage(p.id, p.gray);
    if (!img) continue;
    // the picture belongs to the part its box sits in: with the date (a box with «τόπος και ημερομηνία») or the header
    wb.addPicture(ws, {
      bytes: img.bytes,
      ext: img.ext,
      col0: p.col - 1,
      colOff: Math.round(p.dx * EMU_PX),
      row0: top + p.r - 1,
      rowOff: 0,
      w: p.w,
      h: p.h,
      tag: dateZones.has(p.zone) ? 'date' : 'head',
    });
  }
  return done;
}
type CellCtx = { top: number; hdrSz: number; font: string; dateText: string; dateStyle: number | null };
/** The text cells of the header (merged across their box unless the text runs over). */
async function writeCells(wb: Workbook, ws: Sheet, lay: HeadLayout, x: CellCtx, done: HeadDone) {
  const look = (it: { sz?: number; b?: boolean; u?: boolean; i?: boolean } | null) => ({
    font: x.font,
    sz: it?.sz ?? x.hdrSz,
    b: !!it?.b,
    i: !!it?.i,
    u: !!it?.u,
    v: 'center' as const,
  });
  for (const c of lay.cells) {
    const ref = colName(c.c1) + (x.top + c.r);
    // ordered await: styles are added to the book one after the other
    if (c.date) {
      ws.set(ref, upper(x.dateText) || null);
      const base = x.dateStyle ?? (await wb.style(look({ b: true })));
      ws.setStyle(ref, await wb.like(base, { h: H[c.al] }));
    } else {
      ws.set(ref, upper(c.item?.t || '') || null);
      ws.setStyle(ref, await wb.style({ ...look(c.item), h: H[c.al] }));
    }
    if (!c.over && c.c2 > c.c1) ws.addMerge(ref + ':' + colName(c.c2) + (x.top + c.r));
    (c.date ? done.date : done.head).push(ref);
  }
}

/** The cells a picture of `w`×`h` px covers from (row, col): the last row and column. */
const coverOf = (ws: Sheet, row: number, col: number, w: number, h: number) => {
  // row heights are in points: 96 / 72 px per point
  let r2 = row;
  let acc = (ws.rowHeight(row) * 96) / 72;
  while (acc < h - 0.5 && r2 < row + 400) {
    r2++;
    acc += (ws.rowHeight(r2) * 96) / 72;
  }
  let c2 = col;
  let aw = colPxOf(ws.colWidth(col));
  while (aw < w - 0.5 && c2 < col + 60) {
    c2++;
    aw += colPxOf(ws.colWidth(c2));
  }
  return { r2, c2 };
};

/**
 * The own pictures of an Έντυπο on the paper (Report.images): written last, after the header, the signatures and the
 * moves, so their places are final. `end`: the last row of the table (for pictures with rel 'foot').
 * @returns the box of every picture (img0, img1…) for «Θέσεις στο χαρτί»; a picture without id or file is skipped
 *   (the index stays: the boxes follow the order of Report.images)
 */
export function placeImages(wb: Workbook, ws: Sheet, imgs: RepImage[] | undefined, end: number): Block[] {
  return (imgs || []).flatMap((im, i) => {
    const x = im.id ? loadHeadImage(im.id, !!im.gray) : null;
    if (!x) return [];
    const row = Math.max(1, im.at.rel === 'foot' ? end + im.at.r : im.at.r);
    const col = Math.max(1, im.at.c);
    const h = im.h * CM_PX;
    const w = (h * x.w) / x.h;
    wb.addPicture(ws, { bytes: x.bytes, ext: x.ext, col0: col - 1, colOff: 0, row0: row - 1, rowOff: 0, w, h });
    // the cells it covers (for the box)
    const { r2, c2 } = coverOf(ws, row, col, w, h);
    return [{ id: 'img' + i, r1: row, c1: col, r2, c2 }];
  });
}

/**
 * The «head» and «date» parts for «Θέσεις στο χαρτί»: their cells and their pictures. A picture goes into the box (so
 * you see it move with it), unless the box would then cover the other one; the pictures follow the move anyway
 * (main/layout.ts, Workbook.movePics).
 */
export function headBlocks(wb: Workbook, ws: Sheet, dh: HeadDone): (Block | null)[] {
  const rect = (ps: PicIn[]): Block | null =>
    ps.reduce<Block | null>((b, p) => {
      const r1 = p.row0 + 1;
      const c1 = p.col0 + 1;
      const { r2, c2 } = coverOf(ws, r1, c1, p.w, p.h);
      return b
        ? { id: b.id, r1: Math.min(b.r1, r1), c1: Math.min(b.c1, c1), r2: Math.max(b.r2, r2), c2: Math.max(b.c2, c2) }
        : { id: '', r1, c1, r2, c2 };
    }, null);
  const hit = (a: Block, b: Block) => a.r1 <= b.r2 && b.r1 <= a.r2 && a.c1 <= b.c2 && b.c1 <= a.c2;
  const h = blockOf(ws, 'head', dh.head);
  const d = blockOf(ws, 'date', dh.date);
  const hp = rect(wb.picsOf(ws, 'head'));
  const dp = rect(wb.picsOf(ws, 'date'));
  const join = (id: string, t: Block | null, p: Block | null, other: Block | null): Block | null => {
    if (!p) return t;
    if (!t) return { ...p, id };
    const u: Block = {
      id,
      r1: Math.min(t.r1, p.r1),
      c1: Math.min(t.c1, p.c1),
      r2: Math.max(t.r2, p.r2),
      c2: Math.max(t.c2, p.c2),
    };
    return other && hit(u, other) && !hit(t, other) ? t : u;
  };
  return [join('head', h, hp, d), join('date', d, dp, h)];
}

/**
 * The designed header on a form filled from a template: it replaces the cells of today's header (`head`) and of the
 * place/date (`dates`) and takes the room it needs with new rows above the content (formulas, print areas and numbers
 * move down with them). Columns: those that print (the print area, else those with cells).
 * @returns null for the current code («Όπως σήμερα», an unknown header)
 */
export async function designHead(
  wb: Workbook,
  ws: Sheet,
  s: AppState,
  form: SigForm,
  headId: string | null | undefined,
  head: string[],
  dates: string[],
  d: ISODate,
  insertAfter?: number,
): Promise<HeadDone | null> {
  const hd = headFor(s.settings, form, headId);
  if (!hd) return null;
  const cols = Math.max(1, Math.min(wb.printLastCol(ws.name), ws.lastCol()));
  const at = dates.find((r) => ws.get(r) != null && String(ws.get(r)).trim() !== '');
  const dateText = at ? String(ws.get(at)) : (s.settings.place ? s.settings.place + ', ' : '') + hkDate(d);
  return applyHead(wb, ws, s, hd, { cols, old: head, dates, dateText, at: insertAfter, day: d });
}
/** The header rows of a sheet with two lists: only those of the first (near its top). */
export const topHead = (refs: string[]) => {
  const rs = refs.map((r) => splitRef(r).r);
  const m = Math.min(...rs);
  return refs.filter((_, i) => rs[i] - m <= 4);
};
/**
 * A sheet to sign with the designed header of `form` when there is one (`dh`), else with today's parts `plain()`.
 * A designed header keeps its own letters and places: no restyle and no header/date swap (`designed`).
 */
export async function headPart(
  wb: Workbook,
  ws: Sheet,
  s: AppState,
  form: SigForm,
  headId: string | null | undefined,
  o: { key: string; head: string[]; dates: string[]; d: ISODate; sigs?: SheetPart['sigs'] },
  plain: () => (Block | null)[],
): Promise<{ part: SheetPart; dh: HeadDone | null }> {
  const dh = await designHead(wb, ws, s, form, headId, o.head, o.dates, o.d);
  const part: SheetPart = { ws, key: o.key, designed: !!dh, more: dh ? headBlocks(wb, ws, dh) : plain() };
  return { part: o.sigs ? { ...part, sigs: o.sigs } : part, dh };
}
