// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PB.4b (mockups A23, A24): the fast table «Γράψε τους γρήγορα» and the step «Θάλαμοι» of the «Νέα ΕΣΣΟ» wizard.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NewEssoWizard } from '../src/renderer/pages/settings/ui/sections/NewEssoWizard';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import type { EssoInfo, EssoStart } from '../src/shared/api';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as Record<string, unknown>).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as unknown as Record<string, unknown>).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const info: EssoInfo = { archiveRoot: 'C:\\Αρχείο', newRoot: 'C:\\Νέα', people: 12, files: [], outDirs: ['C:\\Χαρτιά'] } as unknown as EssoInfo;
const text = () => document.body.textContent || '';
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const setVal = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
const typeIn = async (el: HTMLInputElement, v: string) => { await act(async () => { setVal.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }); };
const cell = (label: string) => document.body.querySelector(`[aria-label="${label}"]`) as HTMLInputElement;
const paste = async (el: HTMLElement, data: string) => {
  const ev = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'clipboardData', { value: { getData: () => data } });
  await act(async () => { el.dispatchEvent(ev); });
  return ev;
};

async function open(rooms: { n: number; per: number } = { n: 4, per: 2 }) {
  const starts: EssoStart[] = [];
  (window as unknown as Record<string, unknown>).api = { essoStart: async (o: EssoStart) => { starts.push(o); return { ok: true, archive: 'a', dir: 'd', files: [], warnings: [] }; }, essoDir: async () => null, essoRoster: async () => null };
  const state = fakeState(6);
  state.settings = { ...state.settings, rooms, essos: { s: 'Γ', y: 2026, from: '2026-09-17' } };
  const store: never = { state, today: '2026-12-16', tomorrow: '2026-12-17', run: async () => state, refresh: async () => {}, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: {}, audit: [] } as never;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const el = React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(StatefulNav, null, React.createElement(NewEssoWizard, { info, onClose() {}, onDone() {} }))));
  await act(async () => { root!.render(el); });
  return { starts };
}
const PASTE = '123456789\tΠΑΠΑΣ\tΝΙΚΟΣ\tΓΙΩΡΓΟΣ\n223456789\tΔΕΛΗΣ\tΠΕΤΡΟΣ\n323456789\tΙΩΑΝΝΟΥ\tΜΑΝΟΣ\n';

async function fillTable() {
  await click('Συνέχεια');
  await click('Γράψε τους γρήγορα');
  const ev = await paste(cell('ΑΣΜ, γραμμή 1'), PASTE);
  return ev;
}

