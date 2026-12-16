// @vitest-environment jsdom
// biome-ignore-all format: dense test code, same style as the other cell-map tests
// PR 2.14 (P-075, P-154, P-168): a new cell on «Χάρτης…» opens on the next seat with no cell, the seats with a cell show ✓ and
// go to the end, a seat cell the user puts writes rank and name, a list cell takes two presses.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import type { MapSlot } from '../src/core/excel-in/cellMap';
import { freeSeats, mapServices, type SvcOpt } from '../src/core/excel-in/cellMapEdit';
import { columnPart, seatChoices, seatHasCell } from '../src/core/excel-in/cellMapSeats';
import { cadreServices } from '../src/core/excel-in/cellMapSources';
import { SelPanel } from '../src/renderer/features/cell-map/ui/SelPanel';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-11-16';
const svc: SvcOpt = { value: 'blk:x', label: 'Θαλαμοφύλακες', seats: [{ k: 'th1', label: 'Θαλ. 1ος' }, { k: 'th2', label: 'Θαλ. 2ος' }, { k: 'th3', label: 'Θαλ. 3ος' }] };
const seat = (ref: string, k: string, part: any = 'who'): MapSlot => ({ ref, t: 'seat', k, part });

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

describe('θέσεις με κελί: ✓ και στο τέλος', () => {
  it('ένα κελί με όνομα (όνομα, βαθμός και όνομα…) είναι κελί της θέσης για κάθε μέρος με όνομα· το κελί βαθμού όχι', () => {
    const slots = [seat('F23', 'th1', 'name'), seat('D24', 'th2', 'rank')];
    expect(seatHasCell(slots, 'th1', 'who')).toBe(true); expect(seatHasCell(slots, 'th1', 'name')).toBe(true); expect(seatHasCell(slots, 'th1', 'rank')).toBe(false);
    expect(seatHasCell(slots, 'th2', 'who')).toBe(false); expect(seatHasCell(slots, 'th2', 'rank')).toBe(true);
    expect(seatHasCell(slots, 'th1', 'who', ['F23'])).toBe(false);   // το κελί που απαντά ο χρήστης δεν μετρά
  });
  it('οι ελεύθερες θέσεις πρώτα, οι θέσεις με κελί τελευταίες (η σειρά της υπηρεσίας μένει μέσα σε κάθε ομάδα)', () => {
    const slots = [seat('F23', 'th1', 'name')];
    expect(seatChoices(svc.seats, slots, 'who').map((x) => x.k + (x.done ? '✓' : ''))).toEqual(['th2', 'th3', 'th1✓']);
    expect(seatChoices(svc.seats, slots, 'who', ['F23']).map((x) => x.k)).toEqual(['th1', 'th2', 'th3']);
    expect(freeSeats(svc, slots, 'who', ['F30'])).toEqual(['th2', 'th3']);   // το «βαθμός και όνομα» δεν ξαναπαίρνει τη θέση που έχει κελί ονόματος
  });
});

describe('μέρος για νέο κελί θέσης: αντιγράφει τη στήλη του (Michael 10/12)', () => {
  it('το πιο συχνό μέρος της στήλης· ισοπαλία: το κοντινότερο κελί από πάνω· άδεια στήλη ή άλλη στήλη: τίποτα', () => {
    const slots = [seat('F23', 'th1', 'name'), seat('F24', 'th2', 'name'), seat('F25', 'th3', 'whoSpec'), seat('D23', 'th1', 'rank'), { ref: 'F26', t: 'text', text: 'Χ' } as MapSlot];
    expect(columnPart(slots, [], 'F30')).toBe('name'); expect(columnPart(slots, [], 'D30')).toBe('rank'); expect(columnPart(slots, [], 'H30')).toBeNull();
    expect(columnPart([seat('F23', 'th1', 'name'), seat('F25', 'th3', 'whoSpec')], [], 'F30')).toBe('whoSpec');   // ισοπαλία: το F25 είναι πιο κοντά από πάνω
    expect(columnPart([seat('F23', 'th1', 'name'), seat('F25', 'th3', 'whoSpec')], [], 'F24')).toBe('name');
    expect(columnPart([seat('F31', 'th1', 'rank'), seat('F40', 'th3', 'name')], [], 'F30')).toBe('rank');   // μόνο από κάτω: το κοντινότερο
    expect(columnPart([], [seat('F23', 'th1', 'name')], 'F30')).toBe('name');   // και οι προτάσεις μετρούν
    expect(columnPart([seat('F30', 'th1', 'rank')], [], 'F30')).toBeNull();   // το ίδιο το κελί δεν μετρά
    expect(columnPart([{ ...seat('F23', 'th1', 'name'), sheet: 'Άλλο' }], [], 'F30')).toBeNull();   // άλλο φύλλο
  });
});

