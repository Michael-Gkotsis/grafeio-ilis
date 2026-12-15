// The height of the scroll box of a month grid: it takes the room the window has left, so the page itself does not scroll (PE.2, Michael 15/12).
// Purpose: `useFitBox` sets the CSS variable `--mg-max` on the grid box = the height of its scroll box minus what ITS OWN
//   COLUMN (the parent of the box: the bars above and the legend below) overflows the window by. The CSS starts from
//   `calc(100vh - 200px)`, so the box only shrinks when the screen opens; a bigger window measures again from that start.
//   A change of the box (rows, the dock of a pick) measures again through the observer.
// Why the column and not the page: a taller part NEXT TO or UNDER the column (the side cards «Όρια του μήνα» and «Έλεγχος
//   μήνα» of «Υπηρεσίες στελεχών») made the page overflow, so the box shrank for room it could never give back: 4 rows with
//   their own scrollbar and an empty screen below (Michael 15/12).
// Does NOT: scroll anything or measure the rows; a box shorter than its room keeps its own height (max-height only).
// Owner layer: renderer/shared/ui. Why: a fixed `calc(100vh - Npx)` cannot know the bars of each screen, nor the size of
//   the letters (PE.3); a measure can.
// Covering test: bench:screens (no cut-off at 1024×768), test/pe2-cal-find-ui.test.ts.
import { type RefObject, useEffect } from 'react';

/** The smallest height of the scroll box, px: about 6 rows, also in a very small window. */
export const FIT_MIN = 220;

/**
 * The `--mg-max` (px) of a box whose scroll part is `boxH` px high while its column ends at `colEnd` px from the top of
 * the page and the window leaves room down to `roomEnd` px. The caller calls it only when `colEnd > roomEnd`.
 * @param boxH height of the scroll box now, px.
 * @param colEnd the bottom of the column of the box (its parent), px.
 * @param roomEnd the bottom of the window minus the padding of the page under the content, px.
 * @returns the new max height, never under `FIT_MIN`.
 */
export const fitHeight = (boxH: number, colEnd: number, roomEnd: number): number =>
  Math.max(FIT_MIN, Math.floor(boxH - (colEnd - roomEnd)));

/** The padding under the content of the page (`.main`), px: the column may end there and the page still does not scroll. */
const padUnder = (box: HTMLElement): number => {
  const main = box.closest('main');
  return main ? Number.parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
};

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
      const col = box.parentElement;
      if (!scroll || !col) return;
      // the bottom of the column from the top of the page (a rect read here is after this frame's layout: no extra
      //   table layout); only this column counts, never a taller side part of the page
      const colEnd = col.getBoundingClientRect().bottom + page.scrollTop;
      const roomEnd = page.clientHeight - padUnder(box);
      if (colEnd <= roomEnd) return;
      box.style.setProperty('--mg-max', `${fitHeight(scroll.offsetHeight, colEnd, roomEnd)}px`);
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
