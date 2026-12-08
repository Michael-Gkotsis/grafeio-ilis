// The picture of the sheet on the screen «Χάρτης…»: the pages as they print, with cells the user picks.
//
// Purpose: `SheetPic` draws the HTML of the print layout in a shadow root, colours the cells of the draft, shows a value in
//   place of the text of a cell, and reports the cells the user picks (click, Ctrl/Shift+click, drag over a box).
// Does NOT: know what a cell holds (the caller gives `marks` and `values`), read a file or keep the selection.
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#585). The picture is the print layout, so the user sees the form as on paper; every `td` carries
//   its cell in `data-a`. The colours are fixed, not theme tokens: the paper is light in both themes (as in pageCss.ts).
// Covering test: test/cell-map-screen.test.ts (render and the click flow in jsdom).
import { useEffect, useRef, useState } from 'react';
import { boxRefs } from '../../../../core/excel-in/cellMapEdit';
import type { FormPv } from '../../../../shared/ipc/layout';
import { PAGE_CSS } from '../../../shared/lib/pageCss';
import { Button } from '../../../shared/ui';
import type { Mark, Zoom } from '../model/draft';

/** The colours on the paper: green = in the map, yellow = proposal, red = needs an answer, blue = answered heading (ΗΚΑΙ), orange = old text of the form with no answer. */
export const TINT: Record<Mark, string> = {
  ok: 'rgba(46,160,67,.26)',
  prop: 'rgba(240,180,0,.38)',
  bad: 'rgba(255,64,110,.34)',
  head: 'rgba(56,132,255,.28)',
  old: 'rgba(237,108,2,.42)',
};

const PIC_CSS =
  '.pick td[data-a]{cursor:cell}td[data-v]>.x{display:none}' +
  'td[data-v]::after{content:attr(data-v);display:block;font-size:.86em;line-height:1.15;text-align:center;' +
  'overflow:hidden;white-space:nowrap;text-overflow:ellipsis}';

const cellsCss = (refs: string[]) => refs.map((ref) => 'td[data-a="' + ref + '"]').join(',');
const tintCss = (refs: string[], colour: string) =>
  refs.length ? cellsCss(refs) + '{background-image:linear-gradient(' + colour + ',' + colour + ')}' : '';

/** Props of `SheetPic`. */
export interface SheetPicProps {
  /** The picture: the first sheet of `pv` is drawn. */
  pv: FormPv;
  /** Cell to its colour. */
  marks: Record<string, Mark>;
  /** Cell to what it shows in place of its text. */
  values: Record<string, string>;
  /** The selected cells. */
  sel: string[];
  /** The user picked `refs`; `add` = they join the selection (Ctrl or Shift). Without it the picture is read only. */
  onSel?: (refs: string[], add: boolean) => void;
  zoom: Zoom;
}

/** Draws the page `pg` (from 1) in the shadow root of the host it returns, and keeps colours, values and size right. */
function useSheetPic({ pv, marks, values, sel, onSel, zoom }: SheetPicProps, pg: number) {
  const host = useRef<HTMLDivElement>(null);
  const root = useRef<ShadowRoot | null>(null);
  const drag = useRef<{ from: string; add: boolean } | null>(null);
  // the listeners are set once per page: they read the newest callback from here
  const onSelRef = useRef(onSel);
  onSelRef.current = onSel;
  const html = pv.sheets[0]?.html || '';
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!root.current) root.current = el.attachShadow({ mode: 'open' });
    const r = root.current;
    r.innerHTML =
      '<style>' + PAGE_CSS + pv.css + PIC_CSS + '</style><style id="tint"></style><div class="wrap">' + html + '</div>';
    const all = [...r.querySelectorAll<HTMLElement>('.pg')];
    for (const [k, p] of all.entries()) p.hidden = all.length > 1 && k !== pg - 1;
    const cellOf = (e: Event) => (e.target as Element | null)?.closest?.('td[data-a]')?.getAttribute('data-a') || null;
    const has = (ref: string) => !!r.querySelector('td[data-a="' + ref + '"]');
    const down = (e: Event) => {
      const ref = cellOf(e);
      if (!ref || !onSelRef.current) return;
      const mouse = e as MouseEvent;
      e.preventDefault();
      drag.current = { from: ref, add: mouse.ctrlKey || mouse.metaKey || mouse.shiftKey };
      onSelRef.current([ref], drag.current.add);
    };
    const over = (e: Event) => {
      const ref = cellOf(e);
      if (drag.current && ref) onSelRef.current?.(boxRefs(drag.current.from, ref, has), drag.current.add);
    };
    const up = () => {
      drag.current = null;
    };
    r.addEventListener('mousedown', down);
    r.addEventListener('mouseover', over);
    window.addEventListener('mouseup', up);
    return () => {
      r.removeEventListener('mousedown', down);
      r.removeEventListener('mouseover', over);
      window.removeEventListener('mouseup', up);
    };
  }, [pv, html, pg]);
  useEffect(() => {
    const wrap = root.current?.querySelector<HTMLElement>('.wrap');
    const page = root.current?.querySelector<HTMLElement>('.pg:not([hidden])');
    if (!wrap || !host.current) return;
    wrap.classList.toggle('pick', !!onSel);
    const fit = page && zoom === 'fit' ? Math.min(1, (host.current.clientWidth - 4) / page.offsetWidth) : 1;
    // `zoom` is not in the CSS types, and Chromium 108 has it
    (wrap.style as unknown as { zoom: string }).zoom = String(fit);
  }, [pv, pg, zoom, onSel]);
  useEffect(() => {
    const r = root.current;
    const style = r?.getElementById('tint');
    if (!r || !style) return;
    const by = (mark: Mark) => Object.keys(marks).filter((ref) => marks[ref] === mark);
    style.textContent =
      tintCss(by('ok'), TINT.ok) +
      tintCss(by('prop'), TINT.prop) +
      tintCss(by('bad'), TINT.bad) +
      tintCss(by('head'), TINT.head) +
      tintCss(by('old'), TINT.old) +
      (sel.length ? cellsCss(sel) + '{outline:3px solid #111;outline-offset:-3px}' : '');
    for (const td of r.querySelectorAll('td[data-a]')) {
      const value = values[td.getAttribute('data-a') || ''];
      if (value == null) td.removeAttribute('data-v');
      else td.setAttribute('data-v', value);
    }
  }, [pv, pg, marks, values, sel]);
  return host;
}

/** The picture of the sheet, one page at a time. */
export function SheetPic(props: SheetPicProps) {
  const [pg, setPg] = useState(1);
  const pages = (props.pv.sheets[0]?.html.match(/<div class="pg[ "]/g) || []).length;
  const host = useSheetPic(props, pg);
  return (
    <div className="cmap__pic">
      {pages > 1 && (
        <div className="rep-pvbar">
          <span className="rep-pvbar__pg">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Προηγούμενη σελίδα"
              data-tip="Προηγούμενη σελίδα"
              disabled={pg <= 1}
              onClick={() => setPg(pg - 1)}
            >
              ‹
            </Button>
            <span role="status">{'Σελίδα ' + pg + ' από ' + pages}</span>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Επόμενη σελίδα"
              data-tip="Επόμενη σελίδα"
              disabled={pg >= pages}
              onClick={() => setPg(pg + 1)}
            >
              ›
            </Button>
          </span>
        </div>
      )}
      <div className="rep-pv cmap__paper">
        <div ref={host} className="rep-pv__page" />
      </div>
    </div>
  );
}
