// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L3.8: «Δικά μου πεδία» on the cards: no block with 0 fields, rows with fields, ONE command from the dialog, read-only office.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { OrgFile } from '../src/core/org';
import type { OwnField } from '../src/core/model/ownField';
import { emptyState } from '../src/core/model/state';
import type { Command } from '../src/shared/commands';
import { NavCtx, OrgCtx, ScopeCtx, StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { OwnBlock, OwnFieldsDialog } from '../src/renderer/features/own-fields';
import { draftOf, draftProblem, emptyDraft, fieldCmd, valsCmd, valueRows } from '../src/renderer/features/own-fields/model/view';
import { colGroups } from '../src/renderer/pages/reports/model/colRows';
import { ownDefs } from '../src/core/reports/ownCols';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const D = '2026-12-16';
const fld = (o: Partial<OwnField> = {}): OwnField => ({ id: 'f1', desk: 'main', name: 'Ταυτότητα', kind: 'text', who: 'p', vals: {}, ...o });
const desks = (self: string): OrgFile => ({ self: { id: 'o', level: 'company', name: 'Λόχος' }, children: [], remindDays: 1, desk: self, desks: [{ id: 'main', name: 'Κύριο γραφείο' }, { id: 'd3', name: '3ο Γραφείο', areas: ['people'] }] } as never);

async function mount(el: React.ReactElement, ownFields: OwnField[] | undefined, runs: Command[] = [], org: OrgFile | null = null, readOnly = false) {
  const store: any = { state: { ...emptyState(), ...(ownFields ? { ownFields } : {}) }, today: D, tomorrow: '2026-12-17', run: async (c: Command) => { runs.push(c); return emptyState(); }, boot: {}, audit: [] };
  const nav: any = { view: 'people', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} };
  const scope: any = { office: readOnly ? 'c1' : null, all: null };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(ScopeCtx.Provider, { value: scope }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement('dl', null, el)))))));
  });
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const text = () => document.body.textContent || '';
const click = async (b: HTMLElement | undefined) => { await act(async () => { b!.click(); }); };
const block = (who: 'p' | 'c' = 'p', key = 'p:1') => React.createElement(OwnBlock, { who, personKey: key, title: 'ΣΤΡ Α' });

describe('model', () => {
  it('valueRows: none for a kind with no field; words; mine by desk', () => {
    expect(valueRows({}, 'p', 'p:1', 'main')).toEqual([]);
    const s = { ownFields: [fld({ vals: { 'p:1': 'αβ' } }), fld({ id: 'f2', name: 'Για στελέχη', who: 'c' }), fld({ id: 'f3', name: 'Άλλου', desk: 'd3', kind: 'yes', who: 'pc', vals: { 'p:1': '1' } })] };
    expect(valueRows(s, 'p', 'p:1', 'main').map((r) => [r.f.name, r.text, r.mine])).toEqual([['Ταυτότητα', 'αβ', true], ['Άλλου', 'Ναι', false]]);
    expect(valueRows(s, 'c', 'c:x', 'main').map((r) => r.f.name)).toEqual(['Για στελέχη', 'Άλλου']);
  });
  it('valsCmd: only the values that changed, one command; null when nothing changed; never a field of another desk', () => {
    const rows = valueRows({ ownFields: [fld({ vals: { 'p:1': 'αβ' } }), fld({ id: 'f2', name: 'Β', kind: 'yes' }), fld({ id: 'f3', name: 'Γ', desk: 'd3' })] }, 'p', 'p:1', 'main');
    expect(valsCmd(rows, 'p:1', { f1: 'αβ', f2: '', f3: 'x' })).toBeNull();
    expect(valsCmd(rows, 'p:1', { f1: ' νέο ', f2: '1', f3: 'x' })).toEqual({ t: 'setOwnVals', who: 'p:1', vals: { f1: 'νέο', f2: '1' } });
    expect(valsCmd(rows, 'p:1', { f1: '' })).toEqual({ t: 'setOwnVals', who: 'p:1', vals: { f1: null } });
  });
  it('fieldCmd and draftProblem', () => {
    const rows = ['Α', '', ' Β '].map((name, key) => ({ key, name, off: false, used: false }));
    const d = { ...emptyDraft(), name: ' Ομάδα ', type: 'one' as const, choices: rows };
    expect(fieldCmd(d, 'd3')).toEqual({ t: 'saveOwnField', field: { desk: 'd3', name: 'Ομάδα', kind: 'list', who: 'pc', items: ['Α', 'Β'] } });
    expect(fieldCmd({ ...draftOf(fld()), }, 'main', true)).toMatchObject({ field: { id: 'f1', hidden: true } });
    expect(draftProblem(emptyDraft(), [])).toContain('όνομα');
    expect(draftProblem({ ...d, choices: [] }, [])).toContain('επιλογές');
    expect(draftProblem({ ...emptyDraft(), name: 'ταυτότητα' }, [fld()])).toContain('ήδη');
    expect(draftProblem({ ...draftOf(fld()) }, [fld()])).toBe('');
  });
  it('the column list gets a group «Δικά μου πεδία» only with own fields', () => {
    const own = ownDefs({ ownFields: [fld()] }, 'people');
    expect(colGroups('people', '', own).map((g) => g.id)).toContain('own');
    expect(colGroups('people', '').map((g) => g.id)).not.toContain('own');
    expect(colGroups('people', 'ταυτ', own).find((g) => g.id === 'own')!.fields.map((f) => f.name)).toEqual(['Ταυτότητα']);
    expect(colGroups('people', 'τηλέφωνο', own).map((g) => g.id)).not.toContain('own');
  });
});

