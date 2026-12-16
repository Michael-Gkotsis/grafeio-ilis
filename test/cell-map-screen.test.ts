// @vitest-environment jsdom
// biome-ignore-all format: dense test code, kept line for line as in main
// Η οθόνη «Χάρτης…» των Υπηρεσιών (Michael 4/12, βήμα 2β): προτάσεις από την παλιά ανίχνευση, πράξεις πάνω στο πρόχειρο, δοκιμή με μια μέρα
// (ο ίδιος κώδικας με την εξαγωγή) και το παράθυρο: κλικ σε κελί της εικόνας, «Βάλε», «Αποθήκευση και χρήση». Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { sv1, sv7 } from './tpl-sv-layouts';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { draftMap, mapModelOf, mapTry } from '../src/main/cellMapModel';
import { fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { previewOf } from '../src/main/features/print/formPreview';
import { cellMapsOf, type MapSlot } from '../src/core/excel-in/cellMap';
import { boxRefs, freeSeats, listSlots, mapCheck, mapServices, putSlots, dropSlots, seatSlots, sortRefs, textWithDay, type MapSaveReq } from '../src/core/excel-in/cellMapEdit';
import { fullName } from '../src/core/model/person';
import type { AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';
import { rankTxt } from '../src/core/people/ranks';
import { CellMapBody, CellMapDialog, whyNotReady, type BodyProps } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D2 = '2026-11-16'; let seq = 0; const ctx: Ctx = { today: D2, newId: () => 'u' + ++seq };
const A1 = (r: number, c: number) => { let s = ''; for (let n = c; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s + r; };
function svState(): AppState { let s = fakeState(60); s = { ...s, settings: { ...s.settings, phase: 'spen' } }; return apply(s, { t: 'autofill', date: D2 }, ctx).state; }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmap-'));
const fileOf = (buf: Buffer, name = 'entypo.xlsx') => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };
const cellsOf = async (buf: Buffer, sheet: string) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); const out: Record<string, string> = {}; wb.getWorksheet(sheet)!.eachRow((row, r) => row.eachCell((c, cc) => { const v = c.value; if (v != null && v !== '') out[A1(r, cc)] = String(typeof v === 'object' && 'richText' in (v as object) ? (v as ExcelJS.CellRichTextValue).richText.map(x => x.text).join('') : v); })); return out; };
const personOf = (s: AppState, k: string) => s.people.find(p => p.id === (s.guards[D2] || {})[k]);

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

