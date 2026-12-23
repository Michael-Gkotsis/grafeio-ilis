// The pages of a preview made by the print engine: a shadow root that shows one page, and the pager.
//
// Purpose: `usePvPages` draws the page `pg` of sheet `i` in a shadow root (so the CSS of the print engine does not touch
//   the app) and fits it to the width of its box; `PvPager` is «‹ Σελίδα 1 από 3 ›»; `pagesIn` counts the pages.
// Does NOT: ask main for a file or keep which page is shown.
// Owner layer: renderer/shared/ui. Why: the real preview of the forms (widget) and the export window of the personal card
//   (feature) show the same pages; a feature may not import a widget.
// Covering test: test/real-preview.test.ts, test/card-export-ui.test.ts.
import { useCallback, useEffect, useRef } from 'react';
import type { FormPv } from '../../../shared/api';
import { PAGE_CSS } from '../lib/pageCss';
import { Button } from './Button';

/** How many pages (`<div class="pg">`) an HTML string of the print engine has. */
export const pagesIn = (h: string): number => (h.match(/<div class="pg[ "]/g) || []).length;

/**
 * The pages of one sheet in a shadow root, in the full width of the frame (the numbers of the print engine are px of the
 * page). Returns the ref of the host element.
 * @param i the sheet
 * @param pg the page shown, from 1
 * @param extraCss CSS after the engine's (e.g. the marks of the empty seats)
 */
export function usePvPages(pv: FormPv | null, i: number, pg: number, extraCss = '') {
  const host = useRef<HTMLDivElement>(null);
  const root = useRef<ShadowRoot | null>(null);
  const cur = pv?.sheets[i];
  const scale = useCallback(() => {
    const r = root.current;
    const el = host.current;
    if (!r || !el) return;
    const w = r.querySelector('.wrap') as HTMLElement | null;
    const p = r.querySelector('.pg:not([hidden])') as HTMLElement | null;
    if (w)
      (w.style as unknown as { zoom: string }).zoom = p
        ? String(Math.min(1, (el.clientWidth - 4) / p.offsetWidth))
        : '1';
  }, []);
  // `cur` and `extraCss` follow `pv` and `i`
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!root.current) root.current = el.attachShadow({ mode: 'open' });
    root.current.innerHTML =
      '<style>' + PAGE_CSS + (pv?.css || '') + extraCss + '</style><div class="wrap">' + (cur?.html || '') + '</div>';
    const all = [...root.current.querySelectorAll<HTMLElement>('.pg')];
    for (const [k, p] of all.entries()) p.hidden = all.length > 1 && k !== pg - 1;
    scale();
  }, [pv, i, pg, scale]);
  useEffect(() => {
    const el = host.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(scale);
    ro.observe(el);
    return () => ro.disconnect();
  }, [scale]);
  return host;
}

/** The pager «‹ Σελίδα 1 από 3 ›»; `className` = the look of the bar it sits in. */
export function PvPager({
  pg,
  pages,
  set,
  className = 'rep-pvbar__pg',
}: {
  pg: number;
  pages: number;
  set(n: number): void;
  className?: string;
}) {
  return (
    <span className={className}>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Προηγούμενη σελίδα"
        data-tip="Προηγούμενη σελίδα"
        disabled={pg <= 1}
        onClick={() => set(pg - 1)}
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
        onClick={() => set(pg + 1)}
      >
        ›
      </Button>
    </span>
  );
}
