// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// G1 G2 part 3: the leave check in the WINDOWS (Michael 17/12 23:28: «each person can go through the limit if allowed so»).
// Δήλωση warns and blocks, «Επίτρεψέ του να περάσει το όριο…» saves overOk with ONE command and the check passes; the approval of
// many names who is blocked and approves the others; a Διόρθωση does not count its own days twice. Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, Status } from '../src/shared/domain';
import { kindKey } from '../src/core/leaves/rules';
import { gateOf } from '../src/renderer/entities/leave-limit';
import { NavCtx, StoreCtx, type StoreValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { DeclareStatusDialog } from '../src/renderer/features/declare-status';
import { RequestsCard } from '../src/renderer/widgets/requests';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-01-29';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

/** Man 1 took `used` days of Κανονική (one status), man 2 took none. */
let n = 0;
const world = (used: number, extra: Status[] = []): AppState => {
  const s = fakeState(8);
  const to = new Date(Date.UTC(2025, 8, used)).toISOString().slice(0, 10);
  s.statuses = [{ id: 'old', pid: 1, type: 'LEAVE', kind: 'Κανονική', from: '2025-09-01', to } as Status, ...extra];
  return s;
};
interface Cur { state: AppState; cmds: Command[] }
async function mount(el: React.ReactElement, cur: Cur) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const nav = { view: 'statuses', params: {}, go() {}, set() {}, declare() {}, note() {}, openPerson() {}, openCadre() {}, guard: (f: () => void) => f(), setDirty() {} };
  const paint = async () => act(async () => {
    const store = {
      state: cur.state, today: TODAY, tomorrow: '2026-01-30', refresh: async () => {}, boot: { templates: [] },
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
const decl = (pids: number[], to = '2026-02-09') => React.createElement(DeclareStatusDialog, { initial: { pids, type: 'LEAVE', kind: 'Κανονική', from: '2026-01-29', to } as never, onClose() {} });

describe('Δήλωση: το όριο', () => {
  it('άδεια μέσα στο δικαίωμα: καμία κόκκινη γραμμή, το κουμπί ανοιχτό', async () => {
    const cur: Cur = { state: world(2), cmds: [] };
    await mount(decl([1], '2026-01-31'), cur);
    await press(/^Συνέχεια/);
    expect(dlg().querySelector('.lvl__line--bad')).toBeNull();
    expect(btn(/^Αποθήκευση/)).toBeTruthy();
  });
  it('άνθρωπος πάνω από το όριο χωρίς overOk: κόκκινη γραμμή, ΔΕΝ προχωρά, κουμπί «Επίτρεψέ του…»', async () => {
    const cur: Cur = { state: world(26), cmds: [] };
    await mount(decl([1]), cur);
    await press(/^Συνέχεια/);
    expect(dlg().querySelector('.lvl__line--bad')).toBeTruthy();
    expect(dlg().textContent).toContain('Δεν έχει άδεια να περάσει το όριο.');
    expect(btn(/^Επίτρεψέ του να περάσει το όριο/)).toBeTruthy();
    expect(btn(/^Συνέχεια/)!.disabled).toBe(true);
    expect(cur.cmds).toHaveLength(0);
  });
  it('«Επίτρεψέ του…»: ΜΙΑ εντολή updatePerson με overOk, μετά ο έλεγχος περνά και η άδεια δίνεται', async () => {
    const cur: Cur = { state: world(26), cmds: [] };
    await mount(decl([1]), cur);
    await press(/^Συνέχεια/);
    await press(/^Επίτρεψέ του να περάσει το όριο/);
    const why = document.querySelector<HTMLInputElement>('input[id$="-why"]')!;
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      set.call(why, 'Θάνατος συγγενή');
      why.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await press(/^Επίτρεψέ του$/);
    expect(cur.cmds).toHaveLength(1);
    expect(cur.cmds[0]).toMatchObject({ t: 'updatePerson' });
    expect(cur.state.people.find((p) => p.id === 1)!.overOk).toMatchObject({ why: 'Θάνατος συγγενή' });
    expect(btn(/^Συνέχεια/)!.disabled).toBe(false);
    await press(/^Συνέχεια/);
    await press(/^Αποθήκευση/);
    expect(cur.cmds).toHaveLength(2);
    expect(cur.cmds[1]).toMatchObject({ t: 'declare' });
    expect(cur.state.statuses.filter((x) => x.pid === 1 && x.type === 'LEAVE')).toHaveLength(2);
  });
});

describe('Έλεγχος με skipId και πολλοί άνθρωποι', () => {
  it('Διόρθωση της ίδιας άδειας: οι μέρες της δεν μετρούν δύο φορές', () => {
    const s = world(26);
    const k = kindKey('Κανονική');
    expect(gateOf(s, [1], k, '2025-09-01', '2025-09-30', TODAY).blocked).toEqual([1]);
    expect(gateOf(s, [1], k, '2025-09-01', '2025-09-27', TODAY, 'old').blocked).toEqual([]);
  });
  it('δύο άνθρωποι: ο ένας κλειστός, ο άλλος περνά· τα ονόματα στο gate', () => {
    const s = world(26);
    const g = gateOf(s, [1, 2], kindKey('Κανονική'), '2026-01-29', '2026-02-09', TODAY);
    expect(g.blocked).toEqual([1]);
    expect(g.allowed).toEqual([2]);
  });
});

describe('Αιτήσεις: έγκριση πολλών', () => {
  const ask = (pid: number, id: string) => ({ pid, date: TODAY, text: '', leave: { type: 'LEAVE', kind: 'Κανονική', from: '2026-01-29', to: '2026-02-09' }, id }) as never;
  it('όσοι περνούν το όριο μένουν έξω, ονομάζονται· οι άλλοι εγκρίνονται με ΜΙΑ approveMany', async () => {
    let state = world(26);
    for (const [pid, id] of [[1, 'r1'], [2, 'r2']] as const) state = apply(state, { t: 'addRequest', req: ask(pid, id) }, { today: TODAY, newId: () => 'q' + ++n }).state;
    const cur: Cur = { state, cmds: [] };
    await mount(React.createElement(RequestsCard, { date: TODAY }), cur);
    await act(async () => { btn(/Διάλεξε όλες/)!.click(); });
    await act(async () => { btn(/^Έγκριση επιλεγμένων/)!.click(); });
    expect(cur.cmds).toHaveLength(0);
    expect(document.body.textContent).toContain('Δεν έχει άδεια να περάσει το όριο');
    await press(/^Έγκριση των υπολοίπων/);
    const c = cur.cmds.at(-1) as { t: string; ids: string[] };
    expect(c.t).toBe('approveMany');
    expect(c.ids).toHaveLength(1);
    expect(cur.state.requests.filter((r) => r.decision === 'ok')).toHaveLength(1);
  });
});
