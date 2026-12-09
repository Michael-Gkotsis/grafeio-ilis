// A designed header (docHead.ts) on a sheet: the three boxes become three groups of columns (the page width, cut at the
//   column edge nearest to 1/3 and 2/3 of the width in px), each text line one sheet row merged across the columns of
//   its box, each picture in its place (above the text or next to it).
//
// Purpose: `zonesOf` (the column groups) and `layoutHead` (rows, row heights, text cells and pictures).
// Does NOT: write cells or pictures (main/headWrite.ts with ExcelJS / xlsx.ts do).
// Owner layer: core/forms (pure); imports core/model, core/lib.
// Why: one pure calculation for every writer, so Excel, the print and the tests agree. Units: px at 96 dpi, row
//   heights in points.
// Covering test: test/doc-head-excel.test.ts, test/head-gaps.test.ts.
import { upper } from '../lib/text';
import type { DocHead, HeadAl, HeadItem } from '../model/docHead';

/** 1 cm = 37.795 px. */
export const CM_PX = 96 / 2.54;
export const ptPx = (pt: number) => (pt * 96) / 72;
/** The size of a picture in px (only the ratio counts). */
export interface ImgInfo {
  w: number;
  h: number;
}
export interface LayoutIn {
  head: DocHead;
  colPx: number[];
  hdrSz: number;
  img: (id: string) => ImgInfo | null;
  textPx?: (t: string, sz: number, b: boolean) => number;
  dateText?: string;
  /** true: every part gets at least the width of its longest line when the columns allow it (`zonesOf` `need`) */
  fit?: boolean;
}
/**
 * One text cell. `over`: it does not fit in the box; written in one cell (c1 = c2) without wrap, it runs on into the
 * empty cells next to it.
 */
export interface TextAt {
  r: number;
  c1: number;
  c2: number;
  zone: number;
  date: boolean;
  item: Extract<HeadItem, { k: 'text' }> | null;
  al: HeadAl;
  over?: boolean;
}
/** One picture. `r`: row inside the header (from 0); `col` from 1; `dx`: px inside column `col`. */
export interface PicAt {
  id: string;
  gray: boolean;
  zone: number;
  r: number;
  col: number;
  dx: number;
  w: number;
  h: number;
}
export interface HeadLayout {
  rows: number;
  rowPt: number[];
  cells: TextAt[];
  pics: PicAt[];
  zones: [number, number][];
}

/**
 * The edges of the three column groups: [c1, c2] per box (from 1). Fewer than 3 columns: all in the first box, the
 * others empty (c1 > c2). An empty box lends its width to the boxes next to it.
 */
export function zonesOf(colPx: number[], used: boolean[] = [true, true, true], need?: number[]): [number, number][] {
  const n = colPx.length;
  if (n < 3)
    return [
      [1, n],
      [n + 1, n],
      [n + 1, n],
    ];
  const total = colPx.reduce((a, b) => a + b, 0) || n;
  // the column edge near the fraction f of the width: the first column of the next group (1…n+1)
  const cut = (f: number) => {
    let acc = 0;
    let best = 1;
    let bd = Number.POSITIVE_INFINITY;
    for (let i = 0; i <= n; i++) {
      const d = Math.abs(acc - total * f);
      if (d < bd) {
        bd = d;
        best = i + 1;
      }
      if (i < n) acc += colPx[i];
    }
    return best;
  };
  // empty Μέση -> the edge at the middle of the page; empty Αριστερά or Δεξιά -> the Μέση reaches the side
  let f1 = 1 / 3;
  let f2 = 2 / 3;
  const [ul, um, ur] = used;
  if (!um) f1 = f2 = 1 / 2;
  if (!ul) {
    f1 = 0;
    if (!um) f2 = 0;
  }
  if (!ur) {
    f2 = 1;
    if (!um) f1 = 1;
  }
  let s1 = cut(f1); // first column of the Μέση
  let s2 = cut(f2); // first column of the Δεξιά
  // every box with something in it gets at least one column
  if (ul && s1 < 2) s1 = 2;
  if (ur && s2 > n) s2 = n;
  if (um && s2 <= s1) {
    if (ur) {
      s2 = Math.min(n, s1 + 1);
      if (s2 <= s1) s1 = s2 - 1;
    } else s2 = n + 1;
  }
  if (!um && ul && ur && s2 <= s1) s2 = s1;
  if (s1 > s2) s1 = s2;
  if (need) [s1, s2] = widenCuts(colPx, used, need, s1, s2);
  return [
    [1, s1 - 1],
    [s1, s2 - 1],
    [s2, n],
  ];
}

