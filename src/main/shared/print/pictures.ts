// The pictures of a sheet on the printed page (xl/drawings): an absolute layer inside the page area.
//
// Purpose: `picsHtml` (the pictures of one page, clipped to the area printed there).
// Does NOT: read the pictures from the file (Book.pictures does) or place the cells (draw.ts does).
// Owner layer: main (architecture), `shared/print`. Pure string and number work.
// Why: the print and its preview show the pictures of a template and of a designed header.
//   @decision Michael 13/11: document headers with pictures.
// Covering test: test/print-pictures.test.ts.
import { EMU_PX } from '../excel/xlsx';
import type { Geo, Pic } from './types';

/**
 * The pictures that print. When the rows are sorted (`g.fix`) only those anchored above the first data row of the
 * tables stay (logos, headers): those inside the data would stay at the wrong row, so they do not print.
 */
const printable = (g: Geo): Pic[] => {
  const firstData = g.fix && g.tables.length ? Math.min(...g.tables.map((t) => t.rows[0] ?? Infinity)) : Infinity;
  return g.pics.filter((p) => (p.from?.r ?? 0) < firstData);
};
/** An absolute place (EMU from A1) → the cell and the offset in px, with the sheet's columns or rows (hidden = 0). */
const cellAt = (emu: number, size: (n: number) => number): [number, number] => {
  let n = 1;
  let left = emu / EMU_PX;
  while (n < 20000) {
    const s = size(n);
    if (left < s) break;
    left -= s;
    n++;
  }
  return [n, Math.max(0, left)];
};

/**
 * The pictures of one page: absolute inside `.ar` (they scale with the page), clipped to the area printed there. The
 * place comes from the drawn geometry (column widths, row heights of the page) plus the offset in EMU; the size from
 * the ext (1 px = 9525 EMU). A picture prints on the page of the cell it is anchored to (not on repeated title rows,
 * not on hidden rows or columns).
 * @param rows the rows drawn on the page (with the repeated titles); `rp`, `cp`: the page's own rows and columns
 */
export function picsHtml(
  g: Geo,
  rows: number[],
  rp: number[],
  cp: number[],
  colW: (c: number) => number,
  rowH: (r: number) => number,
  tw: number,
  th: number,
): string {
  const pics = printable(g);
  if (!pics.length) return '';
  const X = (c: number, off: number) => cp.reduce((x, k) => (k < c ? x + colW(k) : x), 0) + (cp.includes(c) ? off : 0);
  const Y = (r: number, off: number) =>
    rows.reduce((y, k) => (k < r ? y + rowH(k) : y), 0) + (rows.includes(r) ? off : 0);
  const out = pics.map((p) => {
    let from = p.from;
    let ox = 0;
    let oy = 0;
    if (p.kind === 'abs') {
      const [c, cx] = cellAt(p.x!, g.colW);
      const [r, ry] = cellAt(p.y!, g.rowH);
      from = { c, r, co: 0, ro: 0 };
      ox = cx;
      oy = ry;
    } else {
      ox = from!.co / EMU_PX;
      oy = from!.ro / EMU_PX;
    }
    if (!from || !cp.includes(from.c) || !rp.includes(from.r)) return '';
    const x = X(from.c, ox);
    const y = Y(from.r, oy);
    const w = p.kind === 'two' ? X(p.to!.c, p.to!.co / EMU_PX) - x : p.cx / EMU_PX;
    const h = p.kind === 'two' ? Y(p.to!.r, p.to!.ro / EMU_PX) - y : p.cy / EMU_PX;
    if (!(w > 0.5 && h > 0.5)) return '';
    return `<img src="${p.uri}" alt="" draggable="false" style="position:absolute;left:${x.toFixed(2)}px;top:${y.toFixed(2)}px;width:${w.toFixed(2)}px;height:${h.toFixed(2)}px;max-width:none">`;
  });
  const html = out.join('');
  return html
    ? `<div style="position:absolute;left:0;top:0;width:${tw.toFixed(2)}px;height:${th.toFixed(2)}px;overflow:hidden;pointer-events:none">${html}</div>`
    : '';
}
