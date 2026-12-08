// biome-ignore-all format: dense test code, like the other cell-map tests
// PR2 (Michael 7/12, P-213): η μονάδα και οι υπογραφές στο έντυπο μιας άλλης μονάδας: οι λέξεις {unit1}…{sergeant}, η εικόνα που κρατά ο χάρτης όταν αποθηκεύεται (`seen`),
// η προειδοποίηση της εξαγωγής όταν αλλάξουν, τα παλιά κελιά με την παλιά τιμή, και ο παλιός υπογράφων κάτω από τον τίτλο.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { fakeState } from './fixtures';
import { fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { draftMap } from '../src/main/cellMapModel';
import { cellMapsOf, mapText, MAP_WORDS, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { oldAccept, oldCells, oldIndex, type OldSheet } from '../src/core/excel-in/cellMapOld';
import { seenChanges, seenOf, seenProposal, seenWarned, seenWarnings } from '../src/core/excel-in/cellMapSeen';
import type { AppState } from '../src/core/model/state';

const D = '2027-01-18';
const base = fakeState(10);
const withSettings = (s: AppState, more: Partial<AppState['settings']>): AppState => ({ ...s, settings: { ...s.settings, ...more } });
const before = withSettings(base, { unit: ['ΚΕΝ ΑΥΛΩΝΑ', '2η ΕΠΧΙΑ ΝΕΟΣΥΛΛΕΚΤΩΝ', '4η ΙΛΗ'], unitName: '4ης ΙΛΗΣ', signers: { commander: 'ΙΛΧΟΣ (ΤΘ) ΔΡΑΚΟΣ ΑΛΕΞΑΝΔΡΟΣ', sergeant: 'ΛΓΟΣ (ΠΖ) ΒΟΥΛΓΑΡΗΣ ΣΤΕΦΑΝΟΣ' } });
const after = withSettings(base, { unit: ['ΚΕΝ ΑΥΛΩΝΑ', '2η ΕΠΧΙΑ ΝΕΟΣΥΛΛΕΚΤΩΝ', '4ος ΛΟΧΟΣ'], unitName: '4ου ΛΟΧΟΥ', signers: { commander: 'ΛΧΗΣ (ΠΖ) ΝΕΟΣ ΔΙΟΙΚΗΤΗΣ', sergeant: before.settings.signers.sergeant } });
const seen0 = seenOf(before.settings);

describe('P-213: οι λέξεις του χάρτη', () => {
  it('{unit1…3}, {unitName}, {commander}, {sergeant} γράφουν τις ρυθμίσεις· είναι στη λίστα λέξεων των δύο οθονών', () => {
    for (const w of ['{unit1}', '{unit2}', '{unit3}', '{unitName}', '{commander}', '{sergeant}']) expect(MAP_WORDS).toContain(w);
    expect(mapText('{unit3} / ΥΠΗΡΕΣΙΕΣ {unitName} {date} / Ο ΔΙΟΙΚΗΤΗΣ {commander} / {sergeant}', D, after)).toBe('4ος ΛΟΧΟΣ / ΥΠΗΡΕΣΙΕΣ 4ου ΛΟΧΟΥ 18/01/2027 / Ο ΔΙΟΙΚΗΤΗΣ ΛΧΗΣ (ΠΖ) ΝΕΟΣ ΔΙΟΙΚΗΤΗΣ / ΛΓΟΣ (ΠΖ) ΒΟΥΛΓΑΡΗΣ ΣΤΕΦΑΝΟΣ');
    expect(mapText('{unit1}$&', D, withSettings(base, { unit: ['A$1', '', ''] }))).toBe('A$1$&');   // το «$» δεν είναι μοτίβο
  });
});

describe('P-213: η εικόνα του χάρτη και η προειδοποίηση', () => {
  const map = (more: Partial<CellMap> = {}): CellMap => ({ id: 'm', kind: 'services', phase: 'sven', name: 'ΦΡΟΥΡΑ.xlsx', sheet: 'Φ', hash: 'h', done: true, slots: [], ...more });
  it('η `seen` γράφεται από το draftMap και διαβάζεται· λάθος μορφή = καμία (ο χάρτης μένει σε χρήση)', () => {
    const made = draftMap({ sheet: 'Φ', slots: [], skip: [], kind: 'services', phase: 'sven', done: true }, 'h', { id: 'm', name: 'Φ', done: true, seen: seen0 });
    expect(made.seen).toEqual(seen0);
    expect(cellMapsOf({ cellMaps: [{ ...map(), seen: seen0 }] })[0].seen).toEqual(seen0);
    expect(cellMapsOf({ cellMaps: [{ ...map(), seen: { unit: 5 } }] })[0].seen).toBeUndefined(); expect(cellMapsOf({ cellMaps: [map()] })).toHaveLength(1);
  });
  it('χωρίς `seen` ή χωρίς αλλαγή: καμία προειδοποίηση· με αλλαγή: ΜΙΑ, με το όνομα του αρχείου και τι άλλαξε', () => {
    expect(seenWarnings(map(), after.settings)).toEqual([]); expect(seenWarnings(map({ seen: seen0 }), before.settings)).toEqual([]);
    const w = seenWarnings(map({ seen: seen0 }), after.settings);
    expect(w).toEqual(['Η μονάδα ή οι υπογραφές άλλαξαν μετά τον χάρτη του ΦΡΟΥΡΑ.xlsx: γραμμή μονάδας 3, όνομα μονάδας, διοικητής. Άνοιξε τον χάρτη.']);
    expect(seenWarned(w)).toBe(true); expect(seenWarned(['άλλο'])).toBe(false);
    expect(seenWarnings(map({ seen: seen0 }), { ...before.settings, unitName: '4ης ιλης' })).toEqual([]);   // κεφαλαία / τόνοι δεν είναι αλλαγή
  });
  it('η εξαγωγή γράφει την προειδοποίηση (το κουμπί «Άνοιξε τον χάρτη…» το δίνει το `mapOpenOf` από το σημάδι `seenWarned`)', async () => {
    const wb = new ExcelJS.Workbook(); wb.addWorksheet('Φ').getCell('A1').value = 'x'; const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const m = map({ hash: tplHash(buf), seen: seen0, slots: [{ ref: 'A1', t: 'text', text: '{unit3}' }] });
    const r = await fillWithMap(buf, after, D, m); expect(r.warnings.filter((w) => seenWarned([w]))).toHaveLength(1);
    const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(r.data); expect(wb2.getWorksheet('Φ')!.getCell('A1').value).toBe('4ος ΛΟΧΟΣ');
    const ok = await fillWithMap(buf, before, D, m); expect(seenWarned(ok.warnings)).toBe(false);
  });
});

describe('P-213: παλιά κελιά με παλιά τιμή και παλιός υπογράφων', () => {
  const sheet = (texts: Record<string, string>): OldSheet => ({ name: 'Φ', texts, fx: [], kids: [] });
  const changed = seenChanges(seen0, after.settings);
  const find = (texts: Record<string, string>, s: AppState = after, slots: MapSlot[] = [], useSeen = true) =>
    oldCells([sheet(texts)], { main: 'Φ', slots, kind: 'services', ...(useSeen ? { seen: changed } : {}) }, oldIndex(s));
  it('seenProposal: η πιο μακριά παλιά τιμή πρώτη, ολόκληρες λέξεις, χωρίς τόνους και πεζά', () => {
    expect(seenProposal('ΥΠΗΡΕΣΙΕΣ 4ης ΙΛΗΣ ΤΗΣ 18/01', changed)).toBe('ΥΠΗΡΕΣΙΕΣ {unitName} ΤΗΣ 18/01');
    expect(seenProposal('4η ΙΛΗ', changed)).toBe('{unit3}'); expect(seenProposal('ΓΡΑΦΕΙΟ ΙΛΗΣ', changed)).toBeNull(); expect(seenProposal('ΚΕΝ ΑΥΛΩΝΑ', changed)).toBeNull();
    expect(seenProposal('Ο ΔΙΟΙΚΗΤΗΣ ΙΛΧΟΣ (ΤΘ) ΔΡΑΚΟΣ ΑΛΕΞΑΝΔΡΟΣ', changed)).toBe('Ο ΔΙΟΙΚΗΤΗΣ {commander}');
  });
  it('κελί με παλιά τιμή → παλιό κείμενο «unit» με πρόταση τη λέξη· ημερομηνία + μονάδα σε ένα κελί βγάζει και τις δύο λέξεις', () => {
    const r = find({ A2: '4η ΙΛΗ', A4: 'ΥΠΗΡΕΣΙΕΣ 4ης ΙΛΗΣ ΤΗΣ 18/01/2027', A9: 'ΚΕΝ ΑΥΛΩΝΑ' });
    expect(r.map((x) => [x.ref, x.why])).toEqual([['A2', 'unit'], ['A4', 'date']]);
    expect(oldAccept(r)).toEqual([{ ref: 'A2', t: 'text', text: '{unit3}' }, { ref: 'A4', t: 'text', text: 'ΥΠΗΡΕΣΙΕΣ {unitName} ΤΗΣ {date}' }]);
    expect(find({ A2: '4η ΙΛΗ' }, after, [], false)).toEqual([]);   // χωρίς εικόνα του χάρτη δεν ξέρουμε τι ήταν
  });
  it('(c) όνομα κάτω από «Ο ΔΙΟΙΚΗΤΗΣ» που δεν είναι υπογράφων: παλιό κείμενο, πρόταση {commander}· «Ο ΛΟΧΙΑΣ» → {sergeant}· ο σημερινός υπογράφων μένει', () => {
    const old = find({ A1: 'Ο ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ', A2: base.people[0].last + ' ' + base.people[0].first, D1: 'Ο ΛΟΧΙΑΣ ΙΛΗΣ', D2: base.people[1].last + ' ' + base.people[1].first }, after, [], false);
    expect(old.map((x) => [x.ref, x.keep, x.why])).toEqual([['A2', undefined, 'name'], ['D2', undefined, 'name']]);
    expect(oldAccept(old)).toEqual([{ ref: 'A2', t: 'text', text: '{commander}' }, { ref: 'D2', t: 'text', text: '{sergeant}' }]);
    const cur = withSettings(base, { signers: { commander: base.people[0].last + ' ' + base.people[0].first, sergeant: '' } });
    const r = find({ A1: 'Ο ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ', A2: base.people[0].last + ' ' + base.people[0].first }, cur, [], false); expect(r[0].keep).toBe(true);
    // τίτλος χωρίς υπογράφοντα στις ρυθμίσεις: η λέξη θα άδειαζε το κελί, άρα «Άδειο κελί»
    const none = find({ D1: 'Ο ΛΟΧΙΑΣ ΙΛΗΣ', D2: base.people[1].last + ' ' + base.people[1].first }, cur, [], false); expect(none[0].prop).toEqual({ ref: 'D2', t: 'text', text: '' });
  });
});
