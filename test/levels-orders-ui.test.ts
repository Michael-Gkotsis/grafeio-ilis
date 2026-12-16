// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L3.5b: the screens of the orders: the card «Από …» and the job on «Σήμερα», the column «Εντολές» and its dialog in «Ανταλλαγή»,
// and the dialog «Στείλε κοινές ρυθμίσεις…».
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { ChildOffice, OrgFile } from '../src/core/org';
import type { Order, OrderDone } from '../src/core/org/orders';
import { emptyState } from '../src/core/model/state';
import type { Command } from '../src/shared/commands';
import { NavCtx, OrgCtx, StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { OrdersInCard, SHOWN, jobTitle, lineText, ordersInRows } from '../src/renderer/widgets/orders-in';
import { ordersTask } from '../src/renderer/pages/today/model/ordersTask';
import { exchangeLines } from '../src/renderer/pages/exchange/model/view';
import { orderCell, orderRows } from '../src/renderer/pages/exchange/model/orders';
import { OfficeTable } from '../src/renderer/pages/exchange/ui/OfficeTable';
import { OrdersDialog } from '../src/renderer/pages/exchange/ui/OrdersDialog';
import { CommonDialog } from '../src/renderer/pages/exchange/ui/CommonDialog';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const D = '2026-12-16';
const done = (o: Partial<OrderDone> = {}): OrderDone => ({ id: 'd1', from: 'un', fromName: 'Μονάδα', at: D + 'T09:00', text: 'Αργία 30/12', ok: true, ...o });
const ord = (o: Partial<Order> = {}): Order => ({ id: 'o1', at: D + 'T09:00', to: 'c1', toName: '1ος Λόχος', cmd: { t: 'setNightTraining', date: D, on: true } as never, text: 'Άσκηση', ...o });
const kid = (o: Partial<ChildOffice> = {}): ChildOffice => ({ id: 'c1', level: 'company', name: '1ος Λόχος', last: { at: D + 'T08:00:00', file: 'x.gil' }, ...o });
const unit = (kids: ChildOffice[]): OrgFile => ({ self: { id: 'u', level: 'unit', name: 'Μονάδα' }, children: kids, remindDays: 1 });

async function mount(el: React.ReactElement, state: Record<string, unknown>, runs: Command[] = [], org: OrgFile | null = null) {
  const store: any = { state: { ...emptyState(), ...state }, today: D, tomorrow: '2026-12-17', run: async (c: Command) => { runs.push(c); return emptyState(); }, boot: {}, audit: [] };
  const nav: any = { view: 'home', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, el)))));
  });
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const text = () => document.body.textContent || '';
const click = async (b: HTMLElement | undefined) => { await act(async () => { b!.click(); }); };

describe('«Από τη Μονάδα» rows and job', () => {
  it('open lines only, newest first, at most 8 and «και N ακόμα»', () => {
    const list = Array.from({ length: 10 }, (_, i) => done({ id: 'd' + i, at: `${D}T0${i}:00`, text: 'Α' + i }));
    const [g] = ordersInRows({ ordersIn: [...list, done({ id: 'seen', seen: true })] });
    expect(g.lines).toHaveLength(SHOWN);
    expect(g.lines[0].id).toBe('d9');
    expect(g.more).toBe(2);
    expect(ordersInRows({ ordersIn: [done({ seen: true })] })).toEqual([]);
    expect(ordersInRows({})).toEqual([]);
  });
  it('words', () => {
    expect(lineText(done())).toBe('✓ Αργία 30/12');
    expect(lineText(done({ ok: false, why: 'Δεν βρέθηκε' }))).toBe('⚠ Δεν έγινε: Αργία 30/12 (Δεν βρέθηκε)');
    const g = ordersInRows({ ordersIn: [done({ id: 'a' }), done({ id: 'b' }), done({ id: 'c' }), done({ id: 'e', ok: false })] })[0];
    expect(jobTitle(g)).toBe('Ήρθαν 3 αλλαγές από Μονάδα · 1 δεν έγινε');
    expect(jobTitle(ordersInRows({ ordersIn: [done()] })[0])).toBe('Ήρθε 1 αλλαγή από Μονάδα');
    expect(jobTitle(ordersInRows({ ordersIn: [done({ ok: false })] })[0])).toBe('Από Μονάδα: 1 δεν έγινε');
  });
  it('one job per office above; none with no lines (a company with no tree)', () => {
    let opened = 0;
    const jobs = ordersTask(ordersInRows({ ordersIn: [done(), done({ id: 'x', from: 'u2', fromName: 'Ταξιαρχία' })] }), () => { opened++; });
    expect(jobs.map((j) => j.btn)).toEqual(['Δες τες', 'Δες τες']);
    jobs[0].fn();
    expect(opened).toBe(1);
    expect(ordersTask(ordersInRows({}))).toEqual([]);
  });
});

describe('the card', () => {
  it('shows the lines with the office in the title; «Κλείσε» runs seenOrders for the lines shown', async () => {
    const runs: Command[] = [];
    await mount(React.createElement(OrdersInCard), { ordersIn: [done(), done({ id: 'd2', ok: false, why: 'Όχι', at: D + 'T10:00' })] }, runs);
    expect(text()).toContain('Από Μονάδα');
    expect(text()).toContain('✓ Αργία 30/12');
    expect(text()).toContain('⚠ Δεν έγινε: Αργία 30/12 (Όχι)');
    await click(btn('Κλείσε'));
    expect(runs).toEqual([{ t: 'seenOrders', ids: ['d2', 'd1'] }]);
  });
  it('draws nothing when there is nothing open', async () => {
    await mount(React.createElement(OrdersInCard), { ordersIn: [done({ seen: true })] });
    expect(document.getElementById('today-orders-in')).toBeNull();
    expect(text()).toBe('');
  });
});

