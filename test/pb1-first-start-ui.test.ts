// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PB.1a (mockups A1-A9): the eight steps of «Πρώτο άνοιγμα» drawn and clicked through, «Τέλος» = ONE command, and the links of A9.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Command } from '../src/shared/commands';
import { emptyState } from '../src/core/model/state';
import type { OrgFile } from '../src/core/org';
import { FirstStartDialog } from '../src/renderer/features/first-start';
import { NavCtx, StoreCtx, OrgCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const org: OrgFile = { self: { id: 'a', level: 'company', name: '' }, children: [], remindDays: 3 };
async function show() {
  const runs: Command[] = [], gos: unknown[][] = [], levels: unknown[] = [];
  let closed = 0;
  (window as any).api = { orgSet: async (p: unknown) => { levels.push(p); return { ok: true, org }; }, orgOpenInvite: async () => null };
  const store: any = { state: emptyState(), today: '2026-12-15', tomorrow: '2026-12-16', run: async (c: Command) => { runs.push(c); return emptyState(); }, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: {}, audit: [] };
  const nav: any = { view: 'home', params: {}, go: (...a: unknown[]) => gos.push(a), set() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(FirstStartDialog, { onClose: () => { closed++; }, bring: React.createElement('button', null, 'Άλλαξες υπολογιστή; Φέρε τα δεδομένα από αντίγραφο…') }))))));
  });
  return { runs, gos, levels, closed: () => closed };
}
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
const text = () => document.body.textContent || '';
// presses «Επόμενο» `n` times from step 1; a fresh office must choose its kind on step 4
const forward = async (n: number) => { for (let i = 0; i < n; i++) { if (i === 3) await click('Ίλη'); await click('Επόμενο'); } };

