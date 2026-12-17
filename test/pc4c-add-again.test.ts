// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PC.4c: «Φτιάξε άλλη μία σαν αυτή…» of «Νέα υπηρεσία» saves and opens the dialog again on a copy (no name, a new code). Fake data only.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Command } from '../src/shared/commands';
import { AddBlockDialog } from '../src/renderer/features/duty-blocks';
import { NavCtx, StoreCtx, MapOpenCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { fakeState } from './fixtures';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

async function show(state = fakeState(10)) {
  const runs: Command[] = [], maps: unknown[][] = [];
  const store: any = { state, today: '2026-12-15', tomorrow: '2026-12-16', run: async (c: Command) => { runs.push(c); return state; }, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: {}, audit: [], refresh: async () => {} };
  const nav: any = { view: 'guard', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(MapOpenCtx.Provider, { value: (...a: unknown[]) => maps.push(a) }, React.createElement(AddBlockDialog, { onClose() {} }))))));
  });
  return { runs, maps };
}
const text = () => document.body.textContent || '';
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const type = async (id: string, v: string) => { const el = document.getElementById(id) as HTMLInputElement; expect(el, id).toBeTruthy(); await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }); };
const step = async (t: string) => { const b = [...document.body.querySelectorAll('.new-steps__btn')].find((x) => x.textContent?.includes(t)) as HTMLButtonElement; expect(b, t).toBeTruthy(); await act(async () => { b.click(); }); };

describe('«Νέα υπηρεσία»: Φτιάξε άλλη μία σαν αυτή…', () => {
  it('αποθηκεύει ΜΙΑ εντολή και ξανανοίγει με άδειο όνομα και τις ίδιες θέσεις', async () => {
    const a = await show();
    await type('nb-n', 'Πύλη');
    await step('Έλεγχος');
    await click('Φτιάξε άλλη μία σαν αυτή…');
    expect(a.runs).toHaveLength(1);
    expect((a.runs[0] as any).t).toBe('addBlock');
    expect((a.runs[0] as any).name).toBe('Πύλη');
    expect(text()).toContain('Νέα υπηρεσία');
    // the new dialog starts on the name step: empty name, the other answers of the first service kept
    expect((document.getElementById('nb-n') as HTMLInputElement).value).toBe('');
    await step('Έλεγχος');
    expect(btn('Προσθήκη')!.disabled).toBe(true);
    await type('nb-n', 'Πύλη 2');
    expect(btn('Προσθήκη')!.disabled).toBe(false);
  });
});
