// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PB.2b: «Πυροβολαρχία / Μοίρα» on the screens: the first-start tile, the step 1 of the «Οδηγός ΗΚΑΙ» (the form of the app is
// off), the banner of the ΗΚΑΙ screen, and the stop window of an export that has no form of the app. Fake names only.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Command } from '../src/shared/commands';
import { emptyState, type AppState } from '../src/core/model/state';
import type { OrgFile } from '../src/core/org';
import { FirstStartDialog } from '../src/renderer/features/first-start';
import { setUnitKind } from '../src/core/model/unit';
import { OwnOnlyNote, ownOnlyNow } from '../src/renderer/pages/hkai/ui/OwnOnlyNote';
import { HkWizardHost } from '../src/renderer/pages/hkai/ui/HkWizardHost';
import { ExportProvider, NavCtx, OrgCtx, ScopeCtx, StoreCtx, useExport } from '../src/renderer/shared/model';
import { RealPreview } from '../src/renderer/widgets/real-preview';
import { ToastProvider } from '../src/renderer/ui';
import { StatefulNav } from './support/stateful-nav';
import { waitUntil } from './support/wait';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { setUnitKind(null); if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const text = () => document.body.textContent || '';
const pyrState = (file?: string): AppState => { const s = emptyState(); return { ...s, settings: { ...s.settings, unitKind: 'pyr', ...(file ? { forms: { hkai: { file } } } : {}) } }; };
const mountEl = async (el: React.ReactElement) => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); await act(async () => { root!.render(el); }); };
const storeOf = (state: AppState, runs: Command[] = []): any => ({ state, today: '2026-12-15', tomorrow: '2026-12-16', run: async (c: Command) => { runs.push(c); return state; }, refresh: async () => {}, sync: async () => {}, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: { outputDir: 'C:\\Έγγραφα' }, audit: [] });

describe('«Πρώτο άνοιγμα», βήμα 4', () => {
  it('τρία κουτιά με το «νέο» στο τρίτο· η Πυροβολαρχία γράφει ΗΚΑΠ και τις γραμμές του Λόχου', async () => {
    const org: OrgFile = { self: { id: 'a', level: 'company', name: '' }, children: [], remindDays: 3 };
    (window as any).api = { orgSet: async () => ({ ok: true, org }), orgOpenInvite: async () => null };
    const nav: any = { view: 'home', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} };
    await mountEl(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: storeOf(emptyState()) }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(FirstStartDialog, { onClose() {}, bring: null }))))));
    await click('Επόμενο'); await click('Μονάδα (συνεχής ροή)'); await click('Επόμενο'); await click('Επόμενο');
    expect(text()).toContain('Τι μονάδα είστε;');
    expect(btn('Ίλη / Επιλαρχία')).toBeTruthy(); expect(btn('Λόχος / Τάγμα')).toBeTruthy();
    expect(btn('Πυροβολαρχία / Μοίρα')!.textContent).toContain('νέο');
    expect(document.body.querySelectorAll('.fs-tile__badge').length).toBe(1);
    expect(text()).not.toContain('Άλλο…');
    await click('Πυροβολαρχία / Μοίρα');
    expect(text()).toContain('Με «Πυροβολαρχία» η εφαρμογή γράφει:');
    expect(text()).toContain('ΗΚΑΠ (Ημερήσια Κατάσταση Αναφοράς Πυροβολαρχίας)');
    expect(text()).toContain('«Πυροβολαρχία», «Όλη η Πυροβολαρχία»');
    expect(text()).toContain('Ταγματάρχες, Λοχαγοί, Υπολοχαγοί-Ανθυπολοχαγοί');
  });
});

describe('«Οδηγός ΗΚΑΠ», βήμα 1', () => {
  async function wizard(state: AppState) {
    setUnitKind(state.settings); // the store does it in the app
    (window as any).api = { formPreview: async () => ({ ok: false, error: 'x' }), formSave: async () => ({ ok: true }) };
    const scope: any = { office: null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {} };
    await mountEl(React.createElement(ScopeCtx.Provider, { value: scope }, React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: storeOf(state) }, React.createElement(StatefulNav, { start: { hkwiz: '1' } }, React.createElement(HkWizardHost))))));
    await waitUntil(() => text().includes('Οδηγός'), 'ο οδηγός άνοιξε');
  }
  it('τρίτο κουτί ΗΚΑΠ· με Πυροβολαρχία το «Το έντυπο της εφαρμογής» είναι κλειστό με το σημείωμα', async () => {
    await wizard(pyrState());
    expect(text()).toContain('Οδηγός ΗΚΑΠ · Βήμα 1 από 5');
    expect(btn('ΗΚΑΠ')!.textContent).toContain('Τώρα');
    const app = btn('Το έντυπο της εφαρμογής')!;
    expect(app.disabled).toBe(true);
    expect(app.getAttribute('aria-pressed')).toBe('false');
    expect(app.textContent).toContain('Η ΗΚΑΠ δεν έχει έντυπο της εφαρμογής. Διάλεξε το Excel της μονάδας.');
    expect(btn('Το Excel της μονάδας μου…')!.disabled).toBe(false);
  });
  it('με Ίλη το έντυπο της εφαρμογής μένει ανοιχτό', async () => {
    await wizard(emptyState());
    expect(btn('ΗΚΑΠ')).toBeTruthy();
    expect(btn('Το έντυπο της εφαρμογής')!.disabled).toBe(false);
  });
});