describe('«Πρώτο άνοιγμα»: τα 8 βήματα', () => {
  it('βήμα 1: δύο κουτιά λειτουργίας, χωρίς το «Λειτουργεί και ως Κέντρο», με τον σύνδεσμο αντιγράφου', async () => {
    await show();
    expect(text()).toContain('Πρώτο άνοιγμα · Βήμα 1 από 8');
    expect(btn('Άλλαξες υπολογιστή')).toBeTruthy();
    expect(btn('‹ Πίσω')).toBeUndefined();
    await click('Επόμενο');
    expect(text()).toContain('Κέντρο εκπαίδευσης (ΚΕΝ)');
    expect(text()).toContain('Μονάδα (συνεχής ροή)');
    expect(text()).not.toContain('Λειτουργεί και ως Κέντρο');
  });
  it('περνά και τα 8 βήματα· το «Τέλος» στέλνει ΜΙΑ εντολή και ανοίγει το A9 με σύνδεσμο προς το Δυναμολόγιο', async () => {
    const { runs, gos, levels } = await show();
    await click('Επόμενο');
    await click('Μονάδα (συνεχής ροή)');
    await click('Επόμενο');
    expect(text()).toContain('Τι γραφείο είναι αυτό;');
    expect(text()).toContain('Άνοιξε πρόσκληση…');
    expect(text()).toContain('Φυλάκιο');
    expect(text()).toContain('Μεραρχία');
    await click('Επόμενο');
    expect(text()).toContain('Τι μονάδα είστε;');
    expect(document.querySelectorAll('.fs-tiles [aria-pressed="true"]')).toHaveLength(0);
    expect(btn('Επόμενο')!.disabled).toBe(true);
    await click('Λόχος');
    expect(text()).toContain('Με «Λόχος» η εφαρμογή γράφει:');
    expect(text()).toContain('ΗΚΑΛ (Ημερήσια Κατάσταση Αναφοράς Λόχου)');
    await click('Επόμενο');
    expect(text()).toContain('Πώς λέγεται η μονάδα σας;');
    expect((document.getElementById('fs-unitName') as HTMLInputElement).value).toBe('4ου ΛΟΧΟΥ');
    expect(text()).toContain('Έτσι βγαίνει το χαρτί');
    await click('Επόμενο');
    expect(text()).toContain('Πώς θέλεις την επικεφαλίδα στα χαρτιά;');
    expect(text()).toContain('Όπως σήμερα');
    expect(document.querySelectorAll('.fs-mini')).toHaveLength(3);
    await click('Παράλειψη (μένει');
    expect(text()).toContain('Έχετε θαλάμους;');
    await click('Όχι');
    await click('Επόμενο');
    expect(text()).toContain('Έτσι θα στηθεί η εφαρμογή');
    expect(text()).toContain('Χωρίς θαλάμους');
    expect(btn('Επόμενο')).toBeUndefined();
    await click('Τέλος');
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ t: 'firstSetup', mode: 'unit', kind: 'lochos', rooms: { n: 0, per: 4 }, done: '2026-12-15' });
    expect(levels).toHaveLength(0);
    expect(text()).toContain('Η εφαρμογή στήθηκε. Τι θέλεις να κάνεις μετά;');
    expect(text()).toContain('Πρώτα αυτό');
    await click('Ξεκίνα');
    expect(gos[0]).toEqual(['templates', { tab: 'import' }]);
  });
  it('το «Άλλαξε» του βήματος 7 γυρνά στο βήμα· «Πίσω» κρατά τις απαντήσεις· «Δική μου» φέρνει πρώτο τον σύνδεσμο των επικεφαλίδων', async () => {
    const { gos, levels } = await show();
    await forward(5);
    await click('Δική μου επικεφαλίδα');
    await click('Επόμενο');
    await click('Επόμενο');
    expect(text()).toContain('Δική σου');
    await click('Άλλαξε'); // first row: «Δουλειά»
    expect(text()).toContain('Βήμα 1 από 8');
    await click('Επόμενο');
    await click('Επόμενο');
    await click('Μονάδα');
    await click('Επόμενο');
    await click('Επόμενο');
    await click('Επόμενο');
    await click('Επόμενο');
    await click('Επόμενο');
    await click('Τέλος');
    expect(levels).toEqual([{ tier: 40 }]);
    expect(text()).toContain('Φτιάξε την επικεφαλίδα σου');
    await click('Επικεφαλίδες εγγράφων');
    expect(gos[0]).toEqual(['templates', { tab: 'heads' }]);
  });
  it('θάλαμοι «Ναι»: λίστα με ονόματα, γρήγορο γέμισμα, σβήσιμο· όνομα που ξαναλέγεται κλείνει το «Επόμενο»', async () => {
    await show();
    await forward(6);
    await click('Ναι');
    expect(text()).toContain('Οι θάλαμοί σας (8)');
    const names = () => [...document.body.querySelectorAll<HTMLInputElement>('.fs-rooms__row input')];
    expect(names()).toHaveLength(8);
    await act(async () => { btn('× Σβήσε')!.click(); });
    expect(names()).toHaveLength(7);
    await act(async () => { btn('+ Θάλαμος')!.click(); });
    expect(names()).toHaveLength(8);
    const setVal = (el: HTMLInputElement, v: string) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    await act(async () => { setVal(names()[0], 'Α'); setVal(names()[1], 'α'); });
    expect(text()).toContain('Δύο θάλαμοι λέγονται');
    expect(btn('Επόμενο')!.disabled).toBe(true);
  });
  it('βήμα 5 «Δική μου»: τρία κουτιά, πλαίσιο κομματιού, τικ «Πού μπαίνει», τρία ζωντανά χαρτιά· το «+ κείμενο» αλλάζει τα χαρτιά· «Τέλος» στέλνει την κεφαλίδα', async () => {
    const { runs, gos } = await show();
    await forward(5);
    expect(document.querySelector('.hd-zone')).toBeNull();
    await click('Δική μου επικεφαλίδα');
    expect(document.querySelectorAll('.hd-zone')).toHaveLength(3);
    expect(document.querySelector('.hd-panel')).toBeTruthy();
    expect(text()).toContain('Πού μπαίνει');
    const ticks = () => [...document.querySelectorAll<HTMLInputElement>('.fs-where__item input')];
    expect(ticks().map((x) => x.checked)).toEqual([true, true, true, true]);
    expect(text()).toMatch(/\+ \d+ ακόμα/);
    expect(btn('+ κείμενο')).toBeTruthy();
    expect(btn('+ εικόνα')).toBeTruthy();
    expect(btn('+ κενή γραμμή')).toBeTruthy();
    const pieces = () => document.querySelectorAll('.fs-mini__piece').length;
    const before = pieces();
    // unchanged «Δική μου» = still «not made»: the check line and the links of A9 say so in the other tests
    await click('+ κείμενο');
    expect(pieces()).toBe(before + 3);
    expect(document.querySelectorAll('.fs-mini__piece.is-edit')).toHaveLength(3);
    await click('+ κενή γραμμή');
    expect(pieces()).toBe(before + 6);
    await act(async () => { ticks()[1].click(); }); // ΦΡΟΥΡΑ off: its paper goes back to «Όπως σήμερα»
    expect(document.querySelectorAll('.fs-mini[data-own="true"]')).toHaveLength(2);
    expect(pieces()).toBe(before + 4);
    await click('Επόμενο');
    await click('Όχι');
    await click('Επόμενο');
    expect(text()).toContain('Δική σου · σε 3 χαρτιά, τα άλλα «Όπως σήμερα»');
    await click('Τέλος');
    const head = (runs[0] as { head?: { name: string; z: unknown[][]; forms: string[] } }).head!;
    expect(runs).toHaveLength(1);
    expect(head.forms).toEqual(['hkai', 'outs', 'hd']);
    expect(head.z[0].map((x: any) => x.k)).toEqual(['date', 'text', 'gap']);
    expect(text()).not.toContain('Φτιάξε την επικεφαλίδα σου');
    expect(gos).toHaveLength(0);
  });
  it('«×» κλείνει χωρίς να στείλει εντολή', async () => {
    const { runs, closed } = await show();
    await act(async () => { (document.body.querySelector('[aria-label="Κλείσιμο"], .ui-dialog__head button') as HTMLButtonElement).click(); });
    expect(runs).toHaveLength(0);
    expect(closed()).toBe(1);
  });
});
