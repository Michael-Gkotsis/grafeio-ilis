// @vitest-environment jsdom
// biome-ignore-all format: dense test code, same style as the other cell-map tests
// PC.3 (Michael 15/12, mockup C6) on the screen «Χάρτης…»: the tick list of «Άτομο λίστας»: ticks, order, the folded «Και:»,
// «Σειρά στη λίστα», the tag, the sample line of today and the cells that «Βάλε στα 4 κελιά» makes. Fake names only.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import type { MapSlot } from '../src/core/excel-in/cellMap';
import { listGroups } from '../src/core/excel-in/cellMapLists';
import { ListForm } from '../src/renderer/features/cell-map/ui/ListForm';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { Status } from '../src/core/model/status';

const g = globalThis as unknown as Record<string, unknown>;
g.IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-11-16';
let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as Record<string, unknown>).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  g.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const st = (pid: number, type: Status['type'], from = D, to = D): Status => ({ id: 's' + pid + type, pid, type, from, to } as Status);
const s = { ...fakeState(40), statuses: [st(5, 'NOS', '2026-11-10', '2026-11-20'), st(9, 'EY', '2026-11-14', '2026-11-18'), st(3, 'EY', '2026-11-15', '2026-11-16'), st(3, 'EA', '2026-11-15', '2026-11-30')] };
const groups = listGroups(s.settings);
const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.textContent || '') || re.test(x.getAttribute('aria-label') || '')) as HTMLButtonElement;
const row = (label: string) => [...document.querySelectorAll('.cmap__state')].find((x) => (x.querySelector('.cmap__statename')!.textContent || '').startsWith(label)) as HTMLElement;
// the ticked states in the ORDER of their numbers (with one state ticked there is no number: the list order)
const ticked = () => [...document.querySelectorAll('.cmap__state')].filter((x) => x.querySelector('input')!.checked).map((x, i) => ({ name: x.querySelector('.cmap__statename')!.textContent, n: Number(x.querySelector('.cmap__statenum')?.textContent ?? i + 1) })).sort((a, b) => a.n - b.n).map((x) => x.name);
const tickBox = async (label: string) => { await act(async () => { row(label).querySelector('input')!.click(); }); };
async function open(slots: MapSlot[], refs: string[], first?: MapSlot) {
  const applied: MapSlot[][] = [];
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const el = React.createElement(ListForm, { slots, refs, first, groups, apply: (add: MapSlot[]) => applied.push(add), date: D, dflt: 'st:NOS' });
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: { state: s, today: D } as never }, el))); });
  return applied;
}

