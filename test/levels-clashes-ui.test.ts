// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L3.6: the block «Συγκρούσεις» of «Ανταλλαγή» (shows / hides, the order), and the «Σήμερα» job.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { AsmClash, ChildOffice, OrgFile } from '../src/core/org';
import { emptyState } from '../src/core/model/state';
import { ExchangeScreen } from '../src/renderer/pages/exchange';
import { Clashes } from '../src/renderer/pages/exchange/ui/Clashes';
import { OUT_AT, OUT_REASON, clashRows, outOrder, outWhy } from '../src/renderer/pages/exchange/model/clashes';
import { clashTask, clashTitle } from '../src/renderer/pages/today/model/clashTask';
import { NavCtx, OrgCtx, StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const D = '2026-12-16';
const kid = (id: string, name: string): ChildOffice => ({ id, level: 'company', name, last: { at: D + 'T08:00:00', file: 'x.gil' } });
const unit = (kids: ChildOffice[]): OrgFile => ({ self: { id: 'u', level: 'unit', name: 'Μονάδα' }, children: kids, remindDays: 1 });
const clash: AsmClash = { asm: '100222', rows: [
  { officeId: 'c1', officeName: '1ος Λόχος', pid: 4, name: 'ΣΤΡ ΠΑΠΑΣ ΓΙΑΝΝΗΣ', inOn: '2026-12-02' },
  { officeId: 'c3', officeName: '3ος Λόχος', pid: 9, name: 'ΣΤΡ ΠΑΠΑΣ ΓΙΑΝΝΗΣ', inOn: '2026-12-14' },
] };

async function mount(el: React.ReactElement, org: OrgFile | null, api: Record<string, unknown>, goes: unknown[][] = []) {
  (window as any).api = api;
  const store: any = { state: emptyState(), today: D, tomorrow: '2026-12-17', run: async () => emptyState(), boot: {}, audit: [] };
  const nav: any = { view: 'exchange', params: {}, go: (...a: unknown[]) => goes.push(a), set() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, el)))));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const text = () => document.body.textContent || '';
const base = { orgNext: async () => ({ ok: true, next: null }), orgRows: async () => ({ ok: true, rows: [] }), orgDeskState: async () => ({ ok: true, desks: [] }) };

describe('words and the order', () => {
  it('the row sentence, the reason and the command', () => {
    expect(clashRows([clash])[0].text).toContain('ΑΣΜ 100222: ΣΤΡ ΠΑΠΑΣ ΓΙΑΝΝΗΣ είναι σε δύναμη στο γραφείο «1ος Λόχος» (από 02/12)');
    expect(outWhy(clash, clash.rows[1])).toBe('Είναι σε δύναμη και στο γραφείο «1ος Λόχος»');
    expect(outOrder(clash, clash.rows[1], D)).toEqual({ t: 'leaveStrength', pids: [9], on: D, at: OUT_AT, why: OUT_REASON, where: '1ος Λόχος' });
  });
  it('the «Σήμερα» job: none without a clash; one job for the clashes that opens «Ανταλλαγή»', () => {
    const goes: unknown[][] = [];
    const nav: any = { go: (...a: unknown[]) => goes.push(a) };
    expect(clashTask([], nav)).toEqual([]);
    const [t] = clashTask([clash, { ...clash, asm: '5' }], nav);
    expect(t.title).toBe('Συγκρούσεις: 2 άτομα σε δύο γραφεία');
    expect(clashTitle(1)).toBe('Συγκρούσεις: 1 άτομο σε δύο γραφεία');
    t.fn();
    expect(goes).toEqual([['exchange']]);
  });
});

describe('the block on «Ανταλλαγή»', () => {
  it('shows when the office with children has a clash, and the order goes to the right office and soldier', async () => {
    const orders: unknown[][] = [];
    const api = { ...base, orgClashes: async () => ({ ok: true, clashes: [clash] }), orgOrder: async (...a: unknown[]) => { orders.push(a); return { ok: true, text: 'Βγαίνει' }; } };
    await mount(React.createElement(ExchangeScreen), unit([kid('c1', '1ος Λόχος'), kid('c3', '3ος Λόχος')]), api);
    expect(text()).toContain('Συγκρούσεις');
    expect(text()).toContain('ΑΣΜ 100222');
    await click('Εκτός δύναμης στο γραφείο «3ος Λόχος»');
    await click('Στείλε την εντολή');
    expect(orders).toHaveLength(1);
    expect(orders[0][0]).toBe('c3');
    expect(orders[0][1]).toMatchObject({ t: 'leaveStrength', pids: [9], on: D });
    expect(orders[0][2]).toBe('Είναι σε δύναμη και στο γραφείο «1ος Λόχος»');
    expect(btn('Η εντολή περιμένει')).toBeTruthy(); // the button of that office is closed until the answer comes
  });
  it('is hidden with no clash, and a company with no children never asks', async () => {
    const calls: string[] = [];
    const api = { ...base, orgClashes: async () => { calls.push('clashes'); return { ok: true, clashes: [] }; } };
    await mount(React.createElement(ExchangeScreen), unit([kid('c1', '1ος Λόχος'), kid('c3', '3ος Λόχος')]), api);
    expect(calls).toEqual(['clashes']);
    expect(text()).not.toContain('Συγκρούσεις');
  });
  it('a company with no children and a desk that is not the main one never ask', async () => {
    const calls: string[] = [];
    const api = { ...base, orgClashes: async () => { calls.push('clashes'); return { ok: true, clashes: [clash] }; } };
    await mount(React.createElement(ExchangeScreen), unit([]), api);
    expect(calls).toEqual([]);
    act(() => root!.unmount()); host?.remove();
    await mount(React.createElement(ExchangeScreen), { ...unit([kid('c1', '1ος Λόχος')]), desk: 'd9', desks: [{ id: 'd9', name: '2ο Γραφείο', areas: ['duty'] }] } as OrgFile, api);
    expect(calls).toEqual([]);
  });
  it('a call that fails shows nothing and does not break the screen', async () => {
    await mount(React.createElement(ExchangeScreen), unit([kid('c1', '1ος Λόχος')]), base); // no orgClashes in the api
    expect(text()).not.toContain('Συγκρούσεις');
  });
  it('«Δες τον» sets the scope of that office', async () => {
    const goes: unknown[][] = [];
    await mount(React.createElement(Clashes, { clashes: [clash], today: D }), unit([]), {}, goes);
    await click('Δες τον στο «1ος Λόχος»');
    expect(goes).toEqual([['people']]);
  });
});
