// Έντυπα: the picture of the form (the page as it will print; a cell can be picked by a click).
// Purpose: `Preview`.
// Does NOT: make the picture (main does, IPC `repPreview`; model/usePreview.ts asks for it).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup. The
//   page HTML of main goes into a shadow root, so its CSS cannot touch the app.
// Covering test: test/rep-page.test.ts.
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import type { RepPreview } from '../../../../shared/api';
import { clampPage, shownPages } from '../../../../shared/repPage';
import { cx } from '../../../shared/lib/cx';
import { PAGE_CSS } from '../../../shared/lib/pageCss';
import { paperCol, paperColAt, type PaperCell, type PaperQuery } from '../model/colRows';

/** Props of `Preview`. */
export interface PreviewProps {
  pv: RepPreview | null;
  busy?: boolean;
  /** The user picks a cell now: the cells show a pointer. */
  picking?: boolean;
  /** Cells shown as chosen (A1 addresses). */
  marks?: string[];
  /** Rows shown as headings (row numbers). */
  heads?: (number | string)[];
  /** Gets the A1 address of the clicked cell. */
  onPick?: ((addr: string) => void) | null | false;
  /** The page on view, from 1. */
  page?: number;
  /** The text when there is no picture and nothing is being made. */
  none?: ReactNode;
  /** «Στήλες»: the column of the open table the paper marks (found by the headings of the table). */
  col?: PaperQuery | null;
  /** Gets the column of the open table the user pressed on the paper. */
  onCol?: (i: number) => void;
}

// the cells of the picture row by row, for model/colRows.ts
const paperRows = (r: ShadowRoot): PaperCell[][] =>
  [...r.querySelectorAll('tr')].map((tr) =>
    [...tr.querySelectorAll('td[data-a]')].map((td) => ({
      a: td.getAttribute('data-a') || '',
      t: td.textContent || '',
    })),
  );

// `zoom` is not in the CSS types (Chromium has it; the app runs only there)
type ZoomStyle = CSSStyleDeclaration & { zoom: string };

/** The picture of the form in a frame, one page at a time, with the note «Φαίνονται οι πρώτες N σελίδες». */
export function Preview({ pv, busy, picking, marks, heads, onPick, page = 1, none, col, onCol }: PreviewProps) {
  const host = useRef<HTMLDivElement>(null);
  const root = useRef<ShadowRoot | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const colPick = useRef({ col, onCol, picking });
  colPick.current = { col, onCol, picking };
  const colKey = col ? [col.nth, col.i, col.shown, ...col.heads].join('\u0001') : '';
  useEffect(() => {
    const el = host.current;
    if (!el || root.current) return;
    root.current = el.attachShadow({ mode: 'open' });
    root.current.addEventListener('click', (e: Event) => {
      const td = (e.target as HTMLElement).closest?.('td[data-a]');
      const c = colPick.current;
      if (!td) return;
      // «Στήλες»: a press on a column of the open table opens it (not while the user picks a cell)
      if (c.col && c.onCol && !c.picking && root.current) {
        const i = paperColAt(paperRows(root.current), c.col, td.getAttribute('data-a') as string);
        if (i >= 0) c.onCol(i);
        return;
      }
      if (pick.current) pick.current(td.getAttribute('data-a') as string);
    });
  }, []);
  // «Στήλες»: the open column has the tint of a heading row, and its heading the frame of a chosen cell
  const colCells = useRef<HTMLElement[]>([]);
  const markCol = useCallback(() => {
    const r = root.current;
    if (!r) return;
    for (const td of colCells.current) td.classList.remove('hd', 'on');
    const q = colPick.current.col;
    colCells.current = (q ? paperCol(paperRows(r), q) : []).flatMap((a, n) =>
      [...r.querySelectorAll<HTMLElement>('td[data-a="' + a + '"]')].map((td) => {
        td.classList.add('hd', ...(n ? [] : ['on']));
        return td;
      }),
    );
  }, []);
  // the page takes the whole width of the frame (zoom): the numbers of renderBook are px of the page
  const fit = useCallback(() => {
    const r = root.current;
    const el = host.current;
    if (!r || !el) return;
    const w = r.querySelector('.wrap') as HTMLElement | null;
    const pg = r.querySelector('.pg:not([hidden])') as HTMLElement | null;
    if (w) (w.style as ZoomStyle).zoom = pg ? String(Math.min(1, (el.clientWidth - 4) / pg.offsetWidth)) : '1';
  }, []);
  useEffect(() => {
    const r = root.current;
    if (!r) return;
    r.innerHTML =
      '<style>' +
      PAGE_CSS +
      (pv?.css || '') +
      '</style><div class="wrap' +
      (picking ? ' picking' : '') +
      '">' +
      (pv?.html || '') +
      '</div>';
    const cells = (sel: string) => [...r.querySelectorAll<HTMLElement>(sel)];
    for (const a of marks || []) for (const td of cells('td[data-a="' + a + '"]')) td.classList.add('on');
    const hs = new Set((heads || []).map(String));
    if (hs.size)
      for (const td of cells('td[data-a]'))
        if (hs.has((td.getAttribute('data-a') || '').replace(/^[A-Z]+/, ''))) td.classList.add('hd');
    colCells.current = [];
    markCol();
    // one page at a time (all came together): the others are hidden
    const pages = cells('.pg');
    for (const [i, pg] of pages.entries()) pg.hidden = pages.length > 1 && i !== clampPage(page, pages.length) - 1;
    // biome-ignore lint/suspicious/noFocusedTests: frozen DOM, the same markup and keys as before the move
    fit();
  }, [pv, picking, page, (marks || []).join(), (heads || []).join(), fit, markCol]);
  // the open column changed (also at every key in a heading): only the marks change, the picture is not made again
  useEffect(markCol, [colKey, markCol]);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);
  return (
    <div className={cx('rep-pv', busy && 'is-busy')}>
      <div ref={host} className="rep-pv__page"></div>
      {!pv && (
        <div className="empty">{busy ? 'Φτιάχνεται η προεπισκόπηση…' : none || 'Η προεπισκόπηση φαίνεται εδώ.'}</div>
      )}
      {pv && pv.pages > shownPages(pv.pages) && (
        <div className="note rep-pv__more">
          {'Φαίνονται οι πρώτες '}
          {shownPages(pv.pages)}
          {' σελίδες από '}
          {pv.pages}.
        </div>
      )}
    </div>
  );
}