describe('«Από ποιες καταστάσεις (μία ή περισσότερες)»', () => {
  it('ONE state: the cells are the plain cells of today (no new field), the sample says the people of today', async () => {
    const applied = await open([], ['B19', 'B20']);
    expect(ticked()).toEqual(['Νοσοκομείο']); expect(document.body.textContent).toContain('Από ποιες καταστάσεις (μία ή περισσότερες)');
    expect(document.querySelector('.cmap__stateorder')).toBeNull(); expect(document.body.textContent).not.toContain('Σειρά στη λίστα');
    expect(document.querySelector('.cmap__samplehead')!.textContent).toBe('Σήμερα, Δευ 16/11: 1 άτομο, 2 κελιά');
    await act(async () => { btn(/^Βάλε στα 2 κελιά/).click(); });
    expect(applied[0]).toEqual([{ ref: 'B19', t: 'list', state: 'st:NOS', i: 0, part: 'name' }, { ref: 'B20', t: 'list', state: 'st:NOS', i: 1, part: 'name' }]);
  });
  it('two states: number and ▲ ▼ of each tick, the sample, the note of a man in two states, the order and the tag; the cells keep `more`, `mix` and `tag`', async () => {
    const applied = await open([], ['B19', 'B20', 'B21', 'B22']);
    await tickBox('Ε.Υ'); await tickBox('Ε.Α');
    expect(ticked()).toEqual(['Νοσοκομείο', 'Ε.Υ (ελεύθεροι υπηρεσίας)', 'Ε.Α (ελεύθεροι ασκήσεων)']);
    expect([...document.querySelectorAll('.cmap__statenum')].map((x) => x.textContent)).toEqual(['1', '2', '3']);
    expect(document.querySelector('.cmap__samplehead')!.textContent).toBe('Σήμερα, Δευ 16/11: 3 άτομα, 4 κελιά');   // 5 (NOS), 9 and 3 (EY); 3 is in EA too: once
    expect(document.querySelector('.cmap__statenote')!.textContent).toMatch(/^Ο ΣΤΡ .* έχει και Ε\.Α: μπαίνει μία φορά, στο Ε\.Υ\.$/);
    await act(async () => { btn(/^Πάνω: Ε\.Α/).click(); });
    expect(ticked()).toEqual(['Νοσοκομείο', 'Ε.Α (ελεύθεροι ασκήσεων)', 'Ε.Υ (ελεύθεροι υπηρεσίας)']);   // the 2nd is EA now: ΕΑ wins the man
    await act(async () => { btn(/^Κάτω: Ε\.Α/).click(); });
    await tickBox('Ε.Α');
    expect(document.body.textContent).toContain('Σειρά στη λίστα'); expect(document.body.textContent).toContain('Πρώτα η 1η κατάσταση, μετά η 2η'); expect(document.body.textContent).toContain('Όλοι μαζί, σειρά Δυναμολογίου');
    const radios = [...document.querySelectorAll<HTMLInputElement>('input[name="cm-mix"]')]; expect(radios.map((x) => x.checked)).toEqual([true, false]);
    await act(async () => { radios[1].click(); });
    const tag = [...document.querySelectorAll('.cmap__statetag')][0]; expect(tag.textContent).toBe('Και την κατάσταση στο τέλος: «(ΝΟΣ)», «(Ε.Υ)»');
    await act(async () => { tag.querySelector('input')!.click(); });
    await act(async () => { btn(/^Βάλε στα 4 κελιά/).click(); });
    expect(applied[0].map((x) => (x as { i: number }).i)).toEqual([0, 1, 2, 3]);
    expect(applied[0][0]).toEqual({ ref: 'B19', t: 'list', state: 'st:NOS', more: ['st:EY'], mix: true, tag: true, i: 0, part: 'name' });
  });
  it('a state with its own list on the sheet says «ήδη στο B30»; the other sources are in the folded «Και:» line, and a ticked one opens it', async () => {
    const own: MapSlot = { ref: 'B30', t: 'list', state: 'st:PUN', i: 0, part: 'name' };
    await open([own, { ref: 'B40', t: 'list', state: 'st:NOS', i: 0, part: 'name' }], ['B19']);   // the list put last is the first choice
    expect(row('Τιμωρημένοι').textContent).toContain('ήδη στο B30'); expect(row('Νοσοκομείο').textContent).not.toContain('ήδη');
    const more = document.querySelector('details.cmap__statemore') as HTMLDetailsElement;
    expect(more.open).toBe(false); expect(more.textContent).toContain('Σε κανονική άδεια'); expect(more.textContent).toContain('Εξοδούχοι'); expect(more.textContent).toContain('Παραμένοντες'); expect(more.textContent).toContain('Θάλαμος');
    expect(more.querySelector('.cmap__state')!.textContent).not.toContain('Νοσοκομείο');   // the common states are above, not here
  });
  it('a cell that already has many states opens with them ticked, in its order', async () => {
    const first = { ref: 'B19', t: 'list', state: 'st:EY', more: ['st:NOS'], tag: true, i: 0, part: 'name' } as MapSlot;
    await open([first], ['B19'], first);
    expect(ticked()).toEqual(['Ε.Υ (ελεύθεροι υπηρεσίας)', 'Νοσοκομείο']);
    expect((document.querySelector('.cmap__statetag input') as HTMLInputElement).checked).toBe(true);
  });
});