describe('η οθόνη ΗΚΑΙ και το παράθυρο της εξαγωγής', () => {
  it('ownOnlyNow: μόνο Πυροβολαρχία χωρίς δικό της αρχείο', () => {
    expect(ownOnlyNow(pyrState().settings)).toBe(true);
    expect(ownOnlyNow(pyrState('/x/ΗΚΑΠ.xlsx').settings)).toBe(false);
    expect(ownOnlyNow(emptyState().settings)).toBe(false);
  });
  it('το banner λέει «Η ΗΚΑΠ βγαίνει μόνο με το Excel της μονάδας» και το κουμπί ανοίγει το βήμα 1', async () => {
    await mountEl(React.createElement(StatefulNav, { start: {} }, React.createElement(OwnOnlyNote, { settings: pyrState().settings })));
    expect(text()).toContain('Η ΗΚΑΠ βγαίνει μόνο με το Excel της μονάδας');
    await click('Οδηγός ΗΚΑΠ…');
  });
  it('το banner λείπει σε Ίλη και σε Πυροβολαρχία με αρχείο', async () => {
    await mountEl(React.createElement(StatefulNav, { start: {} }, React.createElement(OwnOnlyNote, { settings: pyrState('/x/a.xlsx').settings })));
    expect(text()).toBe('');
  });
  const MSG = 'Η ΗΚΑΠ βγαίνει μόνο με το Excel της μονάδας. Διάλεξέ το στον Οδηγό ΗΚΑΠ.';
  const STOP = { form: 'hkai' as const, file: '', ownOnly: true as const };
  function Go() { const ex = useExport(); return React.createElement('button', { type: 'button', onClick: () => { ex('hkai', '2026-12-15', 'η ΗΚΑΠ'); } }, 'βγάλε'); }
  it('το παράθυρο δίνει «Οδηγός ΗΚΑΠ…» και ΟΧΙ «Βγάλ\' το με το έντυπο της εφαρμογής»', async () => {
    const gos: unknown[][] = []; const calls: unknown[] = [];
    (window as any).api = { exportFile: async (...a: unknown[]) => { calls.push(a); return { ok: false, error: MSG, checks: [{ level: 'err', text: MSG }], tplStop: STOP }; } };
    const nav: any = { view: 'hkai', params: {}, go: (...a: unknown[]) => gos.push(a), set() {}, guard: (f: () => void) => f(), setDirty() {} };
    await mountEl(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: storeOf(pyrState()) }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(ExportProvider, null, React.createElement(Go))))));
    await act(async () => { btn('βγάλε')!.click(); });
    await waitUntil(() => !!document.body.querySelector('[role=alertdialog]'), 'το παράθυρο άνοιξε');
    const dlg = document.body.querySelector('[role=alertdialog]')!.textContent!;
    expect(dlg).toContain('Η ΗΚΑΠ βγαίνει μόνο με το Excel της μονάδας');
    expect(dlg).toContain('Η ΗΚΑΠ δεν έχει έντυπο της εφαρμογής');
    expect(btn("Βγάλ' το με το έντυπο της εφαρμογής")).toBeUndefined();
    expect(btn('Άνοιξε τον χάρτη…')).toBeUndefined();
    await click('Οδηγός ΗΚΑΠ…');
    expect(gos).toEqual([['hkai', { hkwiz: '1' }]]);
    expect(calls.length).toBe(1);
  });
  it('η προεπισκόπηση δίνει τον λόγο και «Οδηγός ΗΚΑΠ…», όχι τον χάρτη', async () => {
    const gos: unknown[][] = [];
    (window as any).api = { formPreview: async () => ({ ok: false, error: MSG, tplStop: STOP }) };
    const nav: any = { view: 'hkai', params: {}, go: (...a: unknown[]) => gos.push(a), set() {}, guard: (f: () => void) => f(), setDirty() {} };
    await mountEl(React.createElement(StoreCtx.Provider, { value: storeOf(pyrState()) }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(RealPreview, { req: { kind: 'hkai', date: '2026-12-15' } }))));
    await waitUntil(() => text().includes('Η ΗΚΑΠ βγαίνει'), 'ο λόγος φάνηκε');
    expect(btn('Άνοιξε τον χάρτη…')).toBeUndefined();
    await click('Οδηγός ΗΚΑΠ…');
    expect(gos).toEqual([['hkai', { hkwiz: '1' }]]);
  });
});
