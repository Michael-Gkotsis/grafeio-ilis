// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L3.5c: in the view of ONE office below a button that only runs a command sends an order («Στείλε ως εντολή…»).
//
// Opted in (`<Writable order>` / `useReadOnly('order')`), each checked on its screen in levels-scope-orders-screens.test.ts and
// in levels-17-readonly*.test.ts:
//   Στρατιώτες: «+ Νέος στρατιώτης», «Δήλωσε κατάσταση»; the soldier card: «Δήλωσε κατάσταση», «Άλλαξε».
//   Δύναμη: «+ Δήλωσε κατάσταση».  Στελέχη: «+ Νέο στέλεχος»; the cadre card: «Δήλωσε κατάσταση», «Άλλαξε».
//   Καταστάσεις: «Νέο ιατρικό», «Νέα ποινή», «Νέα άδεια», «Άλλαξε» and «Τελειώνει νωρίτερα» / «Ακύρωση…» of a line.
//   The dialog of the declaration (Ctrl+N, any `nav.declare`) opens in one office (Overlays).
// Everything else (papers, files, imports, ΗΚΑΙ, «Σήμερα», Αναλύσεις, «Εκτός δύναμης…», «Διαγραφή…», «Γύρισε») stays hidden.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ChildOffice, OrgFile } from '../src/core/org';
import { emptyState } from '../src/core/model/state';
import type { Command } from '../src/shared/commands';
import { OrderHost } from '../src/renderer/app/OrderHost';
import { ScopeBanner } from '../src/renderer/app/ScopeBanner';
import { orderBannerText, waitingOrders } from '../src/renderer/app/scopeModel';
import { ORDER_MARK, readOnlyStore } from '../src/renderer/app/scopeStore';
import { OrgCtx, ScopeCtx, StoreCtx, Writable, useReadOnly, useStore, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { ToastFilter, useToast } from '../src/renderer/shared/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const child: ChildOffice = { id: 'c2', level: 'company', name: '2ος Λόχος', last: { at: '2026-12-05T10:00:00', file: 'b.gil' } };
const org: OrgFile = { self: { id: 'u', level: 'unit', name: 'Μονάδα' }, children: [child], remindDays: 1 };
const scopeOf = (office: ChildOffice | null, all: ChildOffice[] | null, own?: StoreValue): ScopeValue => ({ office, all, own, loading: false, setScope() {}, notice: null, closeNotice() {} });
const CMD: Command = { t: 'setNightTraining', date: '2026-12-16', on: true };

const baseStore = (extra: Partial<StoreValue['state']> = {}, refresh = async () => {}): StoreValue => ({
  state: { ...emptyState(), ...extra }, audit: [], boot: {} as never, today: '2026-12-16', tomorrow: '2026-12-17',
  run: async () => null, lastText: () => '', undo: async () => {}, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), refresh, sync: async () => {},
}) as StoreValue;

const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const text = () => document.body.textContent || '';
const click = async (b: HTMLElement | undefined) => { await act(async () => { b!.click(); }); };
async function mount(el: React.ReactElement) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, el)); });
}

describe('<Writable order>', () => {
  const draw = (scope: ScopeValue, order: boolean) => renderToStaticMarkup(React.createElement(ScopeCtx.Provider, { value: scope }, React.createElement(Writable as React.FC<any>, { order }, React.createElement('button', null, 'Νέο'))));
  it('shows in the own office and in one office below, never in «Όλη η Μονάδα»', () => {
    expect(draw(scopeOf(null, null), true)).toContain('Νέο');
    expect(draw(scopeOf(child, null), true)).toContain('Νέο');
    expect(draw(scopeOf(null, [child]), true)).toBe('');
  });
  it('a plain <Writable> still hides in one office; useReadOnly() and useReadOnly("order") agree on the rest', () => {
    expect(draw(scopeOf(child, null), false)).toBe('');
    const read = (scope: ScopeValue) => { const out: boolean[] = []; const P = () => { out.push(useReadOnly(), useReadOnly('order')); return null; }; renderToStaticMarkup(React.createElement(ScopeCtx.Provider, { value: scope }, React.createElement(P))); return out; };
    expect(read(scopeOf(null, null))).toEqual([false, false]);
    expect(read(scopeOf(child, null))).toEqual([true, false]);
    expect(read(scopeOf(null, [child]))).toEqual([true, true]);
  });
});

