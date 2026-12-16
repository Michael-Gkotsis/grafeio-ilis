// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L3.7: the dialog «Μετάθεση / Απόσπαση σε άλλο γραφείο…» (two `orgOrder` calls, the order, a refusal of the second), the button of the
// soldier card (only in the view of ONE office with 2+ offices) and the block «Μεταξύ γραφείων» of «Κινήσεις».
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ChildOffice, Order, OrgFile } from '../src/core/org';
import { emptyState } from '../src/core/model/state';
import type { Command } from '../src/shared/commands';
import { OfficeMoveDialog, moveCommands, moveProblem } from '../src/renderer/features/office-move';
import { OfficeMoveButton } from '../src/renderer/widgets/person-sheet/ui/OfficeMoveButton';
import { OfficeMoves } from '../src/renderer/widgets/moves-list/ui/OfficeMoves';
import { officeMoveRows, officeMoveLine } from '../src/renderer/widgets/moves-list/model/offices';
import { OrgCtx, ScopeCtx, StoreCtx, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';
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

const D = '2026-12-17';
const at = '2026-12-05T10:00:00';
const c1: ChildOffice = { id: 'c1', level: 'company', name: '1ος Λόχος', last: { at, file: 'a.gil' } };
const c3: ChildOffice = { id: 'c3', level: 'company', name: '3ος Λόχος', last: { at, file: 'c.gil' } };
const c4: ChildOffice = { id: 'c4', level: 'company', name: '4ος Λόχος' }; // no package yet
const org = (children: ChildOffice[]): OrgFile => ({ self: { id: 'u', level: 'unit', name: 'Μονάδα' }, children, remindDays: 1 });
const man = { ...fakeState(3).people[2], rank: 'ΣΤΡ', last: 'ΠΑΠΑΣ', first: 'ΓΕΩΡΓΙΟΣ', asm: 'ΑΣ-7788' };
const scopeOf = (office: ChildOffice | null, all: ChildOffice[] | null, noteOrder?: () => void): ScopeValue => ({ office, all, noteOrder, loading: false, setScope() {}, notice: null, closeNotice() {} });
const storeOf = (extra: Partial<StoreValue['state']> = {}): StoreValue => ({ state: { ...emptyState(), ...extra }, audit: [], boot: {} as never, today: D, tomorrow: D, run: async () => null, lastText: () => '', undo: async () => {}, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), refresh: async () => {}, sync: async () => {} }) as StoreValue;

const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const text = () => document.body.textContent || '';
const click = async (b: HTMLElement | undefined) => { await act(async () => { b!.click(); }); };
async function mount(el: React.ReactElement) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, el)); });
}
const dialog = (noteOrder: () => void) => React.createElement(StoreCtx.Provider, { value: storeOf() }, React.createElement(ScopeCtx.Provider, { value: scopeOf(c1, null, noteOrder) }, React.createElement(OfficeMoveDialog, { p: man, from: { id: 'c1', name: '1ος Λόχος' }, offices: [{ id: 'c3', name: '3ος Λόχος' }], today: D, onClose: () => {} })));

describe('moveCommands and moveProblem', () => {
  const plan = { kind: 'transfer' as const, from: { id: 'c1', name: '1ος Λόχος' }, to: { id: 'c3', name: '3ος Λόχος' }, on: D };
  it('a transfer: leaveStrength (ΜΕΤΑΘΕΣΗ, 00:00, where = B) in A and arriveFrom with the card in B', () => {
    const { leave, arrive } = moveCommands(man, plan);
    expect(leave).toEqual({ t: 'leaveStrength', pids: [man.id], on: D, at: '00:00', why: 'ΜΕΤΑΘΕΣΗ', where: '3ος Λόχος' });
    expect(arrive).toMatchObject({ t: 'arriveFrom', on: D, fromName: '1ος Λόχος', person: { last: 'ΠΑΠΑΣ', asm: 'ΑΣ-7788' } });
    expect((arrive as any).person.room).toBeUndefined(); expect((arrive as any).seconded).toBeUndefined();
  });
  it('a secondment: declare APS with the other office as the note, and `seconded` in B; no end = open', () => {
    const a = moveCommands(man, { ...plan, kind: 'second', until: '2026-12-20' });
    expect(a.leave).toEqual({ t: 'declare', cmd: { type: 'APS', pids: [man.id], from: D, to: '2026-12-20', open: false, note: '3ος Λόχος' } });
    expect((a.arrive as any).seconded).toEqual({ from: '1ος Λόχος', to: '2026-12-20' });
    const o = moveCommands(man, { ...plan, kind: 'second' });
    expect((o.leave as any).cmd).toMatchObject({ to: D, open: true }); expect((o.arrive as any).seconded).toEqual({ from: '1ος Λόχος' });
  });
  it('the checks of the form', () => {
    expect(moveProblem({ kind: 'transfer', on: D, to: '' }, D)).toContain('γραφείο');
    expect(moveProblem({ kind: 'transfer', on: '2028-01-01', to: 'c3' }, D)).toContain('ένα χρόνο');
    expect(moveProblem({ kind: 'second', on: D, until: '2026-12-01', to: 'c3' }, D)).toContain('Έως');
    expect(moveProblem({ kind: 'second', on: D, until: '2026-12-20', to: 'c3' }, D)).toBe('');
  });
});

