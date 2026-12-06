// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step C (plan `designs/entypa-ux-2026-12-05/sxedio.md`, sections 4 and 4.7): the words of the new flow
// «Νέο έντυπο». The names of the steps, the question of each step, the sign of a step in the line of steps, what is
// missing and where, the rows of «Έλεγχος», the sentence of the bottom bar, the title line, and the name a start gives.
// Only made-up names.
import { describe, expect, it } from 'vitest';
import { blankBuild, defaultPick, type RepTpl, type Report } from '../src/shared/reports';
import {
  LAST, STEP, checkRows, checkTitle, dayWords, footText, headWords, needOf, stepMark, stepNames, stepQuestion, type FlowFacts,
} from '../src/renderer/pages/reports/model/flow';
import { nameFor } from '../src/renderer/pages/reports/model/pageTpl';

const rep = (x: Partial<Report> = {}): Report => ({ id: 'r1', name: 'Αγγαρεία', tpl: 't1', kind: 'people', sheet: '', head: 1, cols: [{ c: 1, f: 'name' }] as Report['cols'], cells: [], pick: defaultPick(), sort: 'name', day: 'today', out: 'file', ...x });
const own: RepTpl = { id: 't2', name: 'ΚΑΤΑΣΤΑΣΗ ΒΟΛΗΣ', file: 'voli.xlsx' };
const build = () => ({ ...blankBuild(), title: 'ΑΓΓΑΡΕΙΑ' });
const facts = (x: Partial<FlowFacts> = {}): FlowFacts => ({
  r: rep(), mode: 'build', build: build(), tpl: null, editing: false, quick: false, nop: false,
  tinfo: [{ txt: 'Όλοι οι στρατιώτες', cnt: 12 }], sigN: 2, need: '', name: 'Αγγαρεία', ...x,
});

describe('Νέο έντυπο: τα βήματα', () => {
  it('έξι βήματα με ονόματα· «Αρχή» είναι το 0 και δεν είναι στη γραμμή των βημάτων', () => {
    expect(STEP).toEqual({ start: 0, kind: 1, pick: 2, cols: 3, page: 4, out: 5, check: 6 }); expect(LAST).toBe(6);
    expect(stepNames('build', 'people')).toEqual(['Ποιους αφορά', 'Ποιοι μπαίνουν', 'Στήλες', 'Η σελίδα', 'Πού βγαίνει', 'Έλεγχος']);
  });
  it('ένα δικό σου Excel έχει «Πού γράφει» και «Υπογραφές»· ο κενός πίνακας έχει «Οι γραμμές»', () => {
    expect(stepNames('upload', 'people').slice(2, 4)).toEqual(['Πού γράφει', 'Υπογραφές']);
    expect(stepNames('build', 'blank')[1]).toBe('Οι γραμμές');
  });
  it('κάθε βήμα είναι μία ερώτηση με απλά λόγια', () => {
    const q = (step: number, x: Partial<FlowFacts> = {}) => stepQuestion(step, facts(x)).title;
    expect(q(STEP.start)).toBe('Από πού θέλεις να ξεκινήσεις;');
    expect(q(STEP.kind)).toBe('Ποιους αφορά το χαρτί;');
    expect(q(STEP.pick)).toBe('Ποιοι στρατιώτες μπαίνουν;');
    expect(q(STEP.pick, { r: rep({ kind: 'cadre' }) })).toBe('Ποια στελέχη μπαίνουν;');
    expect(q(STEP.pick, { r: rep({ kind: 'blank' }) })).toBe('Πόσες γραμμές έχει ο πίνακας;');
    expect(q(STEP.cols)).toBe('Ποιες στήλες έχει ο πίνακας;');
    expect(q(STEP.cols, { mode: 'upload' })).toBe('Πού γράφει η εφαρμογή στο Excel σου;');
    expect(q(STEP.page)).toBe('Πώς είναι η σελίδα;');
    expect(q(STEP.page, { mode: 'upload' })).toBe('Ποιοι υπογράφουν;');
    expect(q(STEP.out)).toBe('Πώς το λες και πού βγαίνει;');
  });
  it('ο τίτλος του «Έλεγχος»: νέο έντυπο, έτοιμο υπόδειγμα, αποθηκευμένο έντυπο', () => {
    expect(checkTitle({ editing: false, quick: false })).toBe('Δες το μια φορά και αποθήκευσέ το');
    expect(checkTitle({ editing: false, quick: true })).toBe('Το υπόδειγμα είναι έτοιμο');
    expect(checkTitle({ editing: true, quick: true })).toBe('Άλλαξε το έντυπο');
    expect(stepQuestion(STEP.check, facts({ quick: true })).title).toBe('Το υπόδειγμα είναι έτοιμο');
  });
});

