// The keyboard of the table: one tab stop, arrows, Home and End.
//
// Purpose: `useGridKeys(ref)` = the key handler of the table; after every draw exactly one button has tabindex 0.
// Does NOT: press anything (Enter on a button is its own click).
// Owner layer: renderer/pages/tableview. Why: tabindex is set on the page, so a month does not draw again for a key.
// Covering test: test/tableview-screen.test.ts.
import { type FocusEvent, type KeyboardEvent, type RefObject, useLayoutEffect } from 'react';
import { nextStop } from '../model/focus';
import { aboveFoot } from '../model/tableFocus';

const stopsOf = (table: HTMLElement) =>
  [...table.querySelectorAll<HTMLElement>('[data-x]')].map((el) => ({
    el,
    x: Number(el.dataset.x),
    y: Number(el.dataset.y),
  }));

const only = (table: HTMLElement, el: HTMLElement) => {
  for (const s of table.querySelectorAll<HTMLElement>('[data-x]')) if (s !== el) s.tabIndex = -1;
  el.tabIndex = 0;
};

/** @param ref - the table */
export function useGridKeys(ref: RefObject<HTMLTableElement>) {
  useLayoutEffect(() => {
    const table = ref.current;
    if (!table || table.querySelector('[data-x][tabindex="0"]')) return;
    const first = table.querySelector<HTMLElement>('[data-x]');
    if (first) first.tabIndex = 0;
  });
  return {
    onFocus: (e: FocusEvent<HTMLTableElement>) => {
      const el = e.target as HTMLElement;
      if (el.dataset.x === undefined) return;
      only(e.currentTarget, el);
      aboveFoot(el);
    },
    onKeyDown: (e: KeyboardEvent<HTMLTableElement>) => {
      const el = e.target as HTMLElement;
      if (el.dataset.x === undefined || e.ctrlKey || e.altKey || e.metaKey) return;
      const to = nextStop(stopsOf(e.currentTarget), { x: Number(el.dataset.x), y: Number(el.dataset.y) }, e.key);
      if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') e.preventDefault();
      to?.el.focus();
    },
  };
}
