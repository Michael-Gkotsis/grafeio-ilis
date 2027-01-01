// @vitest-environment jsdom
// PR 2.33 (M-16, Q13 = A) and the new look, step 3: «Μητρώο όπλων» on a screen: the strip of types, the racks, the filter
// menu, the side card that says a weapon is out, with «Είσοδος», «Ξεχρέωσε» / «Για επισκευή…» that open the existing
// dialogs; only the rows in view are drawn. Fake names only.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { RegistryView } from '../src/renderer/pages/weapons/ui/registry/RegistryView';
import { NavCtx, StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { fakeState } from './fixtures';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-12-10';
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
  (Element.prototype as any).scrollIntoView = () => {};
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
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'z' + ++n }).state;
const add = (s: AppState, a: object) =>
  run(s, { t: 'saveAsset', asset: { cat: 'tyfekia', type: 'G3A3', state: 'ok', ...a } as never, date: D });
const world = (): AppState => {
  let s = fakeState(6);
  const who = s.people.find((p) => p.active)!;
  s = add(s, { no: 'ΤΣΤ-1', rack: 'Ε', wpos: '1', holder: { k: 'person', pid: who.id } });
  s = add(s, { no: 'ΤΣΤ-2', rack: 'Ε', wpos: '2' });
  s = add(s, { no: 'ΤΣΤ-3', rack: 'Ζ', wpos: '1' });
  s = add(s, { no: 'ΠΣΤ-1', type: 'ΠΙΣΤΟΛΙ', cat: 'pistolia' });
  return s;
};
async function show(s: AppState) {
  const runs: Command[] = [];
  const store: any = {
    state: s,
    today: D,
    tomorrow: '2026-12-11',
    audit: [],
    boot: { templates: [], dataDir: '', outputDir: '' },
    printed: {},
    run: async (c: Command) => {
      runs.push(c);
      return run(s, c);
    },
    undoMark: () => ({ label: '', fn() {} }),
  };
  const nav: any = {
    view: 'weapons',
    params: {},
    go() {},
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
          React.createElement(
            NavCtx.Provider,
            { value: nav },
            React.createElement(RegistryView, { mode: 'weapon', tabs: null }),
          ),
        ),
      ),
    );
  });
  return { runs };
}
const btn = (t: string) =>
  [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as
    | HTMLButtonElement
    | undefined;
const rowOf = (no: string) =>
  [...document.body.querySelectorAll('[data-asset-row]')].find((r) => r.textContent?.includes(no)) as
    | HTMLElement
    | undefined;

describe('Μητρώο όπλων «Ανά τύπο»', () => {
  it('types with their numbers in the strip; only the first rack of the biggest type is open', async () => {
    await show(world());
    const types = document.body.querySelector('.reg__kinds')!;
    expect(types.querySelector('[data-tip="3 · χρ. 1 · αχρ. 2"]')!.textContent).toBe('G3A33');
    expect(types.textContent).toContain('ΠΙΣΤΟΛΙ');
    expect(types.textContent).toContain('Όλα4');
    expect(rowOf('ΤΣΤ-1')).toBeTruthy();
    expect(rowOf('ΤΣΤ-3')).toBeUndefined(); // rack Ζ is folded
    expect(rowOf('ΠΣΤ-1')).toBeUndefined(); // another type
    await act(async () => btn('▸')!.click());
    expect(rowOf('ΤΣΤ-3')).toBeTruthy();
  });
  it('a press on a type shows its weapons; a press on a weapon opens the panel with the three buttons', async () => {
    await show(world());
    await act(async () => btn('ΠΙΣΤΟΛΙ')!.click());
    expect(rowOf('ΠΣΤ-1')).toBeTruthy();
    expect(rowOf('ΤΣΤ-1')).toBeUndefined();
    expect(document.body.querySelector('[data-asset-card]')).toBeNull();
    await act(async () => btn('G3A3')!.click());
    await act(async () => rowOf('ΤΣΤ-1')!.click());
    expect(document.body.querySelector('[data-asset-card]')).toBeTruthy();
    for (const t of ['Χρέωσε σε…', 'Ξεχρέωσε', 'Για επισκευή…']) expect(btn(t), t).toBeTruthy();
  });
  it('«Ξεχρέωσε» is only for a charged weapon, and opens the existing dialog on «Κανείς (αχρέωτο)»; one command', async () => {
    const { runs } = await show(world());
    await act(async () => rowOf('ΤΣΤ-2')!.click());
    expect(btn('Ξεχρέωσε')).toBeUndefined();
    await act(async () => rowOf('ΤΣΤ-1')!.click());
    await act(async () => btn('Ξεχρέωσε')!.click());
    expect(document.body.textContent).toContain('Χρέωσε σε…');
    const dlg = document.body.querySelector('[role="dialog"]') || document.body;
    const on = [...dlg.querySelectorAll('[aria-pressed="true"], [aria-checked="true"]')].map((e) => e.textContent);
    expect(on).toContain('Κανείς (αχρέωτο)');
    await act(async () => btn('Αποθήκευση')!.click());
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ t: 'assetHolder', holder: null });
  });
  it('a search that matches two types keeps both in the list, with the counts of the matches', async () => {
    const s = world();
    s.assets = s.assets!.map((a) =>
      a.no === 'ΠΣΤ-1' ? { ...a, note: 'ΚΟΙΝΗ' } : a.no === 'ΤΣΤ-3' ? { ...a, note: 'ΚΟΙΝΗ' } : a,
    );
    await show({ ...s, assets: s.assets });
    const input = document.body.querySelector('input[type="search"]') as HTMLInputElement;
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      set.call(input, 'ΚΟΙΝΗ');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const types = document.body.querySelector('.reg__kinds')!;
    expect(types.textContent).toContain('G3A3');
    expect(types.textContent).toContain('ΠΙΣΤΟΛΙ');
    expect(types.querySelector('[data-tip="1 · αχρ. 1"]')).toBeTruthy();
    expect(types.innerHTML).not.toContain('3 ·');
  });
  it('a weapon that is out says so in the row and in the card; «Είσοδος» opens the dialog of the moves', async () => {
    let s = world();
    const a = s.assets!.find((x) => x.no === 'ΤΣΤ-1')!;
    const pid = (a.holder as { pid: number }).pid;
    s = run(s, { t: 'assetHolder', id: a.id, holder: { k: 'person', pid }, date: D });
    s = run(s, { t: 'weaponOut', pids: [pid], reason: 'ΒΟΛΗ', day: D, time: '09:10' });
    await show(s);
    // the charge took him to the weapons with no rack: that band is folded and says that one is out
    const fold = [...document.body.querySelectorAll<HTMLElement>('.reg__fold')].find((b) =>
      b.textContent?.includes('Χωρίς οπλοβαστό'),
    )!;
    expect(fold.textContent).toContain('1 εκτός');
    await act(async () => fold.click());
    expect(rowOf('ΤΣΤ-1')!.textContent).toContain('ΕΚΤΟΣ ΒΟΛΗ από 09:10');
    expect(rowOf('ΤΣΤ-2')!.textContent).toContain('ΕΝΤΟΣ');
    await act(async () => rowOf('ΤΣΤ-1')!.click());
    const card = document.body.querySelector('[data-asset-card]')!;
    expect(card.textContent).toContain('ΕΚΤΟΣ για ΒΟΛΗ');
    expect(card.textContent).toContain('Έξοδος για ΒΟΛΗ');
    await act(async () => btn('Είσοδος')!.click());
    expect(document.body.querySelector('[role="dialog"]')).toBeTruthy();
  });
  it('«Άλλα φίλτρα» holds the state, the category and the types; a filter that is on stays visible', async () => {
    await show(world());
    await act(async () => btn('Άλλα φίλτρα')!.click());
    const text = document.body.textContent || '';
    for (const word of ['Κατάσταση', 'Κατηγορία', 'Τύποι όπλων', 'Προς επισκευή']) expect(text, word).toContain(word);
    await act(async () => btn('Προς επισκευή')!.click());
    expect(document.body.textContent).toContain('Κανένα είδος δεν ταιριάζει.');
    expect(btn('Καθάρισε αναζήτηση και φίλτρα')).toBeTruthy();
  });
  it('488 weapons: only the rows in view are drawn', async () => {
    const s = fakeState(2);
    s.assets = Array.from({ length: 488 }, (_, i) => ({
      id: 'm' + i,
      cat: 'tyfekia',
      type: 'G3A3',
      no: 'ΤΣΤ-' + (1000 + i),
      rack: 'Α',
      wpos: String(i),
      state: 'ok' as const,
    }));
    await show(s);
    const drawn = document.body.querySelectorAll('[data-asset-row]').length;
    expect(drawn).toBeGreaterThan(0);
    expect(drawn).toBeLessThan(80);
  });
});
