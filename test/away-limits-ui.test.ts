// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// ΦΕΚ step 4 in the windows: the line under an απόσπαση, the tick, the card rows, the numbers of the card «Παραμεθόριος». Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, Status } from '../src/shared/domain';
import { awayView } from '../src/renderer/entities/away-limit';
import { awayRows } from '../src/renderer/widgets/person-sheet/model/awayRows';
import { awayCmd, awayFek, awayText } from '../src/renderer/pages/settings/model/awayLimitsView';
import { BorderCard } from '../src/renderer/pages/settings/ui/sections/BorderCard';
import { declareParamsOf } from '../src/renderer/features/fix-status/model/declareParams';
import { DeclareStatusDialog } from '../src/renderer/features/declare-status';
import { MoveDialog } from '../src/renderer/features/unit-moves';
import { ReturnDialog } from '../src/renderer/widgets/moves-list';
import { NavCtx, StoreCtx, type StoreValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-23';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

let n = 0;
/** Man 1 was away 32 days in 2025, man 2 never. */
const world = (...extra: Status[]): AppState => {
  const s = fakeState(8);
  s.statuses = [{ id: 'old', pid: 1, type: 'APS', from: '2025-03-01', to: '2025-04-01' } as Status, ...extra];
  return s;
};
const ask = (over: Partial<Parameters<typeof awayView>[1]> = {}) => ({ pids: [1], kind: 'aps' as const, from: TODAY, to: '2026-12-30', open: false, more: false, ...over });

describe('η γραμμή του ορίου', () => {
  it('μέσα στο όριο: μέρες ως τώρα και με αυτή', () => {
    expect(awayView(world(), ask(), TODAY)).toEqual({ lines: [{ text: 'Απόσπαση: 32 από 45 μέρες, με αυτή 40.', warn: false }], tick: null });
  });
  it('πάνω από το όριο: προειδοποίηση και το τικ· με το τικ το όριο πάει στις 60', () => {
    const over = awayView(world(), ask({ to: '2027-01-11' }), TODAY);
    expect(over.lines).toEqual([{ text: '⚠ Με αυτή φτάνει 52 μέρες. Ο νόμος δίνει ως 45, ή 60 με απόφαση.', warn: true }]);
    expect(over.tick).toBe('Υπάρχει απόφαση για 15 μέρες ακόμα');
    const ticked = awayView(world(), ask({ to: '2027-01-11', more: true }), TODAY);
    expect(ticked.lines[0]).toEqual({ text: 'Απόσπαση: 32 από 60 μέρες, με αυτή 52.', warn: false });
    expect(ticked.tick).not.toBeNull();
  });
  it('χωρίς μέρα επιστροφής: πότε φτάνει το όριο', () => {
    expect(awayView(world(), ask({ open: true }), TODAY).lines[0].text).toBe('Απόσπαση: 32 από 45 μέρες. Φτάνει τις 45 την Δευ 04/01.');
  });
  it('πολλοί: μόνο όσοι περνούν το όριο, με όνομα', () => {
    const v = awayView(world(), ask({ pids: [1, 2], to: '2027-01-11' }), TODAY);
    expect(v.lines).toHaveLength(1);
    expect(v.lines[0].text).toMatch(/^⚠ Απόσπαση: με αυτή περνούν το όριο: [^,]+\. Ο νόμος δίνει ως 45, ή 60 με απόφαση\.$/);
    expect(awayView(world(), ask({ pids: [2, 3] }), TODAY).lines).toEqual([]);
  });
  it('η εγγραφή που διορθώνεται δεν μετρά δύο φορές· ΕΠΟΠ = τίποτα', () => {
    expect(awayView(world(), ask({ skipId: 'old' }), TODAY).lines[0].text).toBe('Απόσπαση: 0 από 45 μέρες, με αυτή 8.');
    const s = world();
    s.people = s.people.map((p) => (p.id === 1 ? { ...p, origin: 'ΕΠΟΠ' } : p));
    expect(awayView(s, ask(), TODAY)).toEqual({ lines: [], tick: null });
  });
});

describe('καρτέλα και «Άλλαξε»', () => {
  it('γραμμή «Απόσπαση» μόνο όταν υπάρχουν μέρες', () => {
    const s = world();
    const man = (id: number) => s.people.find((p) => p.id === id)!;
    expect(awayRows(s, man(1), TODAY)).toEqual([{ label: 'Απόσπαση', text: '32 από 45 μέρες' }]);
    expect(awayRows(s, man(2), TODAY)).toEqual([]);
  });
  it('η διόρθωση κρατά το σημάδι', () => {
    expect(declareParamsOf({ id: 'a', pid: 1, type: 'APS', from: TODAY, to: TODAY, more: true } as Status).more).toBe(true);
  });
});

describe('οι αριθμοί της κάρτας', () => {
  const ctx = { today: TODAY, newId: () => 'x' };
  it('άλλος αριθμός, άδειο, πάλι όπως το ΦΕΚ: ΜΙΑ εντολή κάθε φορά, μόνο ό,τι διαφέρει', () => {
    let s = world();
    s = apply(s, awayCmd(s.settings, 'aps', '30')!, ctx).state;
    expect(s.settings.awayLimits).toEqual({ aps: 30 });
    expect([awayText(s.settings, 'aps'), awayFek(s.settings, 'aps')]).toEqual(['30', 'Άλλαξε από το ΦΕΚ: 45 → 30']);
    s = apply(s, awayCmd(s.settings, 'dia', '')!, ctx).state;
    expect(s.settings.awayLimits).toEqual({ aps: 30, dia: null });
    expect(awayFek(s.settings, 'dia')).toBe('Άλλαξε από το ΦΕΚ: 15 → χωρίς υπενθύμιση');
    s = apply(s, awayCmd(s.settings, 'aps', '45')!, ctx).state;
    s = apply(s, awayCmd(s.settings, 'dia', '15')!, ctx).state;
    expect(s.settings.awayLimits).toBeUndefined();
    expect(awayCmd(s.settings, 'abs', '6')).toBeNull();
    expect(awayCmd(s.settings, 'abs', 'πέντε')).toBeNull();
    expect(awayCmd(s.settings, 'abs', '0')).toBeNull();
  });
});

interface Cur { state: AppState; cmds: Command[] }
async function mount(el: React.ReactElement, cur: Cur) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const nav = { view: 'statuses', params: {}, go() {}, set() {}, declare() {}, note() {}, openPerson() {}, openCadre() {}, guard: (f: () => void) => f(), setDirty() {} };
  const paint = async () => act(async () => {
    const store = {
      state: cur.state, today: TODAY, tomorrow: '2026-12-24', refresh: async () => {}, boot: { templates: [] },
      run: async (c: Command) => { cur.cmds.push(c); cur.state = apply(cur.state, c, { today: TODAY, newId: () => 'n' + ++n }).state; await paint(); return true; },
      undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }),
    } as unknown as StoreValue;
    root!.render(React.createElement(ToastProvider, null, React.createElement(NavCtx.Provider, { value: nav as never }, React.createElement(StoreCtx.Provider, { value: store }, el))));
  });
  await paint();
}
const btn = (re: RegExp) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((x) => re.test(x.textContent || ''));
const press = async (el: HTMLElement) => { await act(async () => { el.click(); }); };

