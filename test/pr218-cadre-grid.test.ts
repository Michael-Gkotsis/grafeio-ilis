// @vitest-environment jsdom
// PR 2.18 (P-255 h, P-265 f, P-119 b): the grid opens on the week of today, Shift+click makes a range from the last picked day
// (also after the menu closed), and a ⚠ shows its reasons. Fake names only.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MonthGrid, type GridDay, type GridRow, type GridSel } from '../src/renderer/shared/ui';
import { weekStartIndex } from '../src/renderer/pages/cadre/ui/CadreDutyView';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const days: GridDay[] = Array.from({ length: 10 }, (_, i) => ({ n: i + 1, dow: 'Δε', we: false }));
const rows: GridRow[] = ['a', 'b'].map((id) => ({ id, head: 'Όνομα ' + id, cells: days.map(() => ({})) }));
const cell = (row: string, i: number) => host?.querySelector(`tr[data-row="${row}"] td[data-i="${i}"]`) as HTMLElement;
const press = (el: HTMLElement, shift = false) => {
  // two acts: the grid reads the pick of the press in the release, as in a browser where they are two events
  act(() => {
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, shiftKey: shift }));
  });
  act(() => {
    el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 }));
  });
};

describe('Shift+click', () => {
  it('picks a range from the last picked day, also after the menu was closed', () => {
    const seen: GridSel[] = [];
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const menu = (sel: GridSel, close: () => void) => {
      seen.push(sel);
      return React.createElement('button', { type: 'button', 'data-close': '', onClick: close }, 'Κλείσε');
    };
    act(() => root?.render(React.createElement(MonthGrid, { days, rows, headLabel: 'Στελέχη', menu, dock: true })));
    press(cell('a', 2));
    act(() => (host?.querySelector('[data-close]') as HTMLElement | null)?.click());
    press(cell('a', 4), true);
    const last = seen[seen.length - 1];
    expect(last).toMatchObject({ row: 'a', from: 2, to: 4 });
    // another row: the shift press starts a new pick
    press(cell('b', 7), true);
    expect(seen[seen.length - 1]).toMatchObject({ row: 'b', from: 7, to: 7 });
  });
});

describe('the week of today', () => {
  const iso = (i: number) => '2026-12-' + String(i).padStart(2, '0');
  const all = Array.from({ length: 31 }, (_, i) => iso(i + 1));
  it('is the Monday of the week of today (15/12/2026 is a Tuesday)', () => {
    expect(weekStartIndex(all, '2026-12-15')).toBe(13);
    expect(weekStartIndex(all, '2026-12-14')).toBe(13);
    expect(weekStartIndex(all, '2026-12-20')).toBe(13);
  });
  it('never goes before the 1st and is 0 for another month', () => {
    expect(weekStartIndex(all, '2026-12-02')).toBe(0);
    expect(weekStartIndex(all, '2027-01-10')).toBe(0);
  });
});