describe('προτάσεις από την παλιά ανίχνευση', () => {
  it('η λίστα που ξέρει η εφαρμογή: κάθε θέση έχει πρόταση για όνομα και βαθμό στο σωστό κελί, μία φορά, και ο τίτλος γίνεται κείμενο με τη μέρα', async () => {
    const s = svState(); const t = await sv7(1); const { model } = await mapModelOf(fileOf(t.buf), s, 'spen');
    expect(model.sheet).toBe(t.sheet); expect(model.hash).toBe(tplHash(t.buf)); expect(model.saved).toBeNull();
    const seats = model.props.filter((x): x is MapSlot & { t: 'seat' } => x.t === 'seat');
    // οι σκοποί μπαίνουν με τη σειρά της παλιάς «Αντιστοίχισης» (πρώτα ο α κάθε ζεύγους): ο χρήστης το βλέπει και το αλλάζει. Όλες οι άλλες θέσεις: ακριβώς το κελί της αλήθειας
    for (const x of t.truth.filter(y => !y.k.startsWith('sk'))) expect(seats.find(p => p.ref === A1(x.r, x.c)), x.k + ' ' + x.part).toMatchObject({ k: x.k, part: x.part === 'full' ? 'name' : x.part });
    const names = seats.filter(x => x.part === 'name').map(x => x.k); expect(new Set(names).size).toBe(names.length);
    expect(names.sort()).toEqual([...new Set(t.truth.map(x => x.k))].sort());
    expect(model.props.filter(x => x.t === 'text')).toEqual([{ ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {date}' }]);
    expect(mapCheck(mapServices(s, 'spen'), model.props, []).noCell).toEqual([]);
  });
  it('διάταξη που η ανίχνευση δεν ξέρει: καμία πρόταση, και η οθόνη έχει τα κείμενα των κελιών για να διαλέξει ο χρήστης', async () => {
    const s = svState(); const t = await sv1(1); const { model } = await mapModelOf(fileOf(t.buf), s, 'spen');
    expect(model.props).toEqual([]); expect(Object.values(model.texts)).toContain('ΘΑΛΑΜΟΦΥΛΑΚΑΣ');
    expect(mapCheck(mapServices(s, 'spen'), [], []).noCell.length).toBeGreaterThan(0);
  });
  it('δύο μπλοκ με την ίδια λέξη: κάθε θέση προτείνεται μία φορά (το δεύτερο μπλοκ συνεχίζει με όσες έμειναν)', async () => {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΚΥ'); ws.getCell(1, 1).value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 16';
    ['ΥΠΗΡΕΣΙΑ', 'ΝΟ', 'ΩΡΕΣ', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'].forEach((x, j) => { ws.getCell(3, 1 + j).value = x; });
    let r = 4; for (const n of [3, 3]) { for (let i = 0; i < n; i++) { if (i === 0) ws.getCell(r, 1).value = 'ΘΑΛΑΜΟΦΥΛΑΚΕΣ'; ws.getCell(r, 2).value = (i + 1) + 'ο'; r++; } r++; }
    const s = svState(); const { model } = await mapModelOf(fileOf(Buffer.from(await wb.xlsx.writeBuffer()), 'dyo.xlsx'), s, 'spen');
    const names = model.props.filter((x): x is MapSlot & { t: 'seat' } => x.t === 'seat' && x.part === 'name');
    expect(names.map(x => x.ref + '=' + x.k)).toEqual(['E4=th1', 'E5=th2', 'E6=th3', 'E8=th4']);
    expect(model.props.find(x => x.t === 'text')).toMatchObject({ ref: 'A1', text: 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {dateLong}' });
  });
  it('κείμενο με τη μέρα: η ημερομηνία του εντύπου γίνεται λέξη, κείμενο χωρίς ημερομηνία δεν προτείνεται', () => {
    expect(textWithDay('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/2026')).toBe('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {date}');
    expect(textWithDay('ΥΠΗΡΕΣΙΕΣ ΛΟΧΟΥ ΤΗΣ 01-01-2026')).toBe('ΥΠΗΡΕΣΙΕΣ ΛΟΧΟΥ ΤΗΣ {date}');
    expect(textWithDay('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΝ 12 ΟΚΤ 2026')).toBe('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΝ {dateLong}');
    expect(textWithDay('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 16')).toBe('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {dateLong}');
    expect(textWithDay('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ ……')).toBe('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {dateLong}');
    expect(textWithDay('ΗΜΕΡΑ: ΔΕΥΤΕΡΑ')).toBe('ΗΜΕΡΑ: {weekday}');
    expect(textWithDay('ΘΑΛΑΜΟΦΥΛΑΚΕΣ')).toBeNull(); expect(textWithDay('')).toBeNull();
  });
});

describe('πράξεις πάνω στο πρόχειρο', () => {
  const svc = { value: 'blk:x', label: 'Θαλαμοφύλακες', seats: [{ k: 'th1', label: 'Θαλ. 1ος' }, { k: 'th2', label: 'Θαλ. 2ος' }, { k: 'th3', label: 'Θαλ. 3ος' }] };
  it('κελιά: σειρά από πάνω προς τα κάτω, ορθογώνιο συρσίματος μόνο με κελιά που υπάρχουν', () => {
    expect(sortRefs(['F25', 'D23', 'F23', 'F23', 'AA2'])).toEqual(['AA2', 'D23', 'F23', 'F25']);
    expect(boxRefs('F25', 'D23', a => a !== 'E24')).toEqual(['D23', 'E23', 'F23', 'D24', 'F24', 'D25', 'E25', 'F25']);
  });
  it('θέσεις: κελί i → θέση i· οι ελεύθερες θέσεις πρώτα· ό,τι μπαίνει παίρνει τη θέση όσων ήταν στο ίδιο κελί', () => {
    let slots = seatSlots(['F24', 'F23'], ['th1', 'th2'], 'name');
    expect(slots).toEqual([{ ref: 'F23', t: 'seat', k: 'th1', part: 'name' }, { ref: 'F24', t: 'seat', k: 'th2', part: 'name' }]);
    expect(freeSeats(svc, slots, 'name', ['F25'])).toEqual(['th3']); expect(freeSeats(svc, slots, 'rank', ['D23'])).toEqual(['th1', 'th2', 'th3']);
    expect(freeSeats(svc, slots, 'name', ['F23', 'F24'])).toEqual(['th1', 'th2', 'th3']);   // τα ίδια κελιά ξανά: από την αρχή
    expect(freeSeats(svc, putSlots(slots, [{ ref: 'F25', t: 'seat', k: 'th3', part: 'name' }]), 'name', ['F40'])).toEqual([]);   // όλες έχουν κελί: καμία πρόταση θέσης
    slots = putSlots(slots, [{ ref: 'F23', t: 'text', text: 'Χ' }]); expect(slots).toHaveLength(2); expect(slots.find(x => x.ref === 'F23')).toMatchObject({ t: 'text' });
    expect(dropSlots(slots, ['F23', 'F24'])).toEqual([]);
    expect(seatSlots(['A1', 'A2', 'A3'], ['th1'], 'name')).toHaveLength(1);   // κελιά που περισσεύουν μένουν χωρίς θέση
  });
  it('λίστα κατάστασης: τα νέα κελιά συνεχίζουν μετά τα υπάρχοντα του ίδιου κομματιού', () => {
    const a = listSlots([], ['F10', 'F11'], 'st:NOS', 'name'); expect(a.map(x => x.t === 'list' && x.i)).toEqual([0, 1]);
    expect(listSlots(a, ['F12'], 'st:NOS', 'name')[0]).toMatchObject({ i: 2 }); expect(listSlots(a, ['D10', 'D11'], 'st:NOS', 'rank').map(x => x.t === 'list' && x.i)).toEqual([0, 1]);
    expect(listSlots(a, ['F11', 'F10'], 'st:NOS', 'name').map(x => x.t === 'list' && x.i)).toEqual([0, 1]);   // τα ίδια κελιά ξανά: από την αρχή
  });
  it('έλεγχος: θέση χωρίς κελί ονόματος φαίνεται· «δεν μπαίνει σε αυτό το έντυπο» τη βγάζει· κελί βαθμού μόνο του δεν φτάνει', () => {
    const slots: MapSlot[] = [{ ref: 'F23', t: 'seat', k: 'th1', part: 'name' }, { ref: 'D24', t: 'seat', k: 'th2', part: 'rank' }];
    expect(mapCheck([svc], slots, []).noCell[0].seats.map(x => x.k)).toEqual(['th2', 'th3']);
    expect(mapCheck([svc], slots, ['th2', 'th3']).noCell).toEqual([]);
    expect(whyNotReady([svc], { slots, props: [], skip: [] }, null)).toContain('Θαλαμοφύλακες'); expect(whyNotReady([svc], { slots, props: [], skip: ['th2', 'th3'] }, null)).toBe('');
    expect(whyNotReady([svc], { slots: [], props: [], skip: [] }, null)).toContain('κανένα κελί');
    expect(whyNotReady([svc], { slots: [...slots, { ref: 'F30', t: 'seat', k: 'palia', part: 'name' }], props: [], skip: ['th2', 'th3'] }, null)).toContain('F30');
  });
});

describe('δοκιμή και αποθήκευση', () => {
  it('δοκιμή με τις προτάσεις: γράφονται μόνο τα κελιά του χάρτη, με τα άτομα της μέρας και την ημερομηνία στον τίτλο', async () => {
    const s = svState(); const t = await sv7(2); const { model, buf } = await mapModelOf(fileOf(t.buf), s, 'spen');
    const out = await mapTry(buf, s, { sheet: model.sheet, phase: 'spen', slots: model.props, skip: [], date: D2 });
    expect(out.refused).toEqual([]); expect(out.warnings).toEqual([]); expect(out.written).toBe(model.props.length);
    const before = await cellsOf(t.buf, t.sheet), after = await cellsOf(out.data, t.sheet); const mine = new Set(model.props.map(x => x.ref));
    for (const a of new Set([...Object.keys(before), ...Object.keys(after)])) if (!mine.has(a)) expect(after[a], a).toBe(before[a]);
    for (const x of model.props) { if (x.t !== 'seat') continue; const p = personOf(s, x.k); expect(after[x.ref] || '', x.ref).toBe(p ? (x.part === 'rank' ? rankTxt(p) : fullName(p)).toUpperCase() : ''); }
    expect(after.A1).toBe('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 16/11/2026');
  });
  it('«δεν μπαίνει σε αυτό το έντυπο»: η εξαγωγή δεν προειδοποιεί για τη θέση, και η απάντηση μένει στον χάρτη', async () => {
    const s = svState(); const t = await sv7(1); const { model, buf } = await mapModelOf(fileOf(t.buf), s, 'spen');
    const slots = model.props.filter(x => !(x.t === 'seat' && x.k === 'tae'));
    const a = await mapTry(buf, s, { sheet: model.sheet, phase: 'spen', slots, skip: [], date: D2 }); expect(a.warnings.join(' ')).toContain('ΤΑΕ');
    const b = await mapTry(buf, s, { sheet: model.sheet, phase: 'spen', slots, skip: ['tae'], date: D2 }); expect(b.warnings.join(' ')).not.toContain('δεν έχει κελί');   // P-151: the seat has a person on D2, so the export now says it is not on the paper
    expect(b.warnings).toEqual(['1 θέση της μέρας δεν είναι στο χαρτί: ΤΑΕ. Στον χάρτη είπες «Δεν μπαίνουν σε αυτό το έντυπο». Άνοιξε τον χάρτη για να τις βάλεις ή για να πεις ότι δεν μπαίνουν ποτέ.']);
    const m = draftMap({ sheet: model.sheet, phase: 'spen', slots, skip: ['tae'], done: true } as MapSaveReq, model.hash, { id: 'm1', name: 'x', done: true });
    expect(cellMapsOf({ cellMaps: [m] })[0].skip).toEqual(['tae']);
    const st = apply(s, { t: 'setCellMap', map: m, text: 'x' }, ctx).state; const again = await mapModelOf(fileOf(t.buf), st, 'spen');
    expect(again.model.saved).toMatchObject({ id: 'm1', done: true, skip: ['tae'] }); expect((await mapModelOf(fileOf(t.buf), st, 'sven')).model.saved).toBeNull();   // ο χάρτης είναι ανά φάση
    expect((await fillWithMap(t.buf, st, D2, m)).warnings).toEqual(['1 θέση της μέρας δεν είναι στο χαρτί: ΤΑΕ. Στον χάρτη είπες «Δεν μπαίνουν σε αυτό το έντυπο». Άνοιξε τον χάρτη για να τις βάλεις ή για να πεις ότι δεν μπαίνουν ποτέ.']);
    // «Σωστό, δεν μπαίνουν ποτέ»: the seat is in skipSeen, so the daily warning is gone
    const seen = draftMap({ sheet: model.sheet, phase: 'spen', slots, skip: ['tae'], skipSeen: ['tae'], done: true } as MapSaveReq, model.hash, { id: 'm2', name: 'x', done: true });
    expect((await fillWithMap(t.buf, st, D2, seen)).warnings).toEqual([]);
  });
  it('πρόχειρο με χαλασμένο κελί δεν γίνεται χάρτης· κελί με τύπο δεν γράφεται και η δοκιμή το λέει', async () => {
    expect(() => draftMap({ sheet: 'Χ', phase: 'spen', slots: [{ ref: 'A0', t: 'text', text: 'x' } as MapSlot], skip: [], done: false }, 'h', { id: 'a', name: '', done: false })).toThrow(/λάθος μορφή/);
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'ΤΙΤΛΟΣ'; ws.getCell('B2').value = { formula: '1+1', result: 2 };
    const buf = Buffer.from(await wb.xlsx.writeBuffer()); const s = svState(); const { model } = await mapModelOf(fileOf(buf, 'typos.xlsx'), s, 'spen'); expect(model.fx).toEqual(['B2']);
    const out = await mapTry(buf, s, { sheet: 'Φ', phase: 'spen', slots: [{ ref: 'B2', t: 'seat', k: 'th1', part: 'name' }, { ref: 'A3', t: 'seat', k: 'th2', part: 'name' }], skip: [], date: D2 });
    expect(out.written).toBe(1); expect(out.refused).toEqual([{ ref: 'B2', why: 'έχει τύπο' }]);
  });
  it('λίστα κατάστασης στη δοκιμή: όσοι είναι στο νοσοκομείο μπαίνουν με τη σειρά, και οι παραπάνω αναφέρονται', async () => {
    let s = svState(); const who = s.people.filter(p => p.active && !Object.values(s.guards[D2] || {}).includes(p.id)).slice(0, 3);
    const st: Status[] = who.map((p, i) => ({ id: 'n' + i, pid: p.id, type: 'NOS', from: D2, to: D2 })); s = { ...s, statuses: [...s.statuses, ...st] };
    const t = await sv1(1); const out = await mapTry(t.buf, s, { sheet: t.sheet, phase: 'spen', slots: listSlots([], ['J5', 'J6'], 'st:NOS', 'name'), skip: s.people.length ? mapServices(s, 'spen').flatMap(v => v.seats.map(x => x.k)) : [], date: D2 });
    const after = await cellsOf(out.data, t.sheet); const names = who.map(p => fullName(p).toUpperCase()).sort((a, b) => a.localeCompare(b, 'el'));
    expect([after.J5, after.J6].sort((a, b) => a.localeCompare(b, 'el'))).toEqual(names.slice(0, 2)); expect(out.warnings.join(' ')).toMatch(/Νοσοκομείο.*3 άτομα και 2 κελιά/);
  });
});

describe('το παράθυρο «Χάρτης…»', () => {
  async function screen(s: AppState) { const t = await sv7(1); const f = fileOf(t.buf); const { model, buf } = await mapModelOf(f, s, 'spen'); const pv = await previewOf({ name: 'entypo.xlsx', data: buf }, undefined, model.sheet); return { t, f, buf, m: { ...model, phases: [{ id: 'spen', name: 'ΣΠΕΝ' }], pv } as MapScreen }; }
  it('οι δύο καρτέλες φαίνονται χωρίς σπασμένο κείμενο· η εικόνα έχει τα κελιά του φύλλου', async () => {
    const s = svState(); const { m, buf } = await screen(s); expect(m.pv.sheets[0].html).toContain('data-a="E'); const svcs = mapServices(s, 'spen');
    const out = await mapTry(buf, s, { sheet: m.sheet, phase: 'spen', slots: m.props, skip: [], date: D2 });
    const trial = { ok: true as const, written: out.written, refused: [{ ref: 'B2', why: 'έχει τύπο' }], warnings: ['Η λίστα «Νοσοκομείο» έχει 3 άτομα και 2 κελιά στο πρότυπο: 1 δεν γράφτηκαν'], pv: m.pv };
    const base: BodyProps = { model: m, svcs, d: { slots: m.props.slice(0, 6), props: m.props.slice(6), skip: ['tae'] }, tab: 'map', sel: [], show: 'seats', zoom: 'fit', date: D2, values: {}, trial: null, trialErr: '', busy: false,
      onTab() {}, onSel() {}, onShow() {}, onZoom() {}, onDate() {}, apply() {}, accept() {}, reject() {}, acceptAll() {}, setSkip() {}, pickSvc() {} };
    const store: any = { state: s, today: D2 }; const wrap = (p: BodyProps) => renderToString(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapBody as any, p)));
    const a = wrap(base), b = wrap({ ...base, sel: ['E6', 'E7'] }), c = wrap({ ...base, tab: 'check', trial });
    expect(a).toContain('προτάσεις'); expect(a).toContain('Δεν μπαίνουν σε αυτό το έντυπο'); expect(b).toContain('Τι γράφει εδώ η εφαρμογή'); expect(b).toContain('2 κελιά');
    expect(c).toContain('Κελιά που δεν γράφονται'); expect(c.replace(/<!-- -->/g, '')).toContain('B2: έχει τύπο'); expect(c).toContain('Η εφαρμογή έχει, το έντυπο όχι');
    for (const h of [a, b, c]) expect(h).not.toMatch(/undefined|\[object|NaN/);
    // P-151: a skipped seat with people from today on has «Βάλ' τες» and «Σωστό, δεν μπαίνουν ποτέ»; once seen, neither
    const ahead = wrap({ ...base, rows: { onWant() {}, ops: [] } as any, seeSkip() {} });
    expect(ahead).toContain('Βάλ&#x27; τες στο έντυπο'); expect(ahead).toContain('Σωστό, δεν μπαίνουν ποτέ');
    const seen = wrap({ ...base, d: { ...base.d, skipSeen: ['tae'] }, rows: { onWant() {}, ops: [] } as any, seeSkip() {} });
    expect(seen).not.toContain('Σωστό, δεν μπαίνουν ποτέ'); expect(seen).not.toContain('Βάλ&#x27; τες στο έντυπο'); expect(seen).toContain('Μπαίνει');
  });
  it('κλικ σε κελί της εικόνας, «Βάλε», δέξου τις προτάσεις, «Αποθήκευση και χρήση»: στέλνεται ο χάρτης με done', async () => {
    const s = svState(); const { m } = await screen(s); const saved: MapSaveReq[] = [];
    (window as any).api = { mapModel: async () => m, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    const store: any = { state: s, today: D2, refresh: async () => {}, run: async () => s };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); let closed = 0;
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapDialog, { form: 'frouraSpen', onClose: () => { closed++; } })))); });
    await act(async () => { await Promise.resolve(); });
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find(x => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
    const pic = document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement; const sr = pic.shadowRoot!; expect(sr.querySelectorAll('td[data-a]').length).toBeGreaterThan(40);
    // οι προτάσεις είναι κίτρινες και δεν είναι ακόμα στον χάρτη: η αποθήκευση είναι κλειστή
    expect(sr.getElementById('tint')!.textContent).toContain('rgba(240,180,0'); expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(true);
    // Έντυπα redesign step H: the screen takes the whole window, and the bar at the bottom says what is missing
    expect(document.body.querySelector('.ui-dialog--full')).not.toBeNull(); expect(document.body.querySelector('.cmap__say--ask')!.textContent).toBe('Ο χάρτης δεν έχει κανένα κελί.');
    // ένα κελί έξω από τις προτάσεις: κείμενο
    const td = sr.querySelector('td[data-a="A2"]') as HTMLElement; await act(async () => { td.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup')); });
    expect(document.body.textContent).toContain('Κελί A2');
    await act(async () => { btn(/^Κείμενο$/)!.click(); });
    // PC.1b: the text is a contenteditable field «text with values»; typing = the text of the box + an input event
    const inp = document.getElementById('cm-txt') as HTMLElement;
    await act(async () => { inp.textContent = 'ΗΜΕΡΑ {weekday}'; inp.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(document.body.textContent).toContain('ΗΜΕΡΑ ΔΕΥΤΕΡΑ');
    await act(async () => { btn(/^Βάλε$/)!.click(); });
    await act(async () => { btn(/^Δέξου τις/)!.click(); });
    expect(sr.getElementById('tint')!.textContent).not.toContain('rgba(240,180,0'); expect(sr.querySelector('td[data-a="A2"]')!.getAttribute('data-v')).toBe('ΗΜΕΡΑ ΔΕΥΤΕΡΑ');
    expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(false);
    expect(document.body.querySelector('.cmap__say')!.textContent).toMatch(/^Ο χάρτης είναι πλήρης\./); expect(document.body.querySelector('.cmap__say--ask')).toBeNull();
    await act(async () => { btn(/^Αποθήκευση και χρήση/)!.click(); }); await act(async () => { await Promise.resolve(); });
    expect(saved).toHaveLength(1); expect(saved[0].done).toBe(true); expect(saved[0].slots).toHaveLength(m.props.length + 1);
    expect(saved[0].slots.find(x => x.ref === 'A2')).toEqual({ ref: 'A2', t: 'text', text: 'ΗΜΕΡΑ {weekday}' }); expect(closed).toBe(1);
    expect(() => draftMap(saved[0], m.hash, { id: 'x', name: 'x', done: true })).not.toThrow();
  });
});

