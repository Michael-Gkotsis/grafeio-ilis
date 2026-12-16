// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L3.3c: the screens of the desk exchange: the words of the desk block, «Ανταλλαγή» on the main desk, on another desk and with no desks,
// the menu rule and the «Σήμερα» job (no api call without desks).
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { addDesk, hasDesks, hasTree, type OrgFile } from '../src/core/org';
import { emptyState } from '../src/core/model/state';
import { ExchangeScreen, deskNeedsFull, deskRowsOf, deskTakeLines, folderReason, stampText, waitText } from '../src/renderer/pages/exchange';
import { deskFullTask } from '../src/renderer/pages/today/model/orgTask';
import { useDeskFull } from '../src/renderer/pages/today/model/useDeskFull';
import { useMenuShown } from '../src/renderer/app/useMenuShown';
import { DEFAULT_SETTINGS } from '../src/core/model/settings';
import { NavCtx, OrgCtx, StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import type { DeskStateRow } from '../src/shared/ipc/org';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const one: OrgFile = { self: { id: 'u', level: 'unit', name: 'Μονάδα' }, children: [], remindDays: 1 };
const two = (() => { const a = addDesk(one, '2ο Γραφείο', ['duty'], 'd1'); if (!a.ok) throw new Error(a.error); const b = addDesk(a.org, '3ο Γραφείο', ['assets'], 'd2'); if (!b.ok) throw new Error(b.error); return b.org; })();
const main: OrgFile = { ...two, folder: 'Z:\\κοινός' };
/** A main desk of a company that sends to a unit: the old screen stays with the desk block in it. */
const mainUp: OrgFile = { ...main, parent: { id: 'u', level: 'unit', name: 'Μονάδα' } };
const onD1: OrgFile = { ...two, desk: 'd1' };
const state = (self: string, over: Partial<Record<string, Partial<DeskStateRow>>> = {}): DeskStateRow[] => [
  { id: 'main', name: 'Κύριο γραφείο', areas: [], self: self === 'main', waiting: 0, needFull: false, ...over.main },
  { id: 'd1', name: '2ο Γραφείο', areas: ['duty'], self: self === 'd1', waiting: 3, needFull: false, lastIn: '2026-12-15T09:05:00', ...over.d1 },
  { id: 'd2', name: '3ο Γραφείο', areas: ['assets'], self: self === 'd2', waiting: 1, needFull: false, ...over.d2 },
];

async function mount(el: React.ReactElement, org: OrgFile | null, api: Record<string, unknown> = {}) {
  (window as any).api = api;
  const store: any = { state: emptyState(), today: '2026-12-16', tomorrow: '2026-12-17', run: async () => emptyState(), boot: {}, audit: [] };
  const nav: any = { view: 'exchange', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, el)))));
  });
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const text = () => document.body.textContent || '';
const baseApi = (desks: DeskStateRow[], calls: string[] = []) => ({
  orgNext: async () => ({ ok: true, next: null }), orgRows: async () => ({ ok: true, rows: [] }),
  orgDeskState: async () => { calls.push('state'); return { ok: true, desks }; },
  orgDeskSync: async (p: string) => { calls.push('sync:' + p); return { ok: true, lines: ['2ο Γραφείο: πήρα 3 αλλαγές'], needFull: true, org: main }; },
  orgDeskFullOpen: async () => { calls.push('full'); return { ok: false, error: 'Δεν γίνεται εδώ' }; },
});

