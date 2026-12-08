// biome-ignore-all format: dense test code, kept line for line as in main
// «Πρόσθεσε στο έντυπο…» της ΗΚΑΙ στον «Χάρτη προτύπου» (Michael 4/12, βήμα 4β): νέα γραμμή (βαθμός) ή νέα στήλη (κατάσταση) ίδια με μια του εντύπου. Η νέα παίρνει
// τη μορφή, τις ενώσεις και τους τύπους της παλιάς, και τα σύνολα του εντύπου τη μετρούν. Γίνεται στο αρχείο που βγαίνει· το αρχείο της μονάδας μένει ίδιο.
// Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { hk1, hk6, R } from './tpl-hk-layouts';
import { genHkState } from './hk-gen';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { RowOpError, applyRowOps, rowOpsRun } from '../src/main/shared/forms/cellEdit';
import { ownRefs, shiftAll, takeIn } from '../src/main/shared/forms/cellGrow';
import { draftMap, hkModelOf, mapCopy, mapTry } from '../src/main/cellMapModel';
import { mapSource } from '../src/main/cellMapCarry';
import { keepCopy } from '../src/main/shared/forms/cellMapKeep';
import { tplHash } from '../src/main/shared/forms/cellFill';
import { TPL_FOLDER } from '../src/main/shared/images';
import { fillHkai } from '../src/main/exports';
import { Workbook } from '../src/main/shared/excel/xlsx';
import { asRowOps, type MapHead, type RowOp } from '../src/core/excel-in/cellMap';
import { backOp, opsCols, opsCount, rcRef, refAfter, refRC, shiftSlots, type MapModel } from '../src/core/excel-in/cellMapEdit';
import { askHeads, crossCells, crossSlots, type HkSheet } from '../src/core/excel-in/cellMapHk';
import { hkDraftOf, hkShift } from '../src/core/excel-in/cellMapHkDraft';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import type { AppState } from '../src/core/model/state';

const A1 = (r: number, c: number) => { let s = ''; for (let n = c; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s + r; };
const L = (c: number) => A1(1, c).replace(/\d+$/, '');
// τα κελιά ενός φύλλου: κείμενο, αριθμός ή «=τύπος» (και ο κοινός τύπος όπως τον διαβάζει το ExcelJS)
async function cells(buf: Buffer, sheet: string) {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); const ws = wb.getWorksheet(sheet)!; const out = new Map<string, string>();
  ws.eachRow((row, r) => row.eachCell((c, cc) => { const v = c.value as any; if (v != null && v !== '') out.set(A1(r, cc), typeof v === 'object' && (v.formula || v.sharedFormula) ? '=' + (v.formula || c.formula) : String(v)); }));
  return { out, ws };
}
const find = (m: Map<string, string>, text: string) => [...m].find(([, v]) => v === text)![0];
const rc = (ref: string) => { const m = /^([A-Z]+)(\d+)$/.exec(ref)!; return { r: Number(m[2]), c: m[1].split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) }; };

