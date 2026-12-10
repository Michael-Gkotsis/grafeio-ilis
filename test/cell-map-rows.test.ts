// @vitest-environment jsdom
// biome-ignore-all format: dense test code, kept line for line as in main
// Γραμμές του εντύπου στον «Χάρτη προτύπου» (Michael 4/12, βήμα 2γ): υπηρεσία του εντύπου που η μονάδα δεν έχει φεύγει, νέα υπηρεσία ή νέα λίστα μπαίνει ως
// αντίγραφο γραμμών, σταθερό κείμενο γίνεται άδειο κελί. Οι αλλαγές γίνονται στο αρχείο που βγαίνει, πριν γραφτούν τα κελιά· το αρχείο της μονάδας μένει ίδιο.
// Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { sv7 } from './tpl-sv-layouts';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { draftMap, mapModelOf, mapTry } from '../src/main/cellMapModel';
import { fillByMap, fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { RowOpError, applyRowOps, rowOpsBuffer } from '../src/main/shared/forms/cellEdit';
import { Workbook } from '../src/main/shared/excel/xlsx';
import { previewOf } from '../src/main/features/print/formPreview';
import { asRowOps, cellMapsOf, listRank, mapValues, type CellMap, type MapSlot, type RowOp } from '../src/core/excel-in/cellMap';
import { backOp, copiedRows, goneSlots, listSlots, mapServices, opsCount, rowAfter, rowsText, selRows, shiftSlots, slotLabel, type MapSaveReq } from '../src/core/excel-in/cellMapEdit';
import { fullName } from '../src/core/model/person';
import type { AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';
import { CellMapDialog, RowsBox, RowsNote, opsText, type RowsProps } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';
import { mapIdle, waitUntil } from './support/wait';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D2 = '2026-11-16'; let seq = 0; const ctx: Ctx = { today: D2, newId: () => 'u' + ++seq };
function svState(): AppState { let s = fakeState(60); s = { ...s, settings: { ...s.settings, phase: 'spen' } }; return apply(s, { t: 'autofill', date: D2 }, ctx).state; }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmrows-'));
const fileOf = (buf: Buffer, name = 'entypo.xlsx') => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };
const personOf = (s: AppState, k: string) => s.people.find(p => p.id === (s.guards[D2] || {})[k]);
const thin = { style: 'thin' as const };
// Έντυπο με ενωμένες λέξεις: 4–6 ΘΑΛΑΜΟΦΥΛΑΚΕΣ, 7–8 ΚΑΨΙΜΙ (υπηρεσία που η μονάδα δεν έχει, με σταθερά ονόματα), 9–10 ΟΠΛΟΦΥΛΑΚΕΣ, 11–12 ΝΟΣΟΚΟΜΕΙΟ, 14 υπογραφή, 15 τύπος
async function form(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΚΥ'); ws.getCell('A1').value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/2026';
  ['ΥΠΗΡΕΣΙΑ', 'ΝΟ', 'ΩΡΕΣ', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'].forEach((x, j) => { ws.getCell(3, 1 + j).value = x; });
  const block = (r: number, label: string, n: number, fixed?: string[]) => {
    ws.mergeCells(r, 1, r + n - 1, 1); ws.getCell(r, 1).value = label;
    for (let i = 0; i < n; i++) { ws.getCell(r + i, 2).value = (i + 1) + 'ο'; ws.getCell(r + i, 3).value = '0' + (i + 6) + ':00'; for (const c of [4, 5]) ws.getCell(r + i, c).border = { top: thin, left: thin, right: thin, bottom: thin }; if (fixed) ws.getCell(r + i, 5).value = fixed[i]; }
  };
  block(4, 'ΘΑΛΑΜΟΦΥΛΑΚΕΣ', 3); block(7, 'ΚΑΨΙΜΙ', 2, ['ΣΤΑΘΕΡΟΣ ΕΝΑΣ', 'ΣΤΑΘΕΡΟΣ ΔΥΟ']); block(9, 'ΟΠΛΟΦΥΛΑΚΕΣ', 2); block(11, 'ΝΟΣΟΚΟΜΕΙΟ', 2);
  ws.getCell('D14').value = 'Ο ΔΙΟΙΚΗΤΗΣ'; ws.getCell('E15').value = { formula: 'COUNTA(E4:E12)', result: 0 };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
// το φύλλο όπως το διαβάζει άλλο πρόγραμμα: τιμές, τύποι, ενώσεις, ποια κελιά έχουν πλαίσιο
async function look(buf: Buffer, sheet = 'ΚΥ') {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); const ws = wb.getWorksheet(sheet)!; const v: Record<string, string> = {}; const fx: Record<string, string> = {}; const boxed: string[] = [];
  ws.eachRow({ includeEmpty: true }, row => row.eachCell({ includeEmpty: true }, c => { if (c.formula) fx[c.address] = c.formula; else if (c.value != null && c.value !== '' && !c.isMerged || (c.isMerged && c.master === c && c.value != null)) v[c.address] = String(c.value); if (c.border?.top && !c.isMerged) boxed.push(c.address); }));
  return { v, fx, merges: [...((ws.model as unknown as { merges: string[] }).merges || [])].sort(), boxed };
}
const run = async (buf: Buffer, ops: RowOp[]) => look(await rowOpsBuffer(buf, 'ΚΥ', ops));

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

describe('οι αλλαγές γραμμών στον χάρτη (καθαρές συναρτήσεις)', () => {
  it('διαβάζονται μόνο σωστές αλλαγές· χάρτης με αλλαγή που δεν διαβάζεται δεν χρησιμοποιείται καθόλου', () => {
    expect(asRowOps(undefined)).toEqual([]); expect(asRowOps([{ t: 'del', r: 7, n: 2, x: 1 }, { t: 'copy', r: 4, n: 3, to: 6 }, { t: 'copy', r: 4, n: 3, to: 0 }])).toEqual([{ t: 'del', r: 7, n: 2 }, { t: 'copy', r: 4, n: 3, to: 6 }, { t: 'copy', r: 4, n: 3, to: 0 }]);
    for (const bad of [{ t: 'del', r: 0, n: 1 }, { t: 'del', r: 2, n: 0 }, { t: 'del', r: 2, n: 201 }, { t: 'del', r: 2.5, n: 1 }, { t: 'copy', r: 4, n: 3, to: 4 }, { t: 'copy', r: 4, n: 3, to: 5 }, { t: 'copy', r: 4, n: 1 }, { t: 'move', r: 1, n: 1 }, 7, null]) expect(asRowOps([bad]), JSON.stringify(bad)).toBeNull();
    expect(asRowOps('x')).toBeNull(); expect(asRowOps(Array.from({ length: 61 }, () => ({ t: 'del', r: 1, n: 1 })))).toBeNull();
    const m = { id: 'a', kind: 'services', phase: 'spen', name: 'x', sheet: 'ΚΥ', hash: 'h', done: true, slots: [{ ref: 'E4', t: 'text', text: '' }], ops: [{ t: 'del', r: 7, n: 2 }] } as CellMap;
    expect(cellMapsOf({ cellMaps: [m] })[0]).toMatchObject({ ops: [{ t: 'del', r: 7, n: 2 }], slots: [{ ref: 'E4', t: 'text', text: '' }] });
    expect(cellMapsOf({ cellMaps: [{ ...m, ops: [{ t: 'del', r: 0, n: 2 }] } as CellMap] })).toEqual([]);
    expect(cellMapsOf({ cellMaps: [{ ...m, ops: undefined }] })[0].ops).toBeUndefined();
  });
  it('τα κελιά ακολουθούν τις γραμμές τους: όσα ήταν σε γραμμή που έφυγε βγαίνουν, και η αναίρεση τα φέρνει πίσω', () => {
    const del: RowOp = { t: 'del', r: 7, n: 2 }, copy: RowOp = { t: 'copy', r: 9, n: 2, to: 10 };
    expect([6, 7, 8, 9].map(r => rowAfter(del, r))).toEqual([6, null, null, 7]); expect([10, 11].map(r => rowAfter(copy, r))).toEqual([10, 13]);
    const slots: MapSlot[] = [{ ref: 'E6', t: 'seat', k: 'th3', part: 'name' }, { ref: 'E7', t: 'seat', k: 'x1', part: 'name' }, { ref: 'D8', t: 'seat', k: 'x2', part: 'rank' }, { ref: 'E9', t: 'seat', k: 'op1', part: 'name' }, { ref: 'B2', sheet: 'ΑΛΛΟ', t: 'text', text: 'Χ' }];
    const after = shiftSlots(slots, del); expect(after.map(x => x.ref)).toEqual(['E6', 'E7', 'B2']); expect(after[1]).toMatchObject({ k: 'op1' }); expect(goneSlots(slots, del).map(x => x.ref)).toEqual(['E7', 'D8']);
    expect(shiftSlots(after, backOp(del)).map(x => x.ref)).toEqual(['E6', 'E9', 'B2']);
    const c2 = shiftSlots(slots, copy); expect(c2.map(x => x.ref)).toEqual(['E6', 'E7', 'D8', 'E9', 'B2']);   // το αντίγραφο μπαίνει κάτω από όλα αυτά: τίποτα δεν κουνιέται
    const low: MapSlot[] = [{ ref: 'E11', t: 'list', state: 'st:NOS', i: 0, part: 'name' }]; expect(shiftSlots(low, copy)[0].ref).toBe('E13'); expect(shiftSlots(shiftSlots(low, copy), backOp(copy))[0].ref).toBe('E11');
    expect(selRows(['E9', 'D10', 'E9'])).toEqual({ r: 9, n: 2 }); expect(selRows([])).toBeNull(); expect(rowsText({ r: 9, n: 2 })).toBe('τις γραμμές 9–10'); expect(rowsText({ r: 9, n: 1 })).toBe('τη γραμμή 9');
    // ποιες γραμμές είναι αντίγραφα μετά από όλες τις αλλαγές: 11–12, μετά μπαίνει μία γραμμή πιο πάνω (12–13), μετά φεύγει η μισή (12)
    expect([...copiedRows([copy])]).toEqual([11, 12]); expect([...copiedRows([copy, { t: 'copy', r: 4, n: 1, to: 4 }])].sort((a, b) => a - b)).toEqual([5, 12, 13]); expect([...copiedRows([copy, { t: 'copy', r: 4, n: 1, to: 4 }, { t: 'del', r: 5, n: 8 }])]).toEqual([5]);
    expect(opsCount([del, copy, copy])).toEqual({ del: 2, add: 4 }); expect(opsText([del, copy])).toBe('έφυγαν 2 γραμμές, μπήκαν 2 γραμμές'); expect(opsText([{ t: 'del', r: 1, n: 1 }])).toBe('έφυγαν 1 γραμμή');
  });
  it('λίστα κατάστασης με κενό στη μέση (έφυγε το 2ο κελί): το επόμενο κελί παίρνει το 2ο άτομο, κανένα δεν χάνεται', () => {
    let s = svState(); const who = s.people.filter(p => p.active && !Object.values(s.guards[D2] || {}).includes(p.id)).slice(0, 2);
    const st: Status[] = who.map((p, i) => ({ id: 'n' + i, pid: p.id, type: 'NOS', from: D2, to: D2 })); s = { ...s, statuses: [...s.statuses, ...st] };
    const three = listSlots([], ['E11', 'E12', 'E13'], 'st:NOS', 'name'); const slots = shiftSlots(three, { t: 'del', r: 12, n: 1 });
    expect(slots.map(x => x.t === 'list' && x.ref + ':' + x.i)).toEqual(['E11:0', 'E12:2']); expect(slots.map(listRank(slots) as (x: MapSlot) => number)).toEqual([0, 1]);
    const vs = mapValues(s, D2, { id: '', kind: 'services', phase: 'spen', name: '', sheet: 'ΚΥ', hash: 'h', done: true, slots });
    expect(vs.map(v => v.value).sort()).toEqual(who.map(p => fullName(p)).sort());
    expect(slotLabel(slots[1], [], slots)).toContain('2ος'); expect(slotLabel({ ref: 'A1', t: 'text', text: '' }, [])).toBe('Άδειο κελί');
  });
});

describe('οι αλλαγές γραμμών στο αρχείο που βγαίνει', () => {
  it('«Σβήσε»: οι γραμμές της υπηρεσίας φεύγουν, ό,τι είναι από κάτω ανεβαίνει μαζί με τις ενώσεις και τον τύπο του· το αρχείο της μονάδας μένει ίδιο', async () => {
    const buf = await form(); const before = tplHash(buf); const a = await run(buf, [{ t: 'del', r: 7, n: 2 }]);
    expect(tplHash(buf)).toBe(before);
    expect(a.v.A4).toBe('ΘΑΛΑΜΟΦΥΛΑΚΕΣ'); expect(a.v.A7).toBe('ΟΠΛΟΦΥΛΑΚΕΣ'); expect(a.v.A9).toBe('ΝΟΣΟΚΟΜΕΙΟ'); expect(a.v.D12).toBe('Ο ΔΙΟΙΚΗΤΗΣ'); expect(Object.values(a.v)).not.toContain('ΚΑΨΙΜΙ'); expect(Object.values(a.v)).not.toContain('ΣΤΑΘΕΡΟΣ ΕΝΑΣ');
    expect(a.merges).toEqual(['A4:A6', 'A7:A8', 'A9:A10']); expect(a.fx).toEqual({ E13: 'COUNTA(E4:E10)' });
    expect(a.boxed.filter(x => /^E/.test(x))).toEqual(['E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10']);
  });
  it('«Σβήσε» την πρώτη γραμμή ενός μπλοκ με ενωμένη λέξη: η λέξη μένει στο μπλοκ', async () => {
    const a = await run(await form(), [{ t: 'del', r: 4, n: 1 }]);
    expect(a.v.A4).toBe('ΘΑΛΑΜΟΦΥΛΑΚΕΣ'); expect(a.merges).toEqual(['A10:A11', 'A4:A5', 'A6:A7', 'A8:A9']); expect(a.v.B4).toBe('2ο');
  });
  it('ό,τι δεν γίνεται με ασφάλεια δεν γίνεται καθόλου: γραμμή με τύπο, γραμμές που δεν υπάρχουν, φύλλο που λείπει', async () => {
    const buf = await form(); const tryOps = async (ops: RowOp[], sheet = 'ΚΥ') => { const wb = await Workbook.open(buf); return applyRowOps(wb, sheet, ops); };
    await expect(tryOps([{ t: 'del', r: 14, n: 2 }])).rejects.toThrow(/γραμμή 15 έχει τύπο/); await expect(tryOps([{ t: 'del', r: 14, n: 2 }])).rejects.toBeInstanceOf(RowOpError);
    await expect(tryOps([{ t: 'del', r: 30, n: 1 }])).rejects.toThrow(/δεν υπάρχει στο φύλλο/); await expect(tryOps([{ t: 'copy', r: 30, n: 2, to: 31 }])).rejects.toThrow(/δεν υπάρχουν στο φύλλο/);
    await expect(tryOps([{ t: 'copy', r: 4, n: 1, to: 99 }])).rejects.toThrow(/γραμμή 99 δεν υπάρχει/); await expect(tryOps([{ t: 'del', r: 4, n: 1 }], 'ΑΛΛΟ')).rejects.toThrow(/δεν έχει φύλλο «ΑΛΛΟ»/);
  });
  it('«Αντίγραψε» ένα μπλοκ κάτω από τον εαυτό του: νέο μπλοκ με την ίδια μορφή, ενώσεις και κείμενα· τα από κάτω κατεβαίνουν', async () => {
    const a = await run(await form(), [{ t: 'copy', r: 9, n: 2, to: 10 }]);
    expect(a.v.A9).toBe('ΟΠΛΟΦΥΛΑΚΕΣ'); expect(a.v.A11).toBe('ΟΠΛΟΦΥΛΑΚΕΣ'); expect([a.v.B11, a.v.B12, a.v.C11, a.v.C12]).toEqual(['1ο', '2ο', '06:00', '07:00']); expect(a.v.A13).toBe('ΝΟΣΟΚΟΜΕΙΟ'); expect(a.v.D16).toBe('Ο ΔΙΟΙΚΗΤΗΣ');
    expect(a.merges).toEqual(['A11:A12', 'A13:A14', 'A4:A6', 'A7:A8', 'A9:A10']); expect(a.fx).toEqual({ E17: 'COUNTA(E4:E14)' });
    expect(a.boxed.filter(x => /^[DE]1[12]$/.test(x))).toEqual(['D11', 'E11', 'D12', 'E12']);
  });
  it('«Αντίγραψε» σε άλλο σημείο (πάνω από τις γραμμές του): το αντίγραφο έχει τις σωστές γραμμές', async () => {
    const a = await run(await form(), [{ t: 'copy', r: 11, n: 2, to: 6 }]);
    expect(a.v.A7).toBe('ΝΟΣΟΚΟΜΕΙΟ'); expect(a.v.A9).toBe('ΚΑΨΙΜΙ'); expect(a.v.E9).toBe('ΣΤΑΘΕΡΟΣ ΕΝΑΣ'); expect(a.v.A13).toBe('ΝΟΣΟΚΟΜΕΙΟ'); expect(a.merges).toContain('A7:A8'); expect(a.merges).toContain('A13:A14'); expect(a.merges).toContain('A4:A6');
  });
  it('«Αντίγραψε» την τελευταία γραμμή μιας λίστας κάτω από τον εαυτό της: η λίστα παίρνει άλλη μία γραμμή και η λέξη της την πιάνει', async () => {
    const a = await run(await form(), [{ t: 'copy', r: 12, n: 1, to: 12 }]);
    expect(a.merges).toContain('A11:A13'); expect(a.v.A11).toBe('ΝΟΣΟΚΟΜΕΙΟ'); expect(a.v.B13).toBe('2ο'); expect(a.boxed).toContain('E13'); expect(a.v.D15).toBe('Ο ΔΙΟΙΚΗΤΗΣ');
  });
  it('πολλές αλλαγές με τη σειρά: κάθε μία μετρά τις γραμμές όπως είναι μετά τις προηγούμενες', async () => {
    const a = await run(await form(), [{ t: 'del', r: 7, n: 2 }, { t: 'copy', r: 7, n: 2, to: 8 }, { t: 'copy', r: 12, n: 1, to: 12 }]);
    expect([a.v.A4, a.v.A7, a.v.A9, a.v.A11]).toEqual(['ΘΑΛΑΜΟΦΥΛΑΚΕΣ', 'ΟΠΛΟΦΥΛΑΚΕΣ', 'ΟΠΛΟΦΥΛΑΚΕΣ', 'ΝΟΣΟΚΟΜΕΙΟ']); expect(a.merges).toEqual(['A11:A13', 'A4:A6', 'A7:A8', 'A9:A10']); expect(a.v.D15).toBe('Ο ΔΙΟΙΚΗΤΗΣ');
  });
});

describe('γέμισμα, δοκιμή και οθόνη με αλλαγές γραμμών', () => {
  // ο χάρτης: έφυγε το ΚΑΨΙΜΙ (7–8), οι ΟΠΛΟΦΥΛΑΚΕΣ είναι πια στις 7–8, το αντίγραφό τους (9–10) γίνεται ΜΑΓΕΙΡΕΙΑ, η λίστα είναι στις 11–12
  const ops: RowOp[] = [{ t: 'del', r: 7, n: 2 }, { t: 'copy', r: 7, n: 2, to: 8 }];
  const slots: MapSlot[] = [
    { ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {date}' }, { ref: 'E4', t: 'seat', k: 'th1', part: 'name' }, { ref: 'E7', t: 'seat', k: 'op1', part: 'name' }, { ref: 'E8', t: 'seat', k: 'op2', part: 'name' },
    { ref: 'A9', t: 'text', text: 'ΜΑΓΕΙΡΕΙΑ' }, { ref: 'C10', t: 'text', text: '' }, { ref: 'E9', t: 'seat', k: 'mg1', part: 'name' }, { ref: 'E10', t: 'seat', k: 'mg2', part: 'name' }, { ref: 'E11', t: 'list', state: 'st:NOS', i: 0, part: 'name' }];
  it('η εξαγωγή αλλάζει πρώτα τις γραμμές και μετά γράφει τα κελιά του χάρτη στις νέες τους θέσεις', async () => {
    const s = svState(); const buf = await form(); const skip = mapServices(s, 'spen').flatMap(v => v.seats.map(x => x.k));
    const map = draftMap({ sheet: 'ΚΥ', phase: 'spen', slots, skip, ops, done: true }, tplHash(buf), { id: 'm1', name: 'entypo', done: true }); expect(map.ops).toEqual(ops);
    const out = await fillWithMap(buf, s, D2, map); expect(out.refused).toEqual([]); expect(out.written).toBe(slots.length);
    const a = await look(out.data); const name = (k: string) => { const p = personOf(s, k); return p ? fullName(p).toUpperCase() : undefined; };
    expect(a.v.A1).toBe('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 16/11/2026'); expect([a.v.A7, a.v.A9, a.v.A11]).toEqual(['ΟΠΛΟΦΥΛΑΚΕΣ', 'ΜΑΓΕΙΡΕΙΑ', 'ΝΟΣΟΚΟΜΕΙΟ']);
    expect([a.v.E4, a.v.E7, a.v.E8, a.v.E9, a.v.E10]).toEqual([name('th1'), name('op1'), name('op2'), name('mg1'), name('mg2')]);
    expect(a.v.C9).toBe('06:00'); expect(a.v.C10).toBeUndefined(); expect(Object.values(a.v)).not.toContain('ΚΑΨΙΜΙ'); expect(a.merges).toEqual(['A11:A12', 'A4:A6', 'A7:A8', 'A9:A10']);
    // ο ίδιος χάρτης από τις ρυθμίσεις: η εξαγωγή τον βρίσκει με το hash του αρχείου της μονάδας
    const st = apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state; const f = await fillByMap(buf, st, D2, 'services', 'spen');
    expect(f && 'data' in f && (await look(f.data)).v.A9).toBe('ΜΑΓΕΙΡΕΙΑ');
  });
  it('αλλαγή γραμμών που δεν γίνεται πια: η εξαγωγή σταματά με μήνυμα και δεν γράφει τίποτα', async () => {
    const s = svState(); const buf = await form(); const map = draftMap({ sheet: 'ΚΥ', phase: 'spen', slots, skip: [], ops: [{ t: 'del', r: 15, n: 1 }], done: true }, tplHash(buf), { id: 'm2', name: 'entypo', done: true });
    const st = apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state; const f = await fillByMap(buf, st, D2, 'services', 'spen');
    expect(f).toMatchObject({ stop: expect.stringMatching(/«entypo» δεν βγήκε: Η γραμμή 15 έχει τύπο.*δεν έγραψε τίποτα/) });
  });
  it('η οθόνη παίρνει το έντυπο μετά τις αλλαγές (κείμενα, τύποι, εικόνα) και η δοκιμή γεμίζει το ίδιο έντυπο· το hash μένει του αρχείου της μονάδας', async () => {
    const s = svState(); const buf = await form(); const f = fileOf(buf, 'grammes.xlsx');
    const plain = await mapModelOf(f, s, 'spen'); expect(plain.model.ops).toBeUndefined(); expect(plain.model.texts.A7).toBe('ΚΑΨΙΜΙ'); expect(plain.model.fx).toEqual(['E15']);
    const m = await mapModelOf(f, s, 'spen', undefined, ops); expect(m.model.hash).toBe(tplHash(buf)); expect(m.model.ops).toEqual(ops);
    expect([m.model.texts.A7, m.model.texts.A9, m.model.texts.A11]).toEqual(['ΟΠΛΟΦΥΛΑΚΕΣ', 'ΟΠΛΟΦΥΛΑΚΕΣ', 'ΝΟΣΟΚΟΜΕΙΟ']); expect(m.model.fx).toEqual(['E15']);
    const pv = await previewOf({ name: 'grammes.xlsx', data: m.buf }, undefined, 'ΚΥ'); expect(pv.sheets[0].html).not.toContain('ΚΑΨΙΜΙ'); expect(pv.sheets[0].html).toContain('data-a="E10"');
    await expect(mapModelOf(f, s, 'spen', undefined, [{ t: 'del', r: 15, n: 1 }])).rejects.toThrow(/έχει τύπο/); await expect(mapModelOf(f, s, 'spen', undefined, [{ t: 'del', r: 0, n: 1 }] as RowOp[])).rejects.toThrow(/λάθος μορφή/);
    const out = await mapTry(buf, s, { sheet: 'ΚΥ', phase: 'spen', slots, skip: [], ops, date: D2 }); expect((await look(out.data)).v.A9).toBe('ΜΑΓΕΙΡΕΙΑ');
    // αποθηκευμένος χάρτης με αλλαγές: η οθόνη ανοίγει με αυτές· αν η οθόνη στείλει «καμία αλλαγή», το έντυπο είναι όπως το αρχείο
    const map = draftMap({ sheet: 'ΚΥ', phase: 'spen', slots, skip: [], ops, done: false }, tplHash(buf), { id: 'm3', name: 'grammes', done: false }); const st = apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state;
    // το αντίγραφο (γραμμές 9–10) έχει ακόμα τη λέξη ΟΠΛΟΦΥΛΑΚΕΣ: η εφαρμογή δεν προτείνει τίποτα εκεί, ενώ προτείνει για το μπλοκ που αντιγράφηκε (7–8)
    expect(m.model.props.some(x => [9, 10].includes(Number(x.ref.replace(/\D/g, ''))))).toBe(false); expect(m.model.props.filter(x => x.t === 'seat' && x.part === 'name').map(x => x.ref)).toEqual(expect.arrayContaining(['E7', 'E8']));
    const again = await mapModelOf(f, st, 'spen'); expect(again.model.ops).toEqual(ops); expect(again.model.saved?.ops).toEqual(ops); expect(again.model.texts.A9).toBe('ΟΠΛΟΦΥΛΑΚΕΣ');
    expect((await mapModelOf(f, st, 'spen', undefined, [])).model.texts.A7).toBe('ΚΑΨΙΜΙ');
  });
  it('τα κουμπιά των γραμμών: «Αντίγραψε», «Σβήσε», το αντίγραφο που περιμένει και η αναίρεση', () => {
    const calls: unknown[] = []; const rows: RowsProps = { ops: [], clip: null, busy: false, onClip: x => calls.push(x), onOp: op => calls.push(op), onUndo: () => calls.push('undo') };
    const a = renderToString(React.createElement(RowsBox as any, { refs: ['E9', 'E10'], rows })).replace(/<!-- -->/g, '');
    expect(a).toContain('Αντίγραψε τις γραμμές 9–10'); expect(a).toContain('Σβήσε τις γραμμές 9–10'); expect(a).not.toContain('Βάλ');
    const b = renderToString(React.createElement(RowsBox as any, { refs: ['E12'], rows: { ...rows, clip: { r: 9, n: 2 } } })).replace(/<!-- -->/g, '').replace(/&#x27;/g, "'");
    expect(b).toContain('Αντίγραφο: οι γραμμές 9–10'); expect(b).toContain("Βάλ' το κάτω από τη γραμμή 12"); expect(b).toContain('Σβήσε τη γραμμή 12');
    expect(renderToString(React.createElement(RowsBox as any, { refs: [], rows }))).toBe(''); expect(renderToString(React.createElement(RowsNote as any, { rows }))).toBe('');
    const c = renderToString(React.createElement(RowsNote as any, { rows: { ...rows, ops: [{ t: 'del', r: 7, n: 2 }, { t: 'copy', r: 7, n: 2, to: 8 }] } })).replace(/<!-- -->/g, '');
    expect(c).toContain('έφυγαν 2 γραμμές, μπήκαν 2 γραμμές'); expect(c).toContain('Αναίρεση τελευταίας αλλαγής γραμμών');
    for (const h of [a, b, c]) expect(h).not.toMatch(/undefined|\[object|NaN/);
  });
  it('στο παράθυρο: «Σβήσε» μια γραμμή, οι προτάσεις από κάτω ανεβαίνουν· «Αναίρεση» τις φέρνει πίσω· η αποθήκευση στέλνει τις αλλαγές γραμμών', async () => {
    const s = svState(); const t = await sv7(1); const f = fileOf(t.buf, 'sv7.xlsx'); const asked: (RowOp[] | undefined)[] = []; const saved: MapSaveReq[] = [];
    const screen = async (o?: RowOp[]): Promise<MapScreen> => { const { model, buf } = await mapModelOf(f, s, 'spen', undefined, o); return { ...model, phases: [{ id: 'spen', name: 'ΣΠΕΝ' }], pv: await previewOf({ name: 'sv7.xlsx', data: buf }, undefined, model.sheet) }; };
    const m = await screen(); const row = Math.min(...t.truth.filter(x => x.k === 'th2').map(x => x.r)); const op: RowOp = { t: 'del', r: row, n: 1 };
    (window as any).api = { mapModel: async (_f: string, o?: { ops?: RowOp[] }) => { asked.push(o?.ops); return screen(o?.ops); }, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    const store: any = { state: s, today: D2, refresh: async () => {}, run: async () => s };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapDialog, { form: 'frouraSpen', onClose() {} })))); });
    const settle = () => waitUntil(mapIdle, 'το παράθυρο ησύχασε (χωρίς «Διαβάζεται το αρχείο…» και «Αλλάζει το έντυπο…»)');
    await settle();
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find(x => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
    const sr = () => (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!;
    const click = async (ref: string) => { const td = sr().querySelector('td[data-a="' + ref + '"]') as HTMLElement; await act(async () => { td.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup')); }); };
    const cells = sr().querySelectorAll('td[data-a]').length;
    await click('E' + row); expect(document.body.textContent).toContain('Γραμμές του εντύπου');
    await act(async () => { btn(new RegExp('^Σβήσε τη γραμμή ' + row + '$'))!.click(); }); await settle();
    expect(asked[asked.length - 1]).toEqual([op]); expect(sr().querySelectorAll('td[data-a]').length).toBeLessThan(cells);
    expect(document.body.textContent).toContain('έφυγαν 1 γραμμή'); expect(document.body.textContent).toContain((m.props.length - 2) + ' προτάσεις');
    await act(async () => { btn(/^Αναίρεση τελευταίας αλλαγής γραμμών$/)!.click(); }); await settle();
    expect(asked[asked.length - 1]).toEqual([]); expect(document.body.textContent).toContain(m.props.length + ' προτάσεις'); expect(sr().querySelectorAll('td[data-a]').length).toBe(cells);
    // ξανά «Σβήσε», δέξου τις προτάσεις, «Αποθήκευση για αργότερα»
    await click('E' + row); await act(async () => { btn(new RegExp('^Σβήσε τη γραμμή ' + row + '$'))!.click(); }); await settle();
    await act(async () => { btn(/^Δέξου τις/)!.click(); }); await act(async () => { btn(/^Αποθήκευση για αργότερα/)!.click(); }); await settle();
    expect(saved).toHaveLength(1); expect(saved[0].ops).toEqual([op]);
    const want = shiftSlots(m.props, op); expect([...saved[0].slots].sort((a, b) => a.ref.localeCompare(b.ref))).toEqual([...want].sort((a, b) => a.ref.localeCompare(b.ref)));
    expect(saved[0].slots.some(x => x.t === 'seat' && x.k === 'th2')).toBe(false);
    expect(() => draftMap(saved[0], m.hash, { id: 'x', name: 'x', done: false })).not.toThrow();
  });
});