describe('Νέο έντυπο: τι λείπει και σε ποιο βήμα', () => {
  it('τίποτα δεν λείπει: κανένα σημάδι «!»', () => {
    expect(needOf(facts())).toBeNull();
  });
  it('χωρίς αρχή λείπει η «Αρχή»· με αρχή, ό,τι λείπει είναι στις «Στήλες»', () => {
    expect(needOf({ need: 'Διάλεξε πρότυπο.', mode: null })).toEqual({ step: STEP.start, text: 'Διάλεξε πρότυπο.' });
    expect(needOf({ need: 'Βάλε τουλάχιστον μία στήλη.', mode: 'build' })).toEqual({ step: STEP.cols, text: 'Βάλε τουλάχιστον μία στήλη.' });
  });
  it('το σημάδι ενός βήματος: ανοιχτό, λείπει κάτι, το είδε ο χρήστης, όχι ακόμα', () => {
    const ok = { need: '', mode: 'build' as const }, bad = { need: 'Βάλε τουλάχιστον μία στήλη.', mode: 'build' as const };
    expect(stepMark(STEP.pick, STEP.pick, STEP.pick, ok)).toBe('on');
    expect(stepMark(STEP.kind, STEP.pick, STEP.pick, ok)).toBe('done');
    expect(stepMark(STEP.out, STEP.pick, STEP.pick, ok)).toBe('');
    expect(stepMark(STEP.out, STEP.pick, LAST, ok)).toBe('done');      // the user was on «Έλεγχος» and came back
    expect(stepMark(STEP.cols, STEP.out, LAST, bad)).toBe('need');
    expect(stepMark(STEP.cols, STEP.cols, LAST, bad)).toBe('on');      // the open step shows as open, its body says what is missing
  });
});

describe('Νέο έντυπο: ο «Έλεγχος» λέει το έντυπο με λόγια', () => {
  it('μία γραμμή για κάθε βήμα 1 ως 5, με το όνομα του βήματος', () => {
    const rows = checkRows(facts());
    expect(rows.map(r => r.title)).toEqual(['1 · Ποιους αφορά', '2 · Ποιοι μπαίνουν', '3 · Στήλες', '4 · Η σελίδα', '5 · Πού βγαίνει']);
    expect(rows.map(r => r.step)).toEqual([1, 2, 3, 4, 5]);
    expect(rows[0].say).toBe('Στρατιώτες');
    expect(rows[1].say).toBe('Όλοι οι στρατιώτες. Τώρα 12, για σήμερα.');
    expect(rows[3].say).toContain('Τίτλος «ΑΓΓΑΡΕΙΑ»'); expect(rows[3].say).toContain('2 υπογραφές');
    expect(rows[4].say).toBe('Όνομα «Αγγαρεία». Νέο αρχείο Excel.');
    expect(rows.some(r => r.need)).toBe(false);
  });
  it('ο τίτλος και οι επικεφαλίδες λέγονται όπως τα γράφει το χαρτί: κεφαλαία, το «2ης» μένει', () => {
    const b = { ...build(), title: 'Αγγαρεία 2ης διμοιρίας', cols: [{ f: 'aa', h: 'α/α' }, { f: 'rank', h: 'βαθμ.' }] };
    const rows = checkRows(facts({ build: b as never }));
    expect(rows[2].say).toBe('Α/Α, ΒΑΘΜ.');
    expect(rows[3].say).toContain('Τίτλος «ΑΓΓΑΡΕΙΑ 2ης ΔΙΜΟΙΡΙΑΣ»');
  });
  it('οι στήλες με τις επικεφαλίδες τους· δεύτερος πίνακας, άλλη μέρα, μία υπογραφή, καμία', () => {
    const b = { ...build(), cols: [{ h: 'Α/Α' }, { h: '' }] as ReturnType<typeof blankBuild>['cols'] };
    expect(checkRows(facts({ build: b }))[2].say).toBe('Α/Α, (χωρίς επικεφαλίδα)');
    const two = facts({ r: rep({ day: 'ask' }), tinfo: [{ txt: 'Όλοι οι στρατιώτες', cnt: 12 }, { txt: 'Στελέχη', cnt: 3 }] });
    expect(checkRows(two)[1].say).toBe('Όλοι οι στρατιώτες. Τώρα 12, ρωτά τη μέρα κάθε φορά. Και 1 ακόμα πίνακας.');
    expect(checkRows(facts({ sigN: 1 }))[3].say).toContain('1 υπογραφή,');
    expect(checkRows(facts({ sigN: 0 }))[3].say).toContain('χωρίς υπογραφές');
    expect(dayWords('tomorrow')).toBe('για αύριο'); expect(dayWords('today')).toBe('για σήμερα');
  });
  it('ένα δικό σου Excel: πόσες στήλες γεμίζουν και οι υπογραφές του αρχείου', () => {
    const rows = checkRows(facts({ mode: 'upload', build: null, tpl: own, sigN: null }));
    expect(rows.map(r => r.title).slice(2, 4)).toEqual(['3 · Πού γράφει', '4 · Υπογραφές']);
    expect(rows[2].say).toBe('Γεμίζουν 1 στήλη του Excel.');
    expect(rows[3].say).toBe('Οι υπογραφές του Excel σου.');
  });
  it('ό,τι λείπει το λέει η γραμμή του βήματός του και η μπάρα κάτω', () => {
    const f = facts({ build: { ...build(), cols: [] }, need: 'Βάλε τουλάχιστον μία στήλη.' });
    const rows = checkRows(f);
    expect(rows.filter(r => r.need).map(r => [r.step, r.need])).toEqual([[STEP.cols, 'Βάλε τουλάχιστον μία στήλη.']]);
    expect(rows[2].say).toBe('Καμία στήλη ακόμα.');
    expect(footText(STEP.check, f)).toBe('Λείπει κάτι: Βάλε τουλάχιστον μία στήλη.');
  });
  it('μόνο πίνακες με αριθμούς: δεν διαλέγεις άτομα', () => {
    const rows = checkRows(facts({ nop: true }));
    expect(rows[1].say).toBe('Μόνο πίνακες με αριθμούς: δεν διαλέγεις άτομα.');
    expect(rows[2].say).toBe('Χωρίς πίνακα ατόμων.');
  });
});

