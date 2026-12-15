// The height of the scroll box of a month grid: it takes the room the window has left, so the page itself does not scroll (PE.2, Michael 15/12).
// Purpose: `useFitBox` sets the CSS variable `--mg-max` on the grid box = the height of its scroll box minus what the page
//   overflows the window by (the bars above and the legend below stay in sight). The CSS starts from `calc(100vh - 200px)`,
//   so the box only shrinks when the screen opens; a bigger window measures again from that start. A change of the box
//   (rows, the dock of a pick) measures again through the observer.
// Does NOT: scroll anything or measure the rows; a box shorter than its room keeps its own height (max-height only).
// Owner layer: renderer/shared/ui. Why: a fixed `calc(100vh - Npx)` cannot know the bars of each screen, nor the size of
//   the letters (PE.3); a measure can.
// Covering test: bench:screens (no cut-off at 1024×768), test/pe2-cal-find-ui.test.ts.
import { type RefObject, useEffect } from 'react';

/** The smallest height of the scroll box, px: about 6 rows, also in a very small window. */
export const FIT_MIN = 220;

/**
 * The `--mg-max` (px) of a box whose scroll part is `boxH` px high while the page is `pageH` px high in a window of `winH` px.
 * @param boxH height of the scroll box now, px.
 * @param pageH `scrollHeight` of the page scroller, px.
 * @param winH `clientHeight` of the page scroller, px.
 * @returns the new max height, never under `FIT_MIN`.
 */
export const fitHeight = (boxH: number, pageH: number, winH: number): number =>
  Math.max(FIT_MIN, Math.floor(boxH - (pageH - winH)));

/** Keeps `--mg-max` of `boxRef` (the `.mg` box, with a `.mg__scroll` inside) so the page fits the window. */
export function useFitBox(boxRef: RefObject<HTMLDivElement>): void {
  useEffect(() => {
    const box = boxRef.current;
    const page = document.scrollingElement;
    // why the typeof: the screen tests run in jsdom, which has no ResizeObserver
    if (!box || !page || typeof ResizeObserver === 'undefined') return;
    // why a ResizeObserver: it runs after the layout of the frame, so reading the sizes costs no extra layout of the
    //   table (thousands of cells); a read in a layout effect made «Ημερολόγιο μήνα» open 300 ms slower in bench:ui
    const fit = new ResizeObserver(() => {
      const scroll = box.querySelector<HTMLElement>('.mg__scroll');
      if (!scroll || page.scrollHeight <= page.clientHeight) return;
      box.style.setProperty('--mg-max', `${fitHeight(scroll.offsetHeight, page.scrollHeight, page.clientHeight)}px`);
    });
    fit.observe(box);
    // a bigger window: start again from the CSS value, the observer then shrinks the box to the new room
    const grow = () => box.style.removeProperty('--mg-max');
    window.addEventListener('resize', grow);
    return () => {
      fit.disconnect();
      window.removeEventListener('resize', grow);
    };
  }, [boxRef]);
}