describe('χάρτης προτύπου 4β: οι τύποι', () => {
  it('ο τύπος της παλιάς γραμμής γράφεται για τη νέα: μόνο οι αναφορές στη δική της γραμμή αλλάζουν', () => {
    expect(ownRefs('SUM(C9:H9)', 'r', 9, 1, 'Φ')).toEqual({ f: 'SUM(C10:H10)', other: false });
    expect(ownRefs('C9+D9-E9', 'r', 9, 1, 'Φ')).toEqual({ f: 'C10+D10-E10', other: false });
    expect(ownRefs('C9/C$13', 'r', 9, 1, 'Φ')).toEqual({ f: 'C10/C$13', other: false });
    expect(ownRefs('C9/C13', 'r', 9, 1, 'Φ')).toEqual({ f: 'C10/C13', other: true });          // διαβάζει και άλλη γραμμή: ο χρήστης το βλέπει
    expect(ownRefs('SUM(C5:C9)', 'r', 9, 1, 'Φ')).toEqual({ f: 'SUM(C5:C10)', other: true });
    expect(ownRefs('IF(C9>0,"C9",\'Αλλο Φ\'!C9)', 'r', 9, 1, 'Φ').f).toBe('IF(C10>0,"C9",\'Αλλο Φ\'!C9)');
    expect(ownRefs('SUM(E5:E11)', 'c', 5, 1, 'Φ')).toEqual({ f: 'SUM(F5:F11)', other: false });
    expect(ownRefs('E11/$K11+E$3', 'c', 5, 1, 'Φ')).toEqual({ f: 'F11/$K11+F$3', other: false });
    expect(ownRefs('SUM(C9:H10)', 'r', 9, 2, 'Φ').f).toBe('SUM(C11:H12)');
  });
  it('οι τύποι που μετρούν την παλιά γραμμή μετρούν και τη νέα: περιοχή που τελειώνει εκεί, όρος αθροίσματος', () => {
    expect(takeIn('SUM(C5:C9)', 'r', 9, 1, 'Φ')).toEqual({ f: 'SUM(C5:C10)', left: false });
    expect(takeIn('SUM(C5:C12)', 'r', 9, 1, 'Φ')).toEqual({ f: 'SUM(C5:C12)', left: false });   // περνά πάνω από τη νέα θέση: το έκανε ήδη η εισαγωγή
    expect(takeIn('C5+C9', 'r', 9, 1, 'Φ')).toEqual({ f: 'C5+C9+C10', left: false });
    expect(takeIn('B9-C9-$D$9', 'r', 9, 1, 'Φ')).toEqual({ f: 'B9+B10-C9-C10-$D$9-$D$10', left: false });
    expect(takeIn('SUM(C5,C7,C9)', 'r', 9, 1, 'Φ')).toEqual({ f: 'SUM(C5,C7,C9+C10)', left: false });
    expect(takeIn('ROUND((C8+C9)/2,0)', 'r', 9, 1, 'Φ')).toEqual({ f: 'ROUND((C8+C9+C10)/2,0)', left: false });
    expect(takeIn('COUNTIF(C5:C9,">0")&" C9"', 'r', 9, 1, 'Φ')).toEqual({ f: 'COUNTIF(C5:C10,">0")&" C9"', left: false });
    expect(takeIn("'Φ'!C9+Άλλο!C9", 'r', 9, 1, 'Φ')).toEqual({ f: "'Φ'!C9+'Φ'!C10+Άλλο!C9", left: false });
    expect(takeIn('SUM(C5:E5)', 'c', 5, 1, 'Φ')).toEqual({ f: 'SUM(C5:F5)', left: false });
    expect(takeIn('B5-E5', 'c', 5, 1, 'Φ')).toEqual({ f: 'B5-E5-F5', left: false });
    // περιοχή πάνω στην ίδια την παλιά γραμμή (στήλη): φτάνει ως τη νέα, με τη σωστή σειρά των άκρων
    expect(takeIn('SUM(C9:H9)', 'r', 9, 1, 'Φ')).toEqual({ f: 'SUM(C9:H10)', left: false });
    expect(takeIn('SUM(E5:E11)', 'c', 5, 1, 'Φ')).toEqual({ f: 'SUM(E5:F11)', left: false }); expect(takeIn('SUM(E5:F11)', 'c', 5, 2, 'Φ')).toEqual({ f: 'SUM(E5:H11)', left: false });
    expect(takeIn('SUM(C9:C5)', 'r', 9, 1, 'Φ')).toEqual({ f: 'SUM(C10:C5)', left: false });
  });
  it('ό,τι δεν είναι άθροισμα δεν αλλάζει και το λέει', () => {
    for (const f of ['C9*2', '2*C9', 'IF(C9>0,1,0)', 'VLOOKUP(C9,A1:B3,2)', 'MAX(C5,C9)', 'C9&"x"', 'C9/C12', 'AVERAGE(C8,C9)']) expect(takeIn(f, 'r', 9, 1, 'Φ'), f).toEqual({ f, left: true });
    expect(takeIn('C8*2', 'r', 9, 1, 'Φ')).toEqual({ f: 'C8*2', left: false });   // δεν διαβάζει την παλιά γραμμή
    // τύπος που δείχνει μόνο ένα κελί δεν είναι άθροισμα: δεν γίνεται «C9+C10»
    for (const f of ['C9', '-C9', '(C9)', '+C9', "'Φ'!C9", '$C$9']) expect(takeIn(f, 'r', 9, 1, 'Φ'), f).toEqual({ f, left: true });
    expect(takeIn('SUM(C9)', 'r', 9, 1, 'Φ')).toEqual({ f: 'SUM(C9+C10)', left: false });
  });
  it('κοινός τύπος: το κελί παίρνει τον τύπο του πρώτου γραμμένο για τη θέση του', () => {
    expect(shiftAll('SUM(C5:H5)+$A$1+B$2', 3, 0)).toBe('SUM(C8:H8)+$A$1+B$2');
    expect(shiftAll('C5+$D5', 0, 2)).toBe('E5+$D5');
    expect(shiftAll('C1', -1, 0)).toBeNull();
  });
});

describe('χάρτης προτύπου 4β: η αλλαγή όπως αποθηκεύεται', () => {
  it('διαβάζεται μόνο σωστή: τα κείμενα μπαίνουν μόνο σε κελιά της νέας γραμμής ή στήλης', () => {
    expect(asRowOps([{ t: 'row', r: 9, n: 1, put: [['B10', ' ΔΕΑ ']] }])).toEqual([{ t: 'row', r: 9, n: 1, put: [['B10', 'ΔΕΑ']] }]);
    expect(asRowOps([{ t: 'col', c: 5, n: 2, put: [['G4', 'ΚΑΡΑΝΤΙΝΑ']] }, { t: 'row', r: 3, n: 1 }])).toEqual([{ t: 'col', c: 5, n: 2, put: [['G4', 'ΚΑΡΑΝΤΙΝΑ']] }, { t: 'row', r: 3, n: 1 }]);
    for (const bad of [{ t: 'row', r: 9, n: 1, put: [['B9', 'Χ']] }, { t: 'row', r: 9, n: 1, put: [['B11', 'Χ']] }, { t: 'col', c: 5, n: 1, put: [['E4', 'Χ']] }, { t: 'col', c: 5, n: 1, put: [['F4', '']] }, { t: 'row', r: 0, n: 1 }, { t: 'row', r: 9, n: 9 }, { t: 'col', c: 5, n: 1, put: [['F4', 'Α'], ['F4', 'Β']] }, { t: 'col', c: 5, n: 1, put: 'F4' }]) expect(asRowOps([bad]), JSON.stringify(bad)).toBeNull();
  });
  it('τα κελιά του πρόχειρου ακολουθούν: κάτω από τη νέα γραμμή κατεβαίνουν, δεξιά από τη νέα στήλη πάνε δεξιά, και η «πίσω» τα γυρίζει', () => {
    const row: RowOp = { t: 'row', r: 9, n: 1 }, col: RowOp = { t: 'col', c: 5, n: 2 };
    expect(['C9', 'C10', 'H20'].map(a => refAfter(row, a))).toEqual(['C9', 'C11', 'H21']);
    expect(['E9', 'F9', 'G9'].map(a => refAfter(col, a))).toEqual(['E9', 'F9', 'I9']);
    expect(['C9', 'C10', 'C11'].map(a => refAfter(backOp(row), a))).toEqual(['C9', null, 'C10']);
    expect(['F9', 'G9', 'H9', 'I9'].map(a => refAfter(backOp(col), a))).toEqual(['F9', null, null, 'G9']);
    expect(shiftSlots([{ ref: 'G9', t: 'text', text: 'x' }, { ref: 'A1', sheet: 'Άλλο', t: 'text', text: 'y' }], col).map(x => x.ref)).toEqual(['I9', 'A1']);
    const all: RowOp[] = [row, col, { t: 'copy', r: 1, n: 2, to: 5 }, { t: 'del', r: 1, n: 1 }]; expect(opsCount(all)).toEqual({ del: 1, add: 3 }); expect(opsCols(all)).toBe(2);
  });
});