describe('Νέο έντυπο: η μπάρα κάτω και η γραμμή του τίτλου', () => {
  it('η μπάρα λέει τι έχει το βήμα τώρα', () => {
    const f = facts();
    expect(footText(STEP.start, f)).toBe('Τα έντυπα που φτιάχνεις μένουν στην καρτέλα «Τα έντυπά μου».');
    expect(footText(STEP.kind, f)).toBe('Διάλεξες: Στρατιώτες.');
    expect(footText(STEP.pick, f)).toBe('Μπαίνουν 12 τώρα, για σήμερα.');
    expect(footText(STEP.cols, f)).toBe(f.build!.cols.length + (f.build!.cols.length === 1 ? ' στήλη.' : ' στήλες.'));
    expect(footText(STEP.out, f)).toBe('Νέο αρχείο Excel.');
    expect(footText(STEP.out, facts({ r: rep({ out: 'print' }) }))).toBe('Μόνο εκτύπωση.');
    expect(footText(STEP.check, f)).toBe('Πού βγαίνει: νέο αρχείο Excel.');
  });
  it('ο τίτλος λέει αν το έντυπο είναι νέο ή αποθηκευμένο, και αν έχει αλλαγές', () => {
    expect(headWords(facts(), false)).toEqual({ title: 'Νέο έντυπο', name: 'Αγγαρεία', state: 'Δεν έχει αποθηκευτεί ακόμα', warn: true });
    expect(headWords(facts({ editing: true }), false)).toEqual({ title: 'Άλλαξε το έντυπο', name: 'Αγγαρεία', state: 'Αποθηκευμένο', warn: false });
    expect(headWords(facts({ editing: true }), true).state).toBe('Έχει αλλαγές που δεν αποθηκεύτηκαν');
    // before a start there is nothing to save, so the line says nothing
    expect(headWords(facts({ mode: null, build: null, r: rep({ name: '' }) }), false)).toEqual({ title: 'Νέο έντυπο', name: '', state: '', warn: true });
    // with no name the line shows the title of the paper, or the name of the file of the user
    expect(headWords(facts({ r: rep({ name: ' ' }) }), false).name).toBe('ΑΓΓΑΡΕΙΑ');
    expect(headWords(facts({ r: rep({ name: '' }), mode: 'upload', build: null, tpl: own }), false).name).toBe('ΚΑΤΑΣΤΑΣΗ ΒΟΛΗΣ');
  });
});

describe('Νέο έντυπο: το όνομα που δίνει μια αρχή', () => {
  it('μια άλλη αρχή αλλάζει το όνομα που έδωσε η προηγούμενη, ποτέ το όνομα που έγραψε ο χρήστης', () => {
    const startName = { current: '' };
    // no name yet: the start gives its name
    expect(nameFor({ r: rep({ name: '' }), startName }, 'Ονομαστική κατάσταση')).toBe('Ονομαστική κατάσταση');
    // the name is still the one of the first start: the second start replaces it
    expect(nameFor({ r: rep({ name: 'Ονομαστική κατάσταση' }), startName }, 'Αγγαρεία')).toBe('Αγγαρεία');
    expect(startName.current).toBe('Αγγαρεία');
    // the user wrote a name: it stays
    expect(nameFor({ r: rep({ name: 'ΔΙΚΟ ΜΟΥ' }), startName }, 'Βολή')).toBe('ΔΙΚΟ ΜΟΥ');
    expect(startName.current).toBe('Αγγαρεία');
  });
});
