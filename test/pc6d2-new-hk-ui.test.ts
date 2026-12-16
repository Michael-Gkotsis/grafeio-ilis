// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PC.6d2 (mockups C15–C17): the route param `hknew` opens «Νέα ΗΚΑΙ», the 5 steps, ticks change the picture, the save makes one form.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Command } from '../src/shared/commands';
import { NavCtx, ScopeCtx, StoreCtx, type Nav } from '../src/renderer/shared/model';
import { NewHkHost } from '../src/renderer/pages/hkai/ui/NewHkHost';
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

function Nav2({ start, gos, children }: { start: Record<string, unknown>; gos: unknown[][]; children?: React.ReactNode }) {
  const [params, setParams] = useState<Record<string, unknown>>(start);
  const nav: Nav = { view: 'hkai', params, go: (...a: unknown[]) => { gos.push(a); }, set: (p) => setParams((o) => Object.fromEntries(Object.entries({ ...o, ...p }).filter(([, v]) => v !== undefined))), declare: () => undefined, note: () => undefined, openPerson: () => undefined, openCadre: () => undefined, guard: (go) => go(), setDirty: () => undefined } as Nav;
  return React.createElement(NavCtx.Provider, { value: nav }, children, React.createElement('i', { id: 'prm', 'data-p': JSON.stringify(params) }));
}
async function show(params: Record<string, unknown>, o: { office?: unknown; fail?: boolean; state?: any } = {}) {
  const runs: Command[] = [], builds: any[] = [], gos: unknown[][] = [];
  (window as any).api = { repBuild: async (opts: any, kind: string) => { builds.push({ opts, kind }); return o.fail ? { ok: false, error: 'Δεν έγινε το αρχείο.' } : { ok: true, file: 'new.xlsx', mtime: 5, sheet: 'ΚΑΤΑΣΤΑΣΗ', head: 3, cols: opts.cols.map((c: any, i: number) => ({ c: i + 1, f: 'col', h: c.h })), cells: [] }; } };
  const store: any = { state: o.state ?? fakeState(12), today: '2026-12-15', tomorrow: '2026-12-16', run: async (c: Command) => { runs.push(c); return o.state ?? fakeState(12); }, refresh: async () => {}, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: { outputDir: 'C:\\x' }, audit: [] };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const el = React.createElement(ScopeCtx.Provider, { value: { office: o.office ?? null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {} } as any }, React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(Nav2, { start: params, gos }, React.createElement(NewHkHost)))));
  await act(async () => { root!.render(el); });
  for (let i = 0; i < 100 && params.hknew && !o.office && !text().includes('Νέα ΗΚΑΙ'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
  return { runs, builds, gos };
}
const text = () => document.body.textContent || '';
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const tick = async (label: string) => { const l = [...document.body.querySelectorAll('label.hknew__tick')].find((x) => x.textContent?.trim().startsWith(label)); expect(l, label).toBeTruthy(); await act(async () => { (l!.querySelector('input') as HTMLInputElement).click(); }); };
const heads = () => [...document.body.querySelectorAll('.hknew__table thead .hknew__tr:last-child .hknew__th')].map((x) => x.textContent);
const params = () => JSON.parse(document.getElementById('prm')!.dataset.p!);
const setInput = async (el: HTMLInputElement, v: string) => { await act(async () => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }); };

