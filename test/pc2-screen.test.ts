// @vitest-environment jsdom
// biome-ignore-all format: dense test code, same style as the other cell-map tests
// PC.2 (Michael 15/12, mockups C4 and C5) on the screen «Χάρτης…»: «Ένα στοιχείο / Συνδυασμός» of a person cell, the sample line,
// the proposals of the same column, and the seat and the form of the hours of a «Κείμενο» cell. Fake names only.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import type { MapSlot } from '../src/core/excel-in/cellMap';
import { mapServices } from '../src/core/excel-in/cellMapEdit';
import { SelPanel } from '../src/renderer/features/cell-map/ui/SelPanel';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';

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

const s0 = fakeState(40);
const person = { ...s0.people[0], rank: 'ΣΤΡ', origin: '', spec: 'ΠΖ', last: 'ΑΛΦΑ', first: 'ΑΝΤΩΝΙΟΣ' };
const duty = { id: 'ayd', name: 'ΑΥΔΜ', short: 'Α', perDay: 1, h24: true, hkCol: '' };
const s = { ...s0, people: [person, ...s0.people.slice(1)], guards: { [D]: { th1: person.id } }, settings: { ...s0.settings, cadreDuty: { groups: [{ id: 'g1', name: 'Αξιωματικοί', services: [duty] }], limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } }, rest: 1, carry: true, fairHol: true } } };
const svcs = mapServices(s, 'sven');
const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.textContent || '')) as HTMLButtonElement;
const seat = (ref: string, k: string, more: object = {}): MapSlot => ({ ref, t: 'seat', k, part: 'who', ...more }) as MapSlot;
async function open(slots: MapSlot[], sel: string[], props: MapSlot[] = [], texts: Record<string, string> = {}) {
  const applied: { add: MapSlot[]; drop?: string[] }[] = [];
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const p = { model: { texts, fx: [], kind: 'services', phase: 'sven' }, svcs, d: { slots, props, skip: [] }, sel, date: D, apply: (add: MapSlot[], drop?: string[]) => applied.push({ add, drop }), accept() {}, reject() {} };
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: { state: s, today: D } as never }, React.createElement(SelPanel, p as never)))); });
  return applied;
}
const fire = async (el: Element, type: string) => { await act(async () => { el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })); }); };
async function choose(sel: string, text: string) {
  await act(async () => { (document.querySelector(sel) as HTMLElement).click(); });
  const opt = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find((o) => (o.textContent || '').startsWith(text)); if (!opt) throw new Error('no option «' + text + '»');
  await fire(opt, 'mousedown'); await act(async () => { (opt as HTMLElement).click(); });
}
const type = (box: HTMLElement, text: string) => act(() => {
  box.textContent = text; box.focus();
  const range = document.createRange(); range.selectNodeContents(box); range.collapse(false);
  const sel = window.getSelection()!; sel.removeAllRanges(); sel.addRange(range);
  box.dispatchEvent(new Event('input', { bubbles: true }));
});