describe('OfficeMoveDialog', () => {
  it('sends B first, then A, with the same `move` id and the why; a toast with both texts; noteOrder twice', async () => {
    const calls: unknown[][] = [];
    (window as any).api = { orgOrder: vi.fn(async (...a: unknown[]) => { calls.push(a); return { ok: true as const, text: calls.length === 1 ? 'Νέος στρατιώτης' : 'Εκτός δύναμης' }; }) };
    const note = vi.fn();
    await mount(dialog(note));
    const why = document.getElementById('om-why') as HTMLTextAreaElement;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(why, ' Ανάγκη '); why.dispatchEvent(new Event('input', { bubbles: true })); });
    await click(btn('Στείλε τις εντολές'));
    expect(calls).toHaveLength(2);
    expect(calls[0][0]).toBe('c3'); expect((calls[0][1] as Command).t).toBe('arriveFrom');
    expect(calls[1][0]).toBe('c1'); expect((calls[1][1] as Command).t).toBe('leaveStrength');
    expect(calls[0][2]).toBe('Ανάγκη'); expect(calls[1][2]).toBe('Ανάγκη');
    expect(typeof calls[0][3]).toBe('string'); expect(calls[0][3]).toBe(calls[1][3]);
    expect(note).toHaveBeenCalledTimes(2);
    expect(text()).toContain('Νέος στρατιώτης · Εκτός δύναμης');
  });
  it('a refusal of the SECOND order shows the error, says the first one waits and where to take it back', async () => {
    let n = 0;
    (window as any).api = { orgOrder: vi.fn(async () => (++n === 1 ? { ok: true as const, text: 'ok' } : { ok: false as const, error: 'Ο Παπάς είναι ήδη εκτός δύναμης.' })) };
    const note = vi.fn();
    await mount(dialog(note));
    await click(btn('Στείλε τις εντολές'));
    expect(text()).toContain('Η εντολή για «3ος Λόχος» στάλθηκε');
    expect(text()).toContain('Ο Παπάς είναι ήδη εκτός δύναμης.');
    expect(text()).toContain('Πάρε πίσω');
    expect(note).toHaveBeenCalledTimes(1);
    expect(btn('Στείλε τις εντολές')).toBeDefined();
  });
  it('a refusal of the FIRST order stops: the second is never sent', async () => {
    const orgOrder = vi.fn(async () => ({ ok: false as const, error: 'Η αλλαγή δεν αλλάζει τίποτα.' }));
    (window as any).api = { orgOrder };
    const note = vi.fn();
    await mount(dialog(note));
    await click(btn('Στείλε τις εντολές'));
    expect(orgOrder).toHaveBeenCalledTimes(1);
    expect(text()).toContain('δεν μπορεί να τον πάρει: Η αλλαγή δεν αλλάζει τίποτα.');
    expect(note).not.toHaveBeenCalled();
  });
  it('«Απόσπαση» shows «Έως» and sends a declare to A and `seconded` to B', async () => {
    const calls: unknown[][] = [];
    (window as any).api = { orgOrder: vi.fn(async (...a: unknown[]) => { calls.push(a); return { ok: true as const, text: 'ok' }; }) };
    await mount(dialog(vi.fn()));
    expect(document.getElementById('om-until')).toBeNull();
    await click(btn('Απόσπαση'));
    expect(document.getElementById('om-until')).not.toBeNull();
    await click(btn('Στείλε τις εντολές'));
    expect((calls[0][1] as any).seconded).toEqual({ from: '1ος Λόχος' });
    expect((calls[1][1] as any).t).toBe('declare');
  });
});

