// The height of the scroll box of a month grid: it takes the room the window has left, so the page itself does not scroll (PE.2, Michael 15/12).
// Purpose: `useFitBox` sets the CSS variable `--mg-max` on the grid box = the height of its scroll box minus what the page
//   overflows the window by (the bars above and the legend below stay in sight). It runs again when the window changes size
//   and when the number of rows changes.
// Does NOT: scroll anything or measure the rows; a box shorter than its room keeps its own height (max-height only).
// Owner layer: renderer/shared/ui. Why: a fixed `calc(100vh - Npx)` cannot know the bars of each screen, nor the size of
//   the letters (PE.3); a measure can.
// Covering test: bench:screens (no cut-off at 1024×768), test/pe2-cal-find-ui.test.ts.
import { type RefObject, useLayoutEffect } from 'react';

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

/** Keeps `--mg-max` of `boxRef` (the `.mg` box, with a `.mg__scroll` inside) so the page fits the window; `key` = a change to re-measure (rows, the dock). */
export function useFitBox(boxRef: RefObject<HTMLDivElement>, key: number): void {
  useLayoutEffect(() => {
    const box = boxRef.current;
    const page = document.scrollingElement;
    if (!box || !page) return;
    const measure = () => {
      const scroll = box.querySelector<HTMLElement>('.mg__scroll');
      if (!scroll) return;
      // why: measure with no limit first, so a bigger window gives the box its room back
      box.style.removeProperty('--mg-max');
      const max = fitHeight(scroll.offsetHeight, page.scrollHeight, page.clientHeight);
      if (max < scroll.offsetHeight) box.style.setProperty('--mg-max', `${max}px`);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [boxRef, key]);
}
