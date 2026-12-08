// biome-ignore-all format: dense test code, kept line for line as in main
// Χάρτης προτύπου, βήμα 4α (Michael 4/12): «Το αρχείο άλλαξε». Η μονάδα αλλάζει το έντυπό της στο Excel· η εφαρμογή συγκρίνει το αντίγραφο που κράτησε με το νέο
// αρχείο και βρίσκει ξανά τα κελιά του χάρτη (src/core/excel-in/cellMapMove.ts). Ό,τι δεν βρίσκεται με βεβαιότητα δεν μεταφέρεται.
// Ώσπου ο χρήστης να αποθηκεύσει τον χάρτη του νέου αρχείου, η εξαγωγή γεμίζει το αντίγραφο (src/main/cellMapCarry.ts mapSource, shared/forms/cellMapKeep.ts).
// Κανένα πραγματικό όνομα· τα έντυπα και οι καταστάσεις φτιάχνονται από σπόρο.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { hk6, type HkTpl } from './tpl-hk-layouts';
import { svForm } from './tpl-moved-forms';
import { genHkState } from './hk-gen';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { draftMap, hkModelOf, mapModelOf } from '../src/main/cellMapModel';
import { mapSource } from '../src/main/cellMapCarry';
import { keepCopy, keptCopy, keptName } from '../src/main/shared/forms/cellMapKeep';
import { copyTemplates, restoreExtras, TPL_FOLDER } from '../src/main/shared/images';
import { fillFroura, fillHkai } from '../src/main/exports';
import { tplHash } from '../src/main/shared/forms/cellFill';
import { Workbook, insertCols } from '../src/main/shared/excel/xlsx';
import { askHeads, crossCells, crossSlots, type HkSheet } from '../src/core/excel-in/cellMapHk';
import { cellMapsOf, type CellMap, type MapHead, type MapSlot, type RowOp } from '../src/core/excel-in/cellMap';
import { rcRef, refRC, type MapModel } from '../src/core/excel-in/cellMapEdit';
import { moveMap, movePlan, priorMaps, sameForm, type MoveSheet } from '../src/core/excel-in/cellMapMove';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { fullName } from '../src/core/model/person';
import type { AppState } from '../src/core/model/state';

const D = '2026-10-27'; let seq = 0; const ctx: Ctx = { today: D, newId: () => 'u' + ++seq };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmmove-'));
const dirOf = (name: string) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); return d; };
const put = (dir: string, name: string, buf: Buffer) => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };

