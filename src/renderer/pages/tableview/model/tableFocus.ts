// Where the focus goes on the table after a menu, a hidden line or a hidden column.
//
// Purpose: `findBy` = the control of the table with this data attribute; `focusBy` / `focusSoon` move to it.
// Does NOT: keep the one tab stop (ui/useGridKeys.ts does).
// Owner layer: renderer/pages/tableview. Why: a heading is drawn again or leaves, so it is looked for by its key.
// Covering test: test/tableview-headmenu.test.ts.

/** The data attributes of the controls of the table. */
export type FocusAttr = 'head' | 'rowhead' | 'tick' | 'plus';

/** The control with `data-<attr>` = `value`. */
export const findBy = (attr: FocusAttr, value: string): HTMLElement | undefined =>
  [...document.querySelectorAll<HTMLElement>(`.tv__t [data-${attr}]`)].find((el) => el.dataset[attr] === value);

/** Focuses it now; nothing when it is not there. */
export const focusBy = (attr: FocusAttr, value: string | undefined): void => {
  if (value !== undefined) findBy(attr, value)?.focus();
};

/**
 * Scrolls the box of the table so the line of `el` is above the closing lines: they stick to the bottom of the box, and
 * the browser counts a line under them as in sight.
 */
export function aboveFoot(el: HTMLElement): void {
  const table = el.closest('table');
  const box = el.closest<HTMLElement>('.tv__box');
  const foot = table?.tFoot?.rows[0]?.cells[0];
  if (!box || !foot || table?.tFoot?.contains(el)) return;
  const under = (el.closest('tr') ?? el).getBoundingClientRect().bottom - foot.getBoundingClientRect().top;
  if (under > 0) box.scrollTop += under;
}

/** Focuses after the screen is drawn again (a panel opens, the boxes appear). */
export const focusSoon = (get: () => HTMLElement | null | undefined): void => {
  setTimeout(() => get()?.focus(), 0);
};