describe('the words of the desk block', () => {
  it('writes the time, the waiting changes and the folder reason', () => {
    expect(stampText('2026-12-15T09:05:00')).toBe('15/12 09:05');
    expect(stampText(undefined)).toBe('Ποτέ');
    expect([waitText(0), waitText(1), waitText(3)]).toEqual(['—', 'Περιμένει 1 αλλαγή', 'Περιμένουν 3 αλλαγές']);
    expect(folderReason(one)).toBe('Δεν έχεις κοινό φάκελο');
    expect(folderReason(main)).toBeNull();
  });
  it('the main desk sees every desk, another desk sees the main desk and itself', () => {
    expect(deskRowsOf(main, state('main'), null).map((r) => r.id)).toEqual(['main', 'd1', 'd2']);
    const rows = deskRowsOf(onD1, state('d1'), null);
    expect(rows.map((r) => r.id)).toEqual(['main', 'd1']);
    expect(rows[1]).toMatchObject({ mark: 'αυτός ο υπολογιστής', areas: 'Υπηρεσίες', came: '', went: '', waits: 'Περιμένουν 3 αλλαγές' });
    expect(rows[0].areas).toBe('Όλα τα υπόλοιπα');
  });
  it('needFull: a note on the main desk after a round, and the notice rule on the desk', () => {
    const d = state('main', { d1: { needFull: true } });
    expect(deskRowsOf(main, d, 'folder')[1]).toMatchObject({ needFull: true, note: 'Γράφτηκε πλήρης βάση στον κοινό φάκελο' });
    expect(deskRowsOf(main, d, 'usb')[1].note).toBe('Γράφτηκε πλήρης βάση στο USB');
    expect(deskRowsOf(main, d, null)[1].note).toBe('');
    expect(deskNeedsFull(main, d)).toBe(false);
    expect(deskNeedsFull(onD1, state('d1', { d1: { needFull: true } }))).toBe(true);
    expect(deskNeedsFull(onD1, state('d1'))).toBe(false);
    // what main really writes: a desk reads only the main file, so the flag is on the MAIN row (L3.10)
    expect(deskNeedsFull(onD1, state('d1', { main: { needFull: true } }))).toBe(true);
  });
  it('the lines of a round become take lines; an empty round says so', () => {
    expect(deskTakeLines(['a'])).toEqual([{ file: '', status: 'old', text: 'a' }]);
    expect(deskTakeLines([])[0].text).toBe('Δεν ήρθε τίποτα');
  });
});

