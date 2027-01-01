// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// A date field that warns: the field window, «Μέρες ειδοποίησης…» and the button of a row of «Λήξεις».
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { OwnField } from '../src/core/model/ownField';
import { endsOf } from '../src/core/ends/ends';
import type { Command } from '../src/shared/commands';
import type { AppState, Cadre } from '../src/shared/domain';
import { NavCtx, OrgCtx, ScopeCtx, StoreCtx, type Nav } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { EndsScreen } from '../src/renderer/pages/ends';
import { rowAction } from '../src/renderer/pages/ends/model/view';
import { OwnFieldsDialog } from '../src/renderer/features/own-fields';
import { draftOf, draftProblem, emptyDraft, fieldCmd, fieldLines } from '../src/renderer/features/own-fields/model/view';
import { fakeState } from './fixtures';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const TODAY = '2026-12-15';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) });
  Object.assign(globalThis, { ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); document.body.innerHTML = ''; root = null; host = null; });

const fld = (o: Partial<OwnField> = {}): OwnField => ({ id: 'f1', desk: 'main', name: 'Λήξη διπλώματος', kind: 'date', who: 'pc', vals: {}, ...o });

interface Wire { runs: Command[]; person: unknown[][]; cadre: unknown[][] }
async function mount(el: React.ReactElement, state: AppState): Promise<Wire> {
  const wire: Wire = { runs: [], person: [], cadre: [] };
  const store = { state, today: TODAY, tomorrow: '2026-12-16', audit: [], boot: {}, run: async (c: Command) => { wire.runs.push(c); return state; }, undoMark: () => ({ label: 'Αναίρεση', fn() {} }) } as unknown as React.ContextType<typeof StoreCtx>;
  const nav = { view: 'ends', params: {}, go() {}, set() {}, note() {}, guard: (f: () => void) => f(), setDirty() {}, declare() {}, openPerson: (...a: unknown[]) => wire.person.push(a), openCadre: (...a: unknown[]) => wire.cadre.push(a) } as unknown as Nav;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(ScopeCtx.Provider, { value: { office: null, all: null } as unknown as React.ContextType<typeof ScopeCtx> }, React.createElement(OrgCtx.Provider, { value: { org: null, setOrg() {}, sentAt: undefined, reload: async () => {} } }, el))))));
  });
  return wire;
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === t) as HTMLButtonElement | undefined;
const click = async (b: Element | undefined | null) => { await act(async () => { (b as HTMLElement).click(); }); };
const $ = (q: string) => document.body.querySelector(q) as HTMLInputElement;
const type = async (el: HTMLInputElement, v: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

describe('the field window', () => {
  it('a new date field starts on with 14 days; off or another type sends nothing', () => {
    const d = { ...emptyDraft(), name: 'Λήξη', type: 'date' as const };
    expect(fieldCmd(d, 'main')).toMatchObject({ field: { warn: 14 } });
    expect((fieldCmd({ ...d, warn: null }, 'main') as { field: object }).field).not.toHaveProperty('warn');
    expect((fieldCmd({ ...d, type: 'text' }, 'main') as { field: object }).field).not.toHaveProperty('warn');
    expect(draftProblem({ ...d, warn: '' }, [])).toBe('Γράψε πόσες μέρες πριν, από 0 ως 365');
    expect(draftProblem({ ...d, warn: '366' }, [])).not.toBe('');
    expect(draftProblem({ ...d, warn: '0' }, [])).toBe('');
  });
  it('a saved field shows what is stored, and switching off is sent', () => {
    expect(draftOf(fld()).warn).toBeNull();
    expect((fieldCmd(draftOf(fld()), 'main', true) as { field: object }).field).not.toHaveProperty('warn');
    expect(draftOf(fld({ warn: 3 })).warn).toBe('3');
    expect(fieldCmd({ ...draftOf(fld({ warn: 3 })), warn: null }, 'main')).toMatchObject({ field: { warn: null } });
    expect(fieldLines(fld({ warn: 1 })).sub).toContain('ειδοποίηση 1 μέρα πριν');
    expect(fieldLines(fld({ warn: 0 })).sub).toContain('ειδοποίηση την ίδια μέρα');
    expect(fieldLines(fld()).sub).not.toContain('ειδοποίηση');
  });
  it('the switch and the number are in the window of a date field only, and save', async () => {
    const wire = await mount(React.createElement(OwnFieldsDialog, { onClose() {} }), { ...fakeState(2), ownFields: [fld({ warn: 14 })] });
    await click(btn('Άλλαξε'));
    const days = $('input[aria-label="Πόσες μέρες πριν"]');
    expect(days.value).toBe('14');
    await type(days, '30');
    await click(btn('Αποθήκευση'));
    expect(wire.runs[0]).toMatchObject({ t: 'saveOwnField', field: { id: 'f1', warn: 30 } });
    await click(btn('+ Νέο πεδίο'));
    expect($('input[aria-label="Πόσες μέρες πριν"]')).toBeNull();
    await click([...document.body.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Ημερομηνία')));
    expect($('input[aria-label="Πόσες μέρες πριν"]').value).toBe('14');
  });
});

const ca = { id: 'c1', rank: 'ΕΠΛΧΙΑΣ', hk: 'x', last: 'ΔΟΚΙΜΗ', first: 'Άλφα', active: true } as Cadre;
const world = (f: OwnField[]): AppState => ({ ...fakeState(3), cadreList: [ca], ownFields: f });
const opens = async (f: OwnField) => {
  const wire = await mount(React.createElement(EndsScreen), world([f]));
  await click(btn('Άνοιξε'));
  return wire;
};

describe('the page «Λήξεις»', () => {
  it('the button opens the card on the tab of the field', async () => {
    const soldier = await opens(fld({ warn: 14, tab: 'admin', vals: { 'p:2': '2026-12-18' } }));
    expect(soldier.person).toEqual([[2, undefined, 'admin']]);
  });
  it('a cadre card has no «Διοικητικά»: «Στοιχεία»', async () => {
    const wire = await opens(fld({ warn: 14, tab: 'admin', vals: { 'c:c1': '2026-12-18' } }));
    expect(wire.cadre).toEqual([['c1', undefined, 'info']]);
  });
  it('a row of several people opens the first card', () => {
    const [r] = endsOf(world([fld({ warn: 14, vals: { 'p:1': TODAY, 'p:2': TODAY } })]), TODAY, 7);
    expect(rowAction(r)).toEqual({ t: 'person', id: 1, label: 'Άνοιξε' });
  });
  it('«Μέρες ειδοποίησης…» has the line only with a field that warns; the switch saves; its button opens the fields', async () => {
    await mount(React.createElement(EndsScreen), world([fld()]));
    await click(btn('Μέρες ειδοποίησης…'));
    expect(document.body.textContent).not.toContain('Δικά μου πεδία με ημερομηνία');
    act(() => root!.unmount()); root = null; host!.remove(); document.body.innerHTML = '';
    const wire = await mount(React.createElement(EndsScreen), world([fld({ warn: 14 })]));
    await click(btn('Μέρες ειδοποίησης…'));
    expect(document.body.textContent).toContain('Δικά μου πεδία με ημερομηνία');
    await click($('[aria-label="Ειδοποίηση: Δικά μου πεδία"]'));
    await click(btn('Δικά μου πεδία…'));
    expect(document.body.textContent).toContain('+ Νέο πεδίο');
    await click($('[aria-label="Κλείσιμο"]'));
    // what was written in the days window is still there
    await click(btn('Αποθήκευση'));
    expect(wire.runs[0]).toMatchObject({ settings: { endDays: { kinds: { own: false } } } });
  });
});