/**
 * Moves the two cuts along the column edges until every box with something in it is at least `need[z]` px wide, taking the
 * columns from a neighbour that stays wide enough (and keeps one column). A box that cannot get its width stays as it is
 * (its text then wraps or runs on, as before).
 */
function widenCuts(colPx: number[], used: boolean[], need: number[], s1: number, s2: number): [number, number] {
  const n = colPx.length;
  const wid = (a: number, b: number) => colPx.slice(a - 1, Math.max(a - 1, b)).reduce((x, y) => x + y, 0);
  const want = (z: number) => (used[z] ? need[z] || 0 : 0);
  const room = (z: number, c: [number, number]) => wid(c[0], c[1]) >= want(z) && (c[1] >= c[0] || !used[z]);
  const boxes = (c: [number, number]): [number, number][] => [
    [1, c[0] - 1],
    [c[0], c[1] - 1],
    [c[1], n],
  ];
  let cut: [number, number] = [s1, s2];
  for (let i = 0; i < 2 * n; i++) {
    const [a, b] = cut;
    const [l, m, r] = boxes(cut).map((x, z) => room(z, x));
    // a short box takes one column from a neighbour that stays wide enough with one column left; first the middle
    const tries: [number, number][] = !m
      ? [
          [a, b + 1],
          [a - 1, b],
        ]
      : !l
        ? [[a + 1, b]]
        : !r
          ? [[a, b - 1]]
          : [];
    const next = tries.find(([x, y]) => {
      if (x < 2 || y > n || y < x) return false;
      const t = boxes([x, y]);
      return [0, 1, 2].every((z) => room(z, t[z]) || z === (!m ? 1 : !l ? 0 : 2) || !room(z, boxes(cut)[z]));
    });
    if (!next) break;
    cut = next;
  }
  return cut;
}
const baseRowPt = (sz: number) => Math.max(12.75, Math.round(sz * 1.3 * 4) / 4);

/** Column geometry in px from the left edge of the sheet. */
function geometry(colPx: number[]) {
  const left = (c: number) => colPx.slice(0, Math.max(0, c - 1)).reduce((a, b) => a + b, 0);
  const width = (c1: number, c2: number) => left(c2 + 1) - left(c1);
  const colAt = (x: number): [number, number] => {
    let c = 1;
    let acc = 0;
    while (c < colPx.length && acc + colPx[c - 1] <= x) {
      acc += colPx[c - 1];
      c++;
    }
    return [c, Math.max(0, x - acc)];
  };
  return { left, width, colAt };
}
type Geo = ReturnType<typeof geometry>;
type Ctx = {
  inp: LayoutIn;
  geo: Geo;
  tw: (t: string, sz: number, b: boolean) => number;
  basePx: number;
  cells: TextAt[];
  pics: PicAt[];
  needAt: (r: number, pt: number) => void;
};