describe('«Ανταλλαγή»', () => {
  it('main desk with an office above: the desk block above the folder card, the old buttons stay, a round shows its lines', async () => {
    const calls: string[] = [];
    await mount(React.createElement(ExchangeScreen), mainUp, baseApi(state('main', { d1: { needFull: true } }), calls));
    expect(text()).toContain('Γραφεία του γραφείου');
    expect(text().indexOf('Γραφεία του γραφείου')).toBeLessThan(text().indexOf('Κοινός φάκελος'));
    expect(text()).toContain('Θέλει πλήρη βάση');
    expect(btn('Πάρε από USB')).toBeTruthy();
    expect(btn('Ανταλλαγή τώρα')!.disabled).toBe(false);
    await act(async () => { btn('Ανταλλαγή τώρα')!.click(); });
    expect(calls).toContain('sync:folder');
    expect(text()).toContain('πήρα 3 αλλαγές');
    await act(async () => { btn('Με USB…')!.click(); });
    expect(calls).toContain('sync:usb');
  });
  it('main desk with no office above or below: only the desks and the folder, no package buttons', async () => {
    await mount(React.createElement(ExchangeScreen), main, baseApi(state('main')));
    expect(text()).toContain('Τα άλλα γραφεία του γραφείου ανταλλάσσουν τις αλλαγές τους μόνο με αυτόν τον υπολογιστή.');
    expect(text()).toContain('Γραφεία του γραφείου');
    expect(text()).toContain('Κοινός φάκελος');
    expect(btn('Πάρε από USB')).toBeUndefined();
    // three desks, but this PC has no times with itself
    expect(text().split('Ήρθε τελευταίο').length - 1).toBe(2);
  });
  it('the folder button is off with the reason when there is no shared folder', async () => {
    await mount(React.createElement(ExchangeScreen), two, baseApi(state('main')));
    expect(btn('Ανταλλαγή τώρα')!.disabled).toBe(true);
    expect(text()).toContain('Δεν έχεις κοινό φάκελο');
  });
  it('another desk: the sentence, the two rows, the folder card, the red notice with the full database button', async () => {
    const calls: string[] = [];
    await mount(React.createElement(ExchangeScreen), onD1, baseApi(state('d1', { d1: { needFull: true } }), calls));
    expect(text()).toContain('Ανταλλάσσεις τις αλλαγές σου με το κύριο γραφείο. Τα πακέτα προς τα πάνω τα στέλνει μόνο το κύριο γραφείο.');
    expect(text()).toContain('Το κύριο γραφείο έγραψε πλήρη βάση για αυτόν τον υπολογιστή.');
    expect(text()).not.toContain('3ο Γραφείο');
    expect(text()).toContain('Κοινός φάκελος');
    expect(btn('Πάρε από USB')).toBeUndefined();
    await act(async () => { btn('Άνοιξε την πλήρη βάση…')!.click(); });
    expect(calls).toContain('full');
    expect(text()).toContain('Δεν γίνεται εδώ');
  });
  it('another desk with no needFull has no red notice', async () => {
    await mount(React.createElement(ExchangeScreen), onD1, baseApi(state('d1')));
    expect(btn('Άνοιξε την πλήρη βάση…')).toBeUndefined();
  });
  it('with no desks the screen does not touch the desk api and has no desk block', async () => {
    const calls: string[] = [];
    const company: OrgFile = { ...one, parent: { id: 'p', level: 'brigade', name: 'Ταξιαρχία' } };
    await mount(React.createElement(ExchangeScreen), company, baseApi([], calls));
    expect(calls).toEqual([]);
    expect(text()).not.toContain('Γραφεία του γραφείου');
    expect(btn('Πάρε από USB')).toBeTruthy();
  });
});

describe('the menu and «Σήμερα»', () => {
  function Probe({ org }: { org: OrgFile | null }) {
    const shown = useMenuShown(DEFAULT_SETTINGS);
    return React.createElement('span', { id: 'p' }, String(shown('exchange')));
  }
  const menu = async (org: OrgFile | null) => {
    await mount(React.createElement(Probe, { org }), org);
    return document.getElementById('p')!.textContent;
  };
  it('«Ανταλλαγή» shows with a tree or with desks, not for a lone company', async () => {
    expect(hasTree(one)).toBe(false); expect(hasDesks(one)).toBe(false);
    expect(await menu(one)).toBe('false');
    act(() => root!.unmount()); host!.remove();
    expect(await menu(two)).toBe('true');
    act(() => root!.unmount()); host!.remove();
    expect(await menu({ ...one, parent: { id: 'p', level: 'brigade', name: 'T' } })).toBe('true');
  });
  it('the job exists only with needFull', () => {
    expect(deskFullTask(false, () => {})).toEqual([]);
    const [t] = deskFullTask(true, () => {});
    expect(t).toMatchObject({ key: 'deskFull', btn: 'Άνοιξε την Ανταλλαγή' });
    expect(t.title).toBe('Πάρε την πλήρη βάση από το κύριο γραφείο');
  });
  it('useDeskFull reads the state only when enabled', async () => {
    const calls: string[] = [];
    function Hook({ on }: { on: boolean }) { return React.createElement('span', { id: 'n' }, String(useDeskFull(on))); }
    await mount(React.createElement(Hook, { on: false }), onD1, baseApi(state('d1', { d1: { needFull: true } }), calls));
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
    expect(calls).toEqual([]);
    act(() => root!.unmount()); host!.remove();
    await mount(React.createElement(Hook, { on: true }), onD1, baseApi(state('d1', { d1: { needFull: true } }), calls));
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
    expect(calls).toEqual(['state']);
    expect(document.getElementById('n')!.textContent).toBe('true');
  });
});