describe('the card block', () => {
  it('draws nothing with no field for this kind of person', async () => {
    await mount(block(), undefined);
    expect(text()).toBe('');
    await act(async () => { root!.unmount(); }); root = null; host!.remove();
    await mount(block('c', 'c:x'), [fld()]); // a soldiers-only field: nothing on a cadre card
    expect(text()).toBe('');
  });
  it('shows «Όνομα: τιμή» rows; «Άλλαξε…» saves with ONE setOwnVals', async () => {
    const runs: Command[] = [];
    await mount(block(), [fld({ vals: { 'p:1': 'αβ' } }), fld({ id: 'f2', name: 'Ναι', kind: 'yes' })], runs);
    expect(text()).toContain('Δικά μου πεδία');
    expect(text()).toContain('Ταυτότητα');
    expect(text()).toContain('αβ');
    expect(text()).toContain('—');
    await click(btn('Άλλαξε…'));
    const input = document.body.querySelector('input[aria-label="Ταυτότητα"]') as HTMLInputElement;
    expect(input.value).toBe('αβ');
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      set.call(input, 'γδ');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click(document.body.querySelector('[role="group"][aria-label="Ναι"] button:nth-child(2)') as HTMLElement);
    await click(btn('Αποθήκευση'));
    expect(runs).toEqual([{ t: 'setOwnVals', who: 'p:1', vals: { f1: 'γδ', f2: '1' } }]);
  });
  it('a field of another desk is read only with the name of the desk; no «Άλλαξε…» when every field is of another desk', async () => {
    await mount(block(), [fld({ desk: 'd3', vals: { 'p:1': 'αβ' } })], [], desks('main'));
    expect(text()).toContain('το αλλάζει το 3ο Γραφείο');
    expect(btn('Άλλαξε…')).toBeUndefined();
  });
  it('a read-only office hides «Άλλαξε…» but shows the rows', async () => {
    await mount(block(), [fld({ vals: { 'p:1': 'αβ' } })], [], null, true);
    expect(text()).toContain('αβ');
    expect(btn('Άλλαξε…')).toBeUndefined();
  });
});

describe('the manage window', () => {
  it('lists fields, hides one with ONE saveOwnField, restores from the folded part', async () => {
    const runs: Command[] = [];
    await mount(React.createElement(OwnFieldsDialog, { onClose() {} }), [fld({ vals: { 'p:1': 'x' } }), fld({ id: 'f2', name: 'Παλιό', hidden: true })], runs);
    expect(text()).toContain('Ταυτότητα');
    expect(text()).toContain('Κείμενο · Στρατιώτες');
    expect(text()).toContain('Κρυμμένα (1)');
    await click(btn('Απόκρυψη'));
    expect(runs).toEqual([{ t: 'saveOwnField', field: { id: 'f1', desk: 'main', name: 'Ταυτότητα', kind: 'text', who: 'p', hidden: true } }]);
    await click(btn('Επαναφορά'));
    expect(runs[1]).toEqual({ t: 'saveOwnField', field: { id: 'f2', desk: 'main', name: 'Παλιό', kind: 'text', who: 'p' } });
  });
  it('«+ Νέο πεδίο» opens the form; save sends one command with this desk', async () => {
    const runs: Command[] = [];
    await mount(React.createElement(OwnFieldsDialog, { onClose() {} }), undefined, runs, desks('d3'));
    expect(text()).toContain('Δεν έχεις φτιάξει');
    await click(btn('+ Νέο πεδίο'));
    expect(btn('Αποθήκευση')!.disabled).toBe(true);
    const input = document.body.querySelector('#ownf-name') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Νέο');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click(btn('Αποθήκευση'));
    expect(runs).toEqual([{ t: 'saveOwnField', field: { desk: 'd3', name: 'Νέο', kind: 'text', who: 'pc' } }]);
  });
  it('another desk\'s field has no buttons', async () => {
    await mount(React.createElement(OwnFieldsDialog, { onClose() {} }), [fld({ desk: 'd3' })], [], desks('main'));
    expect(text()).toContain('(το αλλάζει το 3ο Γραφείο)');
    expect(btn('Απόκρυψη')).toBeUndefined();
    expect(btn('Άλλαξε')).toBeUndefined();
  });
});
