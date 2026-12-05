// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// UX v2 step 2 (plan 4/12, mockups 46 and 47): the dialog «Συμπλήρωσε τον μήνα…» asks «Ποιες μέρες να γεμίσει η εφαρμογή;» with one
// sentence about what will be filled, and after the run says «Γέμισαν N από M θέσεις», shows three boxes and offers «Πάρ' το πίσω»
// (the one undo of the command). Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply } from '../src/shared/commands';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { MonthFillDialog } from '../src/renderer/pages/guard/ui/MonthFillDialog';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-01';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (Element.prototype as any).scrollIntoView = () => {};
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

async function mount(undone: string[]) {
  const state = fakeState(60);
  let n = 0;
  const store: any = {
    state, today: TODAY, tomorrow: '2026-12-02', refresh: async () => {}, boot: { templates: [] },
    run: async (c: any) => apply(state, c, { today: TODAY, newId: () => 'n' + ++n }).state,
    undoMark: () => ({ label: 'Αναίρεση', fn: () => undone.push('undo') }),
  };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(MonthFillDialog, { onClose() {}, onDone() {} })))); });
  return document.body;
}
const buttons = () => [...document.querySelectorAll<HTMLButtonElement>('.ui-dialog button')];

describe('το παράθυρο «Συμπλήρωσε τον μήνα…»', () => {
  it('ρωτά ποιες μέρες, λέει σε μία πρόταση τι θα γεμίσει και δεν έχει ακόμα «Πάρ\' το πίσω»', async () => {
    await mount([]);
    const t = document.body.textContent!;
    expect(t).toContain('Ποιες μέρες να γεμίσει η εφαρμογή;'); expect(t).toContain('Το υπόλοιπο του μήνα');
    expect(t).toMatch(/Θα γεμίσουν \d+ κενές θέσεις σε \d+ μέρες/); expect(t).toContain('Πριν ξεκινήσεις, βάλε ό,τι ξέρεις');
    expect(buttons().map(b => b.textContent)).not.toContain("Πάρ' το πίσω");
  });
  it('μετά τη συμπλήρωση λέει «Γέμισαν N από M θέσεις», δείχνει τρία κουτιά και το «Πάρ\' το πίσω» κάνει τη μία αναίρεση', async () => {
    const undone: string[] = [];
    await mount(undone);
    await act(async () => { buttons().find(b => /^Συμπλήρωσε \d+ μέρες/.test(b.textContent!))!.click(); });
    for (let i = 0; i < 400 && !document.body.textContent!.includes('Εντάξει'); i++) await act(async () => { await new Promise(r => setTimeout(r, 10)); });
    expect(document.querySelector('.ui-dialog h2, .ui-dialog [id$="title"]')?.textContent ?? document.body.textContent).toMatch(/Γέμισαν \d+ από τις \d+ θέσεις/);
    expect([...document.querySelectorAll('.month-fill__box span')].map(s => s.textContent)).toEqual(['μέρες γεμάτες', 'μέρες με κενές θέσεις', 'χωρίς άλλη επιλογή']);
    const back = buttons().find(b => b.textContent === "Πάρ' το πίσω")!;
    expect(back).toBeTruthy();
    await act(async () => { back.click(); });
    expect(undone).toEqual(['undo']);
  }, 30000);
});
