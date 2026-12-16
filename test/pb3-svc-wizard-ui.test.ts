// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PB.3a (mockups A16-A21): the page opens the wizard by the route parameter `svcwiz`, two services are made with the real
// editor of «Νέα υπηρεσία», and «Τέλος: αποθήκευση» sends ONE command `addServices`. Fake data only.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Command } from '../src/shared/commands';
import { fakeState } from './fixtures';
import { SvcWizardSlot } from '../src/renderer/pages/guard/ui/SvcWizardSlot';
import { NavCtx, StoreCtx, MapOpenCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

async function show(params: Record<string, string> = { svcwiz: '1' }, settings: Record<string, unknown> = {}) {
  const runs: Command[] = [], sets: unknown[] = [], maps: unknown[] = [];
  const base = fakeState(10);
  const state = { ...base, settings: { ...base.settings, ...settings } };
  const store: any = { state, today: '2026-12-15', tomorrow: '2026-12-16', run: async (c: Command) => { runs.push(c); return state; }, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: {}, audit: [] };
  const nav: any = { view: 'guard', params, go() {}, set: (p: unknown) => sets.push(p), guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(MapOpenCtx.Provider, { value: (f: string) => maps.push(f) }, React.createElement(SvcWizardSlot))))));
  });
  // the wizard is a lazy chunk: wait for it (a loaded machine needs more than a few ms)
  for (let i = 0; i < 100 && params.svcwiz && !text().includes('Οδηγός υπηρεσιών'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  return { runs, sets, maps };
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const has = async (t: string) => { const b = [...document.body.querySelectorAll('button')].find((x) => x.textContent?.includes(t)) as HTMLButtonElement | undefined; expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const text = () => document.body.textContent || '';
const type = async (id: string, v: string) => { const el = document.getElementById(id) as HTMLInputElement; expect(el, id).toBeTruthy(); await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }); };
/** One service through the 4 steps, ending on the last step. */
async function make(name: string) {
  await type('sw-n', name);
  await click('Επόμενο'); await click('Επόμενο'); await click('Επόμενο');
}

describe('«Οδηγός υπηρεσιών»: ανοίγει με παράμετρο', () => {
  it('χωρίς την παράμετρο δεν σχεδιάζει τίποτα', async () => {
    await show({});
    expect(text()).not.toContain('Οδηγός υπηρεσιών');
  });
  it('με την παράμετρο ανοίγει στο στάδιο «Σετ»', async () => {
    await show();
    expect(text()).toContain('Οδηγός υπηρεσιών · Σετ');
    expect(text()).toContain('Στο σετ που ισχύει: ΣΒΕΝ');
    expect(text()).toContain('Νέο σετ υπηρεσιών');
    expect(text()).toContain('Τίποτα δεν αποθηκεύεται πριν το τέλος του οδηγού');
  });
  it('το «×» καθαρίζει την παράμετρο και δεν στέλνει καμία εντολή', async () => {
    const { runs, sets } = await show();
    await act(async () => { (document.querySelector('[aria-label="Κλείσιμο"]') as HTMLButtonElement).click(); });
    expect(sets).toEqual([{ svcwiz: undefined }]);
    expect(runs).toHaveLength(0);
  });
});

describe('«Οδηγός υπηρεσιών»: νέο σετ και δύο υπηρεσίες = ΜΙΑ εντολή', () => {
  it('νέο σετ: το «Επόμενο» κλείνει χωρίς όνομα· κενό σετ· δύο υπηρεσίες· έλεγχος· «Τέλος: αποθήκευση» = μία εντολή', async () => {
    const { runs } = await show();
    await click('Νέο σετ υπηρεσιών');
    expect(text()).toContain('Από την αρχή');
    expect(text()).toContain('Όπως ένα σετ που έχω');
    expect(text()).toContain('Μόνο φτιάξε το');
    expect(btn('Επόμενο: η πρώτη υπηρεσία')!.disabled).toBe(true);
    await type('sw-name', 'άσκηση δεκ');
    expect(btn('Επόμενο: η πρώτη υπηρεσία')!.disabled).toBe(false);
    await click('Επόμενο: η πρώτη υπηρεσία');
    expect(text()).toContain('Οδηγός υπηρεσιών · Υπηρεσίες');
    expect(text()).toContain('Υπηρεσίες του σετ');
    await make('Πύλη');
    expect(text()).toContain('«Πύλη»');
    expect(btn('+ Πρόσθεσε κι άλλη υπηρεσία')).toBeTruthy();
    expect(btn('Φτιάξε άλλη μία σαν αυτή…')).toBeTruthy();
    await click('+ Πρόσθεσε κι άλλη υπηρεσία');
    expect(text()).toContain('✓Πύλη · 1 θέση · άοπλη');
    await make('Σκοπιά Πυρομαχικών');
    await click('Τελείωσα');
    expect(text()).toContain('Οδηγός υπηρεσιών · Έντυπο και έλεγχος');
    expect(text()).toContain('2 υπηρεσίες · 2 θέσεις · 2 άοπλες');
    expect(text()).toContain('ΦΡΟΥΡΑ ΑΣΚΗΣΗ ΔΕΚ · από την αρχή');
    expect(text()).toContain('Το έντυπο της εφαρμογής');
    expect(runs).toHaveLength(0);
    await click('Τέλος: αποθήκευση');
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ t: 'addServices', set: { kind: 'new', name: 'άσκηση δεκ', from: 'sven', empty: true } });
    const svc = (runs[0] as any).services;
    expect(svc.map((x: any) => x.name)).toEqual(['Πύλη', 'Σκοπιά Πυρομαχικών']);
    expect(svc[0]).toMatchObject({ kind: 'other', armed: false, n: 1 });
    expect(svc[0].from).toBe('2026-12-16');
    expect(text()).toContain('Οι υπηρεσίες αποθηκεύτηκαν στο σετ ΦΡΟΥΡΑ ΑΣΚΗΣΗ ΔΕΚ');
    expect(btn('Άνοιξε τον χάρτη')).toBeUndefined();
  });
  it('στο σετ που ισχύει: «Φτιάξε άλλη μία σαν αυτή…» κρατά τις ρυθμίσεις χωρίς όνομα· ένα ανοιχτό από την αρχή μπορεί να ξανανοίξει', async () => {
    const { runs } = await show();
    await click('Επόμενο: η πρώτη υπηρεσία');
    await make('Πύλη');
    await click('Φτιάξε άλλη μία σαν αυτή…');
    expect((document.getElementById('sw-n') as HTMLInputElement).value).toBe('');
    await has('Πύλη · 1 θέση');
    expect((document.getElementById('sw-n') as HTMLInputElement).value).toBe('Πύλη');
    await click('Τελείωσα');
    await click('Τέλος: αποθήκευση');
    expect(runs).toHaveLength(1);
    expect((runs[0] as any).set).toEqual({ kind: 'current', phase: 'sven' });
    expect((runs[0] as any).services).toHaveLength(1);
  });
  it('μια κενή υπηρεσία που αφέθηκε αγνοείται: η λίστα και η εντολή έχουν μόνο τις έτοιμες', async () => {
    const { runs } = await show();
    await click('Επόμενο: η πρώτη υπηρεσία');
    await make('Πύλη');
    await click('+ Πρόσθεσε κι άλλη υπηρεσία');
    await has('Πύλη · 1 θέση');
    await click('Τελείωσα');
    expect(text()).toContain('1 υπηρεσία · 1 θέση · 1 άοπλη');
    await click('Τέλος: αποθήκευση');
    expect((runs[0] as any).services).toHaveLength(1);
  });
});

describe('«Οδηγός υπηρεσιών»: Excel της μονάδας', () => {
  it('με αρχείο για τη φόρμα του σετ, μετά την αποθήκευση υπάρχει «Άνοιξε τον χάρτη…» που ανοίγει τον χάρτη της φόρμας', async () => {
    const { maps } = await show({ svcwiz: '1' }, { forms: { froura: { file: 'C:/x/froura.xlsx' } } });
    await click('Επόμενο: η πρώτη υπηρεσία');
    await make('Πύλη');
    await click('Τελείωσα');
    expect(text()).toContain('Το Excel της μονάδας σου');
    await click('Τέλος: αποθήκευση');
    await click('Άνοιξε τον χάρτη');
    expect(maps).toEqual(['froura']);
  });
});