describe('«Νέα ΗΚΑΙ»', () => {
  it('δεν ανοίγει χωρίς την παράμετρο hknew ούτε σε γραφείο μόνο για ανάγνωση', async () => {
    await show({});
    expect(document.querySelector('.hknew')).toBeNull();
    await act(async () => root!.unmount()); host!.remove();
    await show({ hknew: '1' }, { office: { id: 'x' } });
    expect(text()).not.toContain('Νέα ΗΚΑΙ');
  });
  it('βήμα 1: οι τρεις αρχές, το όνομα, η λέξη και η εικόνα με τον τίτλο της μέρας', async () => {
    await show({ hknew: '1' });
    expect(text()).toContain('Νέα ΗΚΑΙ · Βήμα 1 από 5');
    expect(text()).toContain('Από πού ξεκινάς;');
    for (const w of ['Από το μηδέν', 'Από την ΗΚΑΙ της εφαρμογής', 'Από το Excel της μονάδας', 'Μόνο στρατιώτες', 'A4 οριζόντιο', 'A4 όρθιο']) expect(text()).toContain(w);
    expect(document.querySelector('.hknew__title')!.textContent).toBe('ΗΚΑΙ · ΤΡΙΤΗ 15/12/2026');
    const name = document.body.querySelector('input[placeholder]') as HTMLInputElement;
    await setInput(name, 'ΗΚΑΙ ασκήσεως');
    expect(document.querySelector('.hknew__title')!.textContent).toBe('ΗΚΑΙ ΑΣΚΗΣΕΩΣ · ΤΡΙΤΗ 15/12/2026');
    await click('ΗΚΑΛ');
    expect(text()).toContain('Νέα ΗΚΑΛ · Βήμα 1');
    expect(btn('‹ Πίσω')).toBeUndefined();
  });
  it('«Από το Excel της μονάδας» κλείνει το παράθυρο και ανοίγει τον Οδηγό ΗΚΑΙ', async () => {
    await show({ hknew: '1' });
    await click('Από το Excel');
    expect(params()).toEqual({ hkwiz: '1' });
    expect(document.querySelector('.hknew')).toBeNull();
  });
  it('βήμα 2: χωρίς στήλη δεν πας παρακάτω· ένα τικ βάζει στήλη στην εικόνα', async () => {
    await show({ hknew: '1' });
    await click('Επόμενο');
    expect(text()).toContain('Ποιες στήλες έχει;');
    expect(text()).toContain('Καταστάσεις της ΗΚΑΙ');
    expect(text()).toContain('Τιμές της εφαρμογής');
    expect(text()).toContain('Διάλεξε τουλάχιστον μία στήλη.');
    expect(btn('Επόμενο')!.disabled).toBe(true);
    expect(heads()).toEqual(['ΒΑΘΜΟΣ', 'ΣΥΝΟΛΟ ΔΥΝΑΜΗΣ']);
    await tick('Υπηρεσία εντός στρατοπέδου');
    expect(heads().length).toBe(3);
    await tick('Εξοδούχοι');
    expect(heads().length).toBe(4);
    expect(text()).not.toContain('Διάλεξε τουλάχιστον');
    expect(btn('Επόμενο')!.disabled).toBe(false);
    await tick('Ελεύθεροι υπηρεσίας');
    const order = () => heads().filter((h) => h === 'ΥΠΗΡ.' || h === 'ΕΥ');
    expect(order()).toEqual(['ΥΠΗΡ.', 'ΕΥ']);
    for (let i = 0; i < 2; i++) await act(async () => { (document.body.querySelector('[aria-label^="Πάνω: Ελεύθεροι"]') as HTMLButtonElement).click(); });
    expect(order()).toEqual(['ΕΥ', 'ΥΠΗΡ.']);
  });
  it('τα βήματα 3 και 4: γραμμές με αριθμούς της μέρας, ομάδες, σύνολα', async () => {
    await show({ hknew: '1' });
    await click('Από την ΗΚΑΙ της εφαρμογής');
    await click('Επόμενο'); await click('Επόμενο');
    expect(text()).toContain('Ποιες γραμμές έχει;');
    expect(text()).toContain('Μία γραμμή για κάθε');
    expect([...document.querySelectorAll('.hknew__list .hknew__td--label')].map((x) => x.textContent)).toContain('Στρατιώτες');
    await click('Ομάδα βαθμών');
    expect(btn('Επόμενο')!.disabled).toBe(true);
    await click('+ Νέα ομάδα');
    expect(text()).toContain('Κάθε ομάδα θέλει όνομα');
    await tick('Στρατιώτες');
    expect(btn('Επόμενο')!.disabled).toBe(false);
    expect(document.querySelector('.hknew__table')!.textContent).toContain('Ομάδα 1');
    await click('Επόμενο');
    expect(text()).toContain('Ομάδες και σύνολα');
    expect(text()).toContain('Γενικό σύνολο: υπάρχει πάντα.');
    const before = document.querySelectorAll('.hknew__table .hknew__tr').length;
    await tick('Σύνολο αξιωματικών');
    expect(document.querySelectorAll('.hknew__table .hknew__tr').length).toBeLessThan(before + 1);
    await click('Ως αριθμοί');
    expect(btn('Ως αριθμοί')!.getAttribute('aria-pressed')).toBe('true');
  });
  it('βήμα 5 και αποθήκευση: ένα repBuild, ένα setSettings με έντυπο που έχει hk, και ανοίγει το έντυπο', async () => {
    const { runs, builds, gos } = await show({ hknew: '1' });
    await click('Από την ΗΚΑΙ της εφαρμογής');
    await setInput(document.body.querySelector('input[placeholder]') as HTMLInputElement, 'ΗΚΑΙ ΑΣΚΗΣΗΣ');
    for (let i = 0; i < 4; i++) await click('Επόμενο');
    expect(text()).toContain('Κάθε άτομο της μέρας μετρά μία φορά');
    expect(text()).toContain('Όπως τα άλλα έντυπα');
    expect(text()).toContain('Υπογραφές');
    expect(btn('Επόμενο')).toBeUndefined();
    await click('Φτιάξε την ΗΚΑΙ');
    expect(builds).toHaveLength(1);
    expect(builds[0].kind).toBe('blank');
    expect(runs).toHaveLength(1);
    const c = runs[0] as any;
    expect(c.t).toBe('setSettings');
    expect(c.settings.reports).toHaveLength(1);
    expect(c.settings.reportTpls).toHaveLength(1);
    const f = c.settings.reports[0];
    expect(f.name).toBe('ΗΚΑΙ ΑΣΚΗΣΗΣ');
    expect(f.hk).toMatchObject({ word: 'ΗΚΑΙ', who: 'all', rows: { by: 'rank' } });
    expect(f.hk.cols.length).toBeGreaterThan(5);
    expect(f.tpl).toBe(c.settings.reportTpls[0].id);
    expect(gos[0][0]).toBe('reports');
    expect(JSON.stringify(gos[0][1])).toContain(f.id);
    expect(document.querySelector('.hknew')).toBeNull();
  });
  it('σφάλμα του repBuild: το παράθυρο μένει ανοιχτό και δεν γράφεται τίποτα', async () => {
    const { runs, gos } = await show({ hknew: '1' }, { fail: true });
    await click('Από την ΗΚΑΙ της εφαρμογής');
    for (let i = 0; i < 4; i++) await click('Επόμενο');
    await click('Φτιάξε την ΗΚΑΙ');
    expect(text()).toContain('Δεν έγινε το αρχείο.');
    expect(runs).toHaveLength(0);
    expect(gos).toHaveLength(0);
    expect(document.querySelector('.hknew')).not.toBeNull();
  });
});

