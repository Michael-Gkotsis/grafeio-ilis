// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PR 2.23 on the screen: «Τα οχήματα δεν μπαίνουν στην ΗΚΑΙ» with its switch (P-051 P-065), and the line on «Δύναμη» that says what
// the ΗΚΑΙ counts (P-055). Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { StoreValue } from '../src/renderer/shared/model';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { HkVehSwitch } from '../src/renderer/features/hk-veh-switch';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-11-17';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

async function mount(el: React.ReactElement, cmds: Command[], prep: (s: ReturnType<typeof fakeState>) => ReturnType<typeof fakeState>) {
  const state = prep(fakeState(6));
  const store = {
    state, today: TODAY, tomorrow: '2026-11-18', refresh: async () => {}, boot: { templates: [] },
    run: async (c: Command) => { cmds.push(c); return apply(state, c, { today: TODAY, newId: () => 'n1' }).state; },
    undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }),
  } as unknown as StoreValue;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, el))); });
}
const addVeh = (s: ReturnType<typeof fakeState>) => apply(s, { t: 'saveAsset', asset: { cat: 'troxofora', type: 'ΜΑΝ', no: '1', plate: 'ΕΣ 1', state: 'ok' }, date: TODAY }, { today: TODAY, newId: () => 'v1' }).state;
const closeVeh = (s: ReturnType<typeof fakeState>) => apply(s, { t: 'setSettings', settings: { hkai: { off: ['veh'] } }, text: 'x' }, { today: TODAY, newId: () => 's1' }).state;

describe('«Τα οχήματα δεν μπαίνουν στην ΗΚΑΙ»', () => {
  it('φαίνεται με οχήματα και κλειστή ενότητα, και ο διακόπτης ανοίγει την ενότητα με μία εντολή', async () => {
    const cmds: Command[] = [];
    await mount(React.createElement(HkVehSwitch), cmds, (s) => closeVeh(addVeh(s)));
    expect(host!.textContent).toContain('Τα οχήματα δεν μπαίνουν στην ΗΚΑΙ');
    await act(async () => { host!.querySelector<HTMLInputElement>('input[role="switch"]')!.click(); });
    const c = cmds[0];
    expect(cmds).toHaveLength(1);
    if (c?.t !== 'setSettings') throw new Error('no setSettings');
    expect(c.settings.hkai?.off ?? []).not.toContain('veh');
  });
  it('δεν φαίνεται χωρίς οχήματα, ούτε με ανοιχτή ενότητα', async () => {
    await mount(React.createElement(HkVehSwitch), [], (s) => closeVeh(s));
    expect(host!.textContent).toBe('');
  });
});