describe('readOnlyStore with an order', () => {
  const say = vi.fn();
  /** A screen that presses once; the answer goes to `got`. */
  async function press(order: { id: string; name: string } | undefined, orgOrder: (...a: any[]) => unknown) {
    (window as any).api = { orgOrder };
    const got: unknown[] = [];
    const store = readOnlyStore(baseStore(), emptyState(), say, order);
    const Btn = () => { const s = useStore(); return React.createElement('button', { id: 'go', onClick: async () => { got.push(await s.run(CMD)); } }, 'Πάτα'); };
    await mount(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(ScopeCtx.Provider, { value: scopeOf(child, null) }, React.createElement(Btn), React.createElement(OrderHost))));
    return got;
  }
  it('asks, and «Άκυρο» answers null (the screen\'s own dialog stays)', async () => {
    const orgOrder = vi.fn();
    const got = await press({ id: 'c2', name: '2ος Λόχος' }, orgOrder);
    await click(document.getElementById('go')!);
    expect(text()).toContain('Εντολή για «2ος Λόχος»');
    expect(text()).toContain('Δεν αλλάζει τώρα. Γίνεται στο γραφείο «2ος Λόχος» όταν πάρει την απάντηση με το επόμενο πακέτο.');
    await click(btn('Άκυρο'));
    expect(got).toEqual([null]);
    expect(orgOrder).not.toHaveBeenCalled();
    expect(text()).not.toContain('Εντολή για');
  });
  it('sends with the reason: ok answers a non-null state, calls orgOrder(id, cmd, why), shows a toast and notes the order (the own store is NOT read while the guard is on: \`boot\` is blocked)', async () => {
    const orgOrder = vi.fn(async () => ({ ok: true as const, text: 'Νυχτερινή άσκηση 16/12' }));
    const refresh = vi.fn(async () => {});
    const noteOrder = vi.fn();
    (window as any).api = { orgOrder };
    const got: unknown[] = [];
    const own = baseStore({}, refresh);
    const store = readOnlyStore(own, emptyState(), say, { id: 'c2', name: '2ος Λόχος' });
    const Btn = () => { const s = useStore(); return React.createElement('button', { id: 'go', onClick: async () => { got.push(await s.run(CMD)); } }, 'Πάτα'); };
    await mount(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(ScopeCtx.Provider, { value: { ...scopeOf(child, null, own), noteOrder } }, React.createElement(Btn), React.createElement(OrderHost))));
    await click(document.getElementById('go')!);
    const why = document.getElementById('od-why') as HTMLTextAreaElement;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(why, ' Έρχεται έλεγχος '); why.dispatchEvent(new Event('input', { bubbles: true })); });
    await click(btn('Στείλε εντολή'));
    expect(orgOrder).toHaveBeenCalledWith('c2', CMD, 'Έρχεται έλεγχος');
    expect(got[0]).not.toBeNull();
    expect(refresh).not.toHaveBeenCalled();
    expect(noteOrder).toHaveBeenCalledTimes(1);
    expect(text()).toContain('Εντολή για «2ος Λόχος»: Νυχτερινή άσκηση 16/12'); // the toast; the dialog is gone
    expect(btn('Στείλε εντολή')).toBeUndefined();
  });
  it('a refusal keeps the dialog open with the error', async () => {
    const orgOrder = vi.fn(async (..._a: unknown[]) => ({ ok: false as const, error: 'Αυτό δεν γίνεται στον 2ο Λόχο.' }));
    const got = await press({ id: 'c2', name: '2ος Λόχος' }, orgOrder);
    await click(document.getElementById('go')!);
    await click(btn('Στείλε εντολή'));
    expect(text()).toContain('Αυτό δεν γίνεται στον 2ο Λόχο.');
    expect(btn('Στείλε εντολή')).toBeDefined();
    expect(got).toEqual([]); // the screen still waits
    await click(btn('Άκυρο'));
    expect(got).toEqual([null]);
  });
  it('without `order` («Όλη η Μονάδα») run only says READ_ONLY and opens nothing', async () => {
    const orgOrder = vi.fn();
    say.mockClear();
    const got = await press(undefined, orgOrder);
    await click(document.getElementById('go')!);
    expect(got).toEqual([null]);
    expect(say).toHaveBeenCalledTimes(1);
    expect(text()).not.toContain('Εντολή για');
  });
});

