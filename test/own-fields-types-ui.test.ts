// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// Own fields, the nine input types: the window of a field and the window of a card.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { OwnField } from '../src/core/model/ownField';
import { emptyState } from '../src/core/model/state';
import type { Command } from '../src/shared/commands';
import { NavCtx, OrgCtx, ScopeCtx, StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { OwnFieldsDialog, OwnValsDialog } from '../src/renderer/features/own-fields';
import { added, moved, pasted, removed } from '../src/renderer/features/own-fields/model/choices';
import { addChoice, draftOf, draftProblem, fieldCmd, typeAllowed, valsCmd, valueRows } from '../src/renderer/features/own-fields/model/view';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  Object.assign(globalThis, { ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); document.body.innerHTML = ''; root = null; host = null; });

const fld = (o: Partial<OwnField> = {}): OwnField => ({ id: 'f1', desk: 'main', name: 'Διπλώματα', kind: 'text', who: 'p', vals: {}, ...o });
const many = fld({ as: 'many', items: ['Β', 'Γ'], vals: { 'p:1': 'Β' } });

async function mount(el: React.ReactElement, ownFields: OwnField[], runs: Command[] = []) {
  const store = { state: { ...emptyState(), ownFields }, today: '2027-01-01', tomorrow: '2027-01-02', run: async (c: Command) => { runs.push(c); return emptyState(); }, boot: {}, audit: [] } as unknown as React.ContextType<typeof StoreCtx>;
  const nav = { view: 'people', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} } as unknown as React.ContextType<typeof NavCtx>;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(ScopeCtx.Provider, { value: { office: null, all: null } as unknown as React.ContextType<typeof ScopeCtx> }, React.createElement(OrgCtx.Provider, { value: { org: null, setOrg() {}, sentAt: undefined, reload: async () => {} } }, el))))));
  });
}
const $ = <T extends Element = HTMLInputElement>(q: string) => document.body.querySelector(q) as unknown as T;
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === t) as HTMLButtonElement | undefined;
const click = async (b: Element | undefined | null) => { await act(async () => { (b as HTMLElement).click(); }); };
const type = async (el: HTMLInputElement | HTMLTextAreaElement, v: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const vals = (f: OwnField[], key = 'p:1') => React.createElement(OwnValsDialog, { title: 'ΣΤΡ Α', personKey: key, rows: valueRows({ ownFields: f }, 'p', key, 'main'), desks: null, onClose() {} });

describe('the rules', () => {
  it('choice rows: add, move, remove, paste several lines', () => {
    const rows = draftOf(fld({ as: 'many', items: ['Α', 'Β'] })).choices;
    expect(added(rows).map((r) => r.name)).toEqual(['Α', 'Β', '']);
    expect(moved(rows, 1, -1).map((r) => r.name)).toEqual(['Β', 'Α']);
    expect(removed(rows, 0).map((r) => r.name)).toEqual(['Β']);
    const p = pasted(added(rows), 2, 'Γ\r\nΔ\n\nΕ', 0, 0);
    expect(p.map((r) => r.name)).toEqual(['Α', 'Β', 'Γ', 'Δ', 'Ε']);
    expect(new Set(p.map((r) => r.key)).size).toBe(5);
  });
  it('a choice somebody has is «used»; renames, hidden and «may not add» go into the command', () => {
    const d = draftOf(many);
    expect(d.choices.map((c) => c.used)).toEqual([true, false]);
    const edited = { ...d, grow: false, choices: [{ ...d.choices[0], name: 'B1', off: true }, d.choices[1]] };
    expect(fieldCmd(edited, 'main')).toMatchObject({ field: { as: 'many', items: ['B1', 'Γ'], off: ['B1'], grow: false, renames: { Β: 'B1' } } });
    expect(draftProblem({ ...d, choices: [{ ...d.choices[0], name: '' }, d.choices[1]] }, [many])).toContain('κενή');
  });
  it('closed types once values exist', () => {
    const text = fld({ vals: { 'p:1': 'x' } });
    expect([typeAllowed(text, 'long'), typeAllowed(text, 'num'), typeAllowed(fld(), 'num'), typeAllowed(undefined, 'yes')]).toEqual([true, false, true, true]);
  });
  it('addChoice and valsCmd: typed names that are new are added by the same command', () => {
    expect(addChoice(many, 'Β', ' γ ')).toEqual({ value: 'Β, Γ', name: 'Γ' });
    expect(addChoice(many, '', 'α,β')).toHaveProperty('error');
    const rows = valueRows({ ownFields: [many] }, 'p', 'p:1', 'main');
    expect(valsCmd(rows, 'p:1', { f1: 'Β, Λεωφορείο' })).toEqual({ t: 'setOwnVals', who: 'p:1', vals: { f1: 'Β, Λεωφορείο' }, add: { f1: ['Λεωφορείο'] } });
    expect(valsCmd(rows, 'p:1', { f1: 'Β' })).toBeNull();
  });
});

describe('the window of a field', () => {
  it('nine tiles; a list shows rows and the switch; Enter adds a row; one command', async () => {
    const runs: Command[] = [];
    await mount(React.createElement(OwnFieldsDialog, { onClose() {} }), [], runs);
    await click(btn('+ Νέο πεδίο'));
    expect(document.body.querySelectorAll('.ownf__tile')).toHaveLength(9);
    await type($('#ownf-name'), 'Άδεια οδήγησης');
    await click(btn('Πολλές από λίστα'));
    expect(btn('Πολλές από λίστα ✓')!.getAttribute('aria-pressed')).toBe('true');
    const first = $('input[aria-label="Επιλογή 1"]');
    await type(first, 'Β');
    await act(async () => { first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    await type($('input[aria-label="Επιλογή 2"]'), 'Γ');
    await click(btn('Αποθήκευση'));
    expect(runs).toEqual([{ t: 'saveOwnField', field: { desk: 'main', name: 'Άδεια οδήγησης', kind: 'text', as: 'many', who: 'pc', items: ['Β', 'Γ'] } }]);
  });
  it('a used choice has no «×», and closed types say why once', async () => {
    await mount(React.createElement(OwnFieldsDialog, { onClose() {} }), [many]);
    await click(btn('Άλλαξε'));
    expect(document.body.querySelectorAll('[aria-label="Βγάλ\' την"]')).toHaveLength(1);
    expect(btn('Κείμενο')!.disabled).toBe(true);
    expect(document.body.textContent!.split('το είδος του δεν αλλάζει')).toHaveLength(2);
    await click(btn('Κρύψε'));
    expect(btn('Δείξε')).toBeDefined();
  });
});

describe('the window of a card', () => {
  it('ticks, a new choice typed and NOT added is added by «Αποθήκευση»; yes «Όχι»; one command', async () => {
    const runs: Command[] = [];
    await mount(vals([many, fld({ id: 'f2', name: 'Μαγειρική', kind: 'yes' }), fld({ id: 'f3', name: 'Σημ', as: 'long' })]), [], runs);
    expect([...document.body.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].map((c) => c.checked)).toEqual([true, false]);
    await type($('input[aria-label="Νέα επιλογή: Διπλώματα"]'), 'Λεωφορείο');
    await click(btn('Όχι'));
    await type($<HTMLTextAreaElement>('textarea'), 'α\nβ');
    await click(btn('Αποθήκευση'));
    expect(runs).toEqual([{ t: 'setOwnVals', who: 'p:1', vals: { f1: 'Β, Λεωφορείο', f2: '0', f3: 'α\nβ' }, add: { f1: ['Λεωφορείο'] } }]);
  });
  it('«+ Στη λίστα» ticks the new choice; a list that may not grow has no box', async () => {
    await mount(vals([many]), []);
    await type($('input[aria-label="Νέα επιλογή: Διπλώματα"]'), 'Μηχανή');
    await click(btn('+ Στη λίστα'));
    expect([...document.body.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].map((c) => c.checked)).toEqual([true, false, true]);
    await act(async () => { root!.unmount(); }); root = null; host!.remove();
    await mount(vals([{ ...many, grow: false }]), []);
    expect($('input[aria-label="Νέα επιλογή: Διπλώματα"]')).toBeNull();
  });
});