describe('the button of the soldier card', () => {
  const draw = (scope: ScopeValue, children: ChildOffice[], p = man) => renderToStaticMarkup(React.createElement(OrgCtx.Provider, { value: { org: org(children), setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(StoreCtx.Provider, { value: storeOf() }, React.createElement(ScopeCtx.Provider, { value: scope }, React.createElement(OfficeMoveButton, { p })))));
  it('shows in the view of ONE office when another office has a copy; not in the own office, in «Όλη η Μονάδα», with no other copy or for a man out of the strength', () => {
    expect(draw(scopeOf(c1, null), [c1, c3])).toContain('Μετάθεση / Απόσπαση σε άλλο γραφείο…');
    expect(draw(scopeOf(null, null), [c1, c3])).toBe('');
    expect(draw(scopeOf(null, [c1, c3]), [c1, c3])).toBe('');
    expect(draw(scopeOf(c1, null), [c1])).toBe('');
    expect(draw(scopeOf(c1, null), [c1, c4])).toBe('');
    expect(draw(scopeOf(c1, null), [c1, c3], { ...man, active: false })).toBe('');
  });
});

describe('«Μεταξύ γραφείων»', () => {
  const plan = { kind: 'transfer' as const, from: { id: 'c1', name: '1ος Λόχος' }, to: { id: 'c3', name: '3ος Λόχος' }, on: '2026-12-17' };
  const { leave, arrive } = moveCommands(man, plan);
  const o = (id: string, to: string, toName: string, cmd: Command, move = 'm1'): Order => ({ id, at: D + 'T09:00', to, toName, cmd: cmd as never, text: 'x', move });
  const orders = [o('o1', 'c3', '3ος Λόχος', arrive), o('o2', 'c1', '1ος Λόχος', leave), o('o9', 'c1', '1ος Λόχος', { t: 'setNightTraining', date: D, on: true }, '')];
  it('ONE line for the two orders of a move; orders with no move id are not listed', () => {
    const rows = officeMoveRows(orders, [c1, c3]);
    expect(rows).toHaveLength(1);
    expect(officeMoveLine(rows[0])).toBe('ΣΤΡ ΠΑΠΑΣ Γ. · 1ος Λόχος → 3ος Λόχος · Μετάθεση από 17/12 · περιμένει');
  });
  it('done when both offices did it; «δεν έγινε: …» when one refused; a secondment says «έως»', () => {
    expect(officeMoveRows(orders, [{ ...c1, ordersDone: ['o2'] }, { ...c3, ordersDone: ['o1'] }])[0].stateText).toBe('έγινε');
    expect(officeMoveRows(orders, [{ ...c1, ordersDone: ['o2'] }, c3])[0].stateText).toBe('περιμένει');
    expect(officeMoveRows(orders, [{ ...c1, ordersDone: ['o2'], ordersBad: [{ id: 'o2', why: 'Είναι ήδη εκτός δύναμης' }] }, { ...c3, ordersDone: ['o1'] }])[0].stateText).toBe('δεν έγινε: Είναι ήδη εκτός δύναμης');
    const s = moveCommands(man, { ...plan, kind: 'second', until: '2026-12-20' });
    expect(officeMoveRows([o('o3', 'c3', '3ος Λόχος', s.arrive, 'm2')], [c1, c3])[0].what).toBe('Απόσπαση από 17/12 έως 20/12');
  });
  it('the block draws in the own office with offices below, and nowhere else', () => {
    const draw = (scope: ScopeValue, children: ChildOffice[]) => renderToStaticMarkup(React.createElement(OrgCtx.Provider, { value: { org: org(children), setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(StoreCtx.Provider, { value: storeOf({ ordersOut: orders }) }, React.createElement(ScopeCtx.Provider, { value: scope }, React.createElement(OfficeMoves)))));
    expect(draw(scopeOf(null, null), [c1, c3])).toContain('Μεταξύ γραφείων');
    expect(draw(scopeOf(null, null), [c1, c3])).toContain('Μετάθεση από 17/12');
    expect(draw(scopeOf(c1, null), [c1, c3])).toBe('');
    expect(draw(scopeOf(null, null), [])).toBe('');
  });
});
