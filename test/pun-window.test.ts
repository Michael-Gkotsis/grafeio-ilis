// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// The Δήλωση of a penalty: the groups of kinds, «Διοικητής», the second-penalty question, the plan and «Επίπληξη». Made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { planDeclare } from '../src/core/duty/planPun';
import { punAsk } from '../src/renderer/features/declare-status/model/punAsk';
import { NavCtx, StoreCtx, type StoreValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { DeclareStatusDialog } from '../src/renderer/features/declare-status';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2027-03-01';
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
const run = (s: AppState, c: Command) => apply(s, c, { today: TODAY, newId: () => 'n' + ++n }).state;
const pun = (kind: string, from: string, to: string, pids = [1]) => ({ t: 'declare', cmd: { pids, type: 'PUN', kind, from, to, punOrder: 'fek' } }) as never;
const world = (): AppState => { const s = fakeState(4); s.statuses = []; return s; };
const withDep = () => run(world(), pun('Στέρηση εξόδου', '2027-03-01', '2027-03-04'));
async function mount(el: React.ReactElement, cur: Cur) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const nav = { view: 'statuses', params: {}, go() {}, set() {}, declare() {}, note() {}, openPerson() {}, openCadre() {}, guard: (f: () => void) => f(), setDirty() {} };
  const paint = async () => act(async () => {
    const store = {
      state: cur.state, today: TODAY, tomorrow: '2027-03-02', refresh: async () => {}, boot: { templates: [] },
      run: async (c: Command) => { cur.cmds.push(c); cur.state = run(cur.state, c); await paint(); return true; },
      undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }),
    } as unknown as StoreValue;
    root!.render(React.createElement(ToastProvider, null, React.createElement(NavCtx.Provider, { value: nav as never }, React.createElement(StoreCtx.Provider, { value: store }, el))));
  });
  await paint();
}
const dlg = () => document.querySelector('.ui-dialog') as HTMLElement;
const btn = (re: RegExp) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((x) => re.test(x.textContent || ''));
const press = async (re: RegExp) => { await act(async () => { btn(re)!.click(); }); };
const decl = (initial: Record<string, unknown>) => React.createElement(DeclareStatusDialog, { initial: { pids: [1], type: 'PUN', from: '2027-03-03', to: '2027-03-07', ...initial } as never, onClose() {} });

describe('step 2: the kinds', () => {
  const heads = () => [...document.querySelectorAll('.stpick__cat')].map((x) => x.textContent);
  const names = (i: number) => [...document.querySelectorAll('.stpick__grid')][i].textContent!;
  it('a conscript: main kinds, then «Άλλη ποινή»', async () => {
    await mount(React.createElement(DeclareStatusDialog, { initial: { pids: [1], cat: 'pun' } as never, onClose() {} }), { state: world(), cmds: [] });
    expect(heads()).toEqual(['Ποινή', 'Άλλη ποινή']);
    expect(names(0)).toMatch(/ΣΤΕΡΗΣΗ ΕΞΟΔΟΥ.*ΚΡΑΤΗΣΗ.*ΦΥΛΑΚΙΣΗ/);
    expect(names(1)).toContain('ΠΕΡΙΟΡΙΣΜΟΣ');
    expect(names(1)).toContain('ΕΠΙΠΛΗΞΗ');
  });
  it('an ΕΠΟΠ: the four of άρθρο 42 first', async () => {
    const s = world(); s.people[0] = { ...s.people[0], rank: 'ΔΕΚ', origin: 'ΕΠΟΠ' } as never;
    await mount(React.createElement(DeclareStatusDialog, { initial: { pids: [s.people[0].id], cat: 'pun' } as never, onClose() {} }), { state: s, cmds: [] });
    expect(names(0)).toMatch(/ΕΠΙΠΛΗΞΗ.*ΠΕΡΙΟΡΙΣΜΟΣ.*ΚΡΑΤΗΣΗ.*ΦΥΛΑΚΙΣΗ/);
    expect(names(1)).toContain('ΣΤΕΡΗΣΗ');
  });
});

