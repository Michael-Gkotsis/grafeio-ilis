// biome-ignore-all format: dense test code, like the other cell-map tests
// Χάρτης προτύπου, A1/A5 (Michael 6/12, P-074, P-080, P-095): τα παλιά κείμενα του εντύπου της μονάδας (ονόματα άλλης μέρας,
// ημερομηνίες, ώρες, αριθμοί όπλων) που ο χάρτης δεν γράφει: εύρεση, πρόταση, απαντήσεις (`keep`), πύλη αποθήκευσης, προειδοποίηση
// της εξαγωγής, και το «Άδειο κελί» της ΗΚΑΙ. Οι σωστές τιμές γράφονται εδώ με το χέρι.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { fakeState } from './fixtures';
import { fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { draftMap } from '../src/main/cellMapModel';
import { cellMapsOf, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { oldAccept, oldBlank, oldCells, oldIndex, oldKeep, oldSay, oldWarning, type OldIndex, type OldMap, type OldSheet } from '../src/core/excel-in/cellMapOld';
import { hkWhyNot, HK_DRAFT0 } from '../src/core/excel-in/cellMapHkDraft';
import { answerOld } from '../src/renderer/features/cell-map/model/old';
import { whyNotReady, withOld, type Draft } from '../src/renderer/features/cell-map/model/draft';
import { footSay } from '../src/renderer/features/cell-map/ui/MapFoot';
import type { Cadre } from '../src/core/model/cadreRecord';
import type { AppState } from '../src/core/model/state';

const D = '2026-11-16';
const state = (): AppState => {
  const s = fakeState(40);
  const cadre: Cadre = { id: 'c1', rank: 'ΛΓΟΣ', hk: 'ΛΓΟΣ', last: 'ΜΕΛΕΤΗΣ', first: 'ΝΙΚΟΣ', active: true };
  return {
    ...s,
    cadreList: [cadre],
    settings: { ...s.settings, cadreDuty: { groups: [{ id: 'g1', name: 'Αξιωματικοί', services: [{ id: 'axk', name: 'ΑΞΚΟΣ', short: 'ΑΞΚ', perDay: 1, h24: true, hkCol: '' }, { id: 'ayd', name: 'ΑΥΔΜ', short: 'Α', perDay: 1, h24: true, hkCol: '' }] }], limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } } } } as AppState['settings'],
  };
};
const s0 = state();
const index = oldIndex(s0);
const soldier = s0.people[0]; const sName = soldier.last + ' ' + soldier.first;
const sheet = (texts: Record<string, string>, more: Partial<OldSheet> = {}): OldSheet => ({ name: 'Φ', texts, fx: [], kids: [], ...more });
const omap = (slots: MapSlot[] = [], more: Partial<OldMap> = {}): OldMap => ({ main: 'Φ', slots, ...more });
const find = (texts: Record<string, string>, slots: MapSlot[] = [], more: Partial<OldMap> = {}, extra: Partial<OldSheet> = {}) => oldCells([sheet(texts, extra)], omap(slots, more), index);
const one = (text: string, slots: MapSlot[] = [], more: Partial<OldMap> = {}) => find({ B2: text }, slots, more)[0];

