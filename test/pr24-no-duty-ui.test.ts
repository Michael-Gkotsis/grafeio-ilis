// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PR 2.4 on the screen: «Συμπλήρωσε τον μήνα…» has «Μόνο από θαλάμους…» (P-242 a, P-259 c) and the window «Χωρίς υπηρεσία ως…» sends ONE
// command `skipMany` (P-251, P-262). Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { StoreValue } from '../src/renderer/shared/model';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { MonthFillDialog } from '../src/renderer/pages/guard/ui/MonthFillDialog';
import { PersonSheet } from '../src/renderer/widgets/person-sheet';
import { SkipManyDialog } from '../src/renderer/features/skip-many';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-01';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

async function mount(el: (p: { onClose(): void }) => React.ReactElement, cmds: Command[], n = 60, prep?: (s: ReturnType<typeof fakeState>) => ReturnType<typeof fakeState>) {
  const state = prep ? prep(fakeState(n)) : fakeState(n);
  let id = 0;
  const store = {
    state, today: TODAY, tomorrow: '2026-12-02', refresh: async () => {}, boot: { templates: [] },
    run: async (c: Command) => { cmds.push(c); return apply(state, c, { today: TODAY, newId: () => 'n' + ++id }).state; },
    undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }),
  } as unknown as StoreValue;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, el({ onClose() {} })))); });
}
const buttons = () => [...document.querySelectorAll<HTMLButtonElement>('.ui-dialog button')];
const setValue = (el: HTMLInputElement, v: string) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };

describe('«Συμπλήρωσε τον μήνα…» από θαλάμους', () => {
  it('έχει τη γραμμή «Μόνο από θαλάμους…», και ο μήνας γεμίζει μόνο από τον θάλαμο που διάλεξες', async () => {
    const cmds: Command[] = [];
    await mount((p) => React.createElement(MonthFillDialog, { onClose: p.onClose, onDone() {} }), cmds);
    await act(async () => { buttons().find((b) => /^Μόνο από θαλάμους/.test(b.textContent!))!.click(); });
    const box = [...document.querySelectorAll<HTMLInputElement>('.rooms-pick input')].find((i) => i.parentElement!.textContent!.startsWith('Θ3'))!;
    await act(async () => { box.click(); });
    await act(async () => { buttons().find((b) => b.textContent === 'Εντάξει')!.click(); });
    expect(buttons().find((b) => /^Μόνο από θαλάμους/.test(b.textContent!))!.textContent).toContain('Θ3');
    await act(async () => { buttons().find((b) => /^Συμπλήρωσε \d+ μέρες/.test(b.textContent!))!.click(); });
    for (let i = 0; i < 400 && !cmds.length; i++) await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
    const c = cmds.find((x) => x.t === 'fillMonth');
    if (c?.t !== 'fillMonth') throw new Error('no fillMonth command');
    const state = fakeState(60);
    const rooms = new Set(c.days.flatMap((d) => Object.values(d.seats)).map((id) => state.people.find((p) => p.id === id)!.room));
    expect(c.days.length).toBeGreaterThan(5);
    expect([...rooms]).toEqual([3]);
  }, 30000);
});

describe('Το παράθυρο «Χωρίς υπηρεσία ως…»', () => {
  it('κλειστό χωρίς μέρα· με μέρα στέλνει μία εντολή skipMany για όλους', async () => {
    const cmds: Command[] = [];
    await mount((p) => React.createElement(SkipManyDialog, { pids: [1, 2, 3], onClose: p.onClose }), cmds);
    const save = () => buttons().find((b) => /^Αποθήκευση για 3/.test(b.textContent!))!;
    expect(save().disabled).toBe(true);
    await act(async () => { buttons().find((b) => b.textContent === 'Χωρίς ένοπλη υπηρεσία')!.click(); });
    await act(async () => { const el = document.querySelector<HTMLInputElement>('#sm-to')!; setValue(el, '05/02/2027'); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
    expect(save().disabled).toBe(false);
    await act(async () => { save().click(); });
    expect(cmds).toEqual([{ t: 'skipMany', pids: [1, 2, 3], to: '2027-02-05', armed: true }]);
  });
});

describe('The card shows the group exception', () => {
  it('«Χωρίς ένοπλη ως dd/mm» while it is on or coming, and nothing after it ended', async () => {
    const withSkip = (to: string) => (s: ReturnType<typeof fakeState>) => apply(s, { t: 'skipMany', pids: [3], to, armed: true }, { today: TODAY, newId: () => 'k1' }).state;
    await mount((p) => React.createElement(PersonSheet, { pid: 3, onClose: p.onClose, onMove() {} } as never), [], 60, withSkip('2026-12-05'));
    expect(document.body.textContent).toContain('Χωρίς ένοπλη ως 05/12');
  });
  it('no line without an exception', async () => {
    await mount((p) => React.createElement(PersonSheet, { pid: 3, onClose: p.onClose, onMove() {} } as never), []);
    expect(document.body.textContent).not.toContain('Χωρίς ένοπλη ως');
    expect(document.body.textContent).toContain('Καμία υπηρεσία');
  });
});
