// biome-ignore-all format: dense test code, like the other cell-map tests
// PR 2.15 (Michael 10/12; P-183 P-268 P-212 P-256 P-158): παλιά κείμενα και παλιά ονόματα στα έντυπα της μονάδας.
// Κείμενο δίπλα σε κελί λίστας, όνομα άλλης μονάδας, ημέρα της εβδομάδας, όνομα εκτός δύναμης στον χάρτη, «Μόνιμη θέση…»,
// μία προειδοποίηση για κάθε έντυπο και μέρα, και η λίστα των εντύπων στο «Εκτός δύναμης…».
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { fakeState } from './fixtures';
import { fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { oldCells, oldIndex, oldAccept, oldWarned, type OldMap, type OldSheet } from '../src/core/excel-in/cellMapOld';
import { formsNaming, goneWarned } from '../src/core/excel-in/cellMapGone';
import { oldOnce } from '../src/main/features/exports/oldOnce';
import { impactRows } from '../src/renderer/features/leave-strength/model/leaveView';
import type { CellMap, MapSlot } from '../src/core/excel-in/cellMap';
import type { AppState } from '../src/core/model/state';

const D = '2026-11-16';
const base = fakeState(40);
const left = base.people[3];
const leftName = left.last + ' ' + left.first;
const s0: AppState = { ...base, people: base.people.map((p) => (p.id === left.id ? { ...p, active: false, outOn: '2026-11-10' } : p)) };
const index = oldIndex(s0);
const sheet = (texts: Record<string, string>, more: Partial<OldSheet> = {}): OldSheet => ({ name: 'Φ', texts, fx: [], kids: [], ...more });
const omap = (slots: MapSlot[] = [], more: Partial<OldMap> = {}): OldMap => ({ main: 'Φ', slots, ...more });
const find = (texts: Record<string, string>, slots: MapSlot[] = [], more: Partial<OldMap> = {}) => oldCells([sheet(texts)], omap(slots, more), index);
const list = (ref: string, i = 0): MapSlot => ({ ref, t: 'list', state: 'st:NOS', i, part: 'name' });

describe('P-183 / P-268: κείμενο δίπλα σε κελί λίστας', () => {
  it('«401 ΓΣΝΑ» δεξιά από το κελί λίστας, στη γραμμή της λίστας, είναι παλιό κείμενο και η πρόταση είναι «Άδειο κελί»', () => {
    const r = find({ A46: 'ΝΟΣΟΚΟΜΕΙΟ', D46: '401 ΓΣΝΑ' }, [list('C46'), list('C47', 1)]);
    expect(r.map((c) => [c.ref, c.why])).toEqual([['D46', 'beside']]);
    expect(r[0].prop).toEqual({ ref: 'D46', t: 'text', text: '' });
    expect(oldAccept(r)).toEqual([{ ref: 'D46', t: 'text', text: '' }]);
  });
  it('όχι: η ετικέτα αριστερά, γραμμή χωρίς λίστα, ετικέτα του επόμενου κελιού του χάρτη, κελί του χάρτη, keep, τύπος', () => {
    const l = [list('C46')];
    expect(find({ A46: 'ΝΟΣΟΚΟΜΕΙΟ' }, l)).toEqual([]);
    expect(find({ D46: '401 ΓΣΝΑ' }, [list('C45')])).toEqual([]);
    expect(find({ D46: 'ΩΡΑ' }, [...l, { ref: 'E46', t: 'text', text: '{out}' }])).toEqual([]);
    expect(find({ D46: '401 ΓΣΝΑ' }, [...l, { ref: 'D46', t: 'text', text: '' }])).toEqual([]);
    expect(find({ D46: '401 ΓΣΝΑ' }, l, { keep: ['D46'] })).toEqual([]);
    expect(find({ D46: '1', D47: '2.' }, l)).toEqual([]);   // αρίθμηση δίπλα στη λίστα: ετικέτα του εντύπου
    expect(oldCells([sheet({ D46: '401 ΓΣΝΑ' }, { fx: ['D46'] })], omap(l), index)).toEqual([]);
  });
  it('μια λέξη ποινής δίπλα σε λίστα μένει «word» (δεν αλλάζει)', () => {
    expect(find({ B2: 'ΚΡΑΤΗΣΗ' }, [list('A2')])[0].why).toBe('word');
  });
});

describe('P-212: όνομα και ποινή άλλης μονάδας, ημέρα της εβδομάδας', () => {
  it('όνομα αξιωματικού που δεν είναι στην εφαρμογή (βαθμός, (ειδικότητα), 2+ λέξεις) είναι παλιό', () => {
    expect(find({ C21: 'ΑΝΘΛΓΟΣ (ΠΖ) ΜΠΑΛΤΑΣ ΚΩΝΣΤΑΝΤΙΝΟΣ' })[0].why).toBe('other');
    expect(find({ C21: 'ΛΧΙΑΣ ΡΑΛΛΗΣ ΝΙΚΟΣ' })[0].why).toBe('other');
  });
  it('όχι: ετικέτες με βαθμό ή υπογραφές και μόνο επώνυμο', () => {
    for (const t of ['ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ ΛΟΧΟΥ', 'ΑΞΚΟΣ ΥΠΗΡΕΣΙΑΣ ΛΟΧΟΥ:', 'Ο ΛΟΧΙΑΣ ΙΛΗΣ', 'ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ', 'ΜΠΑΛΤΑΣ']) expect(find({ C21: t }), t).toEqual([]);
  });
  it('στην ΗΚΑΙ/ΗΚΑΛ το κουτί δίπλα στο «ΑΞΚΟΣ ΥΠΗΡΕΣΙΑΣ ΛΟΧΟΥ:» προτείνει «Αξιωματικοί υπηρεσίας» (πίσω σελίδα)', () => {
    const r = find({ B21: 'ΑΞΚΟΣ ΥΠΗΡΕΣΙΑΣ ΛΟΧΟΥ:', C21: 'ΑΝΘΛΓΟΣ (ΠΖ) ΜΠΑΛΤΑΣ ΚΩΝΣΤΑΝΤΙΝΟΣ' }, [], { kind: 'hkai' });
    expect(r).toHaveLength(1); expect(r[0].prop).toEqual({ ref: 'C21', t: 'back', item: 'off', i: 0 });
    expect(find({ B21: 'ΑΞΚΟΣ ΥΠΗΡΕΣΙΑΣ ΛΟΧΟΥ:', C21: 'ΑΝΘΛΓΟΣ (ΠΖ) ΜΠΑΛΤΑΣ ΚΩΝΣΤΑΝΤΙΝΟΣ' }, [], { kind: 'services' })[0].prop).toEqual({ ref: 'C21', t: 'text', text: '' });
  });
  it('ποινή με αριθμό («ΚΡΑΤΗΣΗ 3 ΗΜΕΡΕΣ») είναι παλιά· η ετικέτα χωρίς αριθμό όχι', () => {
    expect(find({ B5: 'ΚΡΑΤΗΣΗ 3 ΗΜΕΡΕΣ' })[0].why).toBe('other');
    expect(find({ B5: 'ΚΡΑΤΗΣΗ' })).toEqual([]);
    expect(find({ B5: '3. ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ' })).toEqual([]);   // αριθμημένη ετικέτα του εντύπου
  });
  it('όχι: το όνομα του διοικητή από τις ρυθμίσεις υπογραφών (δεν είναι άνθρωπος της εφαρμογής)', () => {
    const idx = oldIndex({ ...s0, settings: { ...s0.settings, signers: { sergeant: '', commander: 'ΙΛΧΟΣ (ΤΘ) ΠΑΠΑΣ ΓΕΩΡΓΙΟΣ' } } });
    expect(oldCells([sheet({ B41: 'ΙΛΧΟΣ (ΤΘ) ΠΑΠΑΣ ΓΕΩΡΓΙΟΣ' })], omap(), idx)).toEqual([]);
  });
  it('μία ημέρα της εβδομάδας στο φύλλο είναι παλιά και προτείνει {weekday}· η σειρά από ημέρες (επικεφαλίδες) όχι', () => {
    const r = find({ B3: 'ΗΜΕΡΑ: ΠΑΡΑΣΚΕΥΗ' });
    expect(r[0].why).toBe('day'); expect(r[0].prop).toEqual({ ref: 'B3', t: 'text', text: 'ΗΜΕΡΑ: {weekday}' });
    expect(find({ B3: 'ΔΕΥΤΕΡΑ', C3: 'ΤΡΙΤΗ', D3: 'ΤΕΤΑΡΤΗ' })).toEqual([]);
    expect(find({ B3: 'ΤΡΙΤΗ ΒΑΡΔΙΑ' })).toEqual([]);   // τακτικό αριθμητικό, όχι ημέρα
  });
});

describe('P-256: όνομα εκτός δύναμης σε σταθερό κείμενο του χάρτη', () => {
  const book = async () => { const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'ΥΠΗΡΕΣΙΕΣ'; ws.getCell('C30').value = 'ΣΤΡ (ΤΘ) ' + leftName; ws.getCell('C29').value = 'ΣΤΡ ' + base.people[5].last + ' ' + base.people[5].first; return Buffer.from(await wb.xlsx.writeBuffer()); };
  const mapOf = async (buf: Buffer, slots: MapSlot[]): Promise<CellMap> => ({ id: 'm', kind: 'services', phase: 'sven', name: 'ΥΠΗΡΕΣΙΕΣ 4ης ΙΛΗΣ', sheet: 'Φ', hash: tplHash(buf), done: true, slots });
  it('η εξαγωγή λέει «Το κελί C30 γράφει ΟΝΟΜΑ, που είναι εκτός δύναμης»· ο άνθρωπος της δύναμης δεν δίνει μήνυμα', async () => {
    const buf = await book();
    const r = await fillWithMap(buf, s0, D, await mapOf(buf, [{ ref: 'C30', t: 'text', text: 'ΣΤΡ (ΤΘ) ' + leftName }, { ref: 'C29', t: 'text', text: 'ΣΤΡ ' + base.people[5].last + ' ' + base.people[5].first }]));
    const w = r.warnings.filter(goneWarned);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatch(new RegExp('^Το κελί C30 γράφει ' + leftName.toUpperCase() + ', που είναι εκτός δύναμης από 10/11'));
    // C30 is not the permanent person of any post: the warning names him and the date, with no advice
    expect(w[0]).not.toContain('Μόνιμη θέση');
  });
  it('η συμβουλή «Κάν\' το «Μόνιμη θέση…»» μόνο όταν το κουμπί φαίνεται: το κείμενο είναι του μόνιμου ανθρώπου μιας θέσης', async () => {
    const buf = await book();
    const fixed: AppState = { ...s0, settings: { ...s0.settings, fixed: { Θ1α: left.id } } };
    const w = (await fillWithMap(buf, fixed, D, await mapOf(buf, [{ ref: 'C30', t: 'text', text: leftName }]))).warnings.filter(goneWarned);
    expect(w).toHaveLength(1); expect(w[0]).toMatch(/από 10\/11\. Κάν' το «Μόνιμη θέση…»$/);
    // the same man, but the text is not his name as the app writes it (rank and specialty in another order): no button, no advice
    const odd = (await fillWithMap(buf, fixed, D, await mapOf(buf, [{ ref: 'C30', t: 'text', text: 'ΤΘ ΣΤΡ ' + leftName }]))).warnings.filter(goneWarned);
    expect(odd).toHaveLength(1); expect(odd[0]).not.toContain('Μόνιμη θέση');
  });
  it('σβησμένος στρατιώτης (gone) το ίδιο· κείμενο με {λέξη} ή άδειο όχι', async () => {
    const buf = await book();
    const gone = { ...s0, people: base.people.filter((p) => p.id !== left.id), gone: [{ ...left, active: false }] };
    const r = await fillWithMap(buf, gone, D, await mapOf(buf, [{ ref: 'C30', t: 'text', text: leftName }, { ref: 'C29', t: 'text', text: '' }, { ref: 'A1', t: 'text', text: 'ΥΠΗΡΕΣΙΕΣ {date}' }]));
    expect(r.warnings.filter(goneWarned)).toHaveLength(1);
  });
});

describe('P-158: ένα μήνυμα για κάθε έντυπο και μέρα', () => {
  const w = ['Το έντυπο έχει 2 παλιά κελιά.', 'άλλο μήνυμα'];
  it('η πρώτη φορά το δείχνει, η δεύτερη της ίδιας μέρας και του ίδιου εντύπου όχι· άλλη μέρα ή έντυπο ξανά', () => {
    expect(oldWarned(w[0])).toBe(true); expect(oldWarned(w[1])).toBe(false);
    expect(oldOnce('froura', '2026-12-01', w)).toEqual(w);
    expect(oldOnce('froura', '2026-12-01', w)).toEqual([w[1]]);
    expect(oldOnce('froura', '2026-12-02', w)).toEqual(w);
    expect(oldOnce('hkai', '2026-12-01', w)).toEqual(w);
  });
});

describe('«Μόνιμη θέση…»: το σταθερό όνομα ακολουθεί τη θέση', () => {
  const withFixed: AppState = { ...s0, settings: { ...s0.settings, fixed: { Θ1α: base.people[5].id } } };
  const p = base.people[5];
  it('όνομα μόνιμου ανθρώπου μιας θέσης έχει perm (θέση + μέρος), ακόμη κι όταν το κελί μένει όπως είναι', () => {
    const idx = oldIndex(withFixed);
    const r = oldCells([sheet({ C30: p.last + ' ' + p.first })], omap(), idx);
    expect(r[0].perm).toEqual({ ref: 'C30', t: 'seat', k: 'Θ1α', part: 'name' });
  });
  it('χωρίς μόνιμη θέση δεν υπάρχει perm', () => {
    expect(oldCells([sheet({ C30: p.last + ' ' + p.first })], omap(), index)[0].perm).toBeUndefined();
  });
});

describe('«Εκτός δύναμης…»: ποια έντυπα γράφουν τον άνθρωπο', () => {
  const maps = [
    { id: 'a', kind: 'services', name: 'ΥΠΗΡΕΣΙΕΣ 4ης ΙΛΗΣ', sheet: 'Φ', hash: 'h', done: true, slots: [{ ref: 'C30', t: 'text', text: 'ΣΤΡ (ΤΘ) ' + leftName }] },
    { id: 'b', kind: 'outs', name: 'ΕΞΟΔΟΥΧΟΙ', sheet: 'Φ', hash: 'h2', done: true, slots: [{ ref: 'A1', t: 'text', text: 'ΕΞΟΔΟΥΧΟΙ {date}' }] },
  ] as CellMap[];
  it('λίστα με τα ονόματα των εντύπων του χάρτη που τον γράφουν', () => {
    expect(formsNaming(maps, [{ last: left.last, first: left.first }])).toEqual(['ΥΠΗΡΕΣΙΕΣ 4ης ΙΛΗΣ']);
    expect(formsNaming(maps, [{ last: 'ΑΛΛΟΣ', first: 'ΚΑΠΟΙΟΣ' }])).toEqual([]);
  });
  it('το παράθυρο έχει γραμμή «Έντυπα της μονάδας με το όνομά τους» μόνο όταν υπάρχουν', () => {
    const imp = { seats: [], seatsToday: [], exits: { drop: [], trim: [] }, held: [], heldCount: 0 } as never;
    expect(impactRows(imp, { on: D, at: '12:00' }, D, true)).toEqual([]);
    const rows = impactRows(imp, { on: D, at: '12:00' }, D, true, ['ΥΠΗΡΕΣΙΕΣ 4ης ΙΛΗΣ']);
    expect(rows).toEqual([{ key: 'forms', label: 'Έντυπα της μονάδας με το όνομά τους', value: 'ΥΠΗΡΕΣΙΕΣ 4ης ΙΛΗΣ', warn: true }]);
  });
});
