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

/** Focuses after the screen is drawn again (a panel opens, the boxes appear). */
export const focusSoon = (get: () => HTMLElement | null | undefined): void => {
  setTimeout(() => get()?.focus(), 0);
};
