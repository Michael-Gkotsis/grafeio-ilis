// biome-ignore-all format: dense test code, one line per check
// PR 2.28 (P-003 P-006 P-013 P-014 P-005 P-007 P-008): pure rules of the first set-up and of the names. Fake names only.
import { describe, expect, it } from 'vitest';
import { apply } from '../src/core/commands';
import { screenCadre } from '../src/core/cadre/rankOrder';
import { orderedCadre } from '../src/core/cadre/cadre';
import { planCadres } from '../src/core/excel-in/cadreRead';
import { parseRoster } from '../src/core/excel-in/roster';
import { guessHk, guessHkKnown } from '../src/core/people/hkRows';
import { siShort, siSubShown } from '../src/core/people/si';
import type { Cadre } from '../src/core/model/cadreRecord';
import { roomsShown } from '../src/renderer/features/person-edit/ui/RoomField';
import { startSteps } from '../src/renderer/pages/settings/model/startView';
import { DEFAULT_SETTINGS } from '../src/core/model/settings';
import { fakeState } from './fixtures';

const M = 'M', X = 'X', Pl = 'P', Y = 'Y'; // Latin letters that look Greek
const ctx = { today: '2026-12-10', newId: (() => { let n = 0; return () => 'z' + ++n; })() };
const cad = (id: string, rank: string, last: string, hk: string): Cadre => ({ id, rank, hk, last, first: 'ΧΡΗΣΤΟΣ', active: true }) as Cadre;

describe('P-003: «Αρχή» δείχνει ✓ μόνο μετά την αποθήκευση', () => {
  const fresh = { ...DEFAULT_SETTINGS, sources: {} };
  it('σε νέα εφαρμογή τα παραδείγματα δεν είναι ✓ και φαίνονται ως παράδειγμα', () => {
    const [unit, rooms] = startSteps(fresh);
    expect(unit).toMatchObject({ done: false, example: true });
    expect(rooms).toMatchObject({ done: false, example: true });
  });
  it('μετά την αποθήκευση της κάρτας μονάδας (unitSaved) το βήμα είναι ✓ και δεν είναι παράδειγμα', () => {
    expect(startSteps({ ...fresh, unitSaved: true })[0]).toMatchObject({ done: true });
    expect(startSteps({ ...fresh, unitSaved: true })[0].example).toBeUndefined();
  });
  it('μια μονάδα που άλλαξε τα κείμενα πριν υπάρξει το σημάδι μένει ✓', () => {
    expect(startSteps({ ...fresh, unitName: '5ης ΙΛΗΣ' })[0].done).toBe(true);
  });
  it('οι θάλαμοι είναι ✓ όταν υπάρχουν αποθηκευμένοι θάλαμοι', () => {
    expect(startSteps({ ...fresh, rooms: { n: 10, per: 5 } })[1]).toMatchObject({ done: true });
  });
  it('μια μονάδα σε χρήση (έχει στρατιώτες) με τα αρχικά κείμενα μένει ✓ χωρίς «Παράδειγμα»', () => {
    const [unit, rooms] = startSteps(fresh, true);
    expect(unit).toMatchObject({ done: true });
    expect(rooms).toMatchObject({ done: true });
    expect(unit.example).toBeUndefined();
    expect(rooms.example).toBeUndefined();
  });
});