describe('τα παράθυρα', () => {
  it('η κάρτα «Παραμεθόριος και θητεία» έχει τα όρια', async () => {
    await mount(React.createElement(BorderCard), { state: world(), cmds: [] });
    expect(host!.textContent).toContain('Όρια του νόμου');
    expect((host!.querySelector('#aw-apsMore') as HTMLInputElement).value).toBe('60');
  });
  it('Δήλωση: η γραμμή, το τικ και ΜΙΑ εντολή με το σημάδι', async () => {
    const cur: Cur = { state: world(), cmds: [] };
    await mount(React.createElement(DeclareStatusDialog, { initial: { pids: [1], type: 'APS', from: TODAY, to: '2027-01-11' } as never, onClose() {} }), cur);
    expect(document.body.textContent).toContain('Με αυτή φτάνει 52 μέρες');
    await press(document.querySelector('.awl__tick input') as HTMLElement);
    expect(document.body.textContent).toContain('32 από 60 μέρες, με αυτή 52.');
    await press(btn(/^Συνέχεια/)!);
    await press(btn(/^Αποθήκευση/)!);
    expect(cur.cmds).toHaveLength(1);
    expect(cur.state.statuses.find((x) => x.from === TODAY)).toMatchObject({ type: 'APS', more: true });
  });
  it('«Κίνηση δύναμης» με λόγο Διάθεση δείχνει τη γραμμή', async () => {
    const s = world();
    s.settings = { ...s.settings, mode: 'unit' };
    await mount(React.createElement(MoveDialog, { p: s.people.find((p) => p.id === 1)!, onClose() {} }), { state: s, cmds: [] });
    await press(btn(/^Διάθεση$/)!);
    expect(document.body.textContent).toContain('Διάθεση: 0 από 15 μέρες. Φτάνει τις 15');
    await press(btn(/^Απόσπαση$/)!);
    expect(document.body.textContent).toContain('Απόσπαση: 32 από 45 μέρες.');
  });
  it('«Επιστροφή…» από τις Λήξεις ανοίγει το παράθυρο των Κινήσεων', async () => {
    const s = world({ id: 'now', pid: 1, type: 'APS', from: '2026-11-16', to: '2026-11-16', open: true } as Status);
    await mount(React.createElement(ReturnDialog, { pid: 1, id: 'now', onClose() {} }), { state: s, cmds: [] });
    expect(btn(/Ναι, γύρισε από σήμερα/)).toBeTruthy();
  });
});
