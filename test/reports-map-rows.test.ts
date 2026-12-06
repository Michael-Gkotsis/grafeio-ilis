// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step G (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 4.8, picture 15): the rules of «Πού
// γράφει» of a form on a file of the user. A column of the file is one row that says its answer in words; a column the
// app could not read wants an answer until the user gives an item or says that it stays empty; the banner and the
// bottom bar count them. Nothing here is saved: a column with no item is not in the form, as before.
import { describe, expect, it } from 'vitest';
import { cellsSay, colAt, mapFoot, mapRows, mapSay, openHeads, readSay, sheetLetter, type MapAsks, type MapIn } from '../src/renderer/pages/reports/model/mapRows';
import { defaultPick, type RepCol, type Report } from '../src/shared/reports';
import type { TplInspect } from '../src/shared/ipc/types';

const HEADS: TplInspect['headers'] = [
  { c: 1, text: 'Α/Α', f: 'aa' }, { c: 2, text: 'ΒΑΘΜΟΣ', f: 'rank' }, { c: 3, text: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', f: 'name' },
  { c: 4, text: 'ΑΡ. ΟΠΛΟΥ', f: 'weapon' }, { c: 5, text: 'ΒΟΛΕΣ', f: null },
];
const COLS: RepCol[] = [{ c: 1, f: 'aa', h: 'Α/Α' }, { c: 2, f: 'rank', h: 'ΒΑΘΜΟΣ' }, { c: 3, f: 'name', h: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ' }, { c: 4, f: 'weapon', h: 'ΑΡ. ΟΠΛΟΥ' }];
const none = () => false;
const insp = (x: Partial<TplInspect> = {}): TplInspect => ({ sheets: ['ΒΟΛΗ'], sheet: 'ΒΟΛΗ', head: 6, data: 7, headers: HEADS, tags: [], prepared: 0, guessed: true, ...x });
const rep = (x: Partial<Report> = {}): Report => ({ id: 'r1', name: 'Κατάσταση βολής', tpl: 't1', kind: 'people', sheet: 'ΒΟΛΗ', head: 6, cols: COLS, cells: [], pick: defaultPick(), sort: 'name', day: 'today', out: 'file', ...x });
const asksOf = (keys: string[] = []): MapAsks => ({ answered: (t, c) => keys.includes(t + ':' + c), answer: () => {} });

describe('«Πού γράφει»: το γράμμα μιας στήλης του φύλλου', () => {
  it('1 = A, 26 = Z, 27 = AA, 703 = AAA', () => {
    expect([1, 2, 26, 27, 52, 53, 702, 703].map(sheetLetter)).toEqual(['A', 'B', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA']);
  });
  it('η στήλη ενός κελιού: «C7» = 3, «AA12» = 27· ό,τι δεν είναι κελί δίνει 0', () => {
    expect(colAt('C7')).toBe(3); expect(colAt('AA12')).toBe(27); expect(colAt('A1')).toBe(1);
    expect(colAt('')).toBe(0); expect(colAt('7')).toBe(0);
    for (const n of [1, 5, 26, 27, 300]) expect(colAt(sheetLetter(n) + '9')).toBe(n);
  });
});

describe('«Πού γράφει»: μία γραμμή για κάθε στήλη του αρχείου', () => {
  it('κάθε γραμμή έχει το γράμμα, την επικεφαλίδα του αρχείου και τι γράφει η εφαρμογή, με λόγια', () => {
    const rows = mapRows('people', HEADS, COLS, none);
    expect(rows.map(x => x.letter + ' ' + x.head)).toEqual(['A Α/Α', 'B ΒΑΘΜΟΣ', 'C ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'D ΑΡ. ΟΠΛΟΥ', 'E ΒΟΛΕΣ']);
    expect(rows.map(x => x.say)).toEqual(['γράφει: Αύξων αριθμός', 'γράφει: Βαθμός', 'γράφει: Επώνυμο Όνομα', 'γράφει: Αριθμός όπλου', 'δεν ξέρω τι μπαίνει εδώ']);
    expect(rows.map(x => x.f)).toEqual(['aa', 'rank', 'name', 'weapon', '']);
  });
  it('«Θέλει απάντηση» = η εφαρμογή δεν διάβασε την επικεφαλίδα, η στήλη δεν έχει στοιχείο και ο χρήστης δεν απάντησε', () => {
    expect(mapRows('people', HEADS, COLS, none).map(x => x.ask)).toEqual([false, false, false, false, true]);
    // the user said «Μένει κενή»
    const stay = mapRows('people', HEADS, COLS, c => c === 5)[4];
    expect(stay).toMatchObject({ ask: false, say: 'μένει κενή', f: '' });
    // the user gave it an item
    const own = mapRows('people', HEADS, [...COLS, { c: 5, f: 'blank', h: 'ΒΟΛΕΣ' }], none)[4];
    expect(own.ask).toBe(false); expect(own.say).toMatch(/^γράφει: /);
  });
  it('μια στήλη που η εφαρμογή διάβασε και ο χρήστης την άδειασε δεν ρωτά ξανά: «μένει κενή»', () => {
    const rows = mapRows('people', HEADS, COLS.filter(c => c.c !== 2), none);
    expect(rows[1]).toMatchObject({ ask: false, say: 'μένει κενή' });
  });
  it('μια στήλη με δικό του κείμενο λέει το κείμενο', () => {
    const rows = mapRows('people', HEADS, [{ c: 5, f: 'text', h: 'ΒΟΛΕΣ', text: 'ΕΚΤΕΛΕΣΕ' }], none);
    expect(rows[4].say).toBe('γράφει: Το ίδιο κείμενο σε κάθε γραμμή: «ΕΚΤΕΛΕΣΕ»');
  });
});

describe('«Πού γράφει»: η πρόταση πάνω από τις γραμμές και η κάτω μπάρα', () => {
  it('«Διάβασα 5 στήλες. Η 1 θέλει απάντηση.»', () => {
    const say = readSay(mapRows('people', HEADS, COLS, none));
    expect(say).toEqual({ title: 'Διάβασα 5 στήλες. Η 1 θέλει απάντηση.', text: 'Τις άλλες τις βρήκα από την επικεφαλίδα τους. Δες αν είναι σωστές.', asks: 1 });
  });
  it('πολλές που θέλουν απάντηση, καμία, όλες', () => {
    const two = HEADS.map(h => (h.c === 4 ? { ...h, f: null } : h));
    expect(readSay(mapRows('people', two, COLS.slice(0, 3), none)).title).toBe('Διάβασα 5 στήλες. Οι 2 θέλουν απάντηση.');
    const done = readSay(mapRows('people', HEADS, COLS, c => c === 5));
    expect(done).toMatchObject({ title: 'Διάβασα 5 στήλες. Όλες έχουν απάντηση.', asks: 0 });
    expect(done.text).toBe('Τις βρήκα από την επικεφαλίδα τους. Δες αν είναι σωστές.');
    const all = readSay(mapRows('people', HEADS.map(h => ({ ...h, f: null })), [], none));
    expect(all).toMatchObject({ title: 'Διάβασα 5 στήλες. Οι 5 θέλουν απάντηση.', text: 'Άνοιξε κάθε στήλη και πες τι μπαίνει, ή ότι μένει κενή.' });
    expect(readSay(mapRows('people', HEADS.slice(0, 1), COLS, none)).title).toBe('Διάβασα 1 στήλη. Όλες έχουν απάντηση.');
  });
  it('η κάτω μπάρα λέει πόσες είναι έτοιμες και ποια θέλει απάντηση με το όνομά της', () => {
    expect(mapFoot(mapRows('people', HEADS, COLS, none))).toBe('4 από 5 στήλες έτοιμες. Η «ΒΟΛΕΣ» θέλει απάντηση ή «Μένει κενή».');
    expect(mapFoot(mapRows('people', HEADS, COLS, c => c === 5))).toBe('Και οι 5 στήλες είναι έτοιμες.');
    expect(mapFoot(mapRows('people', HEADS.map(h => ({ ...h, f: null })), [], none))).toBe('0 από 5 στήλες έτοιμες. 5 θέλουν απάντηση ή «Μένει κενή».');
    expect(mapFoot(mapRows('people', HEADS.slice(0, 1), COLS, none))).toBe('Η στήλη είναι έτοιμη.');
    expect(mapFoot([])).toBe('Δεν βρέθηκαν επικεφαλίδες.');
  });
});

describe('«Στοιχεία σε κελιά έξω από τον πίνακα»: η κλειστή γραμμή', () => {
  it('λέει πόσα κελιά και ποια, χωρίς το παράδειγμα της παρένθεσης· ως τρία ονόματα', () => {
    expect(cellsSay([])).toBe('κανένα ακόμα');
    expect(cellsSay(['placeDate'])).toBe('1 κελί: Τόπος και ημερομηνία');
    expect(cellsSay(['placeDate', 'sgtName'])).toBe('2 κελιά: Τόπος και ημερομηνία, Υπογραφή λοχία');
    expect(cellsSay(['placeDate', 'sgtName', 'cmdName', 'title'])).toMatch(/^4 κελιά: .+, .+, .+…$/);
    // a key the app does not know is not counted
    expect(cellsSay(['no-such-key'])).toBe('κανένα ακόμα');
  });
});

describe('«Πού γράφει»: ο πίνακας για τον οποίο μιλά το βήμα', () => {
  const more = { id: 't2', kind: 'cadre' as const, head: 20, cols: [{ c: 1, f: 'aa', h: 'Α/Α' }], pick: defaultPick(), sort: 'name' as const };
  const sub = insp({ head: 20, headers: [{ c: 1, text: 'Α/Α', f: 'aa' }, { c: 2, text: 'ΕΠΟΠΤΗΣ', f: null }] });
  const page = (x: Partial<MapIn> = {}): MapIn => ({ mode: 'upload', r: rep({ more: [more] }), insp: insp(), subInsp: { t2: sub }, ...x });
  it('ο πρώτος πίνακας έχει id «» και τις επικεφαλίδες του αρχείου· ο πίνακας 2 τα δικά του', () => {
    expect(openHeads(page(), 0)).toMatchObject({ id: '', kind: 'people', head: 6, headers: HEADS });
    expect(openHeads(page(), 1)).toMatchObject({ id: 't2', kind: 'cadre', head: 20, headers: sub.headers });
    // a table index with no table = the first table
    expect(openHeads(page(), 5).id).toBe('');
    // while the table is being read there are no headings
    expect(openHeads(page({ subInsp: {} }), 1).headers).toBeUndefined();
  });
  it('η κάτω μπάρα μιλά για τον ανοιχτό πίνακα, και οι απαντήσεις είναι ανά πίνακα', () => {
    expect(mapSay(page(), 0, asksOf())).toBe('4 από 5 στήλες έτοιμες. Η «ΒΟΛΕΣ» θέλει απάντηση ή «Μένει κενή».');
    expect(mapSay(page(), 1, asksOf())).toBe('1 από 2 στήλες έτοιμες. Η «ΕΠΟΠΤΗΣ» θέλει απάντηση ή «Μένει κενή».');
    // the answer for column 5 of the first table says nothing about column 2 of table 2
    expect(mapSay(page(), 0, asksOf([':5']))).toBe('Και οι 5 στήλες είναι έτοιμες.');
    expect(mapSay(page(), 1, asksOf([':5', ':2']))).toContain('ΕΠΟΠΤΗΣ');
    expect(mapSay(page(), 1, asksOf(['t2:2']))).toBe('Και οι 2 στήλες είναι έτοιμες.');
  });
  it('ένα έντυπο που φτιάχνει η εφαρμογή, ή ένα αρχείο που ακόμα διαβάζεται, δεν έχει αυτή την πρόταση', () => {
    expect(mapSay(page({ mode: 'build' }), 0, asksOf())).toBeUndefined();
    expect(mapSay(page({ insp: null }), 0, asksOf())).toBeUndefined();
  });
});