// ---- φύλλα από πίνακα κειμένων: '' = άδειο κελί, '=…' = τύπος
function sheet(rows: string[][], kids: string[] = []): MoveSheet {
  const texts: Record<string, string> = {}; const fx: string[] = [];
  rows.forEach((row, r) => row.forEach((t, c) => { if (!t) return; const ref = rcRef(r + 1, c + 1); if (t.startsWith('=')) fx.push(ref); else texts[ref] = t; }));
  return { texts, fx, kids };
}
// έντυπο υπηρεσιών: 1 τίτλος, 3 επικεφαλίδες, 4–6 ΘΑΛΑΜΟΦΥΛΑΚΕΣ, 7–8 ΟΠΛΟΦΥΛΑΚΕΣ, 9–10 ΝΟΣΟΚΟΜΕΙΟ, 12 υπογραφή, 13 τύπος
const SV: string[][] = [
  ['ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/2026'], [],
  ['ΥΠΗΡΕΣΙΑ', 'ΝΟ', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'],
  ['ΘΑΛΑΜΟΦΥΛΑΚΕΣ', '1ο'], ['', '2ο'], ['', '3ο'],
  ['ΟΠΛΟΦΥΛΑΚΕΣ', '1ο'], ['', '2ο'],
  ['ΝΟΣΟΚΟΜΕΙΟ', '1ο'], ['', '2ο'], [],
  ['', '', 'Ο ΔΙΟΙΚΗΤΗΣ'], ['', '', '', '=COUNTA(D4:D10)']
];
const seat = (r: number, k: string): MapSlot[] => [{ ref: 'C' + r, t: 'seat', k, part: 'rank' }, { ref: 'D' + r, t: 'seat', k, part: 'name' }];
const SV_SLOTS: MapSlot[] = [{ ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {date}' }, ...seat(4, 'Θ1'), ...seat(5, 'Θ2'), ...seat(6, 'Θ3'), ...seat(7, 'Ο1'), ...seat(8, 'Ο2'),
  { ref: 'D9', t: 'list', state: 'st:NOS', i: 0, part: 'name' }, { ref: 'D10', t: 'list', state: 'st:NOS', i: 1, part: 'name' }];
const svMap = (o: Partial<CellMap> = {}): CellMap => ({ id: 'm1', kind: 'services', phase: 'spen', name: 'ky', sheet: 'ΚΥ', hash: 'h1', done: true, slots: SV_SLOTS, ...o });
const edit = (rows: string[][], f: (x: string[][]) => void): string[][] => { const x = rows.map(r => [...r]); f(x); return x; };
const carry = (now: string[][], m = svMap(), old = SV) => { const a = sheet(old), b = sheet(now); const plan = movePlan(a, b, m); return { plan, ...moveMap(m, plan, a, b, 'h2') }; };
const refs = (slots: MapSlot[]) => slots.map(x => x.ref).sort();
const down = (slots: MapSlot[], from: number, n: number) => slots.map(x => { const a = refRC(x.ref); return a.r >= from ? rcRef(a.r + n, a.c) : x.ref; }).sort();

describe('«Το αρχείο άλλαξε»: το ίδιο έντυπο', () => {
  it('ίδια κείμενα, τύποι και ενώσεις = το ίδιο έντυπο, ό,τι κι αν έχουν τα κελιά του χάρτη (τα χθεσινά ονόματα)', () => {
    const m = svMap(); const old = sheet(SV, ['A5', 'A6']);
    const names = edit(SV, x => { x[0][0] = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 02/01/2026'; x[3][2] = 'ΣΤΡ'; x[3][3] = 'ΔΟΚΙΜΟΣ ΕΝΑΣ'; x[8][3] = 'ΔΟΚΙΜΟΣ ΔΥΟ'; });
    expect(sameForm(old, sheet(names, ['A5', 'A6']), m)).toBe(true);
    expect(sameForm(old, sheet(edit(SV, x => { x[1][3] = '15'; }), ['A5', 'A6']), m)).toBe(true);   // αριθμός έξω από τον χάρτη δεν είναι κείμενο του εντύπου
  });
  it('άλλο κείμενο, νέο κείμενο, τύπος ή ένωση που άλλαξε = άλλο έντυπο', () => {
    const m = svMap(); const old = sheet(SV, ['A5', 'A6']); const diff = (f: (x: string[][]) => void, kids = ['A5', 'A6']) => sameForm(old, sheet(edit(SV, f), kids), m);
    expect(diff(x => { x[6][0] = 'ΟΠΛΟΦΥΛΑΚΑΣ'; })).toBe(false);
    expect(diff(x => { x[10] = ['ΜΑΓΕΙΡΕΙΑ']; })).toBe(false);
    expect(diff(x => { x[12][3] = ''; })).toBe(false);
    expect(diff(x => { x[12][2] = '=COUNTA(C4:C10)'; })).toBe(false);
    expect(diff(() => undefined, ['A5'])).toBe(false);
    expect(diff(x => { x.unshift([]); })).toBe(false);   // ο πίνακας μία γραμμή πιο κάτω
  });
  it('κείμενο σε κελί του χάρτη πριν από αλλαγή γραμμών: μετρά η γραμμή του αρχείου, όχι του εντύπου που βγαίνει', () => {
    // ο χάρτης σβήνει τις γραμμές 7–8· το κελί D7 του χάρτη είναι το D9 του αρχείου
    const m = svMap({ ops: [{ t: 'del', r: 7, n: 2 }], slots: [{ ref: 'D7', t: 'list', state: 'st:NOS', i: 0, part: 'name' }] });
    expect(sameForm(sheet(SV), sheet(edit(SV, x => { x[8][3] = 'ΔΟΚΙΜΟΣ ΕΝΑΣ'; })), m)).toBe(true);
    expect(sameForm(sheet(SV), sheet(edit(SV, x => { x[6][3] = 'ΔΟΚΙΜΟΣ ΕΝΑΣ'; })), m)).toBe(false);
  });
});

describe('«Το αρχείο άλλαξε»: τα κελιά βρίσκονται ξανά (υπηρεσίες)', () => {
  it('ο πίνακας πήγε 2 γραμμές κάτω: όλα τα κελιά βρίσκονται, 2 γραμμές πιο κάτω', () => {
    const r = carry(edit(SV, x => { x.unshift(['4η ΙΛΗ'], []); }));
    expect(r.lost).toEqual([]); expect(r.same).toBe(0); expect(refs(r.map.slots)).toEqual(down(SV_SLOTS, 1, 2)); expect(r.moved.sort()).toEqual(down(SV_SLOTS, 1, 2));
    expect(r.map).toMatchObject({ hash: 'h2', done: false, kind: 'services', phase: 'spen', sheet: 'ΚΥ' }); expect(r.plan.rows).toEqual([1]); expect(r.plan.cols).toEqual([]);
    expect(r.map.slots.find(x => x.ref === 'D6')).toEqual({ ref: 'D6', t: 'seat', k: 'Θ1', part: 'name' });
  });
  it('νέα γραμμή μέσα σε υπηρεσία: οι γραμμές της μένουν, οι από κάτω κατεβαίνουν, η νέα γραμμή δεν παίρνει κελί', () => {
    const r = carry(edit(SV, x => { x.splice(6, 0, ['', '4ο']); }));
    expect(r.lost).toEqual([]); expect(refs(r.map.slots)).toEqual(down(SV_SLOTS, 7, 1)); expect(r.same).toBe(7); expect(r.moved).toHaveLength(6);
    expect(r.map.slots.some(x => x.ref === 'D7' || x.ref === 'C7')).toBe(false); expect(r.plan.rows).toEqual([7]);
  });
  it('υπηρεσία που έφυγε από το έντυπο: τα κελιά της δεν βρίσκονται, των άλλων ναι', () => {
    const r = carry(edit(SV, x => { x.splice(6, 2); }));
    expect(r.lost.map(x => x.ref).sort()).toEqual(['C7', 'C8', 'D7', 'D8']); expect(r.lost.every(x => x.slot.t === 'seat')).toBe(true);
    expect(r.map.slots.filter(x => x.t === 'list').map(x => x.ref)).toEqual(['D7', 'D8']); expect(r.same).toBe(7); expect(r.moved.sort()).toEqual(['D7', 'D8']);
  });
  it('νέα στήλη πριν από τα ονόματα: τα ονόματα πηγαίνουν μία στήλη δεξιά', () => {
    const r = carry(SV.map(row => (row.length > 2 ? [row[0], row[1], row[2] || '', '', ...row.slice(3)] : row)).map((row, i) => (i === 2 ? ['ΥΠΗΡΕΣΙΑ', 'ΝΟ', 'ΒΑΘΜΟΣ', 'ΤΗΛ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'] : row)));
    expect(r.lost).toEqual([]); expect(r.map.slots.filter(x => x.t === 'seat' && x.part === 'name').map(x => x.ref)).toEqual(['E4', 'E5', 'E6', 'E7', 'E8']);
    expect(r.map.slots.filter(x => x.t === 'seat' && x.part === 'rank').map(x => x.ref)).toEqual(['C4', 'C5', 'C6', 'C7', 'C8']); expect(r.plan.cols).toEqual([4]);
  });
  it('λέξη υπηρεσίας που άλλαξε: η εφαρμογή δεν μαντεύει, τα κελιά της υπηρεσίας δεν μεταφέρονται', () => {
    const r = carry(edit(SV, x => { x[6][0] = 'ΦΥΛΑΚΕΣ ΠΥΛΗΣ'; }));
    expect(r.lost.map(x => x.ref).sort()).toEqual(['C7', 'C8', 'D7', 'D8']); expect(r.same).toBe(9); expect(r.moved).toEqual([]); expect(r.plan.rows).toEqual([7, 8]);
  });
  it('γραμμή χωρίς δικό της κείμενο δεν πηδά σε άλλη υπηρεσία: έφυγε η 3η γραμμή και μπήκε νέα υπηρεσία με 3 γραμμές', () => {
    // παλιό: ΘΑΛ (1ο 2ο 3ο), ΟΠΛ (1ο 2ο)· νέο: ΘΑΛ (1ο 2ο), ΟΠΛ (1ο 2ο), ΜΑΓΕΙΡΕΙΑ (1ο 2ο 3ο)
    const now = edit(SV, x => { x.splice(5, 1); x.splice(7, 0, ['ΜΑΓΕΙΡΕΙΑ', '1ο'], ['', '2ο'], ['', '3ο']); });
    const r = carry(now);
    expect(r.lost.map(x => x.ref).sort()).toEqual(['C6', 'D6']);   // η 3η θέση των θαλαμοφυλάκων: δεν πήγε στο «3ο» των μαγειρείων
    expect(r.map.slots.filter(x => x.t === 'seat' && x.k.startsWith('Ο')).map(x => x.ref)).toEqual(['C6', 'D6', 'C7', 'D7']);
    expect(r.map.slots.filter(x => x.t === 'list').map(x => x.ref)).toEqual(['D11', 'D12']);
  });
  it('κείμενο δίπλα σε γραμμή ονομάτων (έξω από τα κελιά του χάρτη): η γραμμή δεν είναι πια βέβαιη', () => {
    const r = carry(edit(SV, x => { x[4][4] = 'ΑΝΤΙΚΑΤΑΣΤΑΣΗ'; }));
    expect(r.lost.map(x => x.ref).sort()).toEqual(['C5', 'C6', 'D5', 'D6']); expect(r.plan.rows).toEqual([5, 6]); expect(r.plan.cols).toEqual([5]);
  });
  it('κελί που έγινε τύπος ή μπήκε μέσα σε ένωση δεν μεταφέρεται', () => {
    const a = sheet(SV), m = svMap(); const b = sheet(edit(SV, x => { x[3][3] = '=A1'; }), ['D5']); const plan = movePlan(a, b, m); const r = moveMap(m, plan, a, b, 'h2');
    expect(r.lost.map(x => x.ref).sort()).toEqual(['D4', 'D5']);
  });
  it('κελί άλλου φύλλου μένει όπως είναι', () => {
    const other: MapSlot = { ref: 'B2', sheet: 'ΑΛΛΟ', t: 'text', text: '{date}' }; const r = carry(edit(SV, x => { x.unshift([]); }), svMap({ slots: [...SV_SLOTS, other] }));
    expect(r.map.slots).toContainEqual(other); expect(r.lost).toEqual([]);
  });
});

describe('«Το αρχείο άλλαξε»: οι αλλαγές γραμμών του χάρτη', () => {
  // ο χάρτης σβήνει τους ΟΠΛΟΦΥΛΑΚΕΣ (7–8) και αντιγράφει το ΝΟΣΟΚΟΜΕΙΟ (τώρα 7–8) κάτω από τη γραμμή 8 για δεύτερη λίστα (9–10)
  const ops: RowOp[] = [{ t: 'del', r: 7, n: 2 }, { t: 'copy', r: 7, n: 2, to: 8 }];
  const slots: MapSlot[] = [...seat(4, 'Θ1'), { ref: 'D7', t: 'list', state: 'st:NOS', i: 0, part: 'name' }, { ref: 'D8', t: 'list', state: 'st:NOS', i: 1, part: 'name' }, { ref: 'D9', t: 'list', state: 'st:APS', i: 0, part: 'name' }, { ref: 'D10', t: 'list', state: 'st:APS', i: 1, part: 'name' }];
  it('ο πίνακας πήγε 2 γραμμές κάτω: οι αλλαγές γράφονται για τις νέες γραμμές και τα κελιά ακολουθούν, και όσα είναι σε αντίγραφο', () => {
    const r = carry(edit(SV, x => { x.unshift([], []); }), svMap({ ops, slots }));
    expect(r.plan.ops).toEqual([{ t: 'del', r: 9, n: 2 }, { t: 'copy', r: 9, n: 2, to: 10 }]); expect(r.plan.opsLost).toBe(0); expect(r.map.ops).toEqual(r.plan.ops);
    expect(r.lost).toEqual([]); expect(refs(r.map.slots)).toEqual(down(slots, 1, 2));
  });
  it('οι γραμμές που έσβηνε ο χάρτης δεν υπάρχουν πια: η αλλαγή και όσες την ακολουθούν φεύγουν· τα κελιά σε γραμμές του αρχείου βρίσκονται', () => {
    const r = carry(edit(SV, x => { x.splice(6, 2); }), svMap({ ops, slots }));
    expect(r.plan.ops).toEqual([]); expect(r.plan.opsLost).toBe(2); expect(r.map.ops).toBeUndefined();
    expect(r.lost.map(x => x.ref)).toEqual(['D9', 'D10']); expect(r.same).toBe(4); expect(r.moved).toEqual([]);   // το ΝΟΣΟΚΟΜΕΙΟ είναι ήδη στις γραμμές 7–8
  });
  it('keep 0: καμία αλλαγή δεν ξαναγράφεται (το νέο αρχείο δεν τις δέχεται) και τα κελιά μετρούν τις γραμμές του αρχείου', () => {
    const a = sheet(SV), m = svMap({ ops, slots }); const plan = movePlan(a, a, m, 0); const r = moveMap(m, plan, a, a, 'h2');
    expect(plan.ops).toEqual([]); expect(plan.opsLost).toBe(2); expect(r.map.slots.filter(x => x.t === 'list').map(x => x.ref)).toEqual(['D9', 'D10']); expect(r.lost.map(x => x.ref)).toEqual(['D9', 'D10']);
  });
  it('αντίγραφο ακριβώς κάτω από τις γραμμές του (περισσότερες γραμμές σε μια λίστα): μένει κάτω από τις ίδιες γραμμές', () => {
    const r = carry(edit(SV, x => { x.splice(3, 0, ['ΕΠΙΛΟΧΙΑΣ', '1ο']); }), svMap({ ops: [{ t: 'copy', r: 10, n: 1, to: 10 }], slots: [{ ref: 'D11', t: 'list', state: 'st:NOS', i: 2, part: 'name' }] }));
    expect(r.plan.ops).toEqual([{ t: 'copy', r: 11, n: 1, to: 11 }]); expect(r.map.slots.map(x => x.ref)).toEqual(['D12']);
  });
});

describe('«Το αρχείο άλλαξε»: η ΗΚΑΙ με επικεφαλίδες', () => {
  const HK: string[][] = [
    ['ΗΜΕΡΗΣΙΑ ΚΑΤΑΣΤΑΣΗ ΤΗΣ 01/01/2026'], [],
    ['ΒΑΘΜΟΙ', 'ΔΥΝΑΜΗ', 'ΑΔΕΙΑ', 'ΝΟΣΟΚΟΜΕΙΟ', 'ΣΥΝΟΛΟ'],
    ['Λοχίες', '', '', '', '=SUM(C4:D4)'], ['Δεκανείς', '', '', '', '=SUM(C5:D5)'], ['Στρατιώτες', '', '', '', '=SUM(C6:D6)'],
    ['ΓΕΝΙΚΟ ΣΥΝΟΛΟ', '=SUM(B4:B6)', '=SUM(C4:C6)', '=SUM(D4:D6)', '=SUM(E4:E6)']
  ];
  const heads: MapHead[] = [{ ref: 'A4', t: 'who', row: { keys: ['Λοχίες'] } }, { ref: 'A5', t: 'who', row: { keys: ['Δεκανείς'] } }, { ref: 'A6', t: 'who', row: { keys: ['Στρατιώτες'] } },
    { ref: 'B3', t: 'col', col: { t: 'force' } }, { ref: 'C3', t: 'col', col: { t: 'state', keys: ['ka'] } }, { ref: 'D3', t: 'col', col: { t: 'state', keys: ['nos'] } }];
  const title: MapSlot = { ref: 'A1', t: 'text', text: 'ΗΜΕΡΗΣΙΑ ΚΑΤΑΣΤΑΣΗ ΤΗΣ {date}' };
  const hkMap = (o: Partial<CellMap> = {}): CellMap => ({ id: 'k1', kind: 'hkai', name: 'hkai', sheet: 'Φ', hash: 'h1', done: true, slots: [...crossSlots(crossCells(heads, sheet(HK))), title], heads, ...o });
  const hkCarry = (now: string[][], m = hkMap(), old = HK) => { const a = sheet(old), b = sheet(now); const plan = movePlan(a, b, m); return { plan, b, ...moveMap(m, plan, a, b, 'h2') }; };
  it('ο πίνακας πήγε μία γραμμή κάτω και μία στήλη δεξιά: επικεφαλίδες, κελιά και ο τίτλος με τη μέρα ακολουθούν', () => {
    const r = hkCarry([[], ...HK.map(row => ['', ...row])]);
    expect(r.heads).toEqual([]); expect(r.lost).toEqual([]); expect(r.same).toBe(0); expect(r.moved).toHaveLength(10);
    expect(r.map.heads!.map(h => h.ref)).toEqual(['B5', 'B6', 'B7', 'C4', 'D4', 'E4']);
    expect(r.map.slots.filter(x => x.t === 'count').map(x => x.ref)).toEqual(['C5', 'D5', 'E5', 'C6', 'D6', 'E6', 'C7', 'D7', 'E7']); expect(r.map.slots.find(x => x.t === 'text')).toEqual({ ...title, ref: 'B2' });
    expect(r.map.slots.find(x => x.ref === 'D6')).toEqual({ ref: 'D6', t: 'count', row: { keys: ['Δεκανείς'] }, col: { t: 'state', keys: ['ka'] } });
  });
  it('επικεφαλίδα που άλλαξε κείμενο δεν μεταφέρεται: τα κελιά της δεν βρίσκονται και η οθόνη τη ρωτά ξανά', () => {
    const r = hkCarry(edit(HK, x => { x[4][0] = 'Δεκανείς ΕΠΟΠ'; }));
    expect(r.heads).toEqual(['Δεκανείς']); expect(r.lost.map(x => x.ref)).toEqual(['B5', 'C5', 'D5']); expect(r.same).toBe(7);
    expect(r.map.heads!.some(h => h.ref === 'A5')).toBe(false); expect(askHeads(r.map.heads!, r.b as HkSheet).map(a => a.ref)).toEqual(['A5']);
  });
  it('νέα στήλη ανάμεσα στις καταστάσεις: τα κελιά ακολουθούν τις στήλες τους και η νέα ετικέτα θέλει απάντηση', () => {
    const r = hkCarry(HK.map((row, i) => (row.length > 1 ? [...row.slice(0, 3), i === 2 ? 'ΑΣΚΗΣΗ' : '', ...row.slice(3)] : row)));
    expect(r.lost).toEqual([]); expect(r.map.heads!.map(h => h.ref)).toEqual(['A4', 'A5', 'A6', 'B3', 'C3', 'E3']); expect(r.plan.cols).toEqual([4]);
    expect(askHeads(r.map.heads!, r.b as HkSheet)).toEqual([{ ref: 'D3', t: 'col', cells: ['D4', 'D5', 'D6'] }]);
  });
  it('γραμμή που έφυγε: τα κελιά της δεν βρίσκονται, οι άλλες γραμμές ανεβαίνουν', () => {
    const r = hkCarry(edit(HK, x => { x.splice(4, 1); }));
    expect(r.heads).toEqual(['Δεκανείς']); expect(r.lost.map(x => x.ref)).toEqual(['B5', 'C5', 'D5']); expect(r.moved).toEqual(['B5', 'C5', 'D5']);
    expect(r.map.slots.find(x => x.ref === 'B5')).toMatchObject({ row: { keys: ['Στρατιώτες'] } });
  });
  it('κελιά «ένα ένα», κελί που ο χρήστης έβγαλε και «γράφει 0» μένουν όπως τα είπε', () => {
    const m0 = hkMap(); const m = hkMap({ slots: [...m0.slots.filter(x => x.ref !== 'D6').map(x => (x.t === 'count' ? { ...x, zero: true } : x)), { ref: 'B9', t: 'count', row: { keys: ['Λοχίες', 'Δεκανείς'] }, col: { t: 'state', keys: ['yp'] }, zero: true }] });
    const old = edit(HK, x => { x.push([], ['ΣΕ ΥΠΗΡΕΣΙΑ:']); }); const r = hkCarry([[], ...old], m, old);
    expect(r.lost).toEqual([]); expect(r.map.slots.some(x => x.ref === 'D7')).toBe(false);   // το D6 που έβγαλε, μία γραμμή πιο κάτω
    expect(r.map.slots.find(x => x.ref === 'B10')).toEqual({ ref: 'B10', t: 'count', row: { keys: ['Λοχίες', 'Δεκανείς'] }, col: { t: 'state', keys: ['yp'] }, zero: true });
    expect(r.map.slots.filter(x => x.t === 'count').every(x => x.t === 'count' && x.zero === true)).toBe(true);
  });
});

describe('«Το αρχείο άλλαξε»: ποιος χάρτης είναι ο προηγούμενος', () => {
  it('ο πιο πρόσφατος έτοιμος χάρτης του ίδιου εντύπου (όνομα αρχείου, είδος, φάση) για άλλη μορφή του αρχείου', () => {
    const maps: CellMap[] = [svMap({ id: 'a', hash: 'h1' }), svMap({ id: 'b', hash: 'h2' }), svMap({ id: 'c', hash: 'h3', done: false }), svMap({ id: 'd', hash: 'h4', name: 'allo' }), svMap({ id: 'e', hash: 'h5', phase: 'sven' }),
      { id: 'f', kind: 'hkai', name: 'ky', sheet: 'Φ', hash: 'h6', done: true, slots: [] }];
    const ids = (hash: string, name = 'ky') => priorMaps({ cellMaps: maps }, 'services', name, hash, 'spen').map(m => m.id);
    expect(ids('h9')).toEqual(['b', 'a']); expect(ids('h2')).toEqual(['a']); expect(ids('h9', 'KY')).toEqual(['b', 'a']); expect(ids('h9', 'trito')).toEqual([]);
    expect(priorMaps({ cellMaps: maps }, 'hkai', 'ky', 'h9').map(m => m.id)).toEqual(['f']);
  });
  it('η αποθήκευση του νέου χάρτη βγάζει τους προηγούμενους στην ίδια εντολή· ο δικός του μένει', () => {
    let s = fakeState(20); s = apply(s, { t: 'setCellMap', map: svMap({ id: 'a' }), text: 'x' }, ctx).state; s = apply(s, { t: 'setCellMap', map: svMap({ id: 'z', name: 'allo', hash: 'h7' }), text: 'x' }, ctx).state;
    const next = apply(s, { t: 'setCellMap', map: svMap({ id: 'b', hash: 'h2' }), drop: ['a', 'b', 'δεν υπάρχει'], text: 'x' }, ctx).state;
    expect(cellMapsOf(next.settings).map(m => m.id)).toEqual(['z', 'b']);
  });
});

// ---- με αρχεία: το αντίγραφο που κρατά η εφαρμογή, η εξαγωγή και το μοντέλο της οθόνης
const hkState = (seed: number) => genHkState(seed, { nofixed: true, plainRanks: true });
const sheetOf = (m: MapModel): HkSheet => ({ texts: m.texts, fx: m.fx, kids: m.kids });
const text = (v: ExcelJS.CellValue): string => (v == null ? '' : typeof v === 'object' && 'formula' in v ? '=' + v.formula : String(v));
async function cells(buf: Buffer): Promise<Map<string, string>> {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); const out = new Map<string, string>();
  for (const ws of wb.worksheets) ws.eachRow((row, r) => row.eachCell((c, cc) => { if (c.isMerged && c.master !== c) return; const v = text(c.value); if (v) out.set(ws.name + '|' + rcRef(r, cc), v); }));
  return out;
}
function hkWant(s: AppState, x: { rows: string[]; col: string }): number {
  if (x.col === 'EMPTY') return 0;
  const hk = hkaiCounts(s, D); let n = 0;
  for (const r of x.rows) {
    const y = hk.rank[r]; if (!y) continue;
    if (x.col === 'placed') n += y.n - y.attached; else if (x.col === 'attached') n += y.attached; else if (x.col === 'n') n += y.n; else for (const k of x.col.split('+')) n += y.c[k] || 0;
  }
  return n;
}
// το αρχείο της μονάδας αλλαγμένο με τη μηχανή Excel της εφαρμογής (όπως θα το άλλαζε κάποιος στο Excel)
async function changed(buf: Buffer, sheet: string, f: (ws: Awaited<ReturnType<Workbook['sheet']>>, wb: Workbook) => void): Promise<Buffer> { const wb = await Workbook.open(buf); f(await wb.sheet(sheet), wb); return wb.save(); }
let n = 0;
// η ΗΚΑΙ μιας άλλης μονάδας (HK6) με έτοιμο χάρτη, όπως μένει μετά το «Αποθήκευση και χρήση»
async function hkReady(seed: number) {
  const t = await hk6(seed); const s = hkState(seed); const dir = dirOf('hk' + ++n); const keep = path.join(dir, TPL_FOLDER); const f = put(dir, 'hkai.xlsx', t.buf);
  const { model } = await hkModelOf(f, s, undefined, keep); const sh = sheetOf(model);
  const heads: MapHead[] = [...(model.heads || []), ...askHeads(model.heads || [], sh).map((a): MapHead => ({ ref: a.ref, t: 'skip' }))];
  const map = draftMap({ kind: 'hkai', sheet: model.sheet, phase: model.phase, slots: crossSlots(crossCells(heads, sh)), skip: [], heads, done: true }, model.hash, { id: 'm1', name: model.name, done: true });
  await keepCopy(keep, model.hash, t.buf);   // όπως το map:save του main
  return { t, s, st: apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state, dir, keep, f, map, model };
}
const truthOk = async (data: Buffer, t: HkTpl, s: AppState, dr = 0, dc = 0) => {
  const got = await cells(data); let seen = 0;
  for (const x of t.truth) { const want = hkWant(s, x); if (want) seen++; expect(got.get(x.sheet + '|' + rcRef(x.r + dr, x.c + dc)) || '', rcRef(x.r, x.c)).toBe(want ? String(want) : ''); }
  expect(seen).toBeGreaterThan(3);
};

describe('«Το αρχείο άλλαξε»: το αντίγραφο και η εξαγωγή (ΗΚΑΙ)', () => {
  it('το αντίγραφο γράφεται μία φορά, διαβάζεται μόνο όταν είναι το ίδιο αρχείο, και πηγαίνει στο USB', async () => {
    const dir = dirOf('keep'); const keep = path.join(dir, TPL_FOLDER); const a = Buffer.from('ένα'), hash = tplHash(a);
    expect(await keptCopy(keep, hash)).toBeNull(); await keepCopy(keep, hash, a); await keepCopy(keep, hash, Buffer.from('άλλο'));
    expect((await keptCopy(keep, hash))?.equals(a)).toBe(true); expect(fs.readdirSync(keep)).toEqual([keptName(hash)]);
    fs.writeFileSync(path.join(keep, keptName('0'.repeat(40))), 'χαλασμένο'); expect(await keptCopy(keep, '0'.repeat(40))).toBeNull();
    const usb = dirOf('usb'); expect(copyTemplates(dir, usb)).toBe(2); expect(fs.existsSync(path.join(usb, TPL_FOLDER, keptName(hash)))).toBe(true);
    const back = dirOf('back'); expect(restoreExtras(usb, back).templates).toBe(2); expect((await keptCopy(path.join(back, TPL_FOLDER), hash))?.equals(a)).toBe(true);
  });
  it('έτοιμος χάρτης χωρίς αντίγραφο (από παλιότερη έκδοση): η πρώτη εξαγωγή το κρατά', async () => {
    const { t, st, keep } = await hkReady(1); fs.rmSync(keep, { recursive: true });
    expect(await mapSource(keep, 'hkai', t.buf, st, 'hkai')).toEqual({}); expect((await keptCopy(keep, tplHash(t.buf)))?.equals(t.buf)).toBe(true);
  });
  it('ο πίνακας πήγε 2 γραμμές κάτω: η εξαγωγή βγάζει το έντυπο όπως ήταν και το λέει· η οθόνη δείχνει τον χάρτη στις νέες θέσεις· μετά την αποθήκευση γεμίζει το νέο αρχείο', async () => {
    const { t, s, st, dir, keep, map } = await hkReady(2);
    const now = await changed(t.buf, t.front, (ws, wb) => ws.insertRows(1, 2, 1, wb)); const hash = tplHash(now); const f = put(dir, 'hkai.xlsx', now);
    // η εξαγωγή: το αντίγραφο με τον χάρτη του, και προειδοποίηση
    const src = await mapSource(keep, 'hkai', now, st, 'hkai'); expect(src.copy?.equals(t.buf)).toBe(true); expect(src.map).toBeUndefined();
    expect(src.warn).toBe('Το αρχείο «hkai» άλλαξε. Η εφαρμογή έβγαλε το έντυπο όπως ήταν πριν από την αλλαγή. Για να δεις τι άλλαξε, πάτα «Χάρτης…» στις Ρυθμίσεις › Αρχεία Excel.');
    await truthOk((await fillHkai(src.copy!, st, D, { front: t.front })).data, t, s);
    // η οθόνη: ο χάρτης μεταφερμένος, τίποτα δεν χάθηκε, όλα τα κελιά σε άλλη θέση
    const m = await hkModelOf(f, st, undefined, keep); const saved = m.model.saved!;
    expect(saved).toMatchObject({ hash, done: false, kind: 'hkai', sheet: t.front }); expect(saved.slots).toHaveLength(map.slots.length);
    expect(saved.slots.map(x => x.ref)).toEqual(map.slots.map(x => { const a = refRC(x.ref); return rcRef(a.r + 2, a.c); }));
    expect(m.model.moved).toMatchObject({ same: 0, lost: [], heads: [], opsLost: 0, rows: [], cols: [] }); expect(m.model.moved!.moved).toHaveLength(map.slots.length); expect(m.model.moved!.was).toEqual(map.slots.map(x => x.ref));
    expect(m.old?.equals(t.buf)).toBe(true); expect(m.oldSheet).toBe(t.front);
    // «Αποθήκευση για αργότερα»: ο νέος χάρτης δεν είναι έτοιμος, η εξαγωγή μένει στο αντίγραφο και η οθόνη ανοίγει με το πρόχειρο
    const draft = draftMap({ kind: 'hkai', sheet: saved.sheet, phase: 'sven', slots: saved.slots.slice(0, 5), skip: [], heads: saved.heads, done: false }, hash, { id: 'm2', name: 'hkai', done: false });
    const st1 = apply(st, { t: 'setCellMap', map: draft, text: 'x' }, ctx).state;
    expect((await mapSource(keep, 'hkai', now, st1, 'hkai')).copy?.equals(t.buf)).toBe(true);
    const again = await hkModelOf(f, st1, undefined, keep); expect(again.model.saved).toEqual(draft); expect(again.model.moved?.moved).toHaveLength(map.slots.length); expect(again.model.moved?.seen).toBe(true); expect(m.model.moved?.seen).toBeUndefined();
    // «Αποθήκευση και χρήση»: ο παλιός χάρτης φεύγει στην ίδια εντολή και το νέο αρχείο γεμίζει στις νέες θέσεις
    const done = draftMap({ kind: 'hkai', sheet: saved.sheet, phase: 'sven', slots: saved.slots, skip: [], heads: saved.heads, done: true }, hash, { id: 'm2', name: 'hkai', done: true });
    const st2 = apply(st1, { t: 'setCellMap', map: done, drop: priorMaps(st1.settings, 'hkai', 'hkai', hash).map(x => x.id), text: 'x' }, ctx).state;
    expect(cellMapsOf(st2.settings).map(x => x.id)).toEqual(['m2']);
    expect(await mapSource(keep, 'hkai', now, st2, 'hkai')).toEqual({}); expect((await keptCopy(keep, hash))?.equals(now)).toBe(true);
    await truthOk((await fillHkai(now, st2, D, { front: t.front })).data, t, s, 2);
    expect((await hkModelOf(f, st2, undefined, keep)).model.moved).toBeUndefined();
  }, 60000);
  it('το ίδιο έντυπο με αριθμούς από την προηγούμενη χρήση: γεμίζει το νέο αρχείο με τον χάρτη που είχε, χωρίς ερώτηση', async () => {
    const { t, s, st, dir, keep, map } = await hkReady(3); const some = t.truth.filter(x => x.col !== 'EMPTY').slice(0, 6);
    const now = await changed(t.buf, t.front, ws => { for (const x of some) ws.setNumber(rcRef(x.r, x.c), 77); }); const hash = tplHash(now); expect(hash).not.toBe(map.hash);
    const src = await mapSource(keep, 'hkai', now, st, 'hkai'); expect(src).toEqual({ map: { ...map, hash } });
    await truthOk((await fillHkai(now, st, D, { front: t.front, cellMap: src.map })).data, t, s);   // και τα 77 έγιναν οι αριθμοί της μέρας (ή άδεια)
    const m = await hkModelOf(put(dir, 'hkai.xlsx', now), st, undefined, keep); expect(m.model.saved).toEqual({ ...map, hash }); expect(m.model.moved).toBeUndefined(); expect(m.old).toBeUndefined();
    // χωρίς τον χάρτη από το main το νέο αρχείο δεν γεμίζει με τον παλιό (άλλο sha1)
    expect(cellMapsOf(st.settings).some(x => x.hash === hash)).toBe(false);
  }, 60000);
  it('επικεφαλίδα που άλλαξε: τα κελιά της δεν βρίσκονται και η οθόνη λέει ποια', async () => {
    const { t, st, dir, keep, map, model } = await hkReady(1); const ref = Object.keys(model.texts).find(k => model.texts[k] === 'Λοχίες')!; const row = refRC(ref).r;
    const now = await changed(t.buf, t.front, ws => ws.set(ref, 'ΛΟΧΙΕΣ ΜΟΝΙΜΟΙ', true));
    const m = await hkModelOf(put(dir, 'hkai.xlsx', now), st, undefined, keep); const mv = m.model.moved!; const mine = map.slots.filter(x => refRC(x.ref).r === row);
    expect(mine.length).toBeGreaterThan(5); expect(mv.heads).toEqual(['Λοχίες']); expect(mv.lost.map(x => x.ref)).toEqual(mine.map(x => x.ref)); expect(mv.same).toBe(map.slots.length - mine.length); expect(mv.moved).toEqual([]);
    expect(mv.lost[0].what).toMatch(/^Λοχίες × /); expect(mv.rows).toEqual([row]);
    expect(m.model.saved!.slots.some(x => refRC(x.ref).r === row)).toBe(false); expect(askHeads(m.model.saved!.heads || [], sheetOf(m.model)).map(a => a.ref)).toContain(ref);
  }, 60000);
  it('νέα στήλη και γραμμή που έφυγε: τα κελιά ακολουθούν, η γραμμή που έφυγε λέγεται', async () => {
    const { t, s, st, dir, keep, map, model } = await hkReady(2); const ref = Object.keys(model.texts).find(k => model.texts[k] === 'Δεκανείς')!; const gone = refRC(ref).r; const c0 = refRC(ref).c;
    const now = await changed(t.buf, t.front, (ws, wb) => { ws.deleteRow(gone, wb); insertCols(ws, c0 + 2, 1, c0 + 2, wb); });
    const m = await hkModelOf(put(dir, 'hkai.xlsx', now), st, undefined, keep); const mv = m.model.moved!;
    expect(mv.heads).toEqual(['Δεκανείς']); expect(mv.lost.map(x => x.ref)).toEqual(map.slots.filter(x => refRC(x.ref).r === gone).map(x => x.ref));
    const want = map.slots.filter(x => refRC(x.ref).r !== gone).map(x => { const a = refRC(x.ref); return rcRef(a.r > gone ? a.r - 1 : a.r, a.c > c0 + 2 ? a.c + 1 : a.c); });
    expect(m.model.saved!.slots.map(x => x.ref)).toEqual(want);
    // ο μεταφερμένος χάρτης γεμίζει το νέο αρχείο με τους σωστούς αριθμούς στις νέες θέσεις
    const done = draftMap({ kind: 'hkai', sheet: t.front, phase: 'sven', slots: m.model.saved!.slots, skip: [], heads: m.model.saved!.heads, done: true }, m.model.hash, { id: 'm2', name: 'hkai', done: true });
    const got = await cells((await fillHkai(now, apply(st, { t: 'setCellMap', map: done, text: 'x' }, ctx).state, D, { front: t.front })).data); let seen = 0;
    for (const x of t.truth.filter(y => y.r !== gone)) { const w = hkWant(s, x); if (w) seen++; expect(got.get(x.sheet + '|' + rcRef(x.r > gone ? x.r - 1 : x.r, x.c > c0 + 2 ? x.c + 1 : x.c)) || '', rcRef(x.r, x.c)).toBe(w ? String(w) : ''); }
    expect(seen).toBeGreaterThan(3);
  }, 60000);
  it('χωρίς αντίγραφο, με άλλο όνομα αρχείου ή χωρίς φάκελο: όπως πριν (τίποτα δεν μεταφέρεται)', async () => {
    const { t, st, dir, keep } = await hkReady(1); const now = await changed(t.buf, t.front, (ws, wb) => ws.insertRows(1, 1, 1, wb));
    expect((await hkModelOf(put(dir, 'hkai.xlsx', now), st)).model).toMatchObject({ saved: null }); expect((await hkModelOf(put(dir, 'hkai.xlsx', now), st)).model.moved).toBeUndefined();
    expect(await mapSource(keep, 'allo', now, st, 'hkai')).toEqual({}); expect((await hkModelOf(put(dir, 'allo.xlsx', now), st, undefined, keep)).model.saved).toBeNull();
    fs.rmSync(keep, { recursive: true }); expect(await mapSource(keep, 'hkai', now, st, 'hkai')).toEqual({}); expect((await hkModelOf(put(dir, 'hkai.xlsx', now), st, undefined, keep)).model.saved).toBeNull();
  }, 60000);
  it('το φύλλο άλλαξε μόνο όνομα: το ίδιο έντυπο, η εξαγωγή και η οθόνη το βρίσκουν χωρίς ερώτηση', async () => {
    const { t, s, st, dir, keep, map } = await hkReady(1);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(t.buf); wb.getWorksheet(t.front)!.name = 'ΝΕΟ ΟΝΟΜΑ'; const now = Buffer.from(await wb.xlsx.writeBuffer()); const hash = tplHash(now);
    const m = await hkModelOf(put(dir, 'hkai.xlsx', now), st, undefined, keep);
    expect(m.model.saved).toEqual({ ...map, hash, sheet: 'ΝΕΟ ΟΝΟΜΑ' }); expect(m.model.moved).toBeUndefined();
    const src = await mapSource(keep, 'hkai', now, st, 'hkai'); expect(src).toEqual({ map: { ...map, hash, sheet: 'ΝΕΟ ΟΝΟΜΑ' } });
    const got = await cells((await fillHkai(now, st, D, { front: 'ΝΕΟ ΟΝΟΜΑ', cellMap: src.map })).data); let seen = 0;
    for (const x of t.truth) { const w = hkWant(s, x); if (w) seen++; expect(got.get('ΝΕΟ ΟΝΟΜΑ|' + rcRef(x.r, x.c)) || '', rcRef(x.r, x.c)).toBe(w ? String(w) : ''); }
    expect(seen).toBeGreaterThan(3);
  }, 60000);
  it('το φύλλο του χάρτη δεν υπάρχει στο νέο αρχείο και κανένα φύλλο δεν είναι το ίδιο έντυπο: η οθόνη το λέει και δεν μεταφέρει τίποτα', async () => {
    const { t, st, dir, keep, map } = await hkReady(1);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(t.buf); wb.getWorksheet(t.front)!.name = 'ΝΕΟ ΟΝΟΜΑ'; wb.addWorksheet('ΑΛΛΟ').getCell('A1').value = 'ΣΗΜΕΙΩΣΕΙΣ';
    const now = await changed(Buffer.from(await wb.xlsx.writeBuffer()), 'ΝΕΟ ΟΝΟΜΑ', (ws, w) => ws.insertRows(1, 2, 1, w));
    const m = await hkModelOf(put(dir, 'hkai.xlsx', now), st, undefined, keep);
    expect(m.model.saved).toBeNull(); expect(m.model.moved).toMatchObject({ gone: t.front, same: 0, moved: [] }); expect(m.model.moved!.lost).toHaveLength(map.slots.length);
    expect((await mapSource(keep, 'hkai', now, st, 'hkai')).copy?.equals(t.buf)).toBe(true);
    // ο χρήστης διαλέγει το φύλλο: ο χάρτης μεταφέρεται εκεί, 2 γραμμές κάτω
    expect((await hkModelOf(put(dir, 'hkai.xlsx', now), st, 'ΝΕΟ ΟΝΟΜΑ', keep)).model).toMatchObject({ saved: null, sheet: 'ΝΕΟ ΟΝΟΜΑ', moved: { gone: t.front } });   // μόνο η αλλαγή φύλλου δεν μεταφέρει
    const pick = await hkModelOf(put(dir, 'hkai.xlsx', now), st, 'ΝΕΟ ΟΝΟΜΑ', keep, true); expect(pick.model.saved).toMatchObject({ sheet: 'ΝΕΟ ΟΝΟΜΑ', done: false });
    expect(pick.model.saved!.slots.map(x => x.ref)).toEqual(map.slots.map(x => { const a = refRC(x.ref); return rcRef(a.r + 2, a.c); })); expect(pick.model.moved!.moved).toHaveLength(map.slots.length); expect(pick.model.moved!.gone).toBeUndefined();
  }, 60000);
});

// ---- υπηρεσίες με αρχεία: έντυπο με ενωμένες λέξεις, μια υπηρεσία που η μονάδα δεν έχει (ΚΑΨΙΜΙ: ο χάρτης σβήνει τις γραμμές της) και λίστα κατάστασης
const D2 = '2026-11-16';
function svState(): AppState { let s = fakeState(60); s = { ...s, settings: { ...s.settings, phase: 'spen' } }; return apply(s, { t: 'autofill', date: D2 }, { today: D2, newId: () => 'v' + ++seq }).state; }
describe('«Το αρχείο άλλαξε»: το αντίγραφο και η εξαγωγή (υπηρεσίες, με αλλαγές γραμμών)', () => {
  const ops: RowOp[] = [{ t: 'del', r: 7, n: 2 }];
  // ο χάρτης: τίτλος με τη μέρα, 3 θέσεις της πρώτης υπηρεσίας (βαθμός και όνομα), και η λίστα ΝΟΣΟΚΟΜΕΙΟ που μετά το «Σβήσε» είναι στις γραμμές 7–8
  async function svReady() {
    const s = svState(); const buf = await svForm(); const dir = dirOf('sv' + ++n); const keep = path.join(dir, TPL_FOLDER); const f = put(dir, 'ky.xlsx', buf);
    const seats = s.settings.phase === 'spen' ? Object.keys(s.guards[D2] || {}).filter(k => s.people.some(p => p.id === (s.guards[D2] || {})[k])).slice(0, 3) : []; expect(seats).toHaveLength(3);
    const slots: MapSlot[] = [{ ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {date}' }, ...seats.flatMap((k, i): MapSlot[] => [{ ref: 'C' + (4 + i), t: 'seat', k, part: 'rank' }, { ref: 'D' + (4 + i), t: 'seat', k, part: 'name' }]),
      { ref: 'D7', t: 'list', state: 'st:NOS', i: 0, part: 'name' }, { ref: 'D8', t: 'list', state: 'st:NOS', i: 1, part: 'name' }];
    const map = draftMap({ sheet: 'ΚΥ', phase: 'spen', slots, skip: [], ops, done: true }, tplHash(buf), { id: 's1', name: 'ky', done: true });
    await keepCopy(keep, map.hash, buf);
    return { s, st: apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state, buf, dir, keep, f, map, seats };
  }
  const nameOf = (s: AppState, k: string) => fullName(s.people.find(p => p.id === (s.guards[D2] || {})[k])!).toUpperCase();
  const plain = (t: string | undefined) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  it('ο πίνακας πήγε 2 γραμμές κάτω: η εξαγωγή μένει στο αντίγραφο· η οθόνη έχει τον χάρτη και το «Σβήσε» στις νέες γραμμές· μετά την αποθήκευση γεμίζει το νέο', async () => {
    const { s, st, buf, dir, keep, map, seats } = await svReady(); const now = await svForm({ top: 2 }); const hash = tplHash(now); const f = put(dir, 'ky.xlsx', now);
    const src = await mapSource(keep, 'ky', now, st, 'services', 'spen'); expect(src.copy?.equals(buf)).toBe(true); expect(src.warn).toMatch(/^Το αρχείο «ky» άλλαξε\./);
    const was = await cells((await fillFroura(src.copy!, st, D2, 'spen')).data);
    expect(plain(was.get('ΚΥ|D4'))).toBe(plain(nameOf(s, seats[0]))); expect(was.get('ΚΥ|A1')).toBe('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 16/11/2026'); expect(was.get('ΚΥ|A7')).toBe('ΝΟΣΟΚΟΜΕΙΟ');
    const m = await mapModelOf(f, st, 'spen', undefined, undefined, keep); const saved = m.model.saved!;
    expect(saved).toMatchObject({ hash, done: false, kind: 'services', phase: 'spen', sheet: 'ΚΥ', ops: [{ t: 'del', r: 9, n: 2 }] }); expect(m.model.ops).toEqual(saved.ops);
    expect(saved.slots.map(x => x.ref)).toEqual(map.slots.map(x => { const a = refRC(x.ref); return rcRef(a.r + 2, a.c); }));
    expect(m.model.moved).toMatchObject({ same: 0, lost: [], opsLost: 0, rows: [], cols: [] }); expect(m.model.texts.A9).toBe('ΝΟΣΟΚΟΜΕΙΟ'); expect(Object.values(m.model.texts)).not.toContain('ΚΑΨΙΜΙ');
    // η εικόνα «Όπως ήταν»: το αντίγραφο μετά το «Σβήσε» του παλιού χάρτη
    expect((await cells(m.old!)).get('ΚΥ|A7')).toBe('ΝΟΣΟΚΟΜΕΙΟ'); expect(m.oldSheet).toBe('ΚΥ');
    // όταν η οθόνη ξαναζητά το μοντέλο με τις δικές της αλλαγές γραμμών, τίποτα δεν μεταφέρεται ξανά
    const re = await mapModelOf(f, st, 'spen', 'ΚΥ', saved.ops, keep); expect(re.model.moved).toBeUndefined(); expect(re.model.saved).toBeNull(); expect(re.old).toBeUndefined();
    const done = draftMap({ sheet: 'ΚΥ', phase: 'spen', slots: saved.slots, skip: [], ops: saved.ops, done: true }, hash, { id: 's2', name: 'ky', done: true });
    const st2 = apply(st, { t: 'setCellMap', map: done, drop: priorMaps(st.settings, 'services', 'ky', hash, 'spen').map(x => x.id), text: 'x' }, ctx).state; expect(cellMapsOf(st2.settings).map(x => x.id)).toEqual(['s2']);
    const got = await cells((await fillFroura(now, st2, D2, 'spen')).data);
    seats.forEach((k, i) => expect(plain(got.get('ΚΥ|D' + (6 + i))), k).toBe(plain(nameOf(s, k)))); expect(got.get('ΚΥ|A3')).toBe('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 16/11/2026'); expect(got.get('ΚΥ|A9')).toBe('ΝΟΣΟΚΟΜΕΙΟ'); expect([...got.values()]).not.toContain('ΚΑΨΙΜΙ');
  }, 60000);
  it('το ίδιο έντυπο με τα χθεσινά ονόματα: γεμίζει το νέο αρχείο με τον χάρτη που είχε', async () => {
    const { s, st, keep, map, seats } = await svReady(); const now = await svForm({ names: true }); const hash = tplHash(now);
    const src = await mapSource(keep, 'ky', now, st, 'services', 'spen'); expect(src).toEqual({ map: { ...map, hash } });
    const got = await cells((await fillFroura(now, st, D2, 'spen', undefined, undefined, undefined, src.map)).data);
    seats.forEach((k, i) => expect(plain(got.get('ΚΥ|D' + (4 + i))), k).toBe(plain(nameOf(s, k)))); expect([...got.values()].some(v => v.startsWith('ΧΘΕΣΙΝΟΣ'))).toBe(false);
    expect(await mapSource(keep, 'ky', now, st, 'services', 'sven')).toEqual({});   // άλλη φάση: δεν είναι το ίδιο έντυπο
  }, 60000);
  it('νέα υπηρεσία μέσα στο έντυπο: τα κελιά από κάτω ακολουθούν και η νέα υπηρεσία λέγεται ως νέες γραμμές', async () => {
    const { st, dir, keep, map } = await svReady(); const now = await svForm({ extra: 'ΜΑΓΕΙΡΕΙΑ' });
    const m = await mapModelOf(put(dir, 'ky.xlsx', now), st, 'spen', undefined, undefined, keep); const saved = m.model.saved!;
    expect(saved.ops).toEqual(ops); expect(saved.slots.filter(x => x.t === 'list').map(x => x.ref)).toEqual(['D9', 'D10']); expect(saved.slots.filter(x => x.t !== 'list')).toEqual(map.slots.filter(x => x.t !== 'list'));
    expect(m.model.moved).toMatchObject({ same: 7, moved: ['D9', 'D10'], lost: [], opsLost: 0, rows: [7, 8] }); expect(m.model.texts.A7).toBe('ΜΑΓΕΙΡΕΙΑ');
  }, 60000);
  it('το νέο αρχείο δεν δέχεται πια το «Σβήσε» (η γραμμή πήρε τύπο): μεταφέρονται μόνο τα κελιά σε γραμμές του αρχείου, και η οθόνη το λέει', async () => {
    const { st, dir, keep } = await svReady(); const now = await changed(await svForm(), 'ΚΥ', ws => ws.setFormula('E7', 'COUNTA(D4:D6)'));
    const m = await mapModelOf(put(dir, 'ky.xlsx', now), st, 'spen', undefined, undefined, keep); const mv = m.model.moved!;
    expect(m.model.saved!.ops).toBeUndefined(); expect(mv.opsLost).toBe(1); expect(m.model.texts.A7).toBe('ΚΑΨΙΜΙ');
    expect(m.model.saved!.slots.filter(x => x.t === 'list').map(x => x.ref)).toEqual(['D9', 'D10']); expect(mv.lost).toEqual([]); expect(mv.moved).toEqual(['D9', 'D10']);
  }, 60000);
});
