// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PC.4a (mockup C7): the step «Στο χαρτί» of «Νέα υπηρεσία»: the order list with ▲ ▼, «Παράλειψη», the papers, and the map that opens after
// the save (Q17 = «wait»). The wizard «Οδηγός υπηρεσιών» keeps its 4 steps. Fake data only.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Command } from '../src/shared/commands';
import { blocksOf } from '../src/core/model/settingsAccess';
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

/** A unit with its own services Excel and a finished map in which the first real service has one seat cell. */
function withUnitExcel() {
  const base = fakeState(10);
  const first = blocksOf(base.settings, 'sven').find((b) => b.kind !== 'ly')!;
  const map = { id: 'm1', kind: 'services', phase: 'sven', name: 'ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ', sheet: 'ΚΥ', hash: 'h', done: true, slots: [{ ref: 'D5', t: 'seat', k: first.posts[0].k, part: 'who' }] };
  return { state: { ...base, settings: { ...base.settings, forms: { froura: { file: 'C:/x/ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ.xlsx' } }, cellMaps: [map] as never } }, first };
}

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
const aria = async (label: string) => { const b = document.body.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement; expect(b, label).toBeTruthy(); await act(async () => { b.click(); }); };
const type = async (id: string, v: string) => { const el = document.getElementById(id) as HTMLInputElement; expect(el, id).toBeTruthy(); await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }); };
const names = () => [...document.body.querySelectorAll('.place__name')].map((x) => x.textContent);
const step = async (t: string) => { const b = [...document.body.querySelectorAll('.new-steps__btn')].find((x) => x.textContent?.includes(t)) as HTMLButtonElement; expect(b, t).toBeTruthy(); await act(async () => { b.click(); }); };
const toPlace = async (name = 'Πύλη') => { await type('nb-n', name); await step('Στο χαρτί'); };

describe('«Νέα υπηρεσία»: το βήμα «Στο χαρτί»', () => {
  it('υπάρχει πέμπτο βήμα πριν τον έλεγχο, με τη λίστα της ΦΡΟΥΡΑ και τη νέα υπηρεσία «νέα» στο τέλος', async () => {
    await show();
    const steps = [...document.body.querySelectorAll('.new-steps__btn')].map((x) => x.textContent);
    expect(steps).toEqual(['1Όνομα και θέσεις', '2Ώρες', '3Όπλο', '4Στο χαρτί', '5Έλεγχος']);
    await toPlace();
    expect(text()).toContain('Πού μπαίνει η «Πύλη» στο χαρτί;');
    expect(text()).toContain('Σειρά στη ΦΡΟΥΡΑ');
    expect(text()).toContain('Σε ποια χαρτιά');
    expect(text()).toContain('το έντυπο της εφαρμογής');
    expect(text()).not.toContain('το Excel της μονάδας');
    expect(names().at(-1)).toBe('Πύλη');
    expect(document.body.querySelector('.place__tag')?.textContent).toBe('νέα');
  });
  it('▲ ▼ κουνούν τη νέα υπηρεσία, και η αποθήκευση στέλνει `at`· χωρίς κίνηση δεν στέλνει τίποτα', async () => {
    const a = await show();
    await toPlace();
    const before = names();
    await aria('Πιο πάνω');
    const after = names();
    expect(after.indexOf('Πύλη')).toBe(before.indexOf('Πύλη') - 1);
    await aria('Πιο κάτω');
    expect(names()).toEqual(before);
    await step('Έλεγχος'); await click('Προσθήκη');
    expect(a.runs).toHaveLength(1);
    expect((a.runs[0] as any).at).toBeUndefined();
  });
  it('μετά το ▲ η εντολή έχει `at` (ΜΙΑ εντολή)', async () => {
    const a = await show();
    await toPlace();
    await aria('Πιο πάνω');
    await step('Έλεγχος'); await click('Προσθήκη');
    expect(a.runs).toHaveLength(1);
    expect(a.runs[0]).toMatchObject({ t: 'addBlock', name: 'Πύλη' });
    expect(typeof (a.runs[0] as any).at).toBe('number');
  });
  it('«Παράλειψη» γυρνά στον έλεγχο και ξεχνά ό,τι κουνήθηκε: ούτε `at`, ούτε χάρτης', async () => {
    const { state } = withUnitExcel();
    const a = await show(state);
    await toPlace();
    await aria('Πιο πάνω');
    await click('Παράλειψη');
    expect(btn('Προσθήκη')).toBeTruthy();
    await click('Προσθήκη');
    expect((a.runs[0] as any).at).toBeUndefined();
    expect(a.maps).toHaveLength(0);
  });
});

describe('«Νέα υπηρεσία»: το Excel της μονάδας', () => {
  it('με αρχείο και έτοιμο χάρτη η γραμμή του Excel φαίνεται, με τη γραμμή της «Όπως η υπηρεσία…» και τη φράση για τον χάρτη', async () => {
    const { state, first } = withUnitExcel();
    await show(state);
    await toPlace();
    expect(text()).toContain('το Excel της μονάδας');
    expect(text()).toContain('ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ.xlsx');
    expect(text()).toContain('1 νέα γραμμή κάτω από τη 5');
    expect(text()).toContain('Μετά την αποθήκευση ανοίγει ο χάρτης για να δεις τις προτάσεις.');
    expect(text()).toContain('Όπως η υπηρεσία ' + first.name);
  });
  it('μετά την αποθήκευση ανοίγει ο χάρτης της φόρμας με το αντίγραφο που περιμένει· το αρχείο δεν γράφεται', async () => {
    const { state, first } = withUnitExcel();
    const a = await show(state);
    await toPlace();
    await step('Έλεγχος'); await click('Προσθήκη');
    expect(a.runs).toHaveLength(1);
    expect(a.maps).toHaveLength(1);
    expect(a.maps[0][0]).toBe('froura');
    expect(a.maps[0][1]).toMatchObject({ pending: { phase: 'sven', name: 'Πύλη', like: 'blk:' + first.id } });
  });
  it('χωρίς το τικ του Excel ο χάρτης δεν ανοίγει', async () => {
    const { state } = withUnitExcel();
    const a = await show(state);
    await toPlace();
    const box = document.getElementById('nb-excel') as HTMLInputElement;
    await act(async () => { box.click(); });
    await step('Έλεγχος'); await click('Προσθήκη');
    expect(a.maps).toHaveLength(0);
  });
});
