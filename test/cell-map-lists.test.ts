// biome-ignore-all format: dense test code, kept line for line as in main
// Χάρτης προτύπου, βήμα 5 (Michael 4/12): λίστες ονομάτων. Νέες πηγές (εξοδούχοι, παραμένοντες, θάλαμοι), νέες στήλες (α/α, Ο/Σ, θάλαμος, από, έως, παρατηρήσεις…),
// λίστες που παίρνουν νέες γραμμές όταν τα άτομα είναι περισσότερα από τις γραμμές τους, και κελιά σε άλλο φύλλο του ίδιου αρχείου.
// Τα έντυπα είναι φτιαγμένα εδώ (κανένα πραγματικό όνομα)· οι σωστές τιμές βγαίνουν από stateHits / outsAndStay / strengthOn, όχι από τον κώδικα του χάρτη.
import { noOld } from './support/oldWarn';
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fakeState } from './fixtures';
import { draftMap, mapModelOf, mapTry, sideModelOf } from '../src/main/cellMapModel';
import { mapSource } from '../src/main/cellMapCarry';
import { keepCopy } from '../src/main/shared/forms/cellMapKeep';
import { fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { RowOpError } from '../src/main/shared/forms/cellEdit';
import { outsAndStay, outsNote } from '../src/main/exports';
import { cellMapsOf, listCells, listsOver, mapValues, type CellMap, type ListPart, type MapSlot } from '../src/core/excel-in/cellMap';
import { listGroups, listLabel, listRows } from '../src/core/excel-in/cellMapLists';
import { dropSlots, listSlots, listSums, liveGrow, putSlots, sideCount, slotLabel, unviewSlots, viewSlots } from '../src/core/excel-in/cellMapEdit';
import { stateHits } from '../src/core/excel-in/listSvc';
import { strengthOn } from '../src/core/duty/indexes';
import { fullName } from '../src/core/model/person';
import type { AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';
import { rankTxt } from '../src/core/people/ranks';

const D = '2026-11-16';
const thin = { style: 'thin' as const }; const box = (ws: ExcelJS.Worksheet, r: number, c: number) => { ws.getCell(r, c).border = { top: thin, left: thin, right: thin, bottom: thin }; };
// ΛΙΣΤΑ: τίτλος, επικεφαλίδες στη γραμμή 3, τρεις γραμμές λίστας (4–6) με αρίθμηση-τύπο στη στήλη J και ενωμένες παρατηρήσεις F:G, σύνολο με τύπο στη γραμμή 7, υπογραφή στη 9.
// ΘΑΛΑΜΟΣ 2: ονόματα στη στήλη B (3–6). ΔΥΟ: δύο λίστες δίπλα δίπλα (B4:B5 και E4:E5) και από κάτω κείμενο.
async function form(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΛΙΣΤΑ');
  ws.getCell('A1').value = 'ΚΑΤΑΣΤΑΣΗ ΝΟΣΗΛΕΥΟΜΕΝΩΝ ΤΗΣ 01/01/2026';
  ['Α/Α', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΘΑΛ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ', '', 'ΑΠΟ', 'ΕΩΣ', 'Ν'].forEach((t, j) => { if (t) ws.getCell(3, 1 + j).value = t; });
  for (let r = 4; r <= 6; r++) { for (let c = 1; c <= 9; c++) box(ws, r, c); ws.mergeCells(r, 6, r, 7); ws.getRow(r).height = 21; }
  ws.getCell('J4').value = 1; ws.getCell('J5').value = { formula: 'J4+1' }; ws.getCell('J6').value = { formula: 'J5+1' };
  ws.getCell('B7').value = 'ΣΥΝΟΛΟ'; ws.getCell('C7').value = { formula: 'COUNTA(C4:C6)' }; ws.getCell('D7').value = { formula: 'C6' };
  ws.getCell('F9').value = 'Ο ΔΙΟΙΚΗΤΗΣ';
  ws.pageSetup.printArea = 'A1:J9';
  const w2 = wb.addWorksheet('ΘΑΛΑΜΟΣ 2'); w2.getCell('A1').value = 'ΘΑΛΑΜΟΣ 2'; w2.getCell('A2').value = 'Α/Α'; w2.getCell('B2').value = 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'; for (let r = 3; r <= 6; r++) { box(w2, r, 1); box(w2, r, 2); }
  const w3 = wb.addWorksheet('ΔΥΟ'); w3.getCell('B3').value = 'ΕΞΟΔΟΥΧΟΙ'; w3.getCell('E3').value = 'ΑΔΕΙΟΥΧΟΙ'; for (const r of [4, 5]) { box(w3, r, 2); box(w3, r, 5); } w3.getCell('B7').value = 'ΥΠΟΓΡΑΦΗ';
  return Buffer.from(await wb.xlsx.writeBuffer());
}
type Got = Map<string, { v: unknown; f?: string }>;
async function read(buf: Buffer): Promise<{ got: Got; wb: ExcelJS.Workbook }> {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf as unknown as ArrayBuffer); const got: Got = new Map();
  wb.eachSheet(ws => ws.eachRow({ includeEmpty: false }, row => row.eachCell({ includeEmpty: false }, c => { if (c.isMerged && c.master.address !== c.address) return; const f = (c.value as { formula?: string })?.formula || (c.value as { sharedFormula?: string })?.sharedFormula; const v = f ? undefined : c.value; if (v != null || f) got.set(ws.name + '|' + c.address, { v, ...(f ? { f } : {}) }); })));
  return { got, wb };
}
const st = (pid: number, type: Status['type'], from = D, to = D): Status => ({ id: 's' + pid + type, pid, type, from, to } as Status);
const base = (): AppState => fakeState(40);
const map = (buf: Buffer, slots: MapSlot[], more: Partial<CellMap> = {}): CellMap => ({ id: 'm', kind: 'services', phase: 'sven', name: 'ΛΙΣΤΕΣ', sheet: 'ΛΙΣΤΑ', hash: tplHash(buf), done: true, slots, ...more });
// μια λίστα σε γραμμές: στήλη → τι γράφει (rows: οι γραμμές του φύλλου, με τη σειρά)
const table = (state: string, rows: number[], cols: Record<string, ListPart>, sheet?: string): MapSlot[] =>
  rows.flatMap((r, i) => Object.entries(cols).map(([c, part]): MapSlot => ({ ref: c + r, ...(sheet ? { sheet } : {}), t: 'list', state, i, part })));
const NOS_COLS = { A: 'aa', B: 'rank', C: 'last', D: 'first', E: 'room', F: 'note', H: 'from', I: 'to' } as const;
const up = (t: string) => t.toUpperCase();

describe('Λίστες ονομάτων: πηγές και στήλες', () => {
  it('κατάσταση: κάθε στήλη γράφει το δικό της, με τη σειρά των ατόμων· από / έως = οι μέρες της κατάστασης', async () => {
    const buf = await form(); const s0 = base(); const s: AppState = { ...s0, statuses: [st(7, 'NOS', '2026-11-10', '2026-11-20'), st(3, 'NOS', '2026-11-16', '2026-11-18')] };
    const want = stateHits(s, D, 'st:NOS'); expect(want.map(x => x.p.id)).toHaveLength(2);
    const r = await fillWithMap(buf, s, D, map(buf, table('st:NOS', [4, 5, 6], NOS_COLS))); const { got } = await read(r.data);
    want.forEach((x, i) => {
      const row = 4 + i; const g = (c: string) => got.get('ΛΙΣΤΑ|' + c + row)?.v;
      expect(g('A')).toBe(i + 1); expect(g('B')).toBe(up(rankTxt(x.p))); expect(g('C')).toBe(up(x.p.last)); expect(g('D')).toBe(up(x.p.first)); expect(g('E')).toBe(x.p.room);
      expect(g('H')).toBe(x.st.from.split('-').reverse().join('/')); expect(g('I')).toBe(x.st.to.split('-').reverse().join('/')); expect(String(g('F'))).toMatch(/ΝΟΣ/);
    });
    // η τρίτη γραμμή δεν έχει άτομο: μένει άδεια, και τίποτα άλλο δεν άλλαξε
    for (const c of 'ABCDEFHI') expect(got.get('ΛΙΣΤΑ|' + c + '6')).toBeUndefined();
    expect(got.get('ΛΙΣΤΑ|C7')?.f).toBe('COUNTA(C4:C6)'); expect(got.get('ΛΙΣΤΑ|F9')?.v).toBe('Ο ΔΙΟΙΚΗΤΗΣ'); expect(noOld(r.warnings)).toEqual([]);
  });
  it('εξοδούχοι και παραμένοντες: τα ίδια άτομα, η ίδια σειρά και οι ίδιες παρατηρήσεις με το έντυπο Εξοδούχων της εφαρμογής', () => {
    const s0 = base(); const s: AppState = { ...s0, statuses: [st(4, 'OUT'), st(9, 'OUT'), st(12, 'DN'), st(20, 'LEAVE', '2026-11-10', '2026-11-25')] };
    const { outs, stay } = outsAndStay(s, D); expect(outs.length).toBe(3);
    const a = listRows(s, D, 'out:OUT'); expect(a.map(x => x.p.id)).toEqual(outs.map(x => x.p.id)); expect(a.map(x => x.note)).toEqual(outs.map(x => outsNote(s, D, x.p.id, x.st)));
    const b = listRows(s, D, 'out:STAY'); expect(b.map(x => x.p.id)).toEqual(stay.map(x => x.p.id)); expect(b.map(x => x.note)).toEqual(stay.map(x => x.note));
    expect(b.some(x => x.p.id === 20)).toBe(false);   // σε άδεια: ούτε εξοδούχος ούτε παραμένων
    const vals = mapValues(s, D, { id: 'm', kind: 'services', name: '', sheet: 'Φ', hash: 'h', done: true, slots: [{ ref: 'A1', t: 'list', state: 'out:OUT', i: 0, part: 'who' }, { ref: 'B1', t: 'list', state: 'out:OUT', i: 0, part: 'note' }, { ref: 'A2', t: 'list', state: 'out:OUT', i: 5, part: 'who' }] });
    expect(vals[0].value).toBe((rankTxt(outs[0].p) + ' ' + fullName(outs[0].p)).trim()); expect(vals[1].value).toBe(a[0].note || null);
    expect(vals[2].value).toBe((rankTxt(outs[1].p) + ' ' + fullName(outs[1].p)).trim());   // τα i δεν έχουν κενά: το δεύτερο κελί παίρνει τον δεύτερο
  });
  it('θάλαμος: όσοι είναι στη δύναμη τη μέρα αυτή και έχουν αυτόν τον θάλαμο, με αλφαβητική σειρά· σε άλλο φύλλο του αρχείου', async () => {
    const buf = await form(); const s0 = base(); const s: AppState = { ...s0, people: s0.people.map(p => (p.id === 10 ? { ...p, active: false } : p)) };
    const want = strengthOn(s, D).filter(p => p.room === 2); expect(want.length).toBeGreaterThan(2); expect(want.some(p => p.id === 10)).toBe(false);
    const rows = listRows(s, D, 'room:2'); expect(new Set(rows.map(x => x.p.id))).toEqual(new Set(want.map(p => p.id)));
    expect(rows.map(x => x.p.last)).toEqual([...rows.map(x => x.p.last)].sort((a, b) => a.localeCompare(b, 'el')));
    const m = map(buf, table('room:2', [3, 4, 5, 6], { A: 'aa', B: 'name' }, 'ΘΑΛΑΜΟΣ 2')); const r = await fillWithMap(buf, s, D, m); const { got } = await read(r.data);
    rows.slice(0, 4).forEach((x, i) => { expect(got.get('ΘΑΛΑΜΟΣ 2|B' + (3 + i))?.v).toBe(up(fullName(x.p))); expect(got.get('ΘΑΛΑΜΟΣ 2|A' + (3 + i))?.v).toBe(i + 1); });
    expect(noOld(r.warnings)).toEqual(rows.length > 4 ? ['Η λίστα «Θάλαμος 2» έχει ' + rows.length + ' άτομα και 4 κελιά στο πρότυπο: ' + (rows.length - 4) + ' δεν γράφτηκαν: ' + leftNames(s, 'room:2', 4)] : []);
    expect(got.get('ΛΙΣΤΑ|A1')?.v).toBe('ΚΑΤΑΣΤΑΣΗ ΝΟΣΗΛΕΥΟΜΕΝΩΝ ΤΗΣ 01/01/2026');
  });
  it('ονόματα λιστών και ομάδες της οθόνης', () => {
    expect(listLabel('out:OUT')).toBe('Εξοδούχοι'); expect(listLabel('room:12')).toBe('Θάλαμος 12'); expect(listLabel('st:NOS')).toBe('Νοσοκομείο');
    const g = listGroups({}); expect(g.map(x => x.label)).toEqual(['Εξοδούχοι', 'Καταστάσεις', 'Θάλαμοι']); expect(g[2].items).toHaveLength(8); expect(g[2].items[0]).toEqual({ value: 'room:1', label: 'Θάλαμος 1' });
    expect(slotLabel({ ref: 'A1', t: 'list', state: 'room:3', i: 1, part: 'phone' }, [])).toBe('Θάλαμος 3 · 2ος · Τηλέφωνο');
  });
});

describe('Λίστες ονομάτων: ανάγνωση από τις ρυθμίσεις', () => {
  const ok = { id: 'a', kind: 'services', phase: 'sven', name: 'Λ', sheet: 'Λ', hash: 'abc', done: true, slots: [{ ref: 'A1', t: 'list', state: 'out:STAY', i: 0, part: 'aa' }, { ref: 'B1', t: 'list', state: 'room:7', i: 0, part: 'note' }], grow: ['out:STAY', 'room:7'] };
  it('οι νέες λίστες και στήλες διαβάζονται· λίστα ή στήλη που δεν υπάρχει = ο χάρτης δεν χρησιμοποιείται', () => {
    expect(cellMapsOf({ cellMaps: [ok] as never })).toEqual([ok]);
    for (const bad of [{ state: 'room:0' }, { state: 'room:abc' }, { state: 'out:ALL' }, { part: 'weight' }]) expect(cellMapsOf({ cellMaps: [{ ...ok, slots: [{ ...ok.slots[0], ...bad }] }] as never })).toEqual([]);
  });
  it('το grow κρατά μόνο λίστες που διαβάζονται (ο χάρτης μένει σε χρήση)', () => {
    expect(cellMapsOf({ cellMaps: [{ ...ok, grow: ['out:STAY', 'x:1', 5, 'out:STAY'] }] as never })[0].grow).toEqual(['out:STAY']);
    expect(cellMapsOf({ cellMaps: [{ ...ok, grow: 'out:STAY' }] as never })[0].grow).toBeUndefined();
  });
});

/** The names a list has no row for (P-128): last name and first initial, in capitals, the first five. */
const leftNames = (s: AppState, state: string, rows: number) => listRows(s, D, state).slice(rows).map(x => up(x.p.last + ' ' + x.p.first.slice(0, 1) + '.')).slice(0, 5).join(', ');

describe('Λίστες ονομάτων: περισσότερα άτομα από γραμμές', () => {
  const five = (s0: AppState): AppState => ({ ...s0, statuses: [1, 2, 3, 4, 5].map(i => st(i * 3, 'NOS', '2026-11-1' + i, '2026-11-2' + i)) });
  it('χωρίς «νέες γραμμές»: γράφονται όσοι χωρούν και η εξαγωγή λέει πόσοι έμειναν έξω', async () => {
    const buf = await form(); const s = five(base()); const r = await fillWithMap(buf, s, D, map(buf, table('st:NOS', [4, 5, 6], NOS_COLS))); const { got } = await read(r.data);
    expect(noOld(r.warnings)).toEqual(['Η λίστα «Νοσοκομείο» έχει 5 άτομα και 3 κελιά στο πρότυπο: 2 δεν γράφτηκαν: ' + leftNames(s, 'st:NOS', 3)]);
    expect(got.get('ΛΙΣΤΑ|B7')?.v).toBe('ΣΥΝΟΛΟ'); expect(got.get('ΛΙΣΤΑ|C7')?.f).toBe('COUNTA(C4:C6)');
  });
  it('με «νέες γραμμές»: η λίστα παίρνει όσες λείπουν κάτω από την τελευταία της, ίδιες με αυτήν, και οι τύποι του φύλλου τις μετρούν', async () => {
    const buf = await form(); const s = five(base()); const want = stateHits(s, D, 'st:NOS');
    const m = map(buf, [...table('st:NOS', [4, 5, 6], NOS_COLS), { ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ ΝΟΣΗΛΕΥΟΜΕΝΩΝ ΤΗΣ {date}' }, { ref: 'G9', t: 'text', text: '{date}' }], { grow: ['st:NOS'] });
    const r = await fillWithMap(buf, s, D, m); const { got, wb } = await read(r.data); const ws = wb.getWorksheet('ΛΙΣΤΑ')!;
    want.forEach((x, i) => { const row = 4 + i; expect(got.get('ΛΙΣΤΑ|C' + row)?.v).toBe(up(x.p.last)); expect(got.get('ΛΙΣΤΑ|A' + row)?.v).toBe(i + 1); expect(got.get('ΛΙΣΤΑ|E' + row)?.v).toBe(x.p.room); });
    // ό,τι ήταν κάτω από τη λίστα κατέβηκε δύο γραμμές· το σύνολο μετρά και τις νέες· το κελί του χάρτη κάτω από τη λίστα γράφτηκε στη νέα του θέση
    expect(got.get('ΛΙΣΤΑ|B9')?.v).toBe('ΣΥΝΟΛΟ'); expect(got.get('ΛΙΣΤΑ|C9')?.f).toBe('COUNTA(C4:C8)'); expect(got.get('ΛΙΣΤΑ|F11')?.v).toBe('Ο ΔΙΟΙΚΗΤΗΣ'); expect(got.get('ΛΙΣΤΑ|G11')?.v).toBe('16/11/2026');
    expect(got.get('ΛΙΣΤΑ|A1')?.v).toBe('ΚΑΤΑΣΤΑΣΗ ΝΟΣΗΛΕΥΟΜΕΝΩΝ ΤΗΣ 16/11/2026');
    // οι νέες γραμμές: ο τύπος της αρίθμησης γραμμένος μία γραμμή πιο κάτω, το περίγραμμα, το ύψος και η ένωση F:G της τελευταίας γραμμής
    expect(got.get('ΛΙΣΤΑ|J7')?.f).toBe('J6+1'); expect(got.get('ΛΙΣΤΑ|J8')?.f).toBe('J7+1');
    for (const row of [7, 8]) { expect(ws.getCell(row, 3).border?.top?.style).toBe('thin'); expect(ws.getRow(row).height).toBe(21); expect(ws.getCell(row, 7).isMerged).toBe(true); expect(ws.getCell(row, 7).master.address).toBe('F' + row); }
    expect(ws.pageSetup.printArea).toBe('A1:J11');
    // ο τύπος που δείχνει ένα κελί της τελευταίας γραμμής δεν αλλάζει και η εξαγωγή το λέει
    expect(got.get('ΛΙΣΤΑ|D9')?.f).toBe('C6'); expect(r.warnings).toEqual(['Η λίστα «Νοσοκομείο» πήρε 2 νέες γραμμές. 1 τύπος του φύλλου διαβάζει την τελευταία γραμμή και έμεινε όπως ήταν: δες το αποτέλεσμα στο Excel']);
  });
  it('όταν τα άτομα χωρούν, το έντυπο δεν αλλάζει γραμμές', async () => {
    const buf = await form(); const s0 = base(); const s: AppState = { ...s0, statuses: [st(7, 'NOS')] };
    const r = await fillWithMap(buf, s, D, map(buf, table('st:NOS', [4, 5, 6], NOS_COLS), { grow: ['st:NOS'] })); const { got } = await read(r.data);
    expect(got.get('ΛΙΣΤΑ|C7')?.f).toBe('COUNTA(C4:C6)'); expect(got.get('ΛΙΣΤΑ|F9')?.v).toBe('Ο ΔΙΟΙΚΗΤΗΣ'); expect(noOld(r.warnings)).toEqual([]);
  });
  it('δύο λίστες δίπλα δίπλα που τελειώνουν στην ίδια γραμμή μοιράζονται τις νέες γραμμές· λίστα σε άλλο φύλλο μεγαλώνει στο δικό της', async () => {
    const buf = await form(); const s0 = base();
    const s: AppState = { ...s0, statuses: [...[2, 4, 6, 8, 10].map(i => st(i, 'OUT')), ...[11, 13, 15].map(i => st(i, 'LEAVE', '2026-11-10', '2026-11-25'))] };
    const outs = listRows(s, D, 'out:OUT'), lv = listRows(s, D, 'st:LEAVE'); expect([outs.length, lv.length]).toEqual([5, 3]);
    const m = map(buf, [...table('out:OUT', [4, 5], { B: 'name' }, 'ΔΥΟ'), ...table('st:LEAVE', [4, 5], { E: 'name' }, 'ΔΥΟ'), ...table('room:2', [3, 4, 5, 6], { B: 'name' }, 'ΘΑΛΑΜΟΣ 2')], { grow: ['out:OUT', 'st:LEAVE', 'room:2'] });
    const r = await fillWithMap(buf, s, D, m); const { got } = await read(r.data);
    outs.forEach((x, i) => expect(got.get('ΔΥΟ|B' + (4 + i))?.v).toBe(up(fullName(x.p)))); lv.forEach((x, i) => expect(got.get('ΔΥΟ|E' + (4 + i))?.v).toBe(up(fullName(x.p))));
    expect(got.get('ΔΥΟ|E7')).toBeUndefined(); expect(got.get('ΔΥΟ|B10')?.v).toBe('ΥΠΟΓΡΑΦΗ');   // 3 νέες γραμμές (όσες θέλει η μεγαλύτερη λίστα)
    const room = listRows(s, D, 'room:2'); room.forEach((x, i) => expect(got.get('ΘΑΛΑΜΟΣ 2|B' + (3 + i))?.v).toBe(up(fullName(x.p))));
    expect(got.get('ΛΙΣΤΑ|F9')?.v).toBe('Ο ΔΙΟΙΚΗΤΗΣ'); expect(noOld(r.warnings)).toEqual([]);
  });
  it('λίστα που το τελευταίο της άτομο δεν είναι σε μία γραμμή δεν μεγαλώνει, και η εξαγωγή το λέει', async () => {
    const buf = await form(); const s = five(base());
    const slots: MapSlot[] = [{ ref: 'C4', t: 'list', state: 'st:NOS', i: 0, part: 'last' }, { ref: 'C5', t: 'list', state: 'st:NOS', i: 1, part: 'last' }, { ref: 'D6', t: 'list', state: 'st:NOS', i: 1, part: 'first' }];
    const r = await fillWithMap(buf, s, D, map(buf, slots, { grow: ['st:NOS'] }));
    expect(noOld(r.warnings)).toEqual(['Η λίστα «Νοσοκομείο» δεν παίρνει νέες γραμμές: τα κελιά του τελευταίου ατόμου της δεν είναι σε μία γραμμή του φύλλου', 'Η λίστα «Νοσοκομείο» έχει 5 άτομα και 2 κελιά στο πρότυπο: 3 δεν γράφτηκαν: ' + leftNames(s, 'st:NOS', 2)]);
  });
  it('λίστα σε φύλλο που δεν υπάρχει: η εξαγωγή σταματά και δεν γράφει τίποτα', async () => {
    const buf = await form(); const s = five(base());
    await expect(fillWithMap(buf, s, D, map(buf, table('st:NOS', [4, 5], { B: 'name' }, 'ΔΕΝ ΥΠΑΡΧΕΙ'), { grow: ['st:NOS'] }))).rejects.toBeInstanceOf(RowOpError);
  });
});

describe('Λίστες ονομάτων: πράξεις της οθόνης', () => {
  it('οι στήλες μιας λίστας μπαίνουν μία μία και τα κελιά με το ίδιο i είναι η γραμμή ενός ατόμου', () => {
    let slots: MapSlot[] = []; slots = [...slots, ...listSlots(slots, ['C4', 'C5', 'C6'], 'out:OUT', 'last')]; slots = [...slots, ...listSlots(slots, ['F6', 'F4', 'F5'], 'out:OUT', 'note')];
    expect(slots.filter(x => x.t === 'list' && x.i === 1).map(x => x.ref).sort()).toEqual(['C5', 'F5']);
    expect([...listCells(slots)].map(([k, v]) => [k, v.size])).toEqual([['out:OUT', 3]]);
    expect(listSums(slots)).toEqual([{ state: 'out:OUT', label: 'Εξοδούχοι', rows: 3, parts: ['last', 'note'], named: true }]);
    // λίστα με μόνο α/α και παρατηρήσεις: οι γραμμές της μετρούν από όλα τα κελιά της
    expect(listSums(listSlots([], ['A1', 'A2'], 'room:1', 'aa'))[0]).toMatchObject({ rows: 2, named: false });
    expect(liveGrow(['out:OUT', 'room:1'], slots)).toEqual(['out:OUT']);
  });
  it('κελιά άλλου φύλλου: η οθόνη του φύλλου τα δουλεύει χωρίς το όνομά του και τα βάζει πίσω με αυτό', () => {
    const all: MapSlot[] = [{ ref: 'A1', t: 'text', text: 'Χ' }, { ref: 'B3', sheet: 'ΘΑΛΑΜΟΣ 2', t: 'list', state: 'room:2', i: 0, part: 'name' }, { ref: 'B4', sheet: 'ΑΛΛΟ', t: 'text', text: 'Ψ' }];
    expect(viewSlots(all, 'Φ', 'Φ')).toBe(all);
    const seen = viewSlots(all, 'Φ', 'ΘΑΛΑΜΟΣ 2');
    expect(seen).toEqual([{ ref: 'A1', sheet: 'Φ', t: 'text', text: 'Χ' }, { ref: 'B3', t: 'list', state: 'room:2', i: 0, part: 'name' }, all[2]]);
    // η οθόνη του φύλλου «ΘΑΛΑΜΟΣ 2» βάζει δεύτερο κελί της λίστας: συνεχίζει μετά το πρώτο, και το κελί A1 του φύλλου του χάρτη δεν πειράζεται από το A1 αυτού του φύλλου
    const next = unviewSlots(putSlots(dropSlots(seen, ['A1']), [...listSlots(seen, ['B4'], 'room:2', 'name'), { ref: 'A1', t: 'text', text: 'Ω' }]), 'Φ', 'ΘΑΛΑΜΟΣ 2');
    expect(next.filter(x => x.sheet === 'ΘΑΛΑΜΟΣ 2')).toEqual([{ ref: 'B3', sheet: 'ΘΑΛΑΜΟΣ 2', t: 'list', state: 'room:2', i: 0, part: 'name' }, { ref: 'B4', sheet: 'ΘΑΛΑΜΟΣ 2', t: 'list', state: 'room:2', i: 1, part: 'name' }, { ref: 'A1', sheet: 'ΘΑΛΑΜΟΣ 2', t: 'text', text: 'Ω' }]);
    expect(next.filter(x => x.sheet !== 'ΘΑΛΑΜΟΣ 2')).toEqual([all[0], all[2]]);
    expect(sideCount(next)).toEqual({ 'ΘΑΛΑΜΟΣ 2': 3, ΑΛΛΟ: 1 });
    // η ίδια λίστα σε δύο φύλλα: το δεύτερο φύλλο συνεχίζει μετά τα άτομα του πρώτου
    expect(listSlots([{ ref: 'C2', sheet: 'Φ', t: 'list', state: 'st:NOS', i: 0, part: 'name' }], ['C2'], 'st:NOS', 'name')[0]).toMatchObject({ i: 1 });
    expect(listsOver(base(), D, { id: 'm', kind: 'services', name: '', sheet: 'Φ', hash: 'h', done: true, slots: next }).map(x => x.state)).toEqual(['room:2']);
  });
});

// ---- το main της οθόνης και «Το αρχείο άλλαξε» με κελιά σε άλλο φύλλο
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmlists-'));
const dirOf = (name: string) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); return d; };
const put = (dir: string, name: string, buf: Buffer) => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };
async function changed(buf: Buffer, f: (wb: ExcelJS.Workbook) => void): Promise<Buffer> { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf as unknown as ArrayBuffer); f(wb); return Buffer.from(await wb.xlsx.writeBuffer()); }

describe('Λίστες ονομάτων: το main της οθόνης', () => {
  it('ένα άλλο φύλλο του αρχείου: τα κείμενα και οι τύποι του όπως είναι, χωρίς προτάσεις και χωρίς αποθηκευμένο χάρτη', async () => {
    const buf = await form(); const f = put(dirOf('side'), 'listes.xlsx', buf); const s = base();
    const { model } = await sideModelOf(f, s, 'sven', 'ΘΑΛΑΜΟΣ 2');
    expect(model).toMatchObject({ ok: true, side: true, sheet: 'ΘΑΛΑΜΟΣ 2', sheets: ['ΛΙΣΤΑ', 'ΘΑΛΑΜΟΣ 2', 'ΔΥΟ'], hash: tplHash(buf), props: [], saved: null, fx: [] });
    expect(model.texts).toEqual({ A1: 'ΘΑΛΑΜΟΣ 2', A2: 'Α/Α', B2: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ' });
    expect((await sideModelOf(f, s, 'sven', 'ΛΙΣΤΑ')).model.fx.sort()).toEqual(['C7', 'D7', 'J5', 'J6']);
    await expect(sideModelOf(f, s, 'sven', 'ΧΧ')).rejects.toThrow('Το αρχείο δεν έχει φύλλο «ΧΧ»');
  });
  it('το πρόχειρο κρατά τις λίστες που παίρνουν νέες γραμμές και η δοκιμή τις βάζει, όπως η εξαγωγή', async () => {
    const buf = await form(); const s = base(); const ps = strengthOn(s, D).slice(0, 5);
    const st1: AppState = { ...s, statuses: [...s.statuses, ...ps.map(p => st(p.id, 'NOS'))] };
    const slots = table('st:NOS', [4, 5, 6], { C: 'last' });
    const req = { sheet: 'ΛΙΣΤΑ', phase: 'sven' as const, slots, skip: [], grow: ['st:NOS', 'room:7', 'άλλο'], date: D };
    expect(draftMap(req, 'h', { id: 'x', name: 'x', done: true }).grow).toEqual(['st:NOS', 'room:7']);
    const out = await mapTry(buf, st1, req); expect(out.written).toBe(5); expect(out.warnings.join(' ')).toMatch(/πήρε 2 νέες γραμμές/);
    const { got } = await read(out.data); const want = stateHits(st1, D, 'st:NOS').map(x => up(x.p.last));
    expect([4, 5, 6, 7, 8].map(r => got.get('ΛΙΣΤΑ|C' + r)?.v)).toEqual(want);
    // χωρίς την επιλογή: η δοκιμή λέει πόσοι δεν χώρεσαν
    expect((await mapTry(buf, st1, { ...req, grow: [] })).warnings.join(' ')).toMatch(/έχει 5 άτομα και 3 κελιά στο πρότυπο: 2 δεν γράφτηκαν/);
  });
});

describe('Λίστες ονομάτων: «Το αρχείο άλλαξε» με κελιά σε άλλο φύλλο', () => {
  async function ready(name: string) {
    const buf = await form(); const dir = dirOf(name); const keep = path.join(dir, 'keep');
    const m = map(buf, [...table('st:NOS', [4, 5, 6], { C: 'last' }), ...table('room:2', [3, 4, 5, 6], { B: 'name' }, 'ΘΑΛΑΜΟΣ 2')], { name: 'listes', grow: ['st:NOS'] });
    const s0 = base(); const s: AppState = { ...s0, settings: { ...s0.settings, cellMaps: [m] } }; const saved = cellMapsOf(s.settings)[0];
    await keepCopy(keep, m.hash, buf);
    return { buf, dir, keep, s, saved };
  }
  it('το ίδιο έντυπο αποθηκευμένο ξανά (άλλα ονόματα στα κελιά του χάρτη, και στο άλλο φύλλο): ο χάρτης ισχύει όπως είναι, με τα κελιά του άλλου φύλλου', async () => {
    const { buf, keep, s, saved } = await ready('same');
    const now = await changed(buf, wb => { wb.getWorksheet('ΛΙΣΤΑ')!.getCell('C4').value = 'ΠΑΛΙΟ ΟΝΟΜΑ'; wb.getWorksheet('ΘΑΛΑΜΟΣ 2')!.getCell('B3').value = 'ΠΑΛΙΟ ΟΝΟΜΑ'; });
    expect(tplHash(now)).not.toBe(tplHash(buf));
    expect(await mapSource(keep, 'listes', now, s, 'services', 'sven')).toEqual({ map: { ...saved, hash: tplHash(now) } });
  });
  it('το άλλο φύλλο άλλαξε (νέα ετικέτα): η εξαγωγή βγάζει το αντίγραφο και το λέει· στην οθόνη τα κελιά του άλλου φύλλου δεν μεταφέρονται, τα υπόλοιπα μένουν', async () => {
    const { buf, dir, keep, s } = await ready('label');
    const now = await changed(buf, wb => { wb.getWorksheet('ΘΑΛΑΜΟΣ 2')!.getCell('B2').value = 'ΟΝΟΜΑ ΚΑΙ ΕΠΩΝΥΜΟ'; });
    const src = await mapSource(keep, 'listes', now, s, 'services', 'sven'); expect(src.copy?.equals(buf)).toBe(true); expect(src.map).toBeUndefined(); expect(src.warn).toMatch(/^Το αρχείο «listes» άλλαξε\./);
    const { model } = await mapModelOf(put(dir, 'listes.xlsx', now), s, 'sven', undefined, undefined, keep);
    expect(model.saved).toMatchObject({ done: false, sheet: 'ΛΙΣΤΑ', grow: ['st:NOS'] }); expect(model.saved!.slots.map(x => (x.sheet || '') + '!' + x.ref)).toEqual(['!C4', '!C5', '!C6']);
    expect(model.moved).toMatchObject({ same: 3, moved: [] }); expect(model.moved!.lost.map(x => x.ref)).toEqual(['B3 («ΘΑΛΑΜΟΣ 2»)', 'B4 («ΘΑΛΑΜΟΣ 2»)', 'B5 («ΘΑΛΑΜΟΣ 2»)', 'B6 («ΘΑΛΑΜΟΣ 2»)']);
    expect(model.moved!.lost[0].what).toBe('Θάλαμος 2 · 1ος · Ονοματεπώνυμο');
  });
  it('το άλλο φύλλο δεν υπάρχει πια με αυτό το όνομα: τα κελιά του δεν μεταφέρονται', async () => {
    const { buf, dir, keep, s } = await ready('gone');
    const now = await changed(buf, wb => { wb.getWorksheet('ΘΑΛΑΜΟΣ 2')!.name = 'ΘΑΛ 2'; });
    expect((await mapSource(keep, 'listes', now, s, 'services', 'sven')).copy?.equals(buf)).toBe(true);
    const { model } = await mapModelOf(put(dir, 'listes.xlsx', now), s, 'sven', undefined, undefined, keep);
    expect(model.saved!.slots.some(x => x.sheet)).toBe(false); expect(model.moved!.lost).toHaveLength(4);
  });
  it('λίστα που έφυγε ολόκληρη με το άλλο φύλλο δεν μένει στις «νέες γραμμές»', async () => {
    const { buf, dir, keep, s } = await ready('grow'); const m0 = cellMapsOf(s.settings)[0];
    const s2: AppState = { ...s, settings: { ...s.settings, cellMaps: [{ ...m0, grow: ['st:NOS', 'room:2'] }] } };
    const now = await changed(buf, wb => { wb.getWorksheet('ΘΑΛΑΜΟΣ 2')!.getCell('C1').value = 'ΝΕΟ ΚΕΙΜΕΝΟ'; });
    const { model } = await mapModelOf(put(dir, 'listes.xlsx', now), s2, 'sven', undefined, undefined, keep);
    expect(model.saved!.grow).toEqual(['st:NOS']);
  });
});