describe('«Νέα ΕΣΣΟ» wizard, PB.4b', () => {
  it('a unit with rooms has six steps with «Θάλαμοι» after «Ποιοι μένουν;»; a unit with none keeps five', async () => {
    await open();
    expect(text()).toContain('Βήμα 1 από 6');
    expect(text()).toMatch(/Ποιοι μένουν;.*Θάλαμοι.*Αρχείο τωρινής/);
    act(() => root!.unmount()); host!.remove(); root = null;
    await open({ n: 0, per: 4 });
    expect(text()).toContain('Βήμα 1 από 5');
    expect(text()).not.toContain('Θάλαμοι');
  });
  it('step 2 has three choices; the fast table opens with one empty row and its help', async () => {
    await open();
    await click('Συνέχεια');
    for (const t of ['Έχω το Excel της νέας ΕΣΣΟ…', 'Γράψε τους γρήγορα', 'Νέο, χωρίς στρατιώτες']) expect(btn(t), t).toBeTruthy();
    expect(text()).toContain('Τους βάζεις μετά, έναν έναν.');
    await click('Γράψε τους γρήγορα');
    expect(text()).toContain('Ένας πίνακας: γράφεις ή επικολλάς γραμμές από Excel (Ctrl+V).');
    expect([...document.body.querySelectorAll('thead th')].map((t) => t.textContent)).toEqual(['α/α', 'ΑΣΜ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΠΑΤΡΩΝΥΜΟ', 'ΕΙΔΙΚΟΤΗΤΑ', 'ΘΑΛΑΜΟΣ', 'ΤΗΛΕΦΩΝΟ']);
    expect(document.body.querySelectorAll('.essofast tbody tr')).toHaveLength(1);
    expect(document.body.querySelector('#ne-name')).toBeTruthy(); // the new empty Excel is still made
  });
  it('typing in the last row adds a new empty one; a row with no ΕΠΩΝΥΜΟ is ignored in the sentence', async () => {
    await open();
    await click('Συνέχεια'); await click('Γράψε τους γρήγορα');
    await typeIn(cell('ΟΝΟΜΑ, γραμμή 1'), 'ΝΙΚΟΣ');
    expect(document.body.querySelectorAll('.essofast tbody tr')).toHaveLength(2);
    expect(text()).toContain('Γράψε ή επικόλλησε στρατιώτες');
    await typeIn(cell('ΕΠΩΝΥΜΟ, γραμμή 1'), 'ΠΑΠΑΣ');
    expect(text()).toContain('1 στρατιώτης. 1 χωρίς θάλαμο, 1 χωρίς ΑΣΜ. Μπαίνουν κανονικά· τους δίνεις θάλαμο στο βήμα «Θάλαμοι».');
  });
  it('Ctrl+V of three tab rows fills the table from the cell the user is in', async () => {
    await open();
    const ev = await fillTable();
    expect(ev.defaultPrevented).toBe(true);
    expect(document.body.querySelectorAll('.essofast tbody tr')).toHaveLength(4);
    expect(cell('ΕΠΩΝΥΜΟ, γραμμή 2').value).toBe('ΔΕΛΗΣ');
    expect(cell('ΠΑΤΡΩΝΥΜΟ, γραμμή 1').value).toBe('ΓΙΩΡΓΟΣ');
    expect(text()).toContain('3 στρατιώτες. 3 χωρίς θάλαμο, 0 χωρίς ΑΣΜ.');
    const plain = await paste(cell('ΟΝΟΜΑ, γραμμή 4'), 'ΜΟΝΟ ΚΕΙΜΕΝΟ');
    expect(plain.defaultPrevented).toBe(false);
  });
  it('«Θάλαμοι»: one row per room, «Χωρίς θάλαμο 3», «Μοίρασε όσους λείπουν» fills the free beds, the start carries rows, rooms and beds', async () => {
    const { starts } = await open();
    await fillTable();
    await click('Συνέχεια'); expect(text()).toContain('Ποιοι μένουν;');
    await click('Συνέχεια');
    expect(text()).toContain('Βήμα 4 από 6'); expect(text()).toContain('Θάλαμοι των νέων');
    expect([...document.body.querySelectorAll('.essorooms tbody tr')].map((r) => r.querySelector('td')!.textContent)).toEqual(['Θ1', 'Θ2', 'Θ3', 'Θ4']);
    expect(text()).toContain('Χωρίς θάλαμο 3');
    expect(text()).toContain('Κρεβάτια = προαιρετικό όριο του θαλάμου. Κενό = χωρίς όριο.');
    expect(btn('Παράλειψη θαλάμων')).toBeTruthy();
    await typeIn(cell('Κρεβάτια Θ1'), '2');
    await click('Μοίρασε όσους λείπουν');
    expect(text()).toContain('Μπήκαν 3 στρατιώτες σε θάλαμο.');
    expect(text()).toContain('Χωρίς θάλαμο 0');
    const news = [...document.body.querySelectorAll('.essorooms tbody tr')].map((r) => r.querySelectorAll('td')[1].textContent);
    expect(news).toEqual(['2', '1', '0', '0']);
    await click('Δες τους');
    const sel = document.body.querySelector('button[aria-label="Θάλαμος: ΙΩΑΝΝΟΥ ΜΑΝΟΣ"]') as HTMLButtonElement;
    expect(sel.textContent).toBe('Θ2');
    await act(async () => { sel.click(); });
    const opt = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find((o) => o.textContent === 'Θ4') as HTMLElement;
    await act(async () => { opt.click(); });
    expect(sel.textContent).toBe('Θ4');
    await click('Συνέχεια'); expect(text()).toContain('Αρχείο τωρινής');
    await click('Συνέχεια'); expect(text()).toContain('Βήμα 6 από 6');
    expect(text()).toContain('Στρατιώτες: Πίνακας (3)');
    expect(text()).toContain('Θάλαμοι: Όλοι έχουν θάλαμο');
    await act(async () => { (document.body.querySelector('.rule input') as HTMLInputElement).click(); });
    await click('Ξεκίνα την');
    expect(starts).toHaveLength(1);
    expect(starts[0].roster).toBeUndefined();
    expect(starts[0].rows!.map((r) => [r.last, r.first, r.asm, r.room])).toEqual([['ΠΑΠΑΣ', 'ΝΙΚΟΣ', '123456789', null], ['ΔΕΛΗΣ', 'ΠΕΤΡΟΣ', '223456789', null], ['ΙΩΑΝΝΟΥ', 'ΜΑΝΟΣ', '323456789', null]]);
    expect(starts[0].rooms).toEqual({ 0: 1, 1: 1, 2: 4 });
    expect(starts[0].beds).toEqual({ '1': 2 });
  });
  it('«Παράλειψη θαλάμων» goes on and sends no rooms and no beds; the check row says how many have no room', async () => {
    const { starts } = await open();
    await fillTable();
    await click('Συνέχεια'); await click('Συνέχεια');
    await typeIn(cell('Κρεβάτια Θ2'), '5');
    await click('Μοίρασε όσους λείπουν');
    await click('Παράλειψη θαλάμων');
    expect(text()).toContain('Φάκελος αρχείου ΕΣΣΟ');
    await click('Συνέχεια');
    expect(text()).toContain('Θάλαμοι: 3 χωρίς θάλαμο');
    await act(async () => { ([...document.body.querySelectorAll('.essowiz__line button')][3] as HTMLButtonElement).click(); });
    expect(text()).toContain('Βήμα 4 από 6');
    await click('Συνέχεια'); await click('Συνέχεια');
    await act(async () => { (document.body.querySelector('.rule input') as HTMLInputElement).click(); });
    await click('Ξεκίνα την');
    expect(starts[0].rows).toHaveLength(3);
    expect(starts[0]).not.toHaveProperty('rooms');
    expect(starts[0]).not.toHaveProperty('beds');
  });
  it('without a table or rooms the request is the one of PB.4a', async () => {
    const { starts } = await open();
    for (let i = 0; i < 5; i++) await click('Συνέχεια');
    await act(async () => { (document.body.querySelector('.rule input') as HTMLInputElement).click(); });
    await click('Ξεκίνα την');
    expect(starts[0]).not.toHaveProperty('rows');
    expect(starts[0]).not.toHaveProperty('rooms');
    expect(starts[0]).not.toHaveProperty('beds');
  });
});