describe('P-006: λατινικά γράμματα στα ονόματα', () => {
  it('η εισαγωγή Δυναμολογίου γράφει ελληνικά και μετρά τα ονόματα που διορθώθηκαν', () => {
    const rows = [['ΣΥΝΟΛΙΚΟ ΔΥΝΑΜΟΛΟΓΙΟ'], [], ['Α/Α', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΠΑΤΡΩΝΥΜΟ', 'ΑΣΜ'], [1, 'ΣΤΡ', `${M}OΣ${X}OΣ`, 'ΝΙΚΟΣ', 'ΓΙΩΡΓΟΣ', '1001'], [2, 'ΣΤΡ', 'ΠΑΠΑΣ', 'ΝΙΚΟΣ', 'ΓΙΩΡΓΟΣ', '1002']];
    const r = parseRoster([{ name: 'ΣΥΝΟΛΙΚΟ', rows }]);
    expect(r.rows.map((x) => x.last)).toEqual(['ΜΟΣΧΟΣ', 'ΠΑΠΑΣ']);
    expect(r.fixedNames).toBe(1);
  });
  it('«Νέος στρατιώτης» και «Άλλαξε» γράφουν ελληνικά', () => {
    const s = fakeState(2);
    const a = apply(s, { t: 'addPerson', person: { last: `${Pl}O${Y}ΣΣOΣ`, first: 'ΝΙΚΟΣ' } as never }, ctx).state;
    expect(a.people[a.people.length - 1].last).toBe('ΡΟΥΣΣΟΣ');
    const p = { ...a.people[0], last: `${M}OΣ${X}OΣ` };
    expect(apply(a, { t: 'updatePerson', person: p }, ctx).state.people[0].last).toBe('ΜΟΣΧΟΣ');
  });
});

describe('P-013: ένας άγνωστος βαθμός ρωτά τη γραμμή ΗΚΑΙ', () => {
  it('guessHkKnown δεν μαντεύει «Λοχίες» για τον βαθμό ΜΥ, ενώ ο guessHk μένει όπως ήταν', () => {
    expect(guessHkKnown('ΜΥ')).toBeUndefined();
    expect(guessHk('ΜΥ')).toBe('Λοχίες');
    expect(guessHkKnown('ΥΠΛΧΟΣ')).toBe('Ανθυπίλαρχοι-Ανθλγοι');
  });
  const sheet = { name: 'ΣΤΕΛΕΧΗ', rows: [['ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ'], ['ΜΥ', 'ΒΑΚΗΣ', 'ΑΛΕΞΗΣ'], ['ΥΠΛΧΟΣ', 'ΡΑΛΛΗΣ', 'ΠΑΥΛΟΣ']] };
  const b = { file: 'x.xlsx', sheet: 'ΣΤΕΛΕΧΗ', header: 0, cols: { rank: 0, last: 1, first: 2 }, write: true, scope: 'active' } as never;
  it('η ανάγνωση σημαδεύει μόνο τον άγνωστο βαθμό', () => {
    const p = planCadres(sheet as never, b, { ...fakeState(1), cadreList: [] } as never, undefined);
    expect(p.adds.map((a) => a.ask)).toEqual(['ΜΥ', undefined]);
  });
  it('η εντολή importCadres με rankRows βάζει τον βαθμό στη γραμμή που διάλεξε ο χρήστης, σε ένα βήμα', () => {
    const s = { ...fakeState(1), cadreList: [] } as never;
    const out = apply(s, { t: 'importCadres', adds: [{ rank: 'ΜΥ', last: 'ΒΑΚΗΣ', first: 'ΑΛΕΞΗΣ', hk: 'ΔΕΑ' } as never], updates: [], source: 'x.xlsx', rankRows: { ΜΥ: 'ΔΕΑ' } }, ctx).state;
    expect(out.cadreList[0].hk).toBe('ΔΕΑ');
    expect(out.settings.lists?.cadreRow).toEqual({ ΜΥ: 'ΔΕΑ' });
  });
});

describe('P-014: η λίστα Στελεχών κατά βαθμό, τα χαρτιά όπως πριν', () => {
  const list = [cad('a', 'ΑΝΘΛΧΟΣ', 'ΓΑΛΑΝΗΣ', 'Ανθυπίλαρχοι-Ανθλγοι'), cad('b', 'ΥΠΛΧΟΣ', 'ΩΡΑΙΟΣ', 'Ανθυπίλαρχοι-Ανθλγοι'), cad('c', 'ΙΛΧΟΣ', 'ΜΑΡΙΝΟΣ', 'Ίλαρχοι'), cad('d', 'ΑΝΘΛΧΟΣ', 'ΑΡΒΑΝΙΤΗΣ', 'Ανθυπίλαρχοι-Ανθλγοι')];
  it('ο ΥΠΛΧΟΣ δεν μπαίνει ανάμεσα σε δύο ΑΝΘΛΧΟΥΣ· πρώτα ο ψηλότερος βαθμός, μετά το επώνυμο', () => {
    expect(screenCadre(list).map((c) => c.id)).toEqual(['c', 'b', 'd', 'a']);
  });
  it('η orderedCadre των χαρτιών δεν αλλάζει (γραμμή ΗΚΑΙ, μετά επώνυμο)', () => {
    expect(orderedCadre(list).map((c) => c.id)).toEqual(['c', 'd', 'a', 'b']);
  });
  it('με χειροκίνητη σειρά (pos) ισχύει εκείνη', () => {
    const manual = list.map((c, i) => ({ ...c, pos: 3 - i }));
    expect(screenCadre(manual).map((c) => c.id)).toEqual(['d', 'c', 'b', 'a']);
  });
});

describe('P-007 / P-008', () => {
  it('μία λέξη στις οθόνες: «Άοπλος» (το Excel κρατά τη λέξη του πίνακα)', () => {
    expect(siShort('Ι3 ΧΩΡΙΣ ΟΠΛΟ')).toBe('Ι3 Άοπλος');
    expect(siSubShown('ΧΩΡΙΣ ΟΠΛΟ')).toBe('Άοπλος');
    expect(siSubShown('ΜΕ ΟΠΛΟ')).toBe('Ένοπλος');
  });
  it('η λίστα θαλάμων έχει όλους τους θαλάμους της μονάδας, και Θ9 και Θ10 αν έχουν άτομα', () => {
    expect(roomsShown(8, [{ room: 9, active: true }, { room: 10, active: true }, { room: 3, active: true }, { room: 12, active: false }])).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(roomsShown(2, [])).toEqual([1, 2]);
  });
});
