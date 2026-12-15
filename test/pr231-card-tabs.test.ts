// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PR 2.31 (M-13, M-14) on the screen: the soldier card has the tab «Διοικητικά», «Στοιχεία» keeps the daily items, «Προσωπικά» has the
// family fields, and the card carries the grip and the page mark of its size. Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { StoreValue } from '../src/renderer/shared/model';
import { NavCtx, StoreCtx, type Nav } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { PersonSheet } from '../src/renderer/widgets/person-sheet';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-15';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

async function mount(cmds: Command[]) {
  let state = fakeState(8);
  state = { ...state, people: state.people.map((p) => (p.id === 2 ? { ...p, asm: '7771234', essos: '2026 Γ΄', matro: 'ΜΑΡΙΑ' } : p)) };
  const store = {
    state, today: TODAY, tomorrow: '2026-12-16', refresh: async () => {}, boot: { templates: [] },
    run: async (c: Command) => { cmds.push(c); return apply(state, c, { today: TODAY, newId: () => 'n' }).state; },
    undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }),
  } as unknown as StoreValue;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(NavCtx.Provider, { value: { guard: (f: () => void) => f() } as unknown as Nav }, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(PersonSheet, { pid: 2, onClose() {}, onMove() {} }))))); });
}
const tabs = () => [...document.querySelectorAll<HTMLElement>('[role="tab"]')];
const tabNames = () => tabs().map((t) => t.textContent!.replace(/ \(.*$/, ''));
const open = async (name: string) => { await act(async () => { tabs().find((t) => t.textContent!.startsWith(name))!.click(); }); };
const body = () => document.querySelector('.ui-sheet__body')!.textContent!;

describe('PR 2.31: the soldier card', () => {
  it('the tabs are Στοιχεία, Διοικητικά, Προσωπικά, Υπηρεσίες, Ιστορικό, Σημειώσεις', async () => {
    await mount([]);
    expect(tabNames()).toEqual(['Στοιχεία', 'Διοικητικά', 'Προσωπικά', 'Υπηρεσίες', 'Ιστορικό', 'Σημειώσεις']);
  });
  it('«Στοιχεία» keeps the daily items; the office items are in «Διοικητικά», with the same values', async () => {
    await mount([]);
    expect(body()).toContain('Τηλέφωνο');
    expect(body()).not.toContain('7771234');
    await open('Διοικητικά');
    const t = body();
    for (const w of ['ΑΣΜ', '7771234', 'ΕΣΣΟ', '2026 Γ΄', 'Αποσπασμένος', 'IBAN', 'ΑΜΚΑ', 'ΑΦΜ']) expect(t, w).toContain(w);
    expect(t).not.toContain('Μητρώνυμο');
  });
  it('«Προσωπικά» has the family fields with their tips and the saved value; a change saves ONE `setPersonal`', async () => {
    const cmds: Command[] = [];
    await mount(cmds);
    await open('Προσωπικά');
    const labels = [...document.querySelectorAll<HTMLElement>('.field__label')].map((l) => l.textContent!.trim());
    for (const w of ['Μητρώνυμο', 'Κατοικία διαμονής', 'Τηλέφωνο μητέρας', 'Τηλέφωνο πατέρα', 'E-mail', 'Θρήσκευμα']) expect(labels.some((l) => l.startsWith(w)), w).toBe(true);
    for (const w of ['Μητρώνυμο', 'Κατοικία διαμονής', 'Τηλέφωνο μητέρας', 'Τηλέφωνο πατέρα']) expect([...document.querySelectorAll<HTMLElement>('.field__label')].find((l) => l.textContent!.startsWith(w))!.getAttribute('data-ftip'), w).toBeTruthy();
    expect(labels.some((l) => l === 'IBAN')).toBe(false);
    const matro = document.getElementById('pr-matro') as HTMLInputElement;
    expect(matro.value).toBe('ΜΑΡΙΑ');
    const dad = document.getElementById('pr-dadPhone') as HTMLInputElement;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(dad, '69 0000 0002'); dad.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { dad.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); dad.blur(); });
    const sets = cmds.filter((c) => c.t === 'setPersonal');
    expect(sets.length).toBeGreaterThan(0);
    expect(sets[0]).toMatchObject({ t: 'setPersonal', pid: 2, dadPhone: '6900000002' });
  });
  it('the card marks the page and has the grip of its size', async () => {
    await mount([]);
    expect(document.documentElement.hasAttribute('data-card')).toBe(true);
    expect(document.querySelector('.card-grip')!.getAttribute('aria-label')).toBe('Μέγεθος καρτέλας');
    act(() => root!.unmount()); root = null;
    expect(document.documentElement.hasAttribute('data-card')).toBe(false);
  });
});
