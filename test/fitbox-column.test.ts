// @vitest-environment jsdom
// The grid box of a month calendar takes the room of ITS column only (Michael 15/12: «Υπηρεσίες στελεχών» showed 4 rows
// with their own scrollbar and an empty screen below, because the side cards made the page taller than the window).
// Covers: src/renderer/shared/ui/useFitBox.ts (`useFitBox`, the observer reads the parent of the box, not the page).
import React, { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FIT_MIN, useFitBox } from '../src/renderer/shared/ui/useFitBox';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let fire: () => void = () => {};
const RO = globalThis.ResizeObserver;
beforeEach(() => {
  globalThis.ResizeObserver = class {
    constructor(cb: () => void) {
      fire = cb;
    }
    observe() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(() => {
  globalThis.ResizeObserver = RO;
  document.body.innerHTML = '';
});

function Box() {
  const ref = useRef<HTMLDivElement>(null);
  useFitBox(ref);
  return React.createElement(
    'div',
    { className: 'col' },
    React.createElement('div', { className: 'mg', ref }, React.createElement('div', { className: 'mg__scroll' })),
  );
}

/** Opens the box in a window `winH` px high; the column ends at `colEnd` px, the page is `pageH` px high. */
async function maxOf(winH: number, colEnd: number, pageH: number): Promise<string> {
  const main = document.createElement('main');
  main.style.paddingBottom = '48px';
  document.body.append(main);
  // jsdom has no scrolling element: the root element stands for the page
  Object.defineProperty(document, 'scrollingElement', { configurable: true, value: document.documentElement });
  const page = document.documentElement;
  Object.defineProperty(page, 'clientHeight', { configurable: true, value: winH });
  Object.defineProperty(page, 'scrollHeight', { configurable: true, value: pageH });
  await act(async () => createRoot(main).render(React.createElement(Box)));
  const box = main.querySelector<HTMLElement>('.mg') as HTMLElement;
  const scroll = main.querySelector<HTMLElement>('.mg__scroll') as HTMLElement;
  Object.defineProperty(scroll, 'offsetHeight', { configurable: true, value: 500 });
  (box.parentElement as HTMLElement).getBoundingClientRect = () => ({ bottom: colEnd }) as DOMRect;
  fire();
  return box.style.getPropertyValue('--mg-max');
}

describe('useFitBox: only the column of the grid counts', () => {
  it('a column that fits keeps the box as it is, even when a side part makes the page taller', async () => {
    expect(await maxOf(900, 700, 1600)).toBe('');
  });
  it('a column that goes past the window shrinks the box by that much (the padding under the page counts)', async () => {
    expect(await maxOf(900, 1000, 1000)).toBe(500 - (1000 - (900 - 48)) + 'px');
  });
  it('never under FIT_MIN', async () => {
    expect(await maxOf(400, 2000, 2000)).toBe(FIT_MIN + 'px');
  });
});
