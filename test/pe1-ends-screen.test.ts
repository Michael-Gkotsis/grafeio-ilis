// @vitest-environment jsdom
// PE.1 «Λήξεις»: the page with a small state: the rows and chips, the filters, «Θύμισέ μου» (one `addNote` with `rem` and `remAt`),
// the extend button (the declaration window with `extend`), and «Μέρες ειδοποίησης…» (one `setSettings`).
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Command } from '../src/shared/commands';
import type { AppState, Status } from '../src/shared/domain';
import { EndsScreen } from '../src/renderer/pages/ends';
import { NavCtx, ScopeCtx, StoreCtx, type Nav, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { fakeState } from './fixtures';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-15';
const st = (o: Partial<Status>): Status =>
  ({ id: 's1', pid: 1, type: 'EY', from: '2026-12-10', to: '2026-12-16', ...o }) as Status;
const state: AppState = {
  ...fakeState(6),
  statuses: [
    st({}),
    st({ id: 's2', pid: 2, type: 'LEAVE', kind: 'Κανονική', to: '2026-12-18' }),
    st({ id: 's3', pid: 3, type: 'APS', kind: 'ΑΠΟΣΠΑΣΗ', note: 'ΚΕΥ', from: '2026-12-01', to: '2026-12-14' }),
  ],
};

let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

interface Wire {
  runs: Command[];
  declared: Record<string, unknown>[];
  opened: number[];
}
const flush = async () => {
  for (let i = 0; i < 4; i++) await act(async () => Promise.resolve());
};
async function show(): Promise<Wire> {
  const wire: Wire = { runs: [], declared: [], opened: [] };
  const store = {
    state,
    today: TODAY,
    tomorrow: '2026-12-16',
    audit: [],
    boot: { templates: [], dataDir: '', outputDir: '' },
    run: async (c: Command) => {
      wire.runs.push(c);
      return state;
    },
    undoMark: () => ({ label: 'Αναίρεση', fn() {} }),
  };
  const nav = {
    view: 'ends',
    params: {},
    go() {},
    set() {},
    note() {},
    guard: (f: () => void) => f(),
    setDirty() {},
    openCadre() {},
    declare: (d: Record<string, unknown>) => wire.declared.push(d),
    openPerson: (id: number) => wire.opened.push(id),
  } as unknown as Nav;
  const scope: ScopeValue = { office: null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {} };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      React.createElement(
        NavCtx.Provider,
        { value: nav },
        React.createElement(
          ScopeCtx.Provider,
          { value: scope },
          React.createElement(
            StoreCtx.Provider,
            { value: store as never },
            React.createElement(ToastProvider, null, React.createElement(EndsScreen)),
          ),
        ),
      ),
    );
  });
  await flush();
  return wire;
}
const press = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
};
const byText = (sel: string, t: string) =>
  [...document.body.querySelectorAll(sel)].find((e) => e.textContent?.replace(/\s+/g, ' ').includes(t));
const rows = () => [...(host?.querySelectorAll('.ends__row') ?? [])];

describe('the page «Λήξεις»', () => {
  it('lists the late row first in red, then the others by day, with the colour step of each', async () => {
    await show();
    expect(rows()).toHaveLength(3);
    expect(rows()[0].className).toContain('ends__row--late');
    expect(rows()[0].textContent).toContain('Θέλει απάντηση');
    expect(rows()[1].getAttribute('data-step')).toBe('4');
    expect(rows()[2].textContent).toContain('Άδεια');
    expect(host?.textContent).toContain('Ως 7 μέρες (3)');
  });
  it('the chips filter by kind and the scope switch hides the cadre', async () => {
    await show();
    await press(byText('.ends__chips button', 'Ιατρικά'));
    expect(rows()).toHaveLength(1);
    await press(byText('.ui-seg button', 'Στελέχη'));
    expect(host?.textContent).toContain('Τίποτα δεν λήγει');
  });
  it('«Θύμισέ μου» makes ONE addNote with the day of the end and the hour, linked to the soldier', async () => {
    const wire = await show();
    await press(rows()[1].querySelector('button'));
    await press(byText('.ui-dialog button', 'Φτιάξε υπενθύμιση'));
    expect(wire.runs).toEqual([
      {
        t: 'addNote',
        note: { text: expect.stringContaining('Λήγει ΕΥ'), pids: [1], rem: '2026-12-16', remAt: '09:00' },
      },
    ]);
  });
  it('the extend button opens the declaration window with `extend` for that record', async () => {
    const wire = await show();
    await press([...rows()[1].querySelectorAll('button')].find((b) => b.textContent === 'Παράταση…'));
    expect(wire.declared[0]).toMatchObject({ replace: 's1', extend: true, pids: [1], type: 'EY' });
  });
  it('a late row opens the card of the man', async () => {
    const wire = await show();
    await press([...rows()[0].querySelectorAll('button')].find((b) => b.textContent === 'Άνοιξε'));
    expect(wire.opened).toEqual([3]);
  });
  it('«Μέρες ειδοποίησης…» saves ONE setSettings with only what changed', async () => {
    const wire = await show();
    await press(byText('button', 'Μέρες ειδοποίησης…'));
    const input = document.body.querySelector('input[aria-label="Μέρες ειδοποίησης: Ιατρικά"]') as HTMLInputElement;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      set.call(input, '5');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await press(byText('.ui-dialog button', 'Αποθήκευση'));
    expect(wire.runs).toHaveLength(1);
    expect(wire.runs[0]).toMatchObject({ t: 'setSettings', settings: { endDays: { kinds: { med: 5 } } } });
  });
});