/** One box; returns the rows it takes. */
function layZone(x: Ctx, zone: number, c1: number, c2: number): number {
  const { inp, geo, tw, basePx, cells, pics, needAt } = x;
  const { left, width, colAt } = geo;
  const items = inp.head.z[zone] || [];
  const zw = width(c1, c2);
  // pictures: height in cm, width from the ratio, not wider than the box
  const pic = (it: Extract<HeadItem, { k: 'img' }>) => {
    const nat = it.id ? inp.img(it.id) : null;
    if (!nat || !(nat.w > 0 && nat.h > 0)) return null;
    let h = it.h * CM_PX;
    let w = (h * nat.w) / nat.h;
    if (w > zw) {
      w = zw;
      h = (w * nat.h) / nat.w;
    }
    return { w, h };
  };
  // how much the text narrows for pictures «next to» it
  const side = items.flatMap((it) => {
    const p = it.k === 'img' && it.side ? pic(it) : null;
    return p && it.k === 'img' ? [{ r: it.al === 'r', w: p.w + 4 }] : [];
  });
  const padL = Math.max(0, ...side.filter((s) => !s.r).map((s) => s.w));
  const padR = Math.max(0, ...side.filter((s) => s.r).map((s) => s.w));
  let t1 = c1;
  let t2 = c2;
  if (padL) while (t1 < c2 && left(t1) - left(c1) < padL) t1++;
  if (padR) while (t2 > t1 && left(c2 + 1) - left(t2 + 1) < padR) t2--;
  let cur = 0;
  let zoneRows = 0;
  for (const it of items) {
    if (it.k === 'gap') {
      cur++;
      continue;
    }
    if (it.k === 'img') {
      const p = pic(it);
      if (!p) continue; // no picture or no file: not written
      const px = left(c1) + (it.al === 'r' ? zw - p.w : it.al === 'c' && !it.side ? (zw - p.w) / 2 : 0);
      const [col, dx] = colAt(px);
      pics.push({ id: it.id, gray: !!it.gray, zone, r: cur, col, dx, w: p.w, h: p.h });
      const n = Math.max(1, Math.ceil(p.h / basePx));
      zoneRows = Math.max(zoneRows, cur + n);
      if (!it.side) cur += n;
      continue;
    }
    const date = it.k === 'date';
    const t = date ? null : (it as Extract<HeadItem, { k: 'text' }>);
    const al: HeadAl = t?.al || 'c';
    const sz = t?.sz ?? inp.hdrSz;
    const txt = upper(date ? inp.dateText || '' : t!.t);
    const fits = tw(txt, sz, !!t?.b) + 8 <= width(t1, t2);
    if (fits || !txt) cells.push({ r: cur, c1: t1, c2: t2, zone, date, item: t, al });
    else {
      // does not fit: one cell, no wrap, at the side of the box (left box: left, right box: right, middle: centre)
      const mid = colAt((left(t1) + left(t2 + 1)) / 2)[0];
      const c = zone === 0 ? t1 : zone === 2 ? t2 : Math.min(t2, Math.max(t1, mid));
      const oal: HeadAl = zone === 0 ? 'l' : zone === 2 ? 'r' : 'c';
      cells.push({ r: cur, c1: c, c2: c, zone, date, item: t, al: oal, over: true });
    }
    needAt(cur, baseRowPt(sz));
    cur++;
  }
  return Math.max(cur, zoneRows);
}

/** The px each box needs for its longest text line (with the room `layZone` asks for), for `zonesOf`. */
function needOf(inp: LayoutIn, tw: (t: string, sz: number, b: boolean) => number): number[] {
  return [0, 1, 2].map((z) =>
    Math.max(
      0,
      ...(inp.head.z[z] || []).map((it) => {
        if (it.k === 'date') return tw(upper(inp.dateText || ''), inp.hdrSz, false) + 8;
        return it.k === 'text' && it.t ? tw(upper(it.t), it.sz ?? inp.hdrSz, !!it.b) + 8 : 0;
      }),
    ),
  );
}

/** Where every row, text and picture of the header goes. */
export function layoutHead(inp: LayoutIn): HeadLayout {
  const { head, colPx, hdrSz } = inp;
  const used = [0, 1, 2].map((z) =>
    (head.z[z] || []).some((it) => (it.k === 'text' ? !!it.t : it.k === 'img' ? !!inp.img(it.id) : it.k === 'date')),
  );
  const tw = inp.textPx || ((s: string, sz: number, b: boolean) => s.length * sz * (96 / 72) * (b ? 0.68 : 0.6));
  const zones = zonesOf(colPx, used, inp.fit ? needOf(inp, tw) : undefined);
  const base = baseRowPt(hdrSz);
  const need: number[] = [];
  const ctx: Ctx = {
    inp,
    geo: geometry(colPx),
    tw,
    basePx: ptPx(base),
    cells: [],
    pics: [],
    needAt: (r, pt) => {
      need[r] = Math.max(need[r] || base, pt);
    },
  };
  const rows = zones.reduce((acc, [c1, c2], zone) => (c1 > c2 ? acc : Math.max(acc, layZone(ctx, zone, c1, c2))), 0);
  const rowPt = Array.from({ length: rows }, (_, r) => need[r] || base);
  return { rows, rowPt, cells: ctx.cells, pics: ctx.pics, zones };
}
