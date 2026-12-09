// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PR 2.6 (P-106, P-107, P-057): the «Αιτήσεις» card: tick many, «Έγκριση επιλεγμένων», the note about duties, the rows that
// stay where they are, «Βρες αντικαταστάτη» with the seat. Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { RequestsCard } from '../src/renderer/widgets/requests';
import { NavCtx, StoreCtx } from '../src/renderer/store';
import { ToastProvider } from '../src/renderer/ui';
import { fakeState } from './fixtures';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-11-02', D = '2026-11-04', OTHER = '2026-11-03';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

let n = 0;
async function show(date: string, ask: Array<[number, string]>) {
  let cur: AppState = { ...fakeState(8), guards: { [D]: { th1: 2 } } };
  for (const [pid, day] of ask) cur = apply(cur, { t: 'addRequest', req: { pid, date: day, text: '', leave: { type: 'LEAVE', kind: 'Κανονική', from: D, to: '2026-11-05' } } as any }, { today: TODAY, newId: () => 'z' + ++n }).state;
  const runs: Command[] = [], gos: unknown[][] = [];
  const nav: any = { view: 'hkai', params: {}, go: (...a: unknown[]) => gos.push(a), set() {}, declare() {}, openPerson() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const paint = async () => act(async () => {
    const store: any = { state: cur, today: TODAY, tomorrow: '2026-11-03', run: async (c: Command) => { runs.push(c); cur = apply(cur, c, { today: TODAY, newId: () => 'z' + ++n }).state; await paint(); return true; }, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: { templates: [], dataDir: '', outputDir: '' }, audit: [], printed: {} };
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(RequestsCard, { date })))));
  });
  await paint();
  return { runs, gos, get: () => cur };
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;

describe('«Αιτήσεις» για πολλούς', () => {
  it('κάθε αίτηση που περιμένει λέει ποια υπηρεσία έχει· τικ σε δύο και ένα πάτημα εγκρίνει και τις δύο με μία εντολή', async () => {
    const { runs, get } = await show(D, [[2, D], [3, D], [4, D]]);
    expect(document.body.textContent).toContain('Έχει υπηρεσία 04/11');
    const ticks = [...document.body.querySelectorAll<HTMLInputElement>('input.req-tick')];
    expect(ticks).toHaveLength(3);
    expect(btn('Έγκριση επιλεγμένων')!.disabled).toBe(true);
    await act(async () => { ticks[0].click(); ticks[1].click(); });
    expect(btn('Έγκριση επιλεγμένων (2)')).toBeTruthy();
    await act(async () => { btn('Έγκριση επιλεγμένων (2)')!.click(); });
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ t: 'approveMany' });
    expect((runs[0] as any).ids).toHaveLength(2);
    expect(get().requests.filter((r) => r.decision === 'ok')).toHaveLength(2);
    // the seat of man 2 is empty now: its own «Βρες αντικαταστάτη»
    expect(document.body.textContent).toContain('Μία θέση έμεινε κενή');
  });
  it('«Βρες αντικαταστάτη» ανοίγει τη θέση: ημέρα και κλειδί θέσης στη διαδρομή', async () => {
    const { gos } = await show(D, [[2, D], [3, D]]);
    await act(async () => { btn('Διάλεξε όλες')!.click(); });
    await act(async () => { btn('Έγκριση επιλεγμένων (2)')!.click(); });
    await act(async () => { btn('Βρες αντικαταστάτη')!.click(); });
    expect(gos.at(-1)).toEqual(['guard', { guardDate: D, gseat: 'th1' }]);
  });
  it('οι αιτήσεις άλλων ημερών μένουν στη θέση τους μετά την απάντηση (δεν μετακινούνται οι επόμενες)', async () => {
    await show('2026-11-10', [[2, OTHER], [3, OTHER], [4, OTHER]]);
    const names = () => [...document.body.querySelectorAll('.hk-req li .hk-req__row > span:first-child')].map((x) => x.textContent!.slice(0, 40));
    const before = names().length;
    expect(before).toBe(3);
    await act(async () => { (document.body.querySelectorAll('.hk-req li')[0].querySelectorAll('button') as NodeListOf<HTMLButtonElement>).forEach((b) => b.textContent?.trim() === 'Απορρίφθηκε' && b.click()); });
    expect(names()).toHaveLength(3);
    expect(document.body.querySelectorAll('.hk-req li')[0].textContent).toContain('Απορρίφθηκε');
  });
});
