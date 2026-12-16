// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PC.6d3 (mockup C17): step 5 of «Νέα ΗΚΑΙ» has «Πίσω σελίδα» and «Χρήση»; the save writes hkaiOwn in the SAME setSettings; the line
// on «Στήσιμο» and the day screen; the delete of the form clears hkaiOwn. Fake names only.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Command } from '../src/shared/commands';
import { NavCtx, ScopeCtx, StoreCtx, type Nav } from '../src/renderer/shared/model';
import { NewHkHost } from '../src/renderer/pages/hkai/ui/NewHkHost';
import { HkOwnNote } from '../src/renderer/pages/hkai/ui/HkOwnNote';
import { hkOwnDropPatch, hkOwnFormOf } from '../src/core/hkai/hkOwnForm';
import { hkaiOwnPatch } from '../src/renderer/pages/hkai/model/newHkSave';
import { readHkTable } from '../src/core/hkai/hkTableDef';
import { ToastProvider } from '../src/renderer/ui';
import { fakeState } from './fixtures';
import { dayItems } from '../src/renderer/features/day-forms/model/items';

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
async function show(params: Record<string, unknown>, o: { office?: unknown; fail?: boolean; state?: any; note?: 'short' | 'full' } = {}) {
  const runs: Command[] = [], builds: any[] = [], gos: unknown[][] = [];
  (window as any).api = { repBuild: async (opts: any, kind: string) => { builds.push({ opts, kind }); return o.fail ? { ok: false, error: 'Δεν έγινε το αρχείο.' } : { ok: true, file: 'new.xlsx', mtime: 5, sheet: 'ΚΑΤΑΣΤΑΣΗ', head: 3, cols: opts.cols.map((c: any, i: number) => ({ c: i + 1, f: 'col', h: c.h })), cells: [] }; } };
  const store: any = { state: o.state ?? fakeState(12), today: '2026-12-15', tomorrow: '2026-12-16', run: async (c: Command) => { runs.push(c); return o.state ?? fakeState(12); }, refresh: async () => {}, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: { outputDir: 'C:\\x' }, audit: [] };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const el = React.createElement(ScopeCtx.Provider, { value: { office: o.office ?? null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {} } as any }, React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(Nav2, { start: params, gos }, React.createElement(o.note ? HkOwnNote : NewHkHost, o.note ? { short: o.note === 'short' } : null)))));
  await act(async () => { root!.render(el); });
  for (let i = 0; i < 100 && params.hknew && !o.office && !o.note && !text().includes('Νέα ΗΚΑΙ'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
  return { runs, builds, gos };
}
const text = () => document.body.textContent || '';
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const params = () => JSON.parse(document.getElementById('prm')!.dataset.p!);


const mk = (id: string, tpl: string, name: string, back?: 'app') => ({ id, name, tpl, kind: 'blank', sheet: 'S', head: 3, cols: [], cells: [], pick: { from: 'all', mode: 'all', n: 4 }, sort: 'name', day: 'today', out: 'file', hk: { word: 'ΗΚΑΙ', who: 'all', cols: [{ k: 'state', col: 'yp' }], rows: { by: 'rank' }, totals: { total: true }, ...(back ? { back } : {}) } });
const edState = (own?: string, file?: string) => {
  const st: any = fakeState(12);
  st.settings.reports = [mk('h1', 't1', 'ΗΚΑΙ ΑΣΚΗΣΗΣ', 'app'), mk('h2', 't2', 'ΑΛΛΗ')];
  st.settings.reportTpls = [{ id: 't1', name: 'a', file: 'a.xlsx', built: { land: true }, mtime: 1 }, { id: 't2', name: 'b', file: 'b.xlsx', built: { land: true }, mtime: 1 }];
  if (own) st.settings.hkaiOwn = own;
  if (file) st.settings.forms = { hkai: { file } };
  return st;
};
const pressed = (t: string) => btn(t)!.getAttribute('aria-pressed');

describe('the reader and the patches', () => {
  it('hk.back: only "app" is kept; the table without it stays as before', () => {
    const d = { who: 'all', cols: [{ k: 'state', col: 'yp' }], rows: { by: 'rank' }, totals: {} };
    expect(readHkTable({ ...d, back: 'app' })!.back).toBe('app');
    expect('back' in readHkTable({ ...d, back: 'x' })!).toBe(false);
    expect('back' in readHkTable(d)!).toBe(false);
  });
  it('hkOwnFormOf: the form, or null for a missing id, a gone form, a form with no readable hk', () => {
    const s = edState('h1').settings;
    expect(hkOwnFormOf(s)!.id).toBe('h1');
    expect(hkOwnFormOf({ ...s, hkaiOwn: undefined })).toBeNull();
    expect(hkOwnFormOf({ ...s, hkaiOwn: 'zz' })).toBeNull();
    expect(hkOwnFormOf({ ...s, reports: [{ ...s.reports![0], hk: undefined }] })).toBeNull();
  });
  it('the patches: set, clear only when it points at THIS form, nothing otherwise', () => {
    const s = edState('h1').settings;
    expect(hkaiOwnPatch(s, 'h2', true)).toEqual({ hkaiOwn: 'h2' });
    expect(hkaiOwnPatch(s, 'h1', false)).toEqual({ hkaiOwn: undefined });
    expect(hkaiOwnPatch(s, 'h2', false)).toEqual({});
    expect(hkOwnDropPatch(s, 'h1')).toEqual({ hkaiOwn: undefined });
    expect(hkOwnDropPatch(s, 'h2')).toEqual({});
  });
});

describe('«Τα χαρτιά της μέρας»', () => {
  const reps = (st: any) => dayItems(st, '2026-12-15', '2026-12-16').filter((x) => x.kind === 'rep').map((x) => x.rep!.id);
  const daily = (st: any) => { st.settings.reports = st.settings.reports.map((r: any) => ({ ...r, daily: true })); return st; };
  it('the form that comes out as the ΗΚΑΙ is not a line of its own; with the unit\'s own ΗΚΑΙ Excel it is', () => {
    expect(reps(daily(edState()))).toEqual(['h1', 'h2']);
    expect(reps(daily(edState('h1')))).toEqual(['h2']);
    expect(reps(daily(edState('h1', 'C:/x/hkai.xlsx')))).toEqual(['h1', 'h2']);
  });
});

describe('step 5: «Πίσω σελίδα» and «Χρήση»', () => {
  it('a new paper: the defaults are no back page and a second paper; the save writes nothing about hkaiOwn', async () => {
    const { runs } = await show({ hknew: '1' });
    await click('Από την ΗΚΑΙ της εφαρμογής');
    for (let i = 0; i < 4; i++) await click('Επόμενο');
    expect(pressed('Χωρίς πίσω σελίδα')).toBe('true');
    expect(pressed('Δεύτερο χαρτί, δίπλα στην ΗΚΑΙ')).toBe('true');
    expect(text()).toContain('Όπως τα άλλα έντυπα');
    await click('Φτιάξε την ΗΚΑΙ');
    const c = runs[0] as any;
    expect('hkaiOwn' in c.settings).toBe(false);
    expect('back' in c.settings.reports[0].hk).toBe(false);
  });
  it('«Αντί για…» + «Όπως η ΗΚΑΙ…»: ONE setSettings with hkaiOwn = the form, hk.back app, the ΗΚΑΙ signers shown', async () => {
    const { runs } = await show({ hknew: '1' });
    await click('Από την ΗΚΑΙ της εφαρμογής');
    for (let i = 0; i < 4; i++) await click('Επόμενο');
    await click('Αντί για την ΗΚΑΙ της εφαρμογής');
    await click('Όπως η ΗΚΑΙ της εφαρμογής');
    expect(text()).toContain('Όπως η ΗΚΑΙ.');
    expect(text()).toContain('Ρυθμίσεις › Υπογραφές › ΗΚΑΙ');
    await click('Φτιάξε την ΗΚΑΙ');
    expect(runs).toHaveLength(1);
    const c = runs[0] as any;
    expect(c.settings.hkaiOwn).toBe(c.settings.reports[0].id);
    expect(c.settings.reports[0].hk.back).toBe('app');
  });
  it('a unit with its own ΗΚΑΙ Excel: «Αντί για…» is closed and the grey line says why', async () => {
    await show({ hknew: '1' }, { state: edState(undefined, 'C:\\μονάδα\\hkai.xlsx') });
    await click('Από την ΗΚΑΙ της εφαρμογής');
    for (let i = 0; i < 4; i++) await click('Επόμενο');
    expect(btn('Αντί για την ΗΚΑΙ της εφαρμογής')!.disabled).toBe(true);
    expect(text()).toContain('Η μονάδα βγάζει την ΗΚΑΙ με το δικό της Excel.');
  });
  it('edit mode reads the choice from hkaiOwn and the back page from the table; «Δεύτερο χαρτί» clears hkaiOwn in the same command', async () => {
    const { runs } = await show({ hknew: 'h1' }, { state: edState('h1') });
    for (let i = 0; i < 4; i++) await click('Επόμενο');
    expect(pressed('Αντί για την ΗΚΑΙ της εφαρμογής')).toBe('true');
    expect(pressed('Όπως η ΗΚΑΙ της εφαρμογής')).toBe('true');
    await click('Δεύτερο χαρτί');
    await click('Αποθήκευση');
    const c = runs[0] as any;
    expect(runs).toHaveLength(1);
    expect('hkaiOwn' in c.settings && c.settings.hkaiOwn === undefined).toBe(true);
  });
  it('edit mode of a form that is NOT the one chosen: the key stays out of the command', async () => {
    const { runs } = await show({ hknew: 'h2' }, { state: edState('h1') });
    for (let i = 0; i < 4; i++) await click('Επόμενο');
    expect(pressed('Δεύτερο χαρτί, δίπλα στην ΗΚΑΙ')).toBe('true');
    await click('Αποθήκευση');
    expect('hkaiOwn' in (runs[0] as any).settings).toBe(false);
  });
});

describe('the line «Η ΗΚΑΙ βγαίνει από το έντυπο…»', () => {
  it('nothing without hkaiOwn or with a form that is gone', async () => {
    await show({}, { state: edState(), note: 'full' });
    expect(text()).not.toContain('βγαίνει από το έντυπο');
    await act(async () => root!.unmount()); host!.remove();
    await show({}, { state: edState('zz'), note: 'full' });
    expect(text()).not.toContain('βγαίνει από το έντυπο');
  });
  it('full line: the name, «Άλλαξε» opens the wizard on the form, «Πίσω…» is ONE setSettings with hkaiOwn undefined', async () => {
    const { runs } = await show({}, { state: edState('h1'), note: 'full' });
    expect(text()).toContain('Η ΗΚΑΙ βγαίνει από το έντυπο «ΗΚΑΙ ΑΣΚΗΣΗΣ».');
    await click('Πίσω στην ΗΚΑΙ της εφαρμογής');
    expect(runs).toHaveLength(1);
    expect((runs[0] as any).t).toBe('setSettings');
    expect((runs[0] as any).settings).toEqual({ hkaiOwn: undefined });
    await click('Άλλαξε');
    expect(params()).toEqual({ hknew: 'h1' });
  });
  it('short line (day screen): «Άλλαξε» only', async () => {
    await show({}, { state: edState('h1'), note: 'short' });
    expect(text()).toContain('βγαίνει από το έντυπο');
    expect(btn('Άλλαξε')).toBeTruthy();
    expect(btn('Πίσω στην')).toBeUndefined();
  });
});
