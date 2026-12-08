// @vitest-environment jsdom
// Αυτόματοι εξοδούχοι: η οθόνη Εξοδούχοι (σήμα «αυτόματα», μπάρα, ειδοποιήσεις, «Μένει» με μία εντολή) και η ρύθμιση. Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { OutsScreen } from '../src/renderer/screens/guard';
import { NavCtx, StoreCtx } from '../src/renderer/store';
import { ToastProvider } from '../src/renderer/ui';
import { fakeState } from './fixtures';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-12-03';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
  (globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const e = console.error;
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => {
    if (!/^Warning:/.test(String(a[0]))) e(...a);
  });
});
afterEach(() => {
  if (root) act(() => root!.unmount());
  host?.remove();
  root = null;
  host = null;
});
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'u' + ++n }).state;
const mk = (guards: AppState['guards'], on = true): AppState => {
  const s = fakeState(12);
  return {
    ...s,
    guards,
    settings: { ...s.settings, mode: 'unit', ...(on ? { autoOut: { from: '2026-12-01' } } : {}) },
  };
};
async function show(s: AppState) {
  const runs: Command[] = [];
  const gos: unknown[][] = [];
  const store: any = {
    state: s,
    today: D,
    tomorrow: '2026-12-04',
    run: async (c: Command) => {
      runs.push(c);
      return run(s, c);
    },
    undoMark: () => ({ label: '', fn() {} }),
    boot: { templates: [], dataDir: '', outputDir: '' },
    audit: [],
    printed: {},
  };
  const nav: any = {
    view: 'outs',
    params: { outDate: D },
    go: (...a: unknown[]) => gos.push(a),
    set() {},
    declare() {},
    openPerson() {},
    guard: (f: () => void) => f(),
    setDirty() {},
  };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      React.createElement(
        ToastProvider,
        null,
        React.createElement(
          StoreCtx.Provider,
          { value: store },
          React.createElement(NavCtx.Provider, { value: nav }, React.createElement(OutsScreen)),
        ),
      ),
    );
  });
  return { runs, gos };
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === t);

describe('οθόνη Εξοδούχοι με αυτόματους', () => {
  it('μέρα με υπηρεσίες: μετρητές «11 έξοδοι (11 αυτόματα)», ενημέρωση, χωρίς «Όλοι όσοι μπορούν»; «Μένει» στέλνει μία εντολή με auto', async () => {
    const { runs } = await show(mk({ [D]: { th1: 1 } }));
    const t = document.body.textContent || '';
    expect(t).toContain('11 έξοδοι');
    expect(t).toContain('(11 αυτόματα)');
    expect(t).toContain('Αυτόματοι εξοδούχοι.');
    expect(btn('Βγάλε όλους όσοι μπορούν')).toBeUndefined();
    const row = [...document.body.querySelectorAll('.orow')].find((r) => r.textContent?.includes('αυτόματα'))!;
    expect(row).toBeTruthy();
    expect(row.querySelector('button[aria-pressed="true"]')?.textContent).toContain('Έξοδος');
    await act(async () => {
      ([...row.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Μένει') as HTMLButtonElement).click();
    });
    await act(async () => {
      btn('Αποθήκευση (1)')!.click();
    });
    await act(async () => {
      btn('Αποθήκευση')!.click();
    });
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ t: 'outs', date: D, auto: true, changes: [{ from: 'OUT', to: null }] });
  });
  it('μέρα χωρίς υπηρεσίες: κίτρινη ειδοποίηση με «Άνοιγμα Υπηρεσιών», και το κουμπί «Όλοι όσοι μπορούν» μένει', async () => {
    const { gos } = await show(mk({}));
    expect(document.body.textContent).toContain('δεν έχουν μπει ακόμα υπηρεσίες');
    expect(document.body.textContent).not.toContain('(αυτόματα)');
    expect(btn('Βγάλε όλους όσοι μπορούν')).toBeTruthy();
    await act(async () => {
      [...document.body.querySelectorAll('button')].find((b) => b.textContent?.includes('Άνοιγμα Υπηρεσιών'))!.click();
    });
    expect(gos[0]).toEqual(['guard', { guardDate: D }]);
  });
  it('1. χωρίς το setting: η οθόνη δεν έχει τίποτα από τα νέα', async () => {
    const { runs } = await show(mk({ [D]: { th1: 1 } }, false));
    const t = document.body.textContent || '';
    expect(t).not.toContain('αυτόματα');
    expect(t).not.toContain('Αυτόματοι εξοδούχοι');
    expect(t).not.toContain('δεν έχουν μπει ακόμα υπηρεσίες');
    expect(btn('Βγάλε όλους όσοι μπορούν')).toBeTruthy();
    expect(runs).toEqual([]);
  });
});