describe('step 3', () => {
  it('«Διοικητής» warns in place of «πάνω από»', async () => {
    const cur: Cur = { state: world(), cmds: [] };
    await mount(decl({ kind: 'Κράτηση', from: '2027-03-01', to: '2027-03-10', byLvl: 'ypo' }), cur);
    expect(dlg().textContent).toContain('⚠ Για στρατιώτη δίνει ως 8 μέρες κράτηση. Εδώ είναι 10.');
    expect(dlg().textContent).not.toContain('πάνω από 8 ημέρες');
  });
  it('without a level the old warning stays', async () => {
    await mount(decl({ kind: 'Κράτηση', from: '2027-03-01', to: '2027-03-10' }), { state: world(), cmds: [] });
    expect(dlg().textContent).toContain('πάνω από 8 ημέρες');
  });
  it('asks about the penalty he has and saves the answer', async () => {
    const cur: Cur = { state: withDep(), cmds: [] };
    await mount(decl({ kind: 'Κράτηση' }), cur);
    expect(dlg().textContent).toContain('Έχει ήδη στέρηση εξόδου ως Πέμ 04/03');
    expect(dlg().textContent).toContain('Αρχίζει τώρα η κράτηση');
    expect(dlg().textContent).toContain('Οι 2 μέρες της στέρησης συνεχίζουν μετά, 08/03 ως 09/03.');
    expect(dlg().textContent).toContain('Κράτηση 05/03 ως 09/03.');
    await press(/^Συνέχεια/); await press(/^Αποθήκευση/);
    expect(cur.cmds[0]).toMatchObject({ t: 'declare', cmd: { punOrder: 'now' } });
    expect(cur.state.statuses.find((x) => x.kind === 'Στέρηση εξόδου')!.to).toBe('2027-03-09');
  });
  it('«Επίπληξη» has one day and no «Έως»', async () => {
    const cur: Cur = { state: world(), cmds: [] };
    await mount(decl({ kind: 'Επίπληξη' }), cur);
    expect(document.querySelector('#dpday')).not.toBeNull();
    await press(/^Συνέχεια/); await press(/^Αποθήκευση/);
    expect(cur.state.statuses[0]).toMatchObject({ from: '2027-03-03', to: '2027-03-03' });
  });
});

describe('the question (pure)', () => {
  const ask = (s: AppState, kind: string, pids = [1], punOrder = '') =>
    punAsk(s, { pids, kind, from: '2027-03-02', to: '2027-03-03', punOrder: punOrder as never }, new Map(s.people.map((p) => [p.id, p])));
  it('lighter or same: after by default', () => {
    const s = run(world(), pun('Κράτηση', '2027-03-01', '2027-03-04'));
    const q = ask(s, 'Στέρηση εξόδου')!;
    expect(q.value).toBe('after');
    expect(q.opts.map((o) => o.title)).toEqual(['Αρχίζει μετά την κράτηση', 'Μένουν οι μέρες που έγραψα']);
    expect(ask(s, 'Στέρηση εξόδου', [1], 'keep')!.value).toBe('keep');
    expect(ask(s, 'Περιορισμός')).toBeNull();
    expect(ask(world(), 'Κράτηση')).toBeNull();
  });
  it('several men: one block', () => {
    const s = run(run(world(), pun('Κράτηση', '2027-03-01', '2027-03-04')), pun('Φυλάκιση', '2027-03-01', '2027-03-04', [2]));
    const q = ask(s, 'Στέρηση εξόδου', [1, 2, 3])!;
    expect(q.title).toMatch(/^Έχουν ήδη ποινή: /);
    expect(q.opts.map((o) => o.key)).toEqual(['fek', 'keep']);
  });
  it('the plan uses the real days and does not warn about the other penalty', () => {
    const s = withDep();
    const p = planDeclare(s, { pids: [1], type: 'PUN', kind: 'Κράτηση', from: '2027-03-03', to: '2027-03-07', punOrder: 'fek' }, TODAY);
    expect(p.overlaps).toEqual([]);
  });
});