describe('«Τι γράφει από το άτομο»: Ένα στοιχείο / Συνδυασμός', () => {
  it('«Ένα στοιχείο» is the select of today; «Συνδυασμός» shows 4 parts, the form and the sample line of today', async () => {
    const applied = await open([], ['D5']);
    expect(document.getElementById('cm-part')!.textContent).toBe('Βαθμός και ονοματεπώνυμο'); expect(document.querySelector('.cmap__combo')).toBeNull();
    await act(async () => { btn(/^Συνδυασμός$/).click(); });
    expect([...document.querySelectorAll('.cmap__partname')].map((x) => x.textContent)).toEqual(['1 · Βαθμός', '2 · Ο/Σ', '3 · Επώνυμο', '4 · Όνομα']);
    expect(document.querySelector('.cmap__combo')!.textContent).toContain('Σήμερα, Δευ 16/11: ΣΤΡ ΠΖ ΑΛΦΑ ΑΝΤΩΝΙΟΣ');
    expect(document.getElementById('cm-part')).toBeNull();
    await act(async () => { btn(/^Ένα στοιχείο$/).click(); });
    expect(document.getElementById('cm-part')!.textContent).toBe('Βαθμός και ονοματεπώνυμο');
    await act(async () => { btn(/^Βάλε στο κελί/).click(); });
    expect(applied[0].add).toEqual([seat('D5', 'th1')]);   // the plain cell is as before: no fields
  });
  it('the ready form, ▼, the initial and ×: the cell has the parts, the form and the look, and keeps a part with a name', async () => {
    const applied = await open([], ['D5']);
    await act(async () => { btn(/^Συνδυασμός$/).click(); });
    await choose('#cm-fmt', '{1} ({2} {3} {4})');
    expect(document.querySelector('.cmap__combo')!.textContent).toContain('ΣΤΡ (ΠΖ ΑΛΦΑ ΑΝΤΩΝΙΟΣ)');
    await act(async () => { (document.querySelector('[aria-label="Κάτω: Επώνυμο"]') as HTMLElement).click(); });
    expect([...document.querySelectorAll('.cmap__partname')].map((x) => x.textContent)).toEqual(['1 · Βαθμός', '2 · Ο/Σ', '3 · Όνομα', '4 · Επώνυμο']);
    await act(async () => { btn(/Μόνο το αρχικό/).click(); });
    expect(document.querySelector('.cmap__combo')!.textContent).toContain('ΣΤΡ (ΠΖ Α. ΑΛΦΑ)');
    await act(async () => { (document.querySelector('[aria-label="Βγάλε: Ο/Σ"]') as HTMLElement).click(); });
    expect(document.querySelector('.cmap__combo')!.textContent).toContain('ΣΤΡ (Α. ΑΛΦΑ)');
    await act(async () => { btn(/^Βάλε στο κελί/).click(); });
    expect(applied[0].add).toEqual([{ ref: 'D5', t: 'seat', k: 'th1', part: 'first', parts: ['rank', 'first', 'last'], fmt: '{1} ({2} {3})', init: true }]);
  });
  it('an own form: the sample follows what the user types', async () => {
    await open([], ['D5']);
    await act(async () => { btn(/^Συνδυασμός$/).click(); });
    await choose('#cm-fmt', 'Δική σου μορφή');
    const own = document.querySelector('[aria-label="Δική σου μορφή"]') as HTMLInputElement; expect(own).not.toBeNull();
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => { set.call(own, '{3} {4} - {1} ({2})'); own.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(document.querySelector('.cmap__combo')!.textContent).toContain('ΑΛΦΑ ΑΝΤΩΝΙΟΣ - ΣΤΡ (ΠΖ)');
  });
  it('a cell that has a combination opens on «Συνδυασμός» with its parts', async () => {
    await open([seat('D5', 'th1', { part: 'last', parts: ['last', 'first'], fmt: '{1}, {2}' })], ['D5']);
    expect([...document.querySelectorAll('.cmap__partname')].map((x) => x.textContent)).toEqual(['1 · Επώνυμο', '2 · Όνομα']);
    expect(document.querySelector('.cmap__combo')!.textContent).toContain('ΑΛΦΑ, ΑΝΤΩΝΙΟΣ');
  });
  it('the same composer serves «Υπηρεσία στελέχους» (no room, father, ΑΣΜ or Σ.Ι. to add) and «Άτομο λίστας»', async () => {
    const applied = await open([], ['D5']);
    await act(async () => { btn(/^Υπηρεσία στελέχους$/).click(); });
    expect(document.getElementById('cm-cd-part')!.textContent).toBe('Βαθμός και ονοματεπώνυμο');
    await act(async () => { btn(/^Άτομο λίστας$/).click(); });
    await act(async () => { btn(/^Συνδυασμός$/).click(); });
    await act(async () => { btn(/^Βάλε στο κελί/).click(); });
    expect(applied[0].add[0]).toMatchObject({ t: 'list', part: 'last', parts: ['rank', 'spec', 'last', 'first'] });
  });
});

describe('«Κείμενο» with the words of a seat', () => {
  it('the seat of the row, the form of the old text first, the choice of the day; the cell keeps the seat and the form', async () => {
    const applied = await open([seat('B5', 'th2')], ['C5'], [], { C5: '13:00 - 15:00, 19:00 - 21:00' });
    await act(async () => { btn(/^Κείμενο$/).click(); });
    expect(document.querySelector('#cm-hseat')).toBeNull();   // no seat word yet
    await type(document.getElementById('cm-txt') as HTMLElement, '{hours}');
    expect((document.querySelector('#cm-hseat') as HTMLElement).textContent).toContain('Θαλαμοφύλακας 2ος');   // the seat of the row
    expect((document.querySelector('#cm-hform') as HTMLElement).textContent).toContain('16:00 - 18:00, 00:00 - 02:00, 08:00 - 10:00');   // the form of the old text
    expect(document.querySelector('.cmap__form')!.textContent).toContain('θα γράψει: 16:00 - 18:00, 00:00 - 02:00, 08:00 - 10:00');
    await act(async () => { btn(/^Βάλε$/).click(); });
    expect(applied[0].add).toEqual([{ ref: 'C5', t: 'text', text: '{hours}', k: 'th2', hf: 'h3' }]);
    expect(document.body.textContent).toContain('Μια παλιά έκδοση');   // an older version writes the word as it is
  });
  it('a text with no seat word has no seat fields', async () => {
    const applied = await open([seat('B5', 'th2')], ['C5']);
    await act(async () => { btn(/^Κείμενο$/).click(); });
    await type(document.getElementById('cm-txt') as HTMLElement, 'ΩΡΕΣ {date}');
    expect(document.querySelector('#cm-hseat')).toBeNull();
    await act(async () => { btn(/^Βάλε$/).click(); });
    expect(applied[0].add).toEqual([{ ref: 'C5', t: 'text', text: 'ΩΡΕΣ {date}' }]);
  });
});