describe('the column «Εντολές»', () => {
  it('words: none, waiting, done, failed', () => {
    expect(orderCell([], kid())).toEqual({ main: '—' });
    expect(orderCell([ord(), ord({ id: 'o2' })], kid())).toEqual({ main: '2 περιμένουν' });
    expect(orderCell([ord()], kid({ ordersDone: ['o1'] }))).toEqual({ chip: { tone: 'ok', text: '✓ έγιναν' } });
    expect(orderCell([ord()], kid({ ordersDone: ['o1'], ordersBad: [{ id: 'o1', why: 'Χ' }] }))).toEqual({ chip: { tone: 'warn', text: '⚠ 1 δεν έγινε' } });
    expect(orderCell([ord({ to: 'other' })], kid())).toEqual({ main: '—' });
  });
  it('rows: newest first, with the state and the reason', () => {
    const rows = orderRows([ord(), ord({ id: 'o2', at: D + 'T11:30', text: 'Β', why: 'Γιατί' }), ord({ id: 'o3', at: D + 'T08:00', text: 'Γ' })], kid({ ordersDone: ['o3'], ordersBad: [{ id: 'o3', why: 'Δεν βρέθηκε' }] }));
    expect(rows.map((r) => [r.id, r.at, r.stateText])).toEqual([['o2', '16/12 11:30', 'Περιμένει'], ['o1', '16/12 09:00', 'Περιμένει'], ['o3', '16/12 08:00', 'Δεν έγινε: Δεν βρέθηκε']]);
    expect(rows[0].why).toBe('Γιατί');
  });
  it('the table has the column only with offices below, and a press opens that office', async () => {
    const org = unit([kid()]);
    const lines = exchangeLines(org, [], null, [ord()]);
    const opened: string[] = [];
    await mount(React.createElement(OfficeTable, { lines, wentFirst: false, onSend() {}, onAnswer() {}, withOrders: true, onOrders: (id: string) => opened.push(id) }), {}, [], org);
    expect(text()).toContain('Εντολές');
    expect(text()).toContain('1 περιμένει');
    await click(document.body.querySelector('.ex-cell--btn') as HTMLElement);
    expect(opened).toEqual(['c1']);
  });
  it('without the flag there is no column', async () => {
    const org = unit([kid()]);
    await mount(React.createElement(OfficeTable, { lines: exchangeLines(org, [], null, [ord()]), wentFirst: false, onSend() {}, onAnswer() {} }), {}, [], org);
    expect(text()).not.toContain('Εντολές');
  });
  it('the dialog lists the rows; «Πάρε πίσω» of a waiting order runs cancelOrder with the confirmed ids', async () => {
    const runs: Command[] = [];
    const org = unit([kid({ ordersDone: ['o9'] }), kid({ id: 'c2', name: '2ος', ordersDone: ['o8'] })]);
    await mount(React.createElement(OrdersDialog, { child: org.children[0], org, onClose() {} }), { ordersOut: [ord(), ord({ id: 'o9', text: 'Έγινε-μία' })] }, runs, org);
    expect(text()).toContain('Εντολές για «1ος Λόχος»');
    expect(text()).toContain('Έγινε');
    expect(text()).toContain('Αν ο λόχος την πήρε ήδη, έχει γίνει εκεί.');
    await click(btn('Πάρε πίσω'));
    expect(runs).toEqual([{ t: 'cancelOrder', id: 'o1', done: ['o9', 'o8'] }]);
  });
});

describe('«Στείλε κοινές ρυθμίσεις…»', () => {
  it('one orgOrder for each ticked office, in order; an office with no copy is off; the result lists ✓ and ⚠', async () => {
    const calls: [string, Command][] = [];
    (window as any).api = { orgOrder: async (id: string, cmd: Command) => { calls.push([id, cmd]); return id === 'c2' ? { ok: false, error: 'Δεν υπάρχει αντίγραφο' } : { ok: true, text: 'ok' }; } };
    const org = unit([kid(), kid({ id: 'c2', name: '2ος Λόχος' }), kid({ id: 'c3', name: '3ος Λόχος', last: undefined })]);
    await mount(React.createElement(CommonDialog, { org, onClose() {} }), { settings: { ...emptyState().settings, holidays: { '2026-12-30': 'Χ' } } }, [], org);
    expect(text()).toContain('Αργίες (1)');
    expect(text()).toContain('Δεν έχει στείλει ακόμα πακέτο');
    const boxes = [...document.body.querySelectorAll('input[type=checkbox]')] as HTMLInputElement[];
    expect(boxes.map((b) => b.disabled)).toEqual([false, false, false, false, false, true]);
    await click(boxes[2]); // «Κανόνες υπηρεσιών» off
    await click(btn('Στείλε'));
    expect(calls.map((c) => c[0])).toEqual(['c1', 'c2']);
    const cmd = calls[0][1] as any;
    expect(cmd.t).toBe('takeCommon');
    expect(cmd.fromName).toBe('Μονάδα');
    expect(cmd.holidays).toEqual({ '2026-12-30': 'Χ' });
    expect(cmd.lists).toBeDefined();
    expect(cmd.rules).toBeUndefined();
    expect(text()).toContain('✓ 1ος Λόχος');
    expect(text()).toContain('⚠ 2ος Λόχος: Δεν υπάρχει αντίγραφο');
  });
});
