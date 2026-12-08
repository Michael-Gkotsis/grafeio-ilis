// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Λόγοι κίνησης με κωδικό και «Μετρά ως» (Michael, 1/12): ο νέος λόγος κρατά τον στρατιώτη σε δύναμη (κατάσταση APS με kind = ο λόγος),
// ο κωδικός φαίνεται στο Ημερολόγιο κωλυομένων και στον Έλεγχο υπηρεσιών (οθόνη = Excel), μένει αφού γυρίσει· οι παλιές κινήσεις «Εκτός δύναμης»
// δείχνουν «-» και μετά την επιστροφή· ο Έλεγχος υπηρεσιών δείχνει όσους ήταν σε δύναμη τον μήνα. Μόνο ψεύτικα ονόματα.
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { hkaiAdikLines, linesText } from '../src/shared/hkaiText';
import { cellOf, autoCell } from '../src/shared/imer';
import { dayCell, monthPeople } from '../src/core/duty/dayCell';
import { hkaiClassify, strengthOf, statusesOn } from '../src/shared/rules';
import { LEAVE_AWAY_NO_COL, LEAVE_NO_COL, live, listRows, moveChoice, moveCode, moveCodeDefault, moveEffect, type ListItem } from '../src/shared/ranks';
import { dutyCheck } from '../src/main/excel';
import { Workbook } from '../src/main/xlsx';
import { checkSheet } from '../src/renderer/sheets';
import { fakeState } from './fixtures';

