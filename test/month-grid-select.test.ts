// @vitest-environment jsdom
// «Πρόγραμμα αδειών» › «Άλλη κατάσταση…» (main #547, Michael 4/12): the grid menu holds a Select, and the open list of a Select is
// drawn at the end of the page, outside the menu. A click on one of its options closed the menu, so the status (e.g. «Πρατήριο») was not saved.
import React, { act, useState } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { planDays } from '../src/core/cadre/plan';
import { DEFAULT_SETTINGS } from '../src/shared/domain';
import { MonthGrid, Select } from '../src/renderer/shared/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  const e = console.error;
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => {
    if (!/^Warning:/.test(String(a[0]))) e(...a);
  });
  (globalThis as any).window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
afterEach(() => {
  if (root) act(() => root!.unmount());
  host?.remove();
  root = null;
  host = null;
  document.body.innerHTML = '';
});

const days = planDays(DEFAULT_SETTINGS, '2026-12');
// the menu as in the plan menu: a list «Άλλη κατάσταση» and a «Βάλε» button
function Menu({ go }: { go: (kind: string) => void }) {
  const [kind, setKind] = useState('');
  return React.createElement(
    'div',
    null,
    React.createElement(
      Select,
      { id: 'mg-k', value: kind, onChange: (e: any) => setKind(e.target.value) },
      React.createElement('option', { value: '' }, 'Διάλεξε…'),
      React.createElement('option', { value: 'Πρατήριο' }, 'Πρατήριο'),
      React.createElement('option', { value: 'Φυλάκιο' }, 'Φυλάκιο'),
    ),
    React.createElement('button', { type: 'button', id: 'put', disabled: !kind, onClick: () => go(kind) }, 'Βάλε'),
  );
}
async function mount(go: (kind: string) => void) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const rows = [{ id: 'c1', head: 'Στέλεχος', cells: days.map(() => ({})) }];
  await act(async () => {
    root!.render(
      React.createElement(MonthGrid, {
        days,
        rows,
        headLabel: 'Στελέχη',
        menu: () => React.createElement(Menu, { go }),
      }),
    );
  });
}
const fire = async (el: Element, type: string) => {
  await act(async () => {
    el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 }));
  });
};
const openMenu = async () => {
  const td = document.querySelector('tr[data-row="c1"] td[data-i="3"]')!;
  await fire(td, 'mousedown');
  await fire(td, 'mouseup');
};

describe('MonthGrid: Select inside the menu', () => {
  it('a click on an option does not close the menu, and «Βάλε» gives the pick', async () => {
    const got: string[] = [];
    await mount((k) => got.push(k));
    await openMenu();
    expect(document.querySelector('.mg-menu')).not.toBeNull();
    await act(async () => {
      (document.getElementById('mg-k') as HTMLElement).click();
    });
    const opt = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find(
      (x) => x.textContent === 'Πρατήριο',
    )!;
    expect(opt).toBeTruthy();
    await fire(opt, 'mousedown');
    await act(async () => {
      (opt as HTMLElement).click();
    });
    expect(document.querySelector('.mg-menu')).not.toBeNull(); // before the fix the menu had closed
    await act(async () => {
      (document.getElementById('put') as HTMLElement).click();
    });
    expect(got).toEqual(['Πρατήριο']);
  });
  it('Esc with an open list closes only the list; Esc without a list and a press outside close the menu', async () => {
    await mount(() => {});
    await openMenu();
    await act(async () => {
      (document.getElementById('mg-k') as HTMLElement).click();
    });
    expect(document.querySelector('.ui-dd__pop')).not.toBeNull();
    await act(async () => {
      document
        .getElementById('mg-k')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(document.querySelector('.ui-dd__pop')).toBeNull();
    expect(document.querySelector('.mg-menu')).not.toBeNull();
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(document.querySelector('.mg-menu')).toBeNull();
    await openMenu();
    expect(document.querySelector('.mg-menu')).not.toBeNull();
    await fire(document.body, 'mousedown');
    expect(document.querySelector('.mg-menu')).toBeNull();
  });
});