describe('A1: ποια κελιά είναι παλιά κείμενα', () => {
  it('όνομα στρατιώτη (με οποιαδήποτε σειρά, χωρίς τόνους), σβησμένου και στελέχους· μόνο επώνυμο δεν αρκεί', () => {
    expect(one(sName)?.why).toBe('name');
    expect(one('ΣΤΡ ' + soldier.first.toLowerCase() + ' ' + soldier.last)?.why).toBe('name');
    const gone = { ...s0, gone: [{ ...soldier, id: 9999, last: 'ΠΑΛΙΟΣ', first: 'ΧΡΗΣΤΟΣ' }] };
    expect(oldCells([sheet({ B2: 'ΠΑΛΙΟΣ ΧΡΗΣΤΟΣ' })], omap(), oldIndex(gone))[0]?.why).toBe('name');
    expect(one('ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ')?.why).toBe('name');
    expect(one(soldier.last)).toBeUndefined();
  });
  it('ημερομηνία σε κάθε μορφή, ώρα με ΕΞΟΔ / ΕΠΙΣΤΡ, αριθμός 5+ ψηφίων', () => {
    for (const t of ['16/12/2026', '16.12.2026', '16-12-26', 'ΤΗΣ 5/1/2026']) expect(one(t)?.why).toBe('date');
    expect(one('2026-12-16')?.why).toBe('date');
    expect(one('ΕΞΟΔΟΣ 17:00')?.why).toBe('hour');
    expect(one('466076')?.why).toBe('number'); expect(one('6912345678')?.why).toBe('number');
  });
  it('όχι παλιά: ετικέτες, σύνολα, ώρες χωρίς λέξη εξόδου, έτος, 4 ψηφία, 13/13/2026, κελιά του χάρτη, τύποι, ενώσεις, keep', () => {
    for (const t of ['Θ1α', 'ΑΞΚΟΣ ΥΠΗΡΕΣΙΑΣ', 'ΣΥΝΟΛΟ', '14:00-16:00', '2026', '4521', '13/13/2026', 'ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ']) expect(one(t), t).toBeUndefined();
    expect(one(sName, [{ ref: 'B2', t: 'text', text: 'x' }])).toBeUndefined();   // κελί του χάρτη
    expect(one(sName, [{ ref: 'B2', sheet: 'Άλλο', t: 'text', text: 'x' }])?.why).toBe('name');   // ίδια διεύθυνση, άλλο φύλλο
    expect(one(sName, [], { keep: ['B2'] })).toBeUndefined();
    expect(find({ B2: sName }, [], {}, { fx: ['B2'] })).toEqual([]);
    expect(find({ B2: sName }, [], {}, { kids: ['B2'] })).toEqual([]);
  });
  it('λέξη ποινής: μόνο σε γραμμή με κελί λίστας ή θέσης αριστερά της', () => {
    const list: MapSlot = { ref: 'A2', t: 'list', state: 'st:PUN', i: 0, part: 'name' };
    expect(one('ΚΡΑΤΗΣΗ', [list])?.why).toBe('word'); expect(one('Κράτηση', [list])?.prop).toEqual({ ref: 'B2', t: 'text', text: '' });
    expect(one('ΚΡΑΤΗΣΗ')).toBeUndefined();   // χωρίς κελί λίστας στη γραμμή: είναι ετικέτα του εντύπου
    expect(one('ΚΡΑΤΗΣΗ', [{ ...list, ref: 'C2' }])).toBeUndefined();   // η λίστα δεξιά: επικεφαλίδα
  });
  it('άλλο φύλλο: το κλειδί έχει το όνομα του φύλλου και η πρόταση το φύλλο', () => {
    const r = oldCells([sheet({ A1: 'x' }), { name: 'ΠΙΣΩ', texts: { C3: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ 16/12/2026' }, fx: [] }], omap(), index);
    expect(r).toHaveLength(1); expect(r[0].key).toBe('ΠΙΣΩ!C3'); expect(r[0].prop).toEqual({ ref: 'C3', sheet: 'ΠΙΣΩ', t: 'text', text: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ {date}' });
    expect(oldCells([{ name: 'ΠΙΣΩ', texts: { C3: '16/12/2026' }, fx: [] }], omap([], { keep: ['ΠΙΣΩ!C3'] }), index)).toEqual([]);
  });
});

describe('A1: οι προτάσεις', () => {
  it('ημερομηνία → {date}· ώρες → {out} / {back} / {backDn}', () => {
    expect(one('ΜΕΤΑΒΟΛΕΣ ΤΗΣ 16/12/2026')?.prop).toEqual({ ref: 'B2', t: 'text', text: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ {date}' });
    expect(one('2026-12-16')?.prop).toEqual({ ref: 'B2', t: 'text', text: '{date}' });
    expect(one('ΕΞΟΔΟΣ 17:00 - ΕΠΙΣΤΡΟΦΗ 21:30')?.prop).toEqual({ ref: 'B2', t: 'text', text: 'ΕΞΟΔΟΣ {out} - ΕΠΙΣΤΡΟΦΗ {back}' });
    expect(one('ΕΠΙΣΤΡΟΦΗ ΔΝ 08:00')?.prop).toEqual({ ref: 'B2', t: 'text', text: 'ΕΠΙΣΤΡΟΦΗ ΔΝ {backDn}' });
    expect(one('ΕΠΙΣΤΡΟΦΗ ΔΙΑΝΥΚΤΕΡΕΥΟΝΤΩΝ 08:00')?.prop).toMatchObject({ text: 'ΕΠΙΣΤΡΟΦΗ ΔΙΑΝΥΚΤΕΡΕΥΟΝΤΩΝ {backDn}' });
    // η λέξη στην ετικέτα της γραμμής: «ΩΡΑ ΕΠΙΣΤΡΟΦΗΣ ΔΝ» | 08:00
    const r = find({ A2: 'ΩΡΑ ΕΠΙΣΤΡΟΦΗΣ ΔΝ', B2: 'ΕΞΟΔΟΣ 08:00' })[0]; expect(r.prop).toEqual({ ref: 'B2', t: 'text', text: 'ΕΞΟΔΟΣ {out}' });
    expect(find({ A2: 'ΕΠΙΣΤΡΟΦΗ ΔΝ', B2: 'ΕΞΟΔΟΣ 08:00 ΕΠΙΣΤΡΟΦΗ 09:00' })[0].prop).toMatchObject({ text: 'ΕΞΟΔΟΣ {out} ΕΠΙΣΤΡΟΦΗ {backDn}' });
  });
  it('όνομα στελέχους σε γραμμή με όνομα υπηρεσίας στελεχών → cd:<υπηρεσία> με το μέρος που ταιριάζει', () => {
    const at = (text: string, label = 'ΑΞΚΟΣ ΥΠΗΡΕΣΙΑΣ') => find({ A2: label, B2: text })[0]?.prop;
    expect(at('ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ')).toEqual({ ref: 'B2', t: 'seat', k: 'cd:axk', part: 'who' });
    expect(at('ΜΕΛΕΤΗΣ ΝΙΚΟΣ')).toEqual({ ref: 'B2', t: 'seat', k: 'cd:axk', part: 'name' });
    expect(at('ΝΙΚΟΣ ΜΕΛΕΤΗΣ')).toEqual({ ref: 'B2', t: 'seat', k: 'cd:axk', part: 'name' });
    expect(at('ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ', 'ΑΥΔΜ')).toMatchObject({ k: 'cd:ayd' });
    expect(at('ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ', 'ΚΑΤΙ ΑΛΛΟ')).toEqual({ ref: 'B2', t: 'text', text: '' });   // δεν ταιριάζει υπηρεσία: άδειο
    expect(at('ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ ΠΙΣΩ', 'ΑΞΚΟΣ')).toEqual({ ref: 'B2', t: 'text', text: '' });   // κείμενο μετά το όνομα: δεν μαντεύει
  });
  it('αριθμός 5+ ψηφίων σε γραμμή με μία θέση → η θέση με wpn ή phone', () => {
    const seat: MapSlot = { ref: 'A2', t: 'seat', k: 'th1', part: 'name' };
    expect(one('466076', [seat])?.prop).toEqual({ ref: 'B2', t: 'seat', k: 'th1', part: 'wpn' });
    expect(one('6912345678', [seat])?.prop).toEqual({ ref: 'B2', t: 'seat', k: 'th1', part: 'phone' });
    expect(one('466076')?.prop).toEqual({ ref: 'B2', t: 'text', text: '' });
    expect(one('466076', [seat, { ...seat, ref: 'C2', k: 'th2' }])?.prop).toEqual({ ref: 'B2', t: 'text', text: '' });   // δύο θέσεις: δεν μαντεύει
  });
  it('όνομα ακριβώς κάτω από κελί λίστας → το επόμενο άτομο της ίδιας λίστας και στήλης (και σε αλυσίδα)', () => {
    const list: MapSlot = { ref: 'B3', t: 'list', state: 'st:NOS', i: 0, part: 'name' };
    const r = find({ B4: sName, B5: s0.people[1].last + ' ' + s0.people[1].first }, [list]);
    expect(r.map((x) => x.prop)).toEqual([{ ref: 'B4', t: 'list', state: 'st:NOS', i: 1, part: 'name' }, { ref: 'B5', t: 'list', state: 'st:NOS', i: 2, part: 'name' }]);
    expect(find({ B6: sName }, [list])[0].prop).toEqual({ ref: 'B6', t: 'text', text: '' });   // όχι ακριβώς από κάτω
  });
  it('πίσω σελίδα ΗΚΑΙ: «ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ: …» → ly, «ΔΕΚΑΝΕΑΣ ΥΠΗΡΕΣΙΑΣ: …» → dy· σε άλλη μορφή χάρτη όχι', () => {
    const t = { C3: 'ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ: ΣΤΡ ' + sName, C4: 'ΔΕΚΑΝΕΑΣ ΥΠΗΡΕΣΙΑΣ: ΔΕΚ ' + s0.people[1].last + ' ' + s0.people[1].first };
    const hk = oldCells([{ name: 'ΠΙΣΩ', texts: t, fx: [] }], omap([], { kind: 'hkai' }), index);
    expect(hk.map((x) => x.prop)).toEqual([{ ref: 'C3', sheet: 'ΠΙΣΩ', t: 'back', item: 'ly', i: 0 }, { ref: 'C4', sheet: 'ΠΙΣΩ', t: 'back', item: 'dy', i: 0 }]);
    expect(oldCells([{ name: 'ΠΙΣΩ', texts: t, fx: [] }], omap(), index).every((x) => x.prop.t === 'text')).toBe(true);
  });
  it('οι απαντήσεις: δέξου, άδειο κελί, μένει όπως είναι', () => {
    const cells = find({ B2: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ 16/12/2026', B3: sName });
    expect(oldAccept(cells)).toEqual([{ ref: 'B2', t: 'text', text: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ {date}' }, { ref: 'B3', t: 'text', text: '' }]);
    expect(oldBlank({ ref: 'C3', sheet: 'ΠΙΣΩ' }, 'Φ')).toEqual({ ref: 'C3', sheet: 'ΠΙΣΩ', t: 'text', text: '' });
    expect(oldKeep(['A1'], [{ ...cells[0], key: 'ΠΙΣΩ!C3' }, cells[1]])).toEqual(['A1', 'ΠΙΣΩ!C3', 'B3']);
    // ύστερα από απάντηση το κελί δεν ξαναρωτιέται
    const answered = oldCells([sheet({ B2: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ 16/12/2026', B3: sName })], omap(oldAccept(cells.slice(0, 1)), { keep: oldKeep([], cells.slice(1)) }), index);
    expect(answered).toEqual([]);
  });
  it('μια σελίδα 600 γραμμών με 600 ονόματα βγαίνει γρήγορα (ένα πέρασμα, τα ονόματα φτιάχνονται μία φορά)', () => {
    const texts = Object.fromEntries(s0.people.slice(0, 40).flatMap((p, i) => Array.from({ length: 15 }, (_, k) => ['B' + (i * 15 + k + 1), p.last + ' ' + p.first])));
    const t0 = Date.now(); const r = oldCells([sheet(texts)], omap(), index);
    expect(r.length).toBe(600); expect(Date.now() - t0).toBeLessThan(1500);
  });
});

describe('A1: `keep` στον χάρτη', () => {
  const base = { id: 'm', kind: 'services', phase: 'sven', name: 'Φ', sheet: 'Φ', hash: 'h', done: true, slots: [{ ref: 'A1', t: 'text', text: 'x' }] };
  it('διαβάζεται· χωρίς keep ο χάρτης διαβάζεται όπως πριν· τα σκουπίδια πέφτουν', () => {
    expect(cellMapsOf({ cellMaps: [{ ...base, keep: ['B2', 'ΠΙΣΩ!C3', 'B2'] }] as never })[0].keep).toEqual(['B2', 'ΠΙΣΩ!C3']);
    expect(cellMapsOf({ cellMaps: [{ ...base, keep: ['b2', 7, '', 'Β2', 'A0', 'ΠΙΣΩ!'] }] as never })[0].keep).toBeUndefined();
    const plain = cellMapsOf({ cellMaps: [base] as never })[0]; expect('keep' in plain).toBe(false);
    expect(cellMapsOf({ cellMaps: [{ ...base, keep: 'B2' }] as never })[0].keep).toBeUndefined();
  });
  it('αποθηκεύεται από το πρόχειρο της οθόνης (draftMap) και γυρίζει ίδιο', () => {
    const m = draftMap({ sheet: 'Φ', phase: 'sven', slots: [{ ref: 'A1', t: 'text', text: 'x' }], skip: [], keep: ['B2', 'ΠΙΣΩ!C3'], done: true }, 'h', { id: 'm', name: 'Φ', done: true });
    expect(m.keep).toEqual(['B2', 'ΠΙΣΩ!C3']);
    expect(draftMap({ sheet: 'Φ', phase: 'sven', slots: [{ ref: 'A1', t: 'text', text: 'x' }], skip: [], done: true }, 'h', { id: 'm', name: 'Φ', done: true }).keep).toBeUndefined();
  });
});

describe('A1: η πύλη αποθήκευσης και τα λόγια της', () => {
  const svc = [{ value: 'a', label: 'Α', seats: [{ k: 'th1', label: 'Θ1' }] }];
  const d: Draft = { slots: [{ ref: 'A1', t: 'seat', k: 'th1', part: 'name' }], props: [], skip: [] };
  it('«N παλιά κείμενα χωρίς απάντηση» κλείνει την αποθήκευση· καμία = ανοιχτή', () => {
    expect(oldSay(0)).toBe(''); expect(oldSay(1)).toBe('1 παλιό κείμενο χωρίς απάντηση'); expect(oldSay(3)).toBe('3 παλιά κείμενα χωρίς απάντηση');
    expect(whyNotReady(svc, d, null)).toBe(''); expect(whyNotReady(svc, d, null, false, 3)).toBe('3 παλιά κείμενα χωρίς απάντηση');
    expect(footSay(whyNotReady(svc, d, null, false, 3))).toEqual({ text: '3 παλιά κείμενα χωρίς απάντηση.', ask: true });
    expect(footSay(whyNotReady(svc, d, null, false, 0)).ask).toBe(false);   // «Ο χάρτης είναι πλήρης»
    // οι θέσεις χωρίς κελί λέγονται πρώτες
    expect(whyNotReady(svc, { ...d, slots: [{ ref: 'A1', t: 'text', text: 'x' }] }, null, false, 3)).toContain('Θέσεις χωρίς κελί');
  });
  it('hkWhyNot λέει το ίδιο, μετά τις γραμμές χωρίς κελί', () => {
    const sh = { texts: {}, fx: [] }; const d2 = { ...HK_DRAFT0, own: [{ ref: 'A1', t: 'text', text: 'x' } as MapSlot] };
    expect(hkWhyNot(d2, sh, s0.settings, [], 2)).toMatch(/Χωρίς κελί|2 παλιά κείμενα χωρίς απάντηση/);
    const cover = hkWhyNot(d2, sh, s0.settings, [], 0);
    expect(hkWhyNot({ ...d2, skip: ['row:x'] }, sh, s0.settings, [], 2)).toBeTruthy(); expect(cover).not.toContain('παλιά κείμενα');
  });
  it('οι απαντήσεις του πρόχειρου: δέξου, άδειο, μένει', () => {
    const cells = find({ B2: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ 16/12/2026', B3: sName });
    expect(withOld(d, 'accept', cells, 'Φ').slots).toHaveLength(3); expect(withOld(d, 'blank', cells, 'Φ').slots.slice(1).map((x) => x.t === 'text' && x.text)).toEqual(['', '']);
    const kept = withOld(d, 'keep', cells, 'Φ'); expect(kept.keep).toEqual(['B2', 'B3']); expect(kept.slots).toEqual(d.slots);
  });
});

// ------------------------------------------------------------------ η εξαγωγή
const book = async (fill: (wb: ExcelJS.Workbook) => void) => { const wb = new ExcelJS.Workbook(); fill(wb); return Buffer.from(await wb.xlsx.writeBuffer()); };
const value = async (data: Buffer, sheetName: string, ref: string) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(data); const v = wb.getWorksheet(sheetName)!.getCell(ref).value; return v == null ? null : String(v); };
const WARN = /^Το έντυπο έχει/;

describe('A1: η εξαγωγή προειδοποιεί για ό,τι ο χάρτης δεν γράφει', () => {
  const make = async () => book((wb) => {
    const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ 16/12/2026'; ws.getCell('B1').value = 'ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ'; ws.getCell('C3').value = 466076;
    ws.getCell('A5').value = 'ΣΥΝΟΛΟ'; ws.getCell('B6').value = sName; ws.getCell('B6').value = { formula: '"x"', result: sName } as never; ws.getCell('B7').value = 'Θ1α';
    for (let i = 1; i <= 7; i++) ws.getCell('D' + i).value = sName + (i > 5 ? '' : ' ');
    wb.addWorksheet('ΠΙΣΩ').getCell('B3').value = 'ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ: ΣΤΡ ΚΑΡΡΑΣ ΑΝΑΣΤΑΣΙΟΣ';
  });
  const mapOf = async (buf: Buffer, more: Partial<CellMap> = {}): Promise<CellMap> => ({ id: 'm', kind: 'services', phase: 'sven', name: 'Φ', sheet: 'Φ', hash: tplHash(buf), done: true, slots: [{ ref: 'A1', t: 'text', text: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ {date}' }], ...more });
  it('ένα μήνυμα με πόσα κελιά και τα πρώτα 5 παραδείγματα· το χαρτί βγαίνει και τα κελιά μένουν όπως είναι', async () => {
    const buf = await make(); const r = await fillWithMap(buf, s0, D, await mapOf(buf));
    const w = r.warnings.filter((x) => WARN.test(x)); expect(w).toHaveLength(1);
    expect(w[0]).toMatch(/^Το έντυπο έχει 9 κελιά με ονόματα ή αριθμούς άλλης μέρας που δεν είναι στον χάρτη: B1 ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ, D1 \S+ \S+, D2 \S+ \S+, C3 466076, D3 /);
    expect(w[0]).toMatch(/…\. Θα βγουν όπως είναι\.$/);   // πάνω από 5: «…»
    expect(w[0].split(', ').length).toBe(5); expect(w[0]).not.toContain('Θ1α'); expect(w[0]).not.toContain('ΣΥΝΟΛΟ'); expect(w[0]).not.toContain('B6');   // ο τύπος δεν μετρά
    expect(await value(r.data, 'Φ', 'A1')).toBe('ΜΕΤΑΒΟΛΕΣ ΤΗΣ 16/11/2026'); expect(await value(r.data, 'Φ', 'B1')).toBe('ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ'); expect(await value(r.data, 'Φ', 'C3')).toBe('466076');
  });
  it('με keep ή με κελί στον χάρτη (και άδειο κελί) το μήνυμα φεύγει· το άδειο κελί αδειάζει το κελί', async () => {
    const buf = await make(); const all = (await fillWithMap(buf, s0, D, await mapOf(buf))).warnings.find((x) => WARN.test(x))!;
    const cells = ['B1', 'C3', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'];
    const kept = await fillWithMap(buf, s0, D, await mapOf(buf, { keep: [...cells, 'ΠΙΣΩ!B3'] })); expect(kept.warnings.filter((x) => WARN.test(x))).toEqual([]);
    expect(await value(kept.data, 'Φ', 'B1')).toBe('ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ');
    const slots: MapSlot[] = [{ ref: 'A1', t: 'text', text: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ {date}' }, ...cells.map((ref): MapSlot => ({ ref, t: 'text', text: '' })), { ref: 'B3', sheet: 'ΠΙΣΩ', t: 'text', text: '' }];
    const blanked = await fillWithMap(buf, s0, D, await mapOf(buf, { slots })); expect(blanked.warnings.filter((x) => WARN.test(x))).toEqual([]);
    expect(await value(blanked.data, 'Φ', 'B1')).toBeNull(); expect(await value(blanked.data, 'Φ', 'C3')).toBeNull(); expect(await value(blanked.data, 'ΠΙΣΩ', 'B3')).toBeNull();
    expect(all).toContain('B1'); expect(await value(buf, 'Φ', 'B1')).toBe('ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ');   // το αρχείο της μονάδας δεν αλλάζει
  });
  it('ένα κελί: «1 κελί»· καμία: κανένα μήνυμα· το κείμενο της oldWarning', async () => {
    const buf = await book((wb) => { const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'Τίτλος'; ws.getCell('B2').value = sName; });
    const r = await fillWithMap(buf, s0, D, await mapOf(buf, { slots: [{ ref: 'A1', t: 'text', text: 'Τίτλος {date}' }] }));
    expect(r.warnings.filter((x) => WARN.test(x))).toEqual(['Το έντυπο έχει 1 κελί με ονόματα ή αριθμούς άλλης μέρας που δεν είναι στον χάρτη: B2 ' + sName.slice(0, 20) + (sName.length > 20 ? '…' : '') + '. Θα βγουν όπως είναι.']);
    expect(oldWarning([], 'Φ')).toBe('');
    const other = oldCells([{ name: 'ΠΙΣΩ', texts: { C3: '16/12/2026' }, fx: [] }], omap(), index);
    expect(oldWarning(other, 'Φ')).toBe('Το έντυπο έχει 1 κελί με ονόματα ή αριθμούς άλλης μέρας που δεν είναι στον χάρτη: C3 («ΠΙΣΩ») 16/12/2026. Θα βγουν όπως είναι.');
  });
});

describe('A5: «Άδειο κελί» στον χάρτη της ΗΚΑΙ', () => {
  it('ένα κελί κειμένου χωρίς κείμενο στο πίσω φύλλο και στο μπροστινό αδειάζει το κελί και στην ΗΚΑΙ', async () => {
    const buf = await book((wb) => { const f = wb.addWorksheet('ΕΜΠΡΟΣ'); f.getCell('B2').value = 'ΠΑΛΙΑ ΣΗΜΕΙΩΣΗ'; f.getCell('C2').value = 'μένει'; wb.addWorksheet('ΠΙΣΩ').getCell('B3').value = 'ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ: ΣΤΡ ' + sName; });
    const map: CellMap = { id: 'h', kind: 'hkai', name: 'ΗΚΑΙ', sheet: 'ΕΜΠΡΟΣ', hash: tplHash(buf), done: true, slots: [{ ref: 'B2', t: 'text', text: '' }, { ref: 'B3', sheet: 'ΠΙΣΩ', t: 'text', text: '' }] };
    expect(cellMapsOf({ cellMaps: [map] as never })).toHaveLength(1);   // ο αναγνώστης δέχεται το κενό κείμενο
    const r = await fillWithMap(buf, s0, D, map);
    expect(await value(r.data, 'ΕΜΠΡΟΣ', 'B2')).toBeNull(); expect(await value(r.data, 'ΠΙΣΩ', 'B3')).toBeNull(); expect(await value(r.data, 'ΕΜΠΡΟΣ', 'C2')).toBe('μένει');
    expect(r.warnings.filter((x) => WARN.test(x))).toEqual([]);
  });
});

describe('P-166: προτάσεις για σταθερά ονόματα', () => {
  const sig = (name: string): OldIndex => oldIndex({ ...s0, settings: { ...s0.settings, signers: { sergeant: '', commander: name } } });
  it('(a) όνομα σε γραμμή με «ΜΟΝΙΜΟΣ» / «ΜΟΝΙΜΑ» (κάθε πεζά, χωρίς τόνους) → «Μένει όπως είναι»', () => {
    for (const w of ['ΜΟΝΙΜΟΣ', 'μόνιμα', 'Μόνιμος']) { const c = find({ A2: 'ΓΡΑΦΕΙΟ ΙΛΗΣ:', B2: sName, C2: w })[0]; expect(c.keep, w).toBe(true); expect(c.prop).toEqual({ ref: 'B2', t: 'text', text: '' }); }
    expect(find({ B2: sName })[0].keep).toBeUndefined();   // χωρίς τη λέξη: όπως πριν
  });
  it('(a) στρατιώτης με «Πόστο» → «Μένει όπως είναι»· χωρίς πόστο → «Άδειο κελί»', () => {
    const withPost = oldIndex({ ...s0, people: s0.people.map((p, i) => (i === 0 ? { ...p, post: 'ΚΨΜ' } : p)) });
    expect(oldCells([sheet({ B2: sName })], omap(), withPost)[0].keep).toBe(true);
    expect(oldCells([sheet({ B2: sName })], omap(), index)[0].keep).toBeUndefined();
  });
  it('(a) υπογραφή: το όνομα των ρυθμίσεων, ή όνομα κάτω / δίπλα από «Ο ΔΙΟΙΚΗΤΗΣ», «Ο ΕΠΙΛΑΡΧΟΣ», «- Ο -»', () => {
    const name = 'ΙΛΧΟΣ (ΤΘ) ' + sName;
    expect(oldCells([sheet({ B2: name })], omap(), sig(name))[0].keep).toBe(true);
    // PR2 (P-213): κάτω ή δίπλα από τον τίτλο μένει μόνο το όνομα που είναι υπογράφων των ρυθμίσεων· άλλο όνομα είναι παλιό κείμενο
    const mine = (texts: Record<string, string>) => oldCells([sheet(texts)], omap(), sig(sName))[0];
    for (const title of ['Ο ΔΙΟΙΚΗΤΗΣ', 'Ο ΕΠΙΛΑΡΧΟΣ', '- Ο -']) {
      expect(mine({ B1: title, B2: sName }).keep, 'κάτω ' + title).toBe(true);
      expect(mine({ A2: title, B2: sName }).keep, 'δίπλα ' + title).toBe(true);
      expect(find({ B1: title, B2: sName })[0].keep, 'άλλος υπογράφων ' + title).toBeUndefined();
    }
    expect(find({ B1: 'ΑΛΛΟ ΚΕΙΜΕΝΟ', B2: sName })[0].keep).toBeUndefined();
  });
  it('(a) «Δέξου τις προτάσεις» βάζει το κελί στο keep και όχι στον χάρτη· οι άλλες προτάσεις μπαίνουν στον χάρτη', () => {
    const cells = oldCells([sheet({ A2: 'Ο ΔΙΟΙΚΗΤΗΣ', B2: sName, B3: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ 16/12/2026' })], omap(), sig(sName)).filter((c) => c.ref !== 'A2');
    const r = answerOld('accept', cells, ['Z9'], 'Φ');
    expect(r.keep).toEqual(['Z9', 'B2']); expect(r.add).toEqual([{ ref: 'B3', t: 'text', text: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ {date}' }]);
    expect(oldAccept(cells)).toEqual(r.add);
    expect(answerOld('blank', cells, [], 'Φ').add).toHaveLength(2);   // «Άδειασέ τα όλα» αδειάζει και τα δύο
  });
  const svcState = (duties: [string, string][] = []): AppState => ({
    ...s0,
    cadreList: [{ ...s0.cadreList![0] }, { id: 'c2', rank: 'ΛΓΟΣ', hk: 'ΛΓΟΣ', last: 'ΒΑΣΙΛΕΙΟΥ', first: 'ΓΙΑΝΝΗΣ', active: true }],
    cadreDuties: duties.map(([cid, svc], i) => ({ id: 'd' + i, date: '2026-11-' + String(i + 1).padStart(2, '0'), svc, cid })),
    settings: { ...s0.settings, cadreDuty: { ...s0.settings.cadreDuty!, groups: [{ id: 'g1', name: 'Στελέχη', services: [
      { id: 'au', name: 'Αξιωματικός Υπηρεσίας', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: '' },
      { id: 'ee', name: 'Επόπτης Εξωτερικής Ασφάλειας', short: 'ΕΕΑΣ', perDay: 1, h24: true, hkCol: '' },
      { id: 'ox', name: 'Οδηγός', short: 'ΟΔ', perDay: 1, h24: false, hkCol: '' }] }] } as never },
  });
  const seat = (label: string, text: string, st: AppState) => oldCells([sheet({ A2: label, B2: text })], omap(), oldIndex(st))[0].prop;
  it('(b) «ΑΞΚΟΣ ΥΠΗΡΕΣΙΑΣ:» → η υπηρεσία με short ΑΥΔΜ· «ΕΠΟΠΤΗΣ ΑΣΦΑΛΕΙΑΣ» → ΕΕΑΣ· τελεία, άνω-κάτω τελεία, πεζά, τόνοι δεν μετρούν', () => {
    const st = svcState();
    expect(seat('ΑΞΚΟΣ ΥΠΗΡΕΣΙΑΣ:', 'ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ', st)).toEqual({ ref: 'B2', t: 'seat', k: 'cd:au', part: 'who' });
    expect(seat('Αξιωματικός Υπηρεσίας:', 'ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ', st)).toMatchObject({ k: 'cd:au' });
    expect(seat('Α.Υ.Δ.Μ.:', 'ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ', st)).toMatchObject({ k: 'cd:au' });
    expect(seat('Επόπτης Ασφαλείας', 'ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ', st)).toMatchObject({ k: 'cd:ee' });
    expect(seat('ΚΑΤΙ ΑΛΛΟ:', 'ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ', st)).toEqual({ ref: 'B2', t: 'text', text: '' });   // καμία υπηρεσία, κανένα ιστορικό
  });
  it('(b) αν η ετικέτα δεν αποφασίζει: η υπηρεσία που είχε συχνότερα το στέλεχος, μόνο αν νικά καθαρά', () => {
    const win = svcState([['c1', 'ox'], ['c1', 'ox'], ['c1', 'au']]);
    expect(seat('ΥΠΗΡΕΣΙΑ:', 'ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ', win)).toMatchObject({ t: 'seat', k: 'cd:ox' });
    expect(seat('ΥΠΗΡΕΣΙΑ:', 'ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ', svcState([['c1', 'ox'], ['c1', 'au']]))).toEqual({ ref: 'B2', t: 'text', text: '' });   // ισοπαλία
    expect(seat('ΥΠΗΡΕΣΙΑ:', 'ΛΓΟΣ ΜΕΛΕΤΗΣ ΝΙΚΟΣ', svcState([['c2', 'ox']]))).toEqual({ ref: 'B2', t: 'text', text: '' });   // το ιστορικό είναι άλλου στελέχους
  });
});

describe('P-165: το keep ακολουθεί τις νέες γραμμές μιας λίστας που μεγαλώνει', () => {
  const grow = async (keep: string[] | undefined) => {
    const buf = await book((wb) => { const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'ΛΙΣΤΑ'; ws.getCell('A3').value = 1; ws.getCell('A4').value = 2; ws.getCell('B6').value = sName; });
    const people = s0.people.slice(0, 5);
    const s: AppState = { ...s0, statuses: people.map((p) => ({ id: 'o' + p.id, pid: p.id, type: 'OUT', from: D, to: D }) as never) };
    const slots: MapSlot[] = [3, 4].map((r, i): MapSlot => ({ ref: 'A' + r, t: 'list', state: 'out:OUT', i, part: 'name' }));
    const map: CellMap = { id: 'm', kind: 'services', phase: 'sven', name: 'Φ', sheet: 'Φ', hash: tplHash(buf), done: true, slots, grow: ['out:OUT'], ...(keep ? { keep } : {}) };
    return (await fillWithMap(buf, s, D, map)).warnings.filter((x) => WARN.test(x));
  };
  it('κελί με keep κάτω από λίστα που μεγαλώνει (3 νέες γραμμές): κανένα μήνυμα· χωρίς keep το μήνυμα λέει τη νέα θέση', async () => {
    expect(await grow(['B6'])).toEqual([]);
    const w = await grow(undefined); expect(w).toHaveLength(1); expect(w[0]).toContain('B9 ');   // B6 + 3 νέες γραμμές
  });
});
