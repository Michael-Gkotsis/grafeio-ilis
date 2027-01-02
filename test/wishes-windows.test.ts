// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// The windows «Επιθυμίες για υπηρεσία» and «Όχι μαζί» (improvements 13 and 14): the rows, one command per press, the ended ones
// folded, and no writing button in a read-only office. Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { StoreValue } from '../src/renderer/shared/model';
import { ScopeCtx, StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { ApartDialog, WishDialog, wishCounts } from '../src/renderer/features/duty-wishes';
import { apartMiss, apartRows, wishMiss, wishRows } from '../src/renderer/features/duty-wishes/model/view';
import { warnCount, warnParts, warnSplit } from '../src/renderer/entities/fill-warn';
import { planLines } from '../src/renderer/widgets/swap-duties/model/view';
import { personSheetView } from '../src/renderer/widgets/person-sheet/model/view';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-01';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const withWishes = () => {
  const s = fakeState(6);
  const [a, b] = s.people;
  return { ...s, wishes: [
    { id: 'w1', pid: a.id, from: '2026-12-24', to: '2026-12-25', want: 'no' as const, text: 'Οικογενειακό' },
    { id: 'w2', pid: b.id, from: '2026-11-01', to: '2026-11-02', want: 'yes' as const },
  ], apart: [{ id: 'p1', a: a.id, b: b.id, how: 'svc' as const, to: '2027-01-31' }] };
};

async function mount(el: React.ReactElement, cmds: Command[], scope?: unknown) {
  const state = withWishes();
  const store = { state, today: TODAY, tomorrow: '2026-12-02', refresh: async () => {}, boot: { templates: [] }, undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }),
    run: async (c: Command) => { cmds.push(c); return apply(state, c, { today: TODAY, newId: () => 'n' }).state; } } as unknown as StoreValue;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const tree = React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, el));
  await act(async () => { root!.render(scope ? React.createElement(ScopeCtx.Provider, { value: scope as never }, tree) : tree); });
}
const text = () => document.querySelector('.ui-dialog')!.textContent!;
const drop = () => [...document.querySelectorAll<HTMLButtonElement>('.ui-dialog button')].filter((b) => b.textContent === 'Βγάλ’ το');

describe('τα παράθυρα των επιθυμιών', () => {
  it('γραμμές, οι ληγμένες χωριστά, οι αριθμοί του μενού και γιατί είναι κλειστό το «Πρόσθεσε»', () => {
    const s = withWishes();
    const w = wishRows(s, TODAY);
    expect([w.live.map((r) => r.what), w.ended.map((r) => r.more)]).toEqual([['24–25/12'], ['Θέλει υπηρεσία']]);
    expect(apartRows(s, TODAY).live[0]).toMatchObject({ what: 'Ίδια υπηρεσία', more: 'ως 31/01' });
    expect(wishCounts(s, TODAY)).toEqual({ wishes: 1, apart: 1 });
    expect(wishCounts(fakeState(3), TODAY)).toEqual({ wishes: undefined, apart: undefined });
    expect(wishMiss(null, TODAY, TODAY)).toBe('Διάλεξε στρατιώτη');
    expect(apartMiss(1, 1)).toBe('Διάλεξε δύο διαφορετικούς στρατιώτες');
  });
  it('«Βγάλ’ το» στέλνει μία εντολή· οι ληγμένες είναι διπλωμένες', async () => {
    const cmds: Command[] = [];
    await mount(React.createElement(WishDialog, { onClose() {} }), cmds);
    expect(text()).toContain('Οικογενειακό');
    expect(document.querySelector('.ui-dialog summary')!.textContent).toBe('Έληξαν (1)');
    await act(async () => { drop()[0].click(); });
    expect(cmds).toEqual([{ t: 'dropWish', id: 'w1' }]);
  });
  it('«Όχι μαζί»: βγαίνει με μία εντολή', async () => {
    const cmds: Command[] = [];
    await mount(React.createElement(ApartDialog, { onClose() {} }), cmds);
    await act(async () => { drop()[0].click(); });
    expect(cmds).toEqual([{ t: 'dropApart', id: 'p1' }]);
  });
  it('σε γραφείο μόνο για διάβασμα δεν έχει κουμπιά που γράφουν', async () => {
    await mount(React.createElement(WishDialog, { onClose() {} }), [], { office: 'x', all: null });
    expect(drop().length).toBe(0);
    expect(text()).not.toContain('Πρόσθεσε');
  });
});

describe('ο επιλογέας θέσης και η καρτέλα', () => {
  it('η καρτέλα έχει μία γραμμή για κάθε επιθυμία και ζευγάρι από σήμερα, με το κείμενο', () => {
    const s = withWishes();
    const view = personSheetView(s, s.people[0], s.people[0].id, TODAY, 600);
    expect(view.wishes.map((w) => [w.win, w.line.split(' ').slice(0, 3).join(' ')])).toEqual([['wishes', 'Δεν θέλει υπηρεσία'], ['apart', 'Όχι μαζί με']]);
    expect(view.wishes[0].line).toContain('(Οικογενειακό)');
  });
});

describe('οι προειδοποιήσεις μιας συμπλήρωσης και της ανταλλαγής', () => {
  it('οι επιθυμίες και το «Όχι μαζί» είναι δική τους ομάδα, και το όνομα δεν γίνεται θέση', () => {
    const items = ['ΓΕΩΡΓΙΟΥ Α.: Ήθελε υπηρεσία 13/01: Άδεια', 'ΝΙΚΑΣ Β. (Μαγειρεία 2ος): Όχι μαζί με ΣΤΡ ΓΚΙΚΑΣ Α.', 'ΝΙΚΑΣ Β. (Πύλη): Ήθελε να μην έχει υπηρεσία', 'Θ3: κενή· μόνο ο ΝΙΚΑΣ μπορούσε'];
    const split = warnSplit(items);
    expect([split.wish?.length, split.forced.length, split.empty.length]).toEqual([3, 0, 1]);
    expect(warnParts('13/01 ' + items[0], new Map())).toEqual({ day: '13/01', who: 'ΓΕΩΡΓΙΟΥ Α.', why: 'Ήθελε υπηρεσία 13/01: Άδεια' });
    expect(warnCount(items)).toBe('3 για επιθυμίες ή «Όχι μαζί», 1 κενή');
  });
  it('η ανταλλαγή δείχνει τη γραμμή της επιθυμίας', () => {
    const plan = { hard: null, soft: [], past: [], moves: [], guards: {}, hol: [], month: [], stay: [], warn: ['ΝΙΚΑΣ Β. (13/01): Ήθελε να μην έχει υπηρεσία'] };
    expect(planLines(plan, () => '').filter((l) => !l.ok).map((l) => l.text)).toEqual(plan.warn);
  });
});