const TODAY = '2026-11-13'; const YM = '2026-11';
let n = 0;
const at = (today: string): Ctx => ({ today, newId: () => 'k' + ++n });
const run = (s: AppState, c: Command, today = TODAY) => apply(s, c, at(today)).state;
const WHYS: ListItem[] = [
  { name: 'ΣΧΟΛΕΙΟ', col: LEAVE_AWAY_NO_COL }, { name: 'ΕΚΠΑΙΔΕΥΣΗ', col: 'ekp', code: 'ΕΚΠ' }, { name: 'ΣΕΜΙΝΑΡΙΟ', col: LEAVE_NO_COL, code: 'ΣΕΜ' },
  { name: 'ΝΟΣΗΛΕΙΑ ΣΕ 401', col: 'out' }, { name: 'ΠΑΛΙΟΣ' }
];
function mk(): AppState {
  let s = run(fakeState(5), { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
  s = run(s, { t: 'setSettings', settings: { lists: { ...(s.settings.lists || {}), moveWhys: { add: WHYS } } }, text: 'λόγοι' });
  return s;
}
const L = (s: AppState) => s.settings.lists;

describe('Λόγοι κίνησης: ρυθμίσεις', () => {
  it('προεπιλογές: οι βασικοί και οι παλιοί λόγοι χωρίς επιλογή είναι «Εκτός δύναμης» και χωρίς κωδικό', () => {
    const s = mk();
    for (const w of ['ΜΕΤΑΘΕΣΗ', 'ΑΠΟΛΥΣΗ', 'ΠΑΛΙΟΣ', 'ΝΟΣΗΛΕΙΑ ΣΕ 401', 'ΑΓΝΩΣΤΟΣ']) expect(moveChoice(w, L(s)), w).toBe('out');
    expect(moveCode('ΜΕΤΑΘΕΣΗ', L(s))).toBe(''); expect(moveCode('ΠΑΛΙΟΣ', L(s))).toBe('');
    expect(listRows(L(s), 'moveWhys').map(r => r.name)).toContain('ΣΧΟΛΕΙΟ');
  });
  it('κωδικός: ό,τι έγραψες, αλλιώς από το όνομα (ΣΧΟΛΕΙΟ → ΣΧΟΛ)· στήλη που δεν υπάρχει = «πουθενά»', () => {
    const s = mk();
    expect(moveCodeDefault('ΣΧΟΛΕΙΟ')).toBe('ΣΧΟΛ'); expect(moveCodeDefault('Νοσηλεία σε 401')).toBe('ΝΟΣΗ401');
    expect(moveCode('σχολείο', L(s))).toBe('ΣΧΟΛ'); expect(moveCode('ΕΚΠΑΙΔΕΥΣΗ', L(s))).toBe('ΕΚΠ');
    expect(moveChoice('ΣΧΟΛΕΙΟ', L(s))).toBe(LEAVE_AWAY_NO_COL); expect(moveChoice('ΕΚΠΑΙΔΕΥΣΗ', L(s))).toBe('ekp');
    const bad = { ...L(s), moveWhys: { add: [{ name: 'Χ', col: 'u99' }] } };
    expect(moveChoice('Χ', bad)).toBe(LEAVE_AWAY_NO_COL);
    expect(moveEffect('ΣΧΟΛΕΙΟ', L(s))).toMatch(/Μένει σε δύναμη, απών στην εφαρμογή/);
  });
});

describe('Κίνηση με λόγο που μένει σε δύναμη', () => {
  it('«Απών, πουθενά»: σε δύναμη, απών στη Δύναμη, σε καμία στήλη ΗΚΑΙ, χωρίς γραμμή στο 6. ΛΟΙΠΑ, χωρίς υπηρεσία', () => {
    let s = mk(); s.guards = { '2026-11-20': { a: 1 } };
    const r = apply(s, { t: 'addMove', pid: 1, dir: 'out', why: 'σχολείο', where: 'ΣΣΕ', on: TODAY }, at(TODAY)); s = r.state;
    expect(s.people[0].active).toBe(true); expect(s.people[0].outOn).toBeUndefined();
    expect(s.statuses.filter(x => x.type === 'APS')).toEqual([expect.objectContaining({ pid: 1, kind: 'ΣΧΟΛΕΙΟ', from: TODAY, open: true, note: 'ΣΣΕ' })]);
    expect(s.people[0].moves![0]).toMatchObject({ dir: 'out', why: 'ΣΧΟΛΕΙΟ', done: true, st: s.statuses[0].id });
    expect(Object.values(s.guards['2026-11-20'] || {})).not.toContain(1);   // καμία υπηρεσία όσο λείπει
    const st = strengthOf(s, TODAY); expect(st.absent).toBe(1);
    const w = hkaiClassify(s, TODAY); expect(w.who.find(x => x.p?.id === 1)!.col).toBeNull(); expect(w.noCol.map(x => x.p.id)).toEqual([1]);
    expect(linesText(hkaiAdikLines(s, TODAY))).toBe('');
  });
  it('στήλη ΗΚΑΙ: απών εκεί και γραμμή «ΣΕ <ΛΟΓΟΣ> (<ΠΟΥ>)» στο 6. ΛΟΙΠΑ· την ημέρα επιστροφής η γραμμή «ΕΠΕΣΤΡΕΨΕ»', () => {
    let s = mk(); s = run(s, { t: 'addMove', pid: 2, dir: 'out', why: 'Εκπαίδευση', where: 'ΣΣΕ', on: TODAY, back: '2026-11-18' });
    expect(s.statuses[0]).toMatchObject({ type: 'APS', kind: 'ΕΚΠΑΙΔΕΥΣΗ', from: TODAY, to: '2026-11-17' });
    expect(s.statuses[0].open).toBeFalsy();
    expect(hkaiClassify(s, TODAY).who.find(x => x.p?.id === 2)!.col).toBe('ekp');
    expect(strengthOf(s, TODAY).absent).toBe(1);
    expect(linesText(hkaiAdikLines(s, TODAY))).toMatch(/ΣΕ ΕΚΠΑΙΔΕΥΣΗ ΤΗΝ .* \(ΣΣΕ\)\.$/);
    expect(linesText(hkaiAdikLines(s, '2026-11-18'))).toMatch(/ΕΠΕΣΤΡΕΨΕ ΤΗΝ .* ΑΠΟ ΕΚΠΑΙΔΕΥΣΗ\.$/);
    expect(hkaiClassify(s, '2026-11-18').who.find(x => x.p?.id === 2)!.col).toBeNull();
    expect(strengthOf(s, '2026-11-18').absent).toBe(0);
    expect(s.people[1].moves!.map(m => [m.dir, m.on, m.done])).toEqual([['out', TODAY, true], ['in', '2026-11-18', true]]);
  });
  it('«Παρών»: μετρά παρών, σε καμία στήλη, χωρίς γραμμή στο 6. ΛΟΙΠΑ, αλλά χωρίς υπηρεσία', () => {
    let s = mk(); s.guards = { '2026-11-20': { a: 3 } };
    s = run(s, { t: 'addMove', pid: 3, dir: 'out', why: 'ΣΕΜΙΝΑΡΙΟ', on: TODAY });
    expect(strengthOf(s, TODAY).absent).toBe(0);
    expect(hkaiClassify(s, TODAY).who.find(x => x.p?.id === 3)!.col).toBeNull(); expect(hkaiClassify(s, TODAY).noCol).toEqual([]);
    expect(linesText(hkaiAdikLines(s, TODAY))).toBe('');
    expect(Object.values(s.guards['2026-11-20'] || {})).not.toContain(3);
    expect(statusesOn(live(s), 3, TODAY).map(x => x.type)).toEqual(['APS']);
  });
  it('«Εκτός δύναμης» (και οι παλιοί λόγοι): όπως πάντα, χωρίς κατάσταση', () => {
    let s = mk(); s = run(s, { t: 'addMove', pid: 4, dir: 'out', why: 'Νοσηλεία σε 401', on: TODAY }); s = run(s, { t: 'addMove', pid: 5, dir: 'out', why: 'Παλιός', on: TODAY });
    expect(s.people[3]).toMatchObject({ active: false, outOn: TODAY }); expect(s.people[4].active).toBe(false); expect(s.statuses).toEqual([]);
  });
  it('επιστροφή από την καρτέλα κλείνει το «έως»· αναίρεση της κίνησης σβήνει την κατάσταση', () => {
    const s0 = mk(); const r = apply(s0, { t: 'addMove', pid: 1, dir: 'out', why: 'ΣΧΟΛΕΙΟ', on: '2026-11-10' }, at(TODAY));
    expect(r.state.statuses).toHaveLength(1); expect(r.undoable).not.toBe(false);
    const back = apply(r.state, { t: 'addMove', pid: 1, dir: 'in', on: '2026-11-16' }, at(TODAY)).state;
    expect(back.statuses[0]).toMatchObject({ from: '2026-11-10', to: '2026-11-15' }); expect(back.statuses[0].open).toBeFalsy();
    expect(back.people[0].moves!.map(m => [m.dir, m.on])).toEqual([['out', '2026-11-10'], ['in', '2026-11-16']]);
    expect(() => apply(back, { t: 'addMove', pid: 1, dir: 'in', on: '2026-11-17' }, at(TODAY))).toThrow(/ήδη σε δύναμη/);
    // επιστροφή πριν ή την ίδια μέρα με την έναρξη: σαν να μην έγινε η κίνηση
    const none = apply(r.state, { t: 'addMove', pid: 1, dir: 'in', on: '2026-11-10' }, at(TODAY)).state;
    expect(none.statuses).toEqual([]); expect(none.people[0].moves).toEqual([]);
  });
  it('η Απόσπαση μένει όπως ήταν: κατάσταση χωρίς kind, χωρίς ιστορικό κινήσεων', () => {
    const s = run(mk(), { t: 'addMove', pid: 1, dir: 'out', why: 'Απόσπαση', where: 'ΑΛΛΗ', on: TODAY });
    expect(s.statuses[0].kind).toBeUndefined(); expect(s.people[0].moves).toBeUndefined();
    expect(hkaiClassify(s, TODAY).who.find(x => x.p?.id === 1)!.col).toBe('allh');
  });
});

describe('Κωδικοί στα πλέγματα', () => {
  const stay = (): AppState => run(mk(), { t: 'addMove', pid: 1, dir: 'out', why: 'ΣΧΟΛΕΙΟ', on: '2026-11-05', back: '2026-11-09' });   // 05-08 σχολείο, γυρνά 09/11
  it('Ημερολόγιο κωλυομένων: ο κωδικός, Α για «Απών»· μένει αφού γυρίσει· Π για «Παρών»', () => {
    const s = stay(); const p = s.people[0];
    expect(cellOf(s, p, '2026-11-06')).toMatchObject({ code: 'ΣΧΟΛ', count: 'A' }); expect(cellOf(s, p, '2026-11-08').code).toBe('ΣΧΟΛ');
    expect(cellOf(s, p, '2026-11-09').code).toBe(''); expect(cellOf(s, p, '2026-11-04').code).toBe('');
    const q = run(mk(), { t: 'addMove', pid: 2, dir: 'out', why: 'ΣΕΜΙΝΑΡΙΟ', on: '2026-11-05', back: '2026-11-09' });
    expect(cellOf(q, q.people[1], '2026-11-06')).toMatchObject({ code: 'ΣΕΜ', count: 'P' });
  });
  it('Εκτός δύναμης: «-» και μετά την επιστροφή (το κενό που υπήρχε)· πριν την έξοδο όχι', () => {
    let s = mk(); s = run(s, { t: 'addMove', pid: 4, dir: 'out', why: 'ΜΕΤΑΘΕΣΗ', on: '2026-11-05', back: '2026-11-09' });
    s = run(s, { t: 'applyMoves' }, '2026-11-09');
    const p = s.people[3]; expect(p.active).toBe(true);
    expect(autoCell(s, p, '2026-11-04')).toBeNull();   // μέρα πριν φύγει: σε δύναμη (το inOn είναι η επιστροφή, δεν κόβει τα παλιά)
    for (const d of ['2026-11-05', '2026-11-07', '2026-11-08']) expect(cellOf(s, p, d), d).toMatchObject({ code: '-', count: 'A' });
    expect(cellOf(s, p, '2026-11-09').code).toBe('');
    const r = apply(mk(), { t: 'setSettings', settings: { lists: { ...L(mk()), moveWhys: { add: [{ name: 'ΠΑΛΙΟΣ', code: 'ΠΑΛ' }] } } }, text: 'x' }, at(TODAY)).state;
    let t = run(r, { t: 'addMove', pid: 5, dir: 'out', why: 'ΠΑΛΙΟΣ', on: '2026-11-05', back: '2026-11-09' }); t = run(t, { t: 'applyMoves' }, '2026-11-09');
    expect(cellOf(t, t.people[4], '2026-11-06').code).toBe('ΠΑΛ');
  });
  it('Έλεγχος υπηρεσιών: οθόνη = Excel, με τον κωδικό και το «-», και μετά την επιστροφή', async () => {
    let s = stay(); s = run(s, { t: 'addMove', pid: 4, dir: 'out', why: 'ΜΕΤΑΘΕΣΗ', on: '2026-11-05', back: '2026-11-09' }); s = run(s, { t: 'applyMoves' }, '2026-11-09');
    const wb = await Workbook.open((await dutyCheck(s, YM)).data); const rows = await wb.values(wb.sheetNames()[0]); const h = rows[2]; const g = checkSheet(s, YM);
    const cell = (last: string, d: number) => String(rows.find(x => x[2] === last)![h.indexOf(String(d))] ?? '');
    const scr = (last: string, d: number) => String(g.rows.find(x => String(x[1]?.v).includes(last))![g.rows[1].length - 30 + d - 1]?.v ?? '');
    for (const pid of [1, 4]) for (let d = 1; d <= 30; d++) expect(scr(s.people[pid - 1].last, d), pid + ' ' + d).toBe(cell(s.people[pid - 1].last, d));
    expect([4, 5, 8, 9].map(d => cell(s.people[0].last, d))).toEqual(['', 'ΣΧΟΛ', 'ΣΧΟΛ', '']);
    expect([4, 5, 8, 9].map(d => cell(s.people[3].last, d))).toEqual(['', '-', '-', '']);
    expect(dayCell(s, live(s), 1, '2026-11-06', undefined, s.people[0])).toEqual({ text: 'ΣΧΟΛ', abs: true, move: true });
  });
  it('E2: ο Έλεγχος δείχνει όσους ήταν σε δύναμη τον μήνα, με «-» τις μέρες που λείπουν', async () => {
    let s = mk(); s = run(s, { t: 'addMove', pid: 5, dir: 'out', why: 'ΜΕΤΑΘΕΣΗ', on: '2026-11-10' }, '2026-11-10');
    s = { ...s, people: s.people.map(p => (p.id === 4 ? { ...p, active: false, outOn: '2026-10-20' } : p)) };   // έφυγε τον προηγούμενο μήνα
    expect(s.people[4].active).toBe(false);
    expect(monthPeople(s, ['2026-11-01', '2026-11-30']).map(p => p.id)).toEqual([1, 2, 3, 5]);
    expect(monthPeople(s, ['2026-10-01', '2026-10-31']).map(p => p.id)).toEqual([1, 2, 3, 4, 5]);
    const wb = await Workbook.open((await dutyCheck(s, YM)).data); const rows = await wb.values(wb.sheetNames()[0]); const h = rows[2];
    const r = rows.find(x => x[2] === s.people[4].last)!; expect(r).toBeTruthy(); expect([9, 10, 11].map(d => String(r[h.indexOf(String(d))] ?? ''))).toEqual(['', '-', '-']);
    expect(rows.find(x => x[2] === s.people[3].last)).toBeUndefined();
    const g = checkSheet(s, YM); expect(g.rows.filter(x => /\d/.test(String(x[0]?.v)) && x[1]).length).toBe(4);
    expect((await (await Workbook.open((await dutyCheck(s, '2026-10')).data)).values('ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ')).filter(x => x[2] === s.people[3].last)).toHaveLength(1);
  });
});