describe('«Νέα ΗΚΑΙ»: αλλαγή του έντυπου που υπάρχει', () => {
  const edState = () => {
    const st: any = fakeState(12);
    const mk = (id: string, tpl: string, name: string) => ({ id, name, tpl, kind: 'blank', sheet: 'S', head: 3, cols: [], cells: [], pick: { from: 'all', mode: 'all', n: 4 }, sort: 'name', day: 'today', out: 'file', daily: true, hdId: 'follow', sigs: [{ id: 'g' }], dir: 'C:\\Χ', hk: { word: 'ΗΚΑΛ', who: 'soldiers', cols: [{ k: 'state', col: 'yp' }, { k: 'state', col: 'ey' }], rows: { by: 'rank' }, totals: { total: true } } });
    st.settings.reports = [mk('h1', 't1', 'ΗΚΑΛ ΑΣΚΗΣΗΣ'), { ...mk('h2', 't2', 'Άλλο'), hk: undefined }];
    st.settings.reportTpls = [{ id: 't1', name: 'ΗΚΑΛ ΑΣΚΗΣΗΣ', file: 'old.xlsx', built: { land: false }, mtime: 1 }, { id: 't2', name: 'Άλλο', file: 'x.xlsx' }];
    return st;
  };
  it('hknew=<id> ανοίγει με τις στήλες του έντυπου, τίτλο «Άλλαξε την…» και χωρίς τις τρεις αρχές', async () => {
    await show({ hknew: 'h1' }, { state: edState() });
    expect(text()).toContain('Άλλαξε την ΗΚΑΛ · Βήμα 1 από 5');
    expect(text()).not.toContain('Από το μηδέν');
    expect((document.body.querySelector('input[placeholder]') as HTMLInputElement).value).toBe('ΗΚΑΛ ΑΣΚΗΣΗΣ');
    expect(btn('A4 όρθιο')!.getAttribute('aria-pressed')).toBe('true');
    expect(btn('Μόνο στρατιώτες')!.getAttribute('aria-pressed')).toBe('true');
    expect(heads().length).toBe(4);
  });
  it('άγνωστο id ή έντυπο χωρίς hk: το παράθυρο δεν ανοίγει και η παράμετρος φεύγει', async () => {
    await show({ hknew: 'nope' }, { state: edState() });
    expect(document.querySelector('.hknew')).toBeNull();
    expect(params()).toEqual({});
    await act(async () => root!.unmount()); host!.remove();
    await show({ hknew: 'h2' }, { state: edState() });
    expect(document.querySelector('.hknew')).toBeNull();
    expect(params()).toEqual({});
  });
  it('«Αποθήκευση»: ένα repBuild, ένα setSettings που αλλάζει ΜΟΝΟ αυτό το έντυπο και το πρότυπό του', async () => {
    const { runs, builds, gos } = await show({ hknew: 'h1' }, { state: edState() });
    await click('Επόμενο');
    await tick('Ελεύθεροι υπηρεσίας');
    for (let i = 0; i < 3; i++) await click('Επόμενο');
    expect(btn('Φτιάξε')).toBeUndefined();
    await click('Αποθήκευση');
    expect(builds).toHaveLength(1);
    expect(runs).toHaveLength(1);
    const c = runs[0] as any;
    expect(c.t).toBe('setSettings');
    expect(c.settings.reports).toHaveLength(2);
    const [f, other] = c.settings.reports;
    expect(f).toMatchObject({ id: 'h1', name: 'ΗΚΑΛ ΑΣΚΗΣΗΣ', tpl: 't1', dir: 'C:\\Χ', hdId: 'follow', daily: true, sigs: [{ id: 'g' }] });
    expect(f.hk.cols).toEqual([{ k: 'state', col: 'yp' }]); // «ey» was ticked, the tick took it out
    expect(f.hk.word).toBe('ΗΚΑΛ');
    expect(other.id).toBe('h2');
    expect(c.settings.reportTpls).toHaveLength(2);
    expect(c.settings.reportTpls[0]).toMatchObject({ id: 't1', file: 'new.xlsx' });
    expect(c.settings.reportTpls[1].id).toBe('t2');
    expect(gos[0][0]).toBe('reports');
    expect(document.querySelector('.hknew')).toBeNull();
  });
});