describe('το πλαίσιο «Τι γράφει εδώ η εφαρμογή;»', () => {
  const fs0 = fakeState(40);
  const duty = (id: string, name: string) => ({ id, name, short: id.toUpperCase(), perDay: 1, h24: true, hkCol: '' });
  const s = { ...fs0, settings: { ...fs0.settings, cadreDuty: { groups: [{ id: 'g1', name: 'Αξιωματικοί', services: [duty('ayd', 'ΑΥΔΜ'), duty('eeas', 'ΕΕΑΣ')] }], limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } }, rest: 1, carry: true, fairHol: true } } };
  const store: any = { state: s, today: D };
  const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
  /** Opens a dropdown of the app, reads its options, closes it again. */
  async function optionsOf(button: HTMLElement) {
    await act(async () => { button.click(); });
    const texts = [...document.querySelectorAll('.ui-dd__list li[role="option"]')].map((o) => o.textContent);
    await act(async () => { button.click(); });
    return texts;
  }
  async function open(slots: MapSlot[], svcs: SvcOpt[], sel = ['F30']) {
    const applied: { add: MapSlot[]; drop?: string[] }[] = [];
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    const props: any = { model: { texts: {}, fx: [], kind: 'services' }, svcs, d: { slots, props: [], skip: [] }, sel, date: D, apply: (add: MapSlot[], drop?: string[]) => applied.push({ add, drop }), accept() {}, reject() {} };
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(SelPanel as any, props)))); });
    return applied;
  }
  it('νέο κελί: η θέση που προτείνεται είναι η πρώτη χωρίς κελί, οι θέσεις με κελί έχουν ✓ και πάνε στο τέλος, και γράφει βαθμό και όνομα', async () => {
    const applied = await open([seat('F23', 'th1')], [svc]);
    const seatBtn = document.querySelector('button[aria-label^="Θέση για"]') as HTMLButtonElement;
    expect(seatBtn.textContent).toBe('Θαλ. 2ος');
    expect(await optionsOf(seatBtn)).toEqual(['Καμία θέση', 'Θαλ. 2ος', 'Θαλ. 3ος', '✓ Θαλ. 1ος']);
    expect(document.getElementById('cm-part')!.textContent).toBe('Βαθμός και ονοματεπώνυμο');
    await act(async () => { btn(/^Βάλε στο κελί/)!.click(); });
    expect(applied).toEqual([{ add: [seat('F30', 'th2', 'who')], drop: undefined }]);
  });
  it('νέο κελί σε στήλη με κελιά «Ονοματεπώνυμο»: γράφει «Ονοματεπώνυμο», όχι βαθμό και όνομα (η φόρμα έχει δική της στήλη βαθμού)', async () => {
    const applied = await open([seat('F23', 'th1', 'name'), seat('D23', 'th1', 'rank')], [svc]);
    expect(document.getElementById('cm-part')!.textContent).toBe('Ονοματεπώνυμο');
    await act(async () => { btn(/^Βάλε στο κελί/)!.click(); });
    expect(applied[0].add).toEqual([seat('F30', 'th2', 'name')]);
  });
  it('κελί που έχει ήδη μέρος το κρατά, ό,τι κι αν έχει η στήλη του', async () => {
    await open([seat('F30', 'th2', 'rank'), seat('F23', 'th1', 'name')], [svc]);
    expect(document.getElementById('cm-part')!.textContent).toBe('Βαθμός');
  });
  it('το κουμπί «Βάλε στο κελί» είναι σε ράφι που μένει στο κάτω μέρος του πλαισίου', async () => {
    await open([], [svc]);
    expect(btn(/^Βάλε στο κελί/)!.closest('.cmap__put')).not.toBeNull();
  });
  it('υπηρεσία στελέχους: το πρώτο μέρος είναι βαθμός και όνομα, και η υπηρεσία χωρίς κελί προηγείται', async () => {
    const cadre = cadreServices(s.settings); expect(cadre.map((x) => x.value)).toEqual(['cd:ayd', 'cd:eeas']);
    const applied = await open([{ ref: 'A1', t: 'seat', k: cadre[0].value, part: 'who' }], [svc]);
    await act(async () => { btn(/^Υπηρεσία στελέχους$/)!.click(); });
    expect(document.getElementById('cm-cd')!.textContent).toBe('ΕΕΑΣ');
    expect(document.getElementById('cm-cd-part')!.textContent).toBe('Βαθμός και ονοματεπώνυμο');
    await act(async () => { btn(/^Βάλε στο κελί/)!.click(); });
    expect(applied[0].add).toEqual([{ ref: 'F30', t: 'seat', k: cadre[1].value, part: 'who' }]);
  });
  it('κελί λίστας: μετά από κελί λίστας το νέο κελί ανοίγει στο «Άτομο λίστας» και θέλει δύο πατήματα (κελί, «Βάλε στο κελί»)', async () => {
    const last: MapSlot = { ref: 'J5', t: 'list', state: 'st:NOS', i: 0, part: 'name' };
    const applied = await open([seat('F23', 'th1'), last], mapServices(s, 'sven'), ['J6']);
    expect([...document.querySelectorAll('.cmap__statename')].filter((x) => x.querySelector('input')!.checked).map((x) => x.textContent)).toEqual(['Νοσοκομείο']);   // PC.3: the tick list
    await act(async () => { btn(/^Βάλε στο κελί/)!.click(); });
    expect(applied[0].add).toEqual([{ ref: 'J6', t: 'list', state: 'st:NOS', i: 1, part: 'name' }]);
  });
  it('κελί κειμένου ή υπηρεσίας δεν αλλάζει το είδος: ανοίγει στο «Άτομο υπηρεσίας»', async () => {
    await open([{ ref: 'A1', t: 'text', text: 'Χ' }], [svc]);
    expect(document.getElementById('cm-svc')).not.toBeNull(); expect(document.querySelector('.cmap__states')).toBeNull();
  });
});