describe('χάρτης προτύπου 4β: η νέα γραμμή και η νέα στήλη στο αρχείο', () => {
  it('νέα γραμμή κάτω από τον τελευταίο βαθμό: τα σύνολα της γραμμής της είναι δικά της και το «ΓΕΝΙΚΟ ΣΥΝΟΛΟ» τη μετρά', async () => {
    const t = await hk1(3); const before = (await cells(t.buf, t.front)).out;
    const last = rc(find(before, 'Οπλίτες')), tot = rc(find(before, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ')), first = rc(find(before, 'Επχοι'));
    const op: RowOp = { t: 'row', r: last.r, n: 1, put: [[A1(last.r + 1, last.c), 'Έφεδροι']] };
    const { buf, notes } = await rowOpsRun(t.buf, t.front, [op]); const after = (await cells(buf, t.front)).out;
    expect(notes).toEqual([]);
    expect(after.get(A1(last.r + 1, last.c))).toBe('ΕΦΕΔΡΟΙ');                       // ό,τι γράφει η εφαρμογή είναι με κεφαλαία
    expect(after.get(A1(last.r + 1, last.c - 1))).toBeUndefined();                  // ο Α/Α δεν αντιγράφεται
    expect(after.get(A1(tot.r + 1, tot.c))).toBe('ΓΕΝΙΚΟ ΣΥΝΟΛΟ');
    const sumCol = [...before].find(([ref, v]) => rc(ref).r === last.r && v.startsWith('=SUM('))!; const sc = rc(sumCol[0]).c;
    expect(after.get(A1(last.r, sc))).toBe(sumCol[1]);                               // η παλιά γραμμή όπως ήταν
    expect(after.get(A1(last.r + 1, sc))).toBe(sumCol[1].replace(new RegExp(String(last.r), 'g'), String(last.r + 1)));
    const c = last.c + 1;                                                            // η πρώτη στήλη αριθμών
    expect(before.get(A1(tot.r, c))).toBe('=SUM(' + L(c) + first.r + ':' + L(c) + last.r + ')');
    expect(after.get(A1(tot.r + 1, c))).toBe('=SUM(' + L(c) + first.r + ':' + L(c) + (last.r + 1) + ')');
    const pres = [...before].find(([ref, v]) => rc(ref).r === last.r && /^=[A-Z]+\d+-/.test(v))!;
    expect(after.get(A1(last.r + 1, rc(pres[0]).c))).toBe(pres[1].replace(new RegExp(String(last.r), 'g'), String(last.r + 1)));
  });
  it('νέα γραμμή στη μέση: η περιοχή του συνόλου μεγαλώνει μόνη της και οι τύποι από κάτω δείχνουν τις δικές τους γραμμές', async () => {
    const t = await hk1(3); const before = (await cells(t.buf, t.front)).out; const at = rc(find(before, 'Λχίες')), first = rc(find(before, 'Επχοι')), last = rc(find(before, 'Οπλίτες')), tot = rc(find(before, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ'));
    const { buf, notes } = await rowOpsRun(t.buf, t.front, [{ t: 'row', r: at.r, n: 1, put: [[A1(at.r + 1, at.c), 'Μόνιμοι Λχίες']] }]); const after = (await cells(buf, t.front)).out;
    expect(notes).toEqual([]); const c = at.c + 1;
    expect(after.get(A1(tot.r + 1, c))).toBe('=SUM(' + L(c) + first.r + ':' + L(c) + (last.r + 1) + ')');
    expect(after.get(A1(at.r + 2, at.c))).toBe('Δνείς');
    for (const [ref, v] of before) { const a = rc(ref); if (a.r > at.r && a.r <= last.r && v.startsWith('=')) expect(after.get(A1(a.r + 1, a.c)), ref).toBe(v.replace(new RegExp('(?<=[A-Z])' + a.r + '(?!\\d)', 'g'), String(a.r + 1))); }
  });
  it('νέα στήλη δεξιά από την τελευταία της ομάδας: το σύνολο της ομάδας τη μετρά, η ένωση της ομάδας φτάνει ως αυτήν, το σύνολο της στήλης είναι δικό της', async () => {
    const t = await hk1(3); const b = await cells(t.buf, t.front); const before = b.out;
    const mag = rc(find(before, 'ΜΑΓΕΙΡ.')), grp = rc(find(before, 'ΚΩΛΥΟΜΕΝΟΙ')), first = rc(find(before, 'Επχοι')), tot = rc(find(before, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ'));
    const op: RowOp = { t: 'col', c: mag.c, n: 1, put: [[A1(mag.r, mag.c + 1), 'Καραντίνα']] };
    const { buf, notes } = await rowOpsRun(t.buf, t.front, [op]); const a = await cells(buf, t.front); const after = a.out;
    expect(notes).toEqual([]);
    expect(after.get(A1(mag.r, mag.c + 1))).toBe('ΚΑΡΑΝΤΙΝΑ'); expect(after.get(A1(mag.r, mag.c))).toBe('ΜΑΓΕΙΡ.');
    expect(before.get(A1(first.r, mag.c + 1))).toBe('=SUM(' + L(grp.c) + first.r + ':' + L(mag.c) + first.r + ')');
    expect(after.get(A1(first.r, mag.c + 2))).toBe('=SUM(' + L(grp.c) + first.r + ':' + L(mag.c + 1) + first.r + ')');
    expect(after.get(A1(tot.r, mag.c + 1))).toBe('=SUM(' + L(mag.c + 1) + first.r + ':' + L(mag.c + 1) + (tot.r - 1) + ')');
    expect(after.get(A1(tot.r, mag.c))).toBe('=SUM(' + L(mag.c) + first.r + ':' + L(mag.c) + (tot.r - 1) + ')');
    // «ΠΑΡΟΝΤΕΣ» = τα τρία σύνολα: δείχνει τα ίδια σύνολα στις νέες τους στήλες
    const pres = [...before].find(([ref, v]) => rc(ref).r === first.r && /^=[A-Z]+\d+-/.test(v))!;
    const moved = pres[1].replace(/[A-Z]+(?=\d)/g, x => { const k = x.split('').reduce((p, ch) => p * 26 + ch.charCodeAt(0) - 64, 0); return L(k > mag.c ? k + 1 : k); });
    expect(after.get(A1(first.r, rc(pres[0]).c + 1))).toBe(moved);
    const merge = (ws: ExcelJS.Worksheet, ref: string) => ((ws as any).model.merges as string[]).find(m => m.startsWith(ref + ':'));
    expect(merge(b.ws, A1(grp.r, grp.c))).toBe(A1(grp.r, grp.c) + ':' + A1(grp.r, mag.c + 1));
    expect(merge(a.ws, A1(grp.r, grp.c))).toBe(A1(grp.r, grp.c) + ':' + A1(grp.r, mag.c + 2));
    expect(a.ws.getCell(first.r, mag.c + 1).border).toEqual(b.ws.getCell(first.r, mag.c).border);   // η μορφή της παλιάς στήλης
  });
  it('το αρχείο της μονάδας δεν αλλάζει, και αλλαγή που δεν γίνεται σταματά με μήνυμα', async () => {
    const t = await hk1(3); const copy = Buffer.from(t.buf); await rowOpsRun(t.buf, t.front, [{ t: 'row', r: 9, n: 1 }]); expect(t.buf.equals(copy)).toBe(true);
    const wb = await Workbook.open(t.buf);
    await expect(applyRowOps(wb, t.front, [{ t: 'row', r: 900, n: 1 }])).rejects.toBeInstanceOf(RowOpError);
    await expect(applyRowOps(await Workbook.open(t.buf), t.front, [{ t: 'col', c: 200, n: 1 }])).rejects.toThrow(/δεν υπάρχει στο φύλλο/);
  });
});

describe('χάρτης προτύπου 4β: ετικέτα σε 2 γραμμές, κοινοί τύποι, περιοχή εκτύπωσης', () => {
  // 1 τίτλος · 2 επικεφαλίδες · 3–4 ΑΞΚΟΙ (ΠΑΡ, ΑΠ) · 5–6 ΟΠΛΙΤΕΣ (ΠΑΡ, ΑΠ) · 7 ΣΥΝΟΛΟ · 8 ΜΕΓΙΣΤΟ. Η στήλη E έχει ΕΝΑΝ κοινό τύπο για τις γραμμές 3–6.
  async function form() {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'ΑΝΑΦΟΡΑ';
    ['ΒΑΘΜΟΣ', '', 'Α', 'Β', 'ΣΥΝ'].forEach((t, i) => { if (t) ws.getCell(2, i + 1).value = t; });
    ws.mergeCells('A3:A4'); ws.getCell('A3').value = 'ΑΞΚΟΙ'; ws.mergeCells('A5:A6'); ws.getCell('A5').value = 'ΟΠΛΙΤΕΣ';
    for (const r of [3, 5]) { ws.getCell(r, 2).value = 'ΠΑΡ'; ws.getCell(r + 1, 2).value = 'ΑΠ'; }
    ws.fillFormula('E3:E6', 'C3+D3', [0, 0, 0, 0]);
    ws.getCell('A7').value = 'ΣΥΝΟΛΟ ΠΑΡ'; ws.getCell('C7').value = { formula: 'C3+C5', result: 0 }; ws.getCell('D7').value = { formula: 'D3+D5', result: 0 }; ws.getCell('E7').value = { formula: 'SUM(E3:E6)', result: 0 };
    ws.getCell('A8').value = 'ΜΕΓΙΣΤΟ'; ws.getCell('C8').value = { formula: 'MAX(C3,C5)', result: 0 }; ws.getCell('D8').value = { formula: 'IF(C6>0,1,0)', result: 0 };
    ws.getRow(5).height = 31; ws.getCell('C5').border = { top: { style: 'medium' } }; ws.pageSetup.printArea = 'A1:E8';
    return Buffer.from(await wb.xlsx.writeBuffer());
  }
  it('2 νέες γραμμές κάτω από ετικέτα 2 γραμμών: ένωση, μορφή και τύποι όπως της παλιάς· ο κοινός τύπος γράφεται για κάθε νέα γραμμή· τα σύνολα τις μετρούν', async () => {
    const buf = await form(); const { buf: out, notes } = await rowOpsRun(buf, 'Φ', [{ t: 'row', r: 5, n: 2, put: [['A7', 'Έφεδροι']] }]); const a = await cells(out, 'Φ'); const m = a.out;
    expect(m.get('A7')).toBe('ΕΦΕΔΡΟΙ'); expect(m.get('A5')).toBe('ΟΠΛΙΤΕΣ'); expect(m.get('B7')).toBeUndefined(); expect(m.get('B8')).toBeUndefined();   // τα κείμενα της παλιάς δεν αντιγράφονται
    expect(((a.ws as any).model.merges as string[]).sort()).toEqual(['A3:A4', 'A5:A6', 'A7:A8']);
    expect([3, 4, 5, 6, 7, 8].map(r => m.get('E' + r))).toEqual([3, 4, 5, 6, 7, 8].map(r => '=C' + r + '+D' + r));
    expect(m.get('A9')).toBe('ΣΥΝΟΛΟ ΠΑΡ'); expect(m.get('C9')).toBe('=C3+C5+C7'); expect(m.get('D9')).toBe('=D3+D5+D7'); expect(m.get('E9')).toBe('=SUM(E3:E8)');
    expect(a.ws.getRow(7).height).toBe(31); expect(a.ws.getCell('C7').border).toEqual(a.ws.getCell('C5').border);
    expect(a.ws.pageSetup.printArea).toBe('A1:E10');
    // ό,τι δεν είναι άθροισμα μένει όπως ήταν και η οθόνη λέει στον χρήστη ποια κελιά να δει
    expect(m.get('C10')).toBe('=MAX(C3,C5)'); expect(m.get('D10')).toBe('=IF(C6>0,1,0)'); expect([...notes].sort()).toEqual(['C10', 'D10']);
  });
  it('η σημείωση ακολουθεί το κελί της στις επόμενες αλλαγές· νέα στήλη αριθμών: το σύνολο της γραμμής τη μετρά και το σύνολο της στήλης είναι δικό της', async () => {
    const buf = await form(); const { buf: out, notes } = await rowOpsRun(buf, 'Φ', [{ t: 'row', r: 5, n: 2 }, { t: 'row', r: 1, n: 1 }, { t: 'col', c: 4, n: 1, put: [['E3', 'Γ']] }]);
    const a = await cells(out, 'Φ'); const m = a.out;
    expect(m.get('C11')).toBe('=MAX(C4,C6)'); expect(m.get('E3')).toBe('Γ'); expect(m.get('F3')).toBe('ΣΥΝ');
    expect([4, 5, 6, 7, 8, 9].map(r => m.get('F' + r))).toEqual([4, 5, 6, 7, 8, 9].map(r => '=C' + r + '+D' + r + '+E' + r));
    expect(m.get('D10')).toBe('=D4+D6+D8'); expect(m.get('E10')).toBe('=E4+E6+E8'); expect(m.get('F10')).toBe('=SUM(F4:F9)');
    expect(m.get('D11')).toBe('=IF(C7>0,1,0)'); expect(m.get('E11')).toBe('=IF(C7>0,1,0)');   // ο τύπος της παλιάς στήλης διαβάζει άλλη στήλη: αντιγράφεται όπως είναι και ο χρήστης το βλέπει
    expect([...notes].sort()).toEqual(['C11', 'D11', 'E11']); expect(a.ws.pageSetup.printArea).toBe('A1:F11');
  });
  it('νέα στήλη δεξιά από την τελευταία της περιοχής εκτύπωσης: η περιοχή φτάνει ως αυτήν· στήλη συνόλων αντιγράφεται με τον ίδιο τύπο και σημείωση', async () => {
    const buf = await form(); const { buf: out, notes } = await rowOpsRun(buf, 'Φ', [{ t: 'col', c: 5, n: 1, put: [['F2', 'Σύνολο 2']] }]); const a = await cells(out, 'Φ');
    expect(a.ws.pageSetup.printArea).toBe('A1:F8'); expect(a.out.get('F2')).toBe('ΣΥΝΟΛΟ 2'); expect(a.out.get('F3')).toBe('=C3+D3'); expect(a.out.get('F7')).toBe('=SUM(F3:F6)');
    expect([...notes].sort()).toEqual(['F3', 'F4', 'F5', 'F6']);
  });
});

// ---- η ροή μέσα από το main, με το HK6 (οι λέξεις της εφαρμογής, 2 δικές στήλες)
const D = '2026-10-27'; let seq = 0; const ctx: Ctx = { today: D, newId: () => 'u' + ++seq };
const hkState = (seed: number) => genHkState(seed, { nofixed: true, plainRanks: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmgrow-')); let nDir = 0;
const dirOf = () => { const d = path.join(tmp, 'd' + ++nDir); fs.mkdirSync(d, { recursive: true }); return d; };
const put = (dir: string, name: string, buf: Buffer) => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };
const sheetOf = (m: MapModel): HkSheet => ({ texts: m.texts, fx: m.fx, kids: m.kids });
const refOf = (m: MapModel, text: string) => Object.keys(m.texts).find(k => m.texts[k] === text)!;
function hkWant(s: AppState, x: { rows: string[]; col: string }): number {
  const hk = hkaiCounts(s, D); let n = 0;
  for (const r of x.rows) {
    const y = hk.rank[r]; if (!y) continue;
    if (x.col === 'placed') n += y.n - y.attached; else if (x.col === 'attached') n += y.attached; else if (x.col === 'n') n += y.n; else for (const k of x.col.split('+')) n += y.c[k] || 0;
  }
  return n;
}
// HK6 με μία νέα στήλη δεξιά από το «ΣΕ ΑΛΛΗ ΜΟΝΑΔΑ» (η τελευταία του «ΣΥΝΟΛΟ ΑΠΟΝΤΩΝ») που μετρά τις ειδικές άδειες, και μία νέα γραμμή κάτω από τους
// «Δεκανείς» που μετρά τους στρατιώτες· ο χάρτης έτοιμος, όπως μένει μετά το «Αποθήκευση και χρήση»
async function hkGrown(seed: number) {
  const t = await hk6(seed); const s = hkState(seed); const dir = dirOf(); const keep = path.join(dir, TPL_FOLDER); const f = put(dir, 'hkai.xlsx', t.buf);
  const m0 = (await hkModelOf(f, s, undefined, keep)).model; const a = refRC(refOf(m0, 'ΣΕ ΑΛΛΗ ΜΟΝΑΔΑ')), b = refRC(refOf(m0, 'Δεκανείς'));
  const newCol = rcRef(a.r, a.c + 1), newRow = rcRef(b.r + 1, b.c);
  const ops: RowOp[] = [{ t: 'col', c: a.c, n: 1, put: [[newCol, 'Αιμοδοσία']] }, { t: 'row', r: b.r, n: 1, put: [[newRow, 'Έφεδροι']] }];
  const { model } = await hkModelOf(f, s, undefined, keep, false, ops); const sh = sheetOf(model);
  const mine: MapHead[] = [{ ref: newCol, t: 'col', col: { t: 'state', keys: ['eid'] } }, { ref: newRow, t: 'who', row: { keys: [R.STR] } }];
  const read = [...(model.heads || []).filter(h => h.ref !== newCol && h.ref !== newRow), ...mine];
  const heads: MapHead[] = [...read, ...askHeads(read, sh).map((x): MapHead => ({ ref: x.ref, t: 'skip' }))];
  const req = { kind: 'hkai' as const, sheet: model.sheet, phase: model.phase, slots: crossSlots(crossCells(heads, sh)), skip: [], heads, ops };
  const map = draftMap({ ...req, done: true }, model.hash, { id: 'g1', name: model.name, done: true });
  await keepCopy(keep, model.hash, t.buf);   // όπως το map:save του main
  // πού είναι στο αρχείο που βγαίνει ένα κελί του εντύπου της μονάδας
  const at = (r: number, c: number) => A1(r > b.r ? r + 1 : r, c > a.c ? c + 1 : c);
  return { t, s, st: apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state, dir, keep, f, m0, model, sh, ops, req, map, a, b, newCol, newRow, at };
}
// οι αριθμοί της μέρας: κάθε κελί της αλήθειας του εντύπου στη νέα του θέση, η νέα στήλη (ειδικές άδειες) και η νέα γραμμή (στρατιώτες)
async function grownOk(data: Buffer, g: Awaited<ReturnType<typeof hkGrown>>, at = g.at) {
  const { t, s, a, b } = g; const got = (await cells(data, t.front)).out; let seen = 0, col = 0, row = 0; const num = (n: number) => (n ? String(n) : undefined);
  const right = (ref: string) => { const y = refRC(ref); return rcRef(y.r, y.c + 1); }, below = (ref: string) => { const y = refRC(ref); return rcRef(y.r + 1, y.c); };
  for (const x of t.truth) { const w = x.col === 'EMPTY' ? 0 : hkWant(s, x); if (w) seen++; expect(got.get(at(x.r, x.c)), A1(x.r, x.c)).toBe(num(w)); }
  for (const x of t.truth.filter(y => y.c === a.c)) { const w = hkWant(s, { rows: x.rows, col: 'eid' }); if (w) col++; expect(got.get(right(at(x.r, a.c))), 'νέα στήλη ' + x.r).toBe(num(w)); }
  for (const x of t.truth.filter(y => y.r === b.r)) { const w = x.col === 'EMPTY' ? 0 : hkWant(s, { rows: [R.STR], col: x.col }); if (w) row++; expect(got.get(below(at(b.r, x.c))), 'νέα γραμμή ' + x.c).toBe(num(w)); }
  expect(got.get(below(right(at(b.r, a.c))))).toBe(num(hkWant(s, { rows: [R.STR], col: 'eid' })));   // εκεί που η νέα γραμμή συναντά τη νέα στήλη
  expect(seen).toBeGreaterThan(3); expect(col).toBeGreaterThan(0); expect(row).toBeGreaterThan(1);
  return got;
}

describe('χάρτης προτύπου 4β: από την οθόνη ως το αρχείο που βγαίνει (ΗΚΑΙ)', () => {
  it('το main δίνει το έντυπο ΜΕΤΑ τις αλλαγές: οι νέοι τίτλοι θέλουν απάντηση, τα κείμενα από κάτω και δεξιά έχουν πάει στη νέα τους θέση', async () => {
    const g = await hkGrown(1); const { m0, model, a, b, newCol, newRow } = g;
    expect(model.ops).toEqual(g.ops); expect(model.opNotes).toBeUndefined(); expect(model.hash).toBe(m0.hash); expect(m0.ops).toBeUndefined();
    expect(model.texts[newCol]).toBe('ΑΙΜΟΔΟΣΙΑ'); expect(model.texts[newRow]).toBe('ΕΦΕΔΡΟΙ');
    for (const [ref, text] of Object.entries(m0.texts)) { const x = refRC(ref); expect(model.texts[g.at(x.r, x.c)], ref).toBe(text); }
    expect(Object.keys(model.texts)).toHaveLength(Object.keys(m0.texts).length + 2);
    const ask = askHeads((model.heads || []).filter(h => h.ref !== newCol && h.ref !== newRow), g.sh).map(x => x.ref); expect(ask).toContain(newCol); expect(ask).toContain(newRow);
    // τα κελιά με τύπο: τα παλιά στη νέα τους θέση και τα νέα (σύνολα της νέας γραμμής, «ΓΕΝΙΚΟ ΣΥΝΟΛΟ» της νέας στήλης)
    const moved = m0.fx.map(ref => { const x = refRC(ref); return g.at(x.r, x.c); }); for (const ref of moved) expect(model.fx, ref).toContain(ref);
    const tot = refRC(refOf(m0, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ')).r; expect(model.fx).toContain(A1(tot + 1, a.c + 1));
    expect(model.fx.filter(ref => refRC(ref).r === b.r + 1)).toHaveLength(m0.fx.filter(ref => refRC(ref).r === b.r).length);
    expect(model.fx).toHaveLength(m0.fx.length + 1 + m0.fx.filter(ref => refRC(ref).r === b.r).length);
    // HK1: οι ενώσεις των ομάδων, για να ξέρει η οθόνη πόσες στήλες πιάνει μια ετικέτα
    const t1 = await hk1(2); const m1 = (await hkModelOf(put(g.dir, 'hk1.xlsx', t1.buf), g.s)).model; expect(m1.spans![refOf(m1, 'ΚΩΛΥΟΜΕΝΟΙ')]).toEqual([1, 5]); expect(m1.spans![refOf(m1, 'ΒΑΘΜΟΙ')]).toEqual([2, 1]);
    await expect(hkModelOf(g.f, g.s, undefined, undefined, false, [{ t: 'row', r: 0, n: 1 } as RowOp])).rejects.toThrow('Οι αλλαγές του εντύπου έχουν λάθος μορφή');
  }, 60000);
  it('δοκιμή, αποθήκευση, εξαγωγή: οι αριθμοί της μέρας στα νέα κελιά, τα σύνολα μετρούν τη νέα γραμμή και τη νέα στήλη, το αρχείο της μονάδας ίδιο', async () => {
    for (const seed of [1, 2, 3]) {
      const g = await hkGrown(seed); const { t, s, st, a, b, map } = g; expect(map.ops).toEqual(g.ops);
      const tried = await mapTry(t.buf, s, { ...g.req, date: D }); expect(tried.refused).toEqual([]); expect(tried.written).toBe(g.req.slots.length); await grownOk(tried.data, g);
      const got = await grownOk((await fillHkai(t.buf, st, D, { front: t.front })).data, g);
      const before = (await cells(t.buf, t.front)).out; const first = refRC(refOf(g.m0, 'Επίλαρχοι')).r, tot = refRC(refOf(g.m0, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ')).r, ka = refRC(refOf(g.m0, 'ΚΑΝΟΝΙΚΕΣ')).c;
      expect(before.get(A1(first, a.c + 1))).toBe('=SUM(' + L(ka) + first + ':' + L(a.c) + first + ')');
      expect(got.get(A1(first, a.c + 2))).toBe('=SUM(' + L(ka) + first + ':' + L(a.c + 1) + first + ')');               // «ΣΥΝΟΛΟ ΑΠΟΝΤΩΝ»: μετρά και τη νέα στήλη
      expect(got.get(A1(b.r + 1, a.c + 2))).toBe('=SUM(' + L(ka) + (b.r + 1) + ':' + L(a.c + 1) + (b.r + 1) + ')');     // … και στη νέα γραμμή
      expect(got.get(A1(tot + 1, a.c + 1))).toBe('=SUM(' + L(a.c + 1) + first + ':' + L(a.c + 1) + tot + ')');           // «ΓΕΝΙΚΟ ΣΥΝΟΛΟ» της νέας στήλης, με τη νέα γραμμή μέσα
      expect(got.get(A1(tot + 1, a.c))).toBe('=SUM(' + L(a.c) + first + ':' + L(a.c) + tot + ')');
      expect(got.get(g.newCol)).toBe('ΑΙΜΟΔΟΣΙΑ'); expect(got.get(g.newRow)).toBe('ΕΦΕΔΡΟΙ');
      expect(fs.readFileSync(g.f).equals(t.buf)).toBe(true);
    }
  }, 120000);
  it('ξανά άνοιγμα: ο χάρτης με τις αλλαγές του και το ίδιο πρόχειρο· αναίρεση της τελευταίας αλλαγής: το πρόχειρο γυρίζει στις παλιές γραμμές', async () => {
    const g = await hkGrown(2); const again = (await hkModelOf(g.f, g.st, undefined, g.keep)).model;
    expect(again.saved!.ops).toEqual(g.ops); expect(again.ops).toEqual(g.ops); expect(again.moved).toBeUndefined(); expect(again.texts).toEqual(g.model.texts);
    const d = hkDraftOf(again.saved!, sheetOf(again)); expect(d.heads.map(h => h.ref).sort()).toEqual(g.req.heads.map(h => h.ref).sort()); expect(d.own).toEqual([]); expect(d.off).toEqual([]);
    const back = hkShift(d, backOp(g.ops[1])); const one = (await hkModelOf(g.f, g.s, undefined, undefined, false, [g.ops[0]])).model;
    expect(back.heads.some(h => h.ref === g.newRow && h.t === 'who' && h.row.keys[0] === R.STR)).toBe(false); expect(back.heads).toHaveLength(d.heads.length - 1);
    for (const h of back.heads) expect(one.texts[h.ref], h.ref).toBeTruthy();   // κάθε επικεφαλίδα του πρόχειρου είναι πάλι πάνω στην ετικέτα της
  }, 60000);
});

describe('χάρτης προτύπου 4β: «Αποθήκευση αντιγράφου ως…» και «Το αρχείο άλλαξε»', () => {
  it('το αντίγραφο = το έντυπο της μονάδας με τις αλλαγές, χωρίς αριθμούς· όταν γίνει το αρχείο της μονάδας, ο χάρτης ισχύει χωρίς τις αλλαγές και χωρίς προειδοποίηση', async () => {
    const g = await hkGrown(1); const { t, st, keep, map } = g; const copy = await mapCopy(g.f, t.front, g.ops); expect(fs.readFileSync(g.f).equals(t.buf)).toBe(true);
    const c = (await cells(copy, t.front)).out; expect(c.get(g.newCol)).toBe('ΑΙΜΟΔΟΣΙΑ'); expect(c.get(g.newRow)).toBe('ΕΦΕΔΡΟΙ'); for (const x of g.req.slots) expect(c.get(x.ref), x.ref).toBeUndefined();
    await expect(mapCopy(g.f, t.front, [{ t: 'row', r: 9, n: 99 }])).rejects.toThrow('Οι αλλαγές του εντύπου έχουν λάθος μορφή');
    await expect(mapCopy(g.f, t.front, [{ t: 'row', r: 900, n: 1 }])).rejects.toBeInstanceOf(RowOpError);
    // η μονάδα κρατά το αντίγραφο ως δικό της αρχείο
    const { ops: _ops, ...flat } = map; const hash = tplHash(copy);
    const src = await mapSource(keep, 'hkai', copy, st, 'hkai'); expect(src).toEqual({ map: { ...flat, hash } });
    await grownOk((await fillHkai(copy, st, D, { front: t.front, cellMap: src.map })).data, g);
    const m = (await hkModelOf(put(g.dir, 'hkai.xlsx', copy), st, undefined, keep)).model;
    expect(m.moved).toBeUndefined(); expect(m.ops).toBeUndefined(); expect(m.saved!.ops).toBeUndefined(); expect(m.saved!.slots).toEqual(map.slots); expect(m.saved!.heads).toEqual(map.heads); expect(m.texts).toEqual(g.model.texts);
    // … και μια εξαγωγή μιας μέρας (με αριθμούς στα κελιά του χάρτη) είναι το ίδιο έντυπο
    const day = (await fillHkai(t.buf, st, D, { front: t.front })).data; expect(await mapSource(keep, 'hkai', day, st, 'hkai')).toEqual({ map: { ...flat, hash: tplHash(day) } });
  }, 60000);
  it('η μονάδα έβαλε 2 γραμμές πάνω από τον πίνακα: οι αλλαγές γράφονται για τις νέες γραμμές, μαζί με τους τίτλους τους, και τα κελιά ακολουθούν', async () => {
    const g = await hkGrown(3); const { t, st, keep, map, a, b } = g; const wb = await Workbook.open(t.buf); (await wb.sheet(t.front)).insertRows(1, 2, 1, wb); const now = await wb.save();
    const src = await mapSource(keep, 'hkai', now, st, 'hkai'); expect(src.copy?.equals(t.buf)).toBe(true); expect(src.warn).toMatch(/^Το αρχείο «hkai» άλλαξε\./);
    await grownOk((await fillHkai(src.copy!, st, D, { front: t.front })).data, g);   // ώσπου να δει ο χρήστης την αλλαγή: το έντυπο όπως ήταν, με τη νέα γραμμή και στήλη
    const m = (await hkModelOf(put(g.dir, 'hkai.xlsx', now), st, undefined, keep)).model; const mv = m.moved!;
    expect(mv.lost).toEqual([]); expect(mv.same).toBe(0); expect(mv.moved).toHaveLength(map.slots.length);
    expect(m.saved!.ops).toEqual([{ t: 'col', c: a.c, n: 1, put: [[rcRef(a.r + 2, a.c + 1), 'Αιμοδοσία']] }, { t: 'row', r: b.r + 2, n: 1, put: [[rcRef(b.r + 3, b.c), 'Έφεδροι']] }]);
    expect(m.ops).toEqual(m.saved!.ops); expect(m.saved!.slots.map(x => x.ref)).toEqual(map.slots.map(x => { const y = refRC(x.ref); return rcRef(y.r + 2, y.c); }));
    expect(m.texts[rcRef(a.r + 2, a.c + 1)]).toBe('ΑΙΜΟΔΟΣΙΑ'); expect(m.texts[rcRef(b.r + 3, b.c)]).toBe('ΕΦΕΔΡΟΙ');
    const done = draftMap({ kind: 'hkai', sheet: t.front, phase: m.phase, slots: m.saved!.slots, skip: [], heads: m.saved!.heads, ops: m.saved!.ops, done: true }, m.hash, { id: 'g2', name: 'hkai', done: true });
    const st2 = apply(st, { t: 'setCellMap', map: done, drop: [map.id], text: 'x' }, ctx).state;
    await grownOk((await fillHkai(now, st2, D, { front: t.front })).data, g, (r, c) => { const ref = refRC(g.at(r, c)); return rcRef(ref.r + 2, ref.c); });
  }, 60000);
});
