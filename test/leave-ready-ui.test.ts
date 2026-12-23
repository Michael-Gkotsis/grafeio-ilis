// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// The ready leave kinds and the days not charged in the WINDOWS: Δήλωση (lists, «Πότε», balance line) and Αιτήσεις. Made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { NavCtx, StoreCtx, type StoreValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { DeclareStatusDialog } from '../src/renderer/features/declare-status';
import { RequestDialog, RequestsCard } from '../src/renderer/widgets/requests';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2027-01-04';
let root: Root | null = null;
let host: HTMLElement | null = null;
let n = 0;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

interface Cur { state: AppState; cmds: Command[] }
const world = (): AppState => { const s = fakeState(4); s.statuses = []; return s; };
async function mount(el: React.ReactElement, cur: Cur) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const nav = { view: 'statuses', params: {}, go() {}, set() {}, declare() {}, note() {}, openPerson() {}, openCadre() {}, guard: (f: () => void) => f(), setDirty() {} };
  const paint = async () => act(async () => {
    const store = {
      state: cur.state, today: TODAY, tomorrow: '2027-01-05', refresh: async () => {}, boot: { templates: [] },
      run: async (c: Command) => { cur.cmds.push(c); cur.state = apply(cur.state, c, { today: TODAY, newId: () => 'n' + ++n }).state; await paint(); return true; },
      undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }),
    } as unknown as StoreValue;
    root!.render(React.createElement(ToastProvider, null, React.createElement(NavCtx.Provider, { value: nav as never }, React.createElement(StoreCtx.Provider, { value: store }, el))));
  });
  await paint();
}
const dlg = () => document.querySelector('.ui-dialog') as HTMLElement;
const btn = (re: RegExp) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((x) => re.test(x.textContent || ''));
const press = async (re: RegExp) => { await act(async () => { btn(re)!.click(); }); };
const type = async (sel: string, value: string) => {
  const el = document.querySelector<HTMLInputElement>(sel)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const free = () => document.querySelector<HTMLInputElement>('#dpfree');
const decl = (kind: string, type_ = 'LEAVE') => React.createElement(DeclareStatusDialog, { initial: { pids: [1], type: type_, kind, from: '2027-01-09', to: '2027-01-17' } as never, onClose() {} });
const save = async () => { await press(/^Συνέχεια/); await press(/^Αποθήκευση/); };

describe('Δήλωση: οι καταστάσεις', () => {
  it('η «Άτυπη» τελευταία στις Απουσίες, οι άλλες κάτω από «Σπάνιες»', async () => {
    await mount(React.createElement(DeclareStatusDialog, { initial: { pids: [1], cat: 'abs' } as never, onClose() {} }), { state: world(), cmds: [] });
    const heads = [...document.querySelectorAll('.stpick__cat')].map((x) => x.textContent);
    expect(heads).toEqual(['Απουσίες', 'Σπάνιες']);
    const grids = [...document.querySelectorAll('.stpick__grid')];
    expect(grids[0].lastElementChild!.textContent).toContain('Άτυπη');
    expect(grids[0].lastElementChild!.textContent).toContain('Δεν χρεώνεται πουθενά');
    expect(grids[1].querySelectorAll('button')).toHaveLength(8);
  });
});

describe('Δήλωση: μέρες που δεν χρεώνονται', () => {
  it('προτείνει τα ΣΚ στις άκρες, τα γράφει στη γραμμή και στην εντολή', async () => {
    const cur: Cur = { state: world(), cmds: [] };
    await mount(decl('Κανονική'), cur);
    expect(free()!.value).toBe('4');
    expect(dlg().textContent).toContain('Σάβ 09, Κυρ 10, Σάβ 16, Κυρ 17.');
    expect(dlg().textContent).toContain('9 μέρες, χρεώνονται 5');
    await save();
    expect(cur.cmds[0]).toMatchObject({ t: 'declare', cmd: { free: 4 } });
  });
  it('πάνω από 2 μέρες ταξιδιού: προειδοποίηση, χωρίς κλείδωμα', async () => {
    await mount(decl('Κανονική'), { state: world(), cmds: [] });
    await type('#dpfree', '7');
    expect(dlg().textContent).toContain('Έλεγξε το 7.');
    expect(btn(/^Συνέχεια/)!.disabled).toBe(false);
  });
  it('άδεια χωρίς αυτόν τον κανόνα: κανένα πεδίο', async () => {
    await mount(decl('Άτυπη'), { state: world(), cmds: [] });
    expect(free()).toBeNull();
  });
  it('Αναρρωτική: το τικ «στην υπηρεσία» πηγαίνει στην εντολή', async () => {
    const cur: Cur = { state: world(), cmds: [] };
    await mount(decl('', 'SICK'), cur);
    await act(async () => { dlg().querySelector<HTMLInputElement>('.field .rule input')!.click(); });
    await save();
    expect(cur.cmds[0]).toMatchObject({ t: 'declare', cmd: { onDuty: true } });
  });
});

describe('Αιτήσεις', () => {
  const ask = (pid: number) => ({ pid, date: TODAY, text: '', leave: { type: 'LEAVE', kind: 'Κανονική', from: '2027-01-09', to: '2027-01-17' } }) as never;
  const withRequests = (): AppState => [1, 2].reduce((s, pid) => apply(s, { t: 'addRequest', req: ask(pid) }, { today: TODAY, newId: () => 'r' + ++n }).state, world());
  it('η έγκριση πολλών δίνει σε κάθε άδεια τον προτεινόμενο αριθμό', async () => {
    const cur: Cur = { state: withRequests(), cmds: [] };
    await mount(React.createElement(RequestsCard, { date: TODAY }), cur);
    await press(/Διάλεξε όλες/);
    expect(document.body.textContent).toContain('χρεώνονται 5');
    await press(/^Έγκριση επιλεγμένων/);
    expect(cur.state.statuses.map((x) => x.free)).toEqual([4, 4]);
  });
  it('στη λίστα της αίτησης οι σπάνιες είναι τελευταίες', async () => {
    await mount(React.createElement(RequestDialog, { req: { pid: 1, date: TODAY, leave: { type: 'LEAVE', kind: 'Κανονική', from: '2027-01-09', to: '2027-01-17' } } as never, onClose() {} }), { state: world(), cmds: [] });
    await act(async () => { document.querySelector<HTMLButtonElement>('#rq-k')!.click(); });
    const opts = [...document.querySelectorAll('[role="option"]')].map((x) => x.textContent);
    expect(opts.at(-1)).toContain('Επικίνδυνης εργασίας');
    expect(document.querySelector('.ui-dd__grp')!.textContent).toBe('Σπάνιες');
  });
});