describe('the banner', () => {
  const order = (id: string, to = 'c2') => ({ id, at: '2026-12-16T09:30', to, toName: '2ος Λόχος', cmd: CMD as never, text: 'Νυχτερινή άσκηση' });
  const banner = async (scope: ScopeValue, orgFile: OrgFile | null) => mount(React.createElement(OrgCtx.Provider, { value: { org: orgFile, setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(ScopeCtx.Provider, { value: scope }, React.createElement(ScopeBanner))));
  it('words: where a change goes, and how many orders wait', () => {
    expect(orderBannerText(child)).toBe('Βλέπεις τον 2ο Λόχο με στοιχεία της 05/12 10:00. Ό,τι αλλάζεις πηγαίνει εκεί ως εντολή.');
    expect(waitingOrders(0)).toBe('');
    expect(waitingOrders(1)).toBe('1 εντολή περιμένει');
    expect(waitingOrders(2)).toBe('2 εντολές περιμένουν');
  });
  it('counts the orders of the OWN office that the office did not confirm, with «Δες τες»', async () => {
    const own = baseStore({ ordersOut: [order('o1'), order('o2'), order('o3', 'other')] } as never);
    await banner(scopeOf(child, null, own), { ...org, children: [{ ...child, ordersDone: ['o2'] }] });
    expect(text()).toContain('Ό,τι αλλάζεις πηγαίνει εκεί ως εντολή.');
    expect(text()).toContain('1 εντολή περιμένει');
    expect(btn('Δες τες')).toBeDefined();
  });
  it('no waiting order: no count and no button', async () => {
    await banner(scopeOf(child, null, baseStore()), org);
    expect(text()).not.toContain('περιμένει');
    expect(btn('Δες τες')).toBeUndefined();
  });
});

describe('a company with no tree', () => {
  it('the own office: no banner, no dialog, buttons as before', async () => {
    await mount(React.createElement(OrgCtx.Provider, { value: { org: null, setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(ScopeCtx.Provider, { value: scopeOf(null, null) }, React.createElement(ScopeBanner), React.createElement(OrderHost), React.createElement(Writable as React.FC<any>, { order: true }, React.createElement('button', null, 'Νέο')))));
    expect(text()).toBe('Νέο');
  });
});

describe('the screens\' success toasts of an order', () => {
  it('the store of one office gives ORDER_MARK as «Αναίρεση»; a read-only view and the own office do not', () => {
    const own = baseStore();
    expect(readOnlyStore(own, emptyState(), () => {}, { id: 'c2', name: '2ος Λόχος' }).undoMark()).toBe(ORDER_MARK);
    expect(readOnlyStore(own, emptyState(), () => {}).undoMark()).not.toBe(ORDER_MARK);
  });
  it('ToastFilter drops a toast with ORDER_MARK and lets every other toast through', async () => {
    const Say = () => {
      const toast = useToast();
      return React.createElement('button', { id: 'say', onClick: () => { toast({ text: 'Προστέθηκε ο ΤΕΣΤ', actions: [ORDER_MARK] }); toast({ text: 'Εντολή για «2ος Λόχος»: ΤΕΣΤ' }); } }, 'Πάτα');
    };
    await mount(React.createElement(ToastProvider, null, React.createElement(ToastFilter, { drop: (t) => !!t.actions?.includes(ORDER_MARK) }, React.createElement(Say))));
    await click(document.getElementById('say')!);
    expect(text()).not.toContain('Προστέθηκε ο ΤΕΣΤ');
    expect(text()).toContain('Εντολή για «2ος Λόχος»: ΤΕΣΤ');
  });
});
