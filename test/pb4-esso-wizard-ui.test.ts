// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PB.4a (mockups A22-A25): «Νέα ΕΣΣΟ…» is a whole-window wizard of 5 steps; the start button opens only after «Κατάλαβα».
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NewEssoWizard } from '../src/renderer/pages/settings/ui/sections/NewEssoWizard';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import type { EssoInfo, EssoStart } from '../src/shared/api';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const info: EssoInfo = { archiveRoot: 'C:\\Αρχείο', newRoot: 'C:\\Νέα', people: 12, files: [], outDirs: ['C:\\Χαρτιά'] } as unknown as EssoInfo;
const text = () => document.body.textContent || '';
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };

async function open() {
  const starts: EssoStart[] = [];
  (window as any).api = { essoStart: async (o: EssoStart) => { starts.push(o); return { ok: true, archive: 'a', dir: 'd', files: [], warnings: [] }; }, essoDir: async () => null, essoRoster: async () => null };
  const state = fakeState(6);
  state.settings = { ...state.settings, rooms: { n: 0, per: 4 }, essos: { s: 'Γ', y: 2026, from: '2026-09-17' } }; // PB.4b: a unit with no rooms has no step «Θάλαμοι», so these stay the 5 steps of PB.4a
  const store: any = { state, today: '2026-12-16', tomorrow: '2026-12-17', run: async () => state, refresh: async () => {}, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: {}, audit: [] };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const done: unknown[] = [];
  const el = React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(StatefulNav, null, React.createElement(NewEssoWizard, { info, onClose() {}, onDone: (r) => done.push(r) }))));
  await act(async () => { root!.render(el); });
  return { starts, done };
}

describe('«Νέα ΕΣΣΟ» wizard', () => {
  it('step 1 is a list: the running series, the next ones with the first marked, and the link to the list', async () => {
    await open();
    expect(text()).toContain('Νέα ΕΣΣΟ · Βήμα 1 από 5');
    for (const s of ['ΕΣΣΟ', 'Στρατιώτες', 'Ποιοι μένουν;', 'Αρχείο τωρινής', 'Έλεγχος']) expect(text()).toContain(s);
    expect(text()).not.toContain('Θάλαμοι');
    expect(text()).toContain('ΤΩΡΙΝΗ');
    expect(text()).toContain('από 17/09/2026');
    expect(text()).toContain('ΕΠΟΜΕΝΕΣ');
    expect(text()).toContain('προτείνεται');
    expect(text()).toContain('Διαχείριση λίστας…');
    expect(text()).toContain('Τέλος εκπαίδευσης (προαιρετικό)');
    const radios = [...document.body.querySelectorAll('input[type=radio]')] as HTMLInputElement[];
    expect(radios).toHaveLength(5);
    expect(radios.map((r) => r.checked)).toEqual([false, true, false, false, false]);
    expect(document.body.querySelector('details.essowiz__fold')?.textContent).toContain('Ίδια με τώρα');
  });
  it('walks the five steps; the start button stays closed until «Κατάλαβα»; the start is as before', async () => {
    const { starts, done } = await open();
    await act(async () => { (document.body.querySelectorAll('input[type=radio]')[3] as HTMLInputElement).click(); });
    await click('Συνέχεια'); expect(text()).toContain('Βήμα 2 από 5'); expect(text()).toContain('Φάκελος για τα Excel της νέας ΕΣΣΟ'); expect(text()).toContain('Νέο, χωρίς στρατιώτες');
    await click('Συνέχεια'); expect(text()).toContain('Ποιοι μένουν;');
    await click('Συνέχεια'); expect(text()).toContain('Φάκελος αρχείου ΕΣΣΟ');
    await click('Συνέχεια'); expect(text()).toContain('Βήμα 5 από 5');
    expect(text()).toContain('Άλλαξε');
    const start = btn('Ξεκίνα την')!;
    expect(start.textContent).toContain('Β΄ ΕΣΣΟ 2027');
    expect(start.disabled).toBe(true);
    await click('Ξεκίνα την'); expect(starts).toHaveLength(0);
    const ack = document.body.querySelector('.rule input') as HTMLInputElement;
    expect(ack.closest('.rule')!.textContent).toContain('Κατάλαβα: φεύγουν 6 στρατιώτες της τωρινής ΕΣΣΟ');
    await act(async () => { ack.click(); });
    expect(btn('Ξεκίνα την')!.disabled).toBe(false);
    await click('Ξεκίνα την');
    expect(starts).toHaveLength(1);
    expect(starts[0]).toMatchObject({ esso: { s: 'Β', y: 2027 }, archiveRoot: 'C:\\Αρχείο' });
    expect(starts[0].esso).not.toHaveProperty('end');
    expect(starts[0].roster).toBeUndefined();
    expect(done).toHaveLength(1);
  });
  it('«Άλλαξε» of the check goes back to its step', async () => {
    await open();
    for (let i = 0; i < 4; i++) await click('Συνέχεια');
    await act(async () => { ([...document.body.querySelectorAll('.essowiz__line button')][2] as HTMLButtonElement).click(); });
    expect(text()).toContain('Βήμα 3 από 5');
  });
  it('the end of training typed in step 1 goes into the start', async () => {
    const { starts } = await open();
    const input = document.body.querySelector('#ne-end') as HTMLInputElement;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => { input.focus(); set.call(input, '05/02/2027'); input.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { input.blur(); });
    for (let i = 0; i < 4; i++) await click('Συνέχεια');
    expect(text()).toContain('Τέλος εκπαίδευσης 05/02/2027');
    await act(async () => { (document.body.querySelector('.rule input') as HTMLInputElement).click(); });
    await click('Ξεκίνα την');
    expect(starts[0].esso).toEqual({ s: 'Δ', y: 2026, end: '2027-02-05' });
  });
});
