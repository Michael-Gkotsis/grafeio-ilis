// @vitest-environment jsdom
// The order and place of own fields in the windows: ▲ ▼ and the focus, «Θέση στην καρτέλα», the block of each tab.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { OrgFile } from '../src/core/org';
import type { OwnField } from '../src/core/model/ownField';
import { emptyState, type AppState } from '../src/core/model/state';
import { apply, type Command } from '../src/shared/commands';
import { NavCtx, OrgCtx, ScopeCtx, StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { OwnBlock, OwnFieldsDialog } from '../src/renderer/features/own-fields';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
});
afterEach(() => {
  if (root) act(() => root!.unmount());
  host?.remove();
  root = null;
  host = null;
});

const fld = (id: string, name: string, o: Partial<OwnField> = {}): OwnField => ({
  id,
  desk: 'main',
  name,
  kind: 'text',
  who: 'pc',
  vals: {},
  ...o,
});
const desks = {
  self: { id: 'o', level: 'company', name: 'Λόχος' },
  children: [],
  remindDays: 1,
  desk: 'main',
  desks: [
    { id: 'main', name: 'Κύριο γραφείο' },
    { id: 'd3', name: '3ο Γραφείο', areas: ['people'] },
  ],
} as never as OrgFile;

/** Mounts `el` over a store whose `run` applies the command, as the app does. */
async function mount(el: React.ReactElement, ownFields: OwnField[], runs: Command[] = [], org: OrgFile | null = null) {
  function Store() {
    const [state, setState] = useState<AppState>({ ...emptyState(), ownFields });
    const run = async (c: Command) => {
      runs.push(c);
      const next = apply(state, c, { today: '2027-01-01', newId: () => 'n1' }).state;
      setState(next);
      return next;
    };
    const store = { state, today: '2027-01-01', tomorrow: '2027-01-02', run, boot: {}, audit: [] };
    const nav = { view: 'people', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} };
    return React.createElement(
      StoreCtx.Provider,
      { value: store as never },
      React.createElement(NavCtx.Provider, { value: nav as never }, el),
    );
  }
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      React.createElement(
        ToastProvider,
        null,
        React.createElement(
          ScopeCtx.Provider,
          { value: { office: null, all: null } as never },
          React.createElement(
            OrgCtx.Provider,
            { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } as never },
            React.createElement(Store),
          ),
        ),
      ),
    );
  });
}

const byLabel = (l: string) => document.body.querySelector(`[aria-label="${l}"]`) as HTMLButtonElement | null;
const btn = (t: string) =>
  [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement;
const click = async (b: HTMLElement) => {
  await act(async () => b.click());
};
const names = () => [...document.body.querySelectorAll('.ownf__name b')].map((b) => b.textContent);
const dialog = () => React.createElement(OwnFieldsDialog, { onClose() {} });

describe('the list of fields', () => {
  it('▲ ▼ move one place with one command; the focus stays on the button, at an end on the other one', async () => {
    const runs: Command[] = [];
    await mount(dialog(), [fld('a', 'Α'), fld('b', 'Β'), fld('c', 'Γ')], runs);
    expect(byLabel('Πιο πάνω: Α')!.disabled).toBe(true);
    expect(byLabel('Πιο κάτω: Γ')!.disabled).toBe(true);
    byLabel('Πιο κάτω: Α')!.focus();
    await click(byLabel('Πιο κάτω: Α')!);
    expect(runs).toEqual([{ t: 'moveOwnField', id: 'a', by: 1, desk: 'main' }]);
    expect(names()).toEqual(['Β', 'Α', 'Γ']);
    expect(document.activeElement).toBe(byLabel('Πιο κάτω: Α'));
    await click(byLabel('Πιο κάτω: Α')!);
    expect(names()).toEqual(['Β', 'Γ', 'Α']);
    expect(document.activeElement).toBe(byLabel('Πιο πάνω: Α'));
  });
  it('a field of another desk has no ▲ ▼', async () => {
    await mount(dialog(), [fld('a', 'Α', { desk: 'd3' }), fld('b', 'Β')], [], desks);
    expect(byLabel('Πιο πάνω: Α')).toBeNull();
    expect(byLabel('Πιο πάνω: Β')).not.toBeNull();
  });
  it('«Θέση στην καρτέλα»: three tabs; for στελέχη only there is no «Διοικητικά»', async () => {
    const runs: Command[] = [];
    await mount(dialog(), [fld('a', 'Α', { tab: 'admin' })], runs);
    await click(btn('Άλλαξε'));
    const tab = () => byLabel('Θέση στην καρτέλα')!;
    const option = () => [...document.body.querySelectorAll('[role="option"]')] as HTMLElement[];
    const press = async (el: HTMLElement) => {
      await act(async () => {
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        el.click();
      });
    };
    const options = async () => {
      await press(tab());
      const words = option().map((o) => o.textContent?.trim());
      await press(tab());
      return words;
    };
    expect(tab().textContent).toContain('Διοικητικά');
    expect(await options()).toEqual(['Στοιχεία', 'Διοικητικά', 'Προσωπικά']);
    await press(byLabel('Για ποιους')!);
    await press(option().find((o) => o.textContent?.trim() === 'Στελέχη')!);
    expect(await options()).toEqual(['Στοιχεία', 'Προσωπικά']);
    expect(tab().textContent).toContain('Στοιχεία');
    await click(btn('Αποθήκευση'));
    expect(runs[0]).toMatchObject({ t: 'saveOwnField', field: { who: 'c', tab: null } });
  });
});

describe('the block of a tab', () => {
  const fields = [fld('a', 'Α'), fld('b', 'Β', { tab: 'admin' }), fld('c', 'Γ', { tab: 'pers' })];
  const block = (who: 'p' | 'c', tab: 'info' | 'admin' | 'pers') =>
    React.createElement(OwnBlock, { who, personKey: who + ':1', title: 'Χ', tab });
  const shown = () => [...document.body.querySelectorAll('dt:not(.kv__full)')].map((d) => d.textContent);
  it.each([
    ['p', 'info', ['Α']],
    ['p', 'admin', ['Β']],
    ['p', 'pers', ['Γ']],
    ['c', 'info', ['Α', 'Β']],
    ['c', 'pers', ['Γ']],
  ] as const)('%s %s', async (who, tab, want) => {
    await mount(block(who, tab), fields);
    expect(shown()).toEqual(want);
    // outside «Στοιχεία» the block makes its own list
    expect(!!document.body.querySelector('dl.kv')).toBe(tab !== 'info');
    await click(btn('Άλλαξε…'));
    expect([...document.body.querySelectorAll('.ownf__grid input')].map((i) => i.getAttribute('aria-label'))).toEqual(
      want,
    );
  });
  it('draws nothing in a tab with no field', async () => {
    await mount(block('p', 'admin'), [fields[0]]);
    expect(host!.textContent).toBe('');
  });
});
