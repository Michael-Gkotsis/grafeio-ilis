// A designed header (docHead.ts) as HTML for the «Ημερήσια Διαταγή» page: three flex boxes with the same widths as in
//   Word, for the preview on screen and the print without Word.
//
// Purpose: `hdHeadHtml` and its input `HdHeadView`.
// Does NOT: build the rest of the page (hd.ts `hdPageHtml` does) or read picture files (the caller gives data URLs).
// Owner layer: core/forms (pure).
// Why: the preview and the print show the same header as the .docx.
//   @decision Michael 13/11: document headers with pictures.
// Covering test: test/doc-head-docx.test.ts.
import { upperOrd } from '../lib/text';
import type { DocHead, HeadItem } from '../model/docHead';
import { zonesOf } from './headLayout';

/** The header to show: `date` is the place/date text; `img` gives the data URL of a picture (or null). */
export interface HdHeadView {
  head: DocHead;
  date: string;
  img: (id: string, gray: boolean) => string | null;
}
type ImgItem = Extract<HeadItem, { k: 'img' }>;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const AL = { l: 'left', c: 'center', r: 'right' } as const;
// 1 cm = 28.346 pt; the page text is 12 pt, so the picture height scales with the letter size `fs`
const imgHtml = (v: HdHeadView, it: ImgItem, side: boolean, fs: number) => {
  const u = it.id ? v.img(it.id, !!it.gray) : null;
  if (!u) return '';
  const pos = side
    ? ''
    : 'display:block;margin:0 ' + (it.al === 'r' ? '0 0 auto' : it.al === 'l' ? 'auto 0 0' : 'auto');
  return `<img src="${esc(u)}" alt="" style="height:${((it.h * 28.346 * fs) / 12).toFixed(1)}px;max-width:100%;${pos}">`;
};
const textHtml = (v: HdHeadView, it: HeadItem) => {
  if (it.k === 'gap') return '<p style="margin:0;min-height:1.2em"></p>';
  if (it.k === 'date') return `<p style="margin:0;font-weight:700;text-align:center">${esc(upperOrd(v.date))}</p>`;
  if (it.k !== 'text') return '';
  const style = `text-align:${AL[it.al || 'c']};font-size:${((it.sz ?? 12) / 12).toFixed(3)}em;${it.b ? 'font-weight:700;' : ''}${it.i ? 'font-style:italic;' : ''}${it.u ? 'text-decoration:underline;' : ''}`;
  return `<p style="margin:0;min-height:1.2em;${style}">${esc(upperOrd(it.t))}</p>`;
};
const boxHtml = (v: HdHeadView, items: HeadItem[], w: number, fs: number) => {
  const side = items.filter((x): x is ImgItem => x.k === 'img' && !!x.side && !!x.id);
  const body = items
    .map((it) => (it.k === 'img' ? (it.side ? '' : imgHtml(v, it, false, fs)) : textHtml(v, it)))
    .join('');
  const inner = side.length
    ? `<div style="display:flex;align-items:center;gap:.4em;${side[0].al === 'r' ? 'flex-direction:row-reverse' : ''}"><div>${side.map((i) => imgHtml(v, i, true, fs)).join('')}</div><div style="flex:1">${body}</div></div>`
    : body;
  return `<div style="flex:${w} 1 0;min-width:0">${inner}</div>`;
};

/** The header as HTML; `fs` is the letter size of the page in px. An empty box takes no place. */
export function hdHeadHtml(v: HdHeadView, fs: number): string {
  const z = v.head.z;
  const used = [0, 1, 2].map((i) =>
    (z[i] || []).some((it) => (it.k === 'text' ? !!it.t : it.k === 'img' ? !!it.id : it.k === 'date')),
  );
  // 60 equal columns: the same cut at 1/3 and 2/3 as on a sheet
  const zs = zonesOf(
    Array.from({ length: 60 }, () => 10),
    used,
  );
  const boxes = [0, 1, 2].map((i) => {
    const n = zs[i][1] - zs[i][0] + 1;
    return n > 0 && (z[i] || []).length ? boxHtml(v, z[i] || [], n, fs) : '';
  });
  return `<div class="hdh" style="display:flex;gap:.3em;margin-bottom:.4em">${boxes.join('')}</div>`;
}
