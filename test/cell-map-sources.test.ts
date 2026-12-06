// biome-ignore-all format: dense test code, like the other cell-map tests
// Χάρτης προτύπου, A2–A4 (Michael 6/12): υπηρεσία στελέχους (`cd:`), νέα μέρη θέσης (όπλο, Ο/Σ…), λέξεις ώρας {out} {back} {backDn},
// λίστες out:DN / out:EXIT και στήλη «Ώρα επιστροφής». Οι σωστές τιμές γράφονται εδώ με το χέρι, όχι από τον κώδικα του χάρτη.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { fakeState } from './fixtures';
import { fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { cellMapsOf, mapText, mapValues, seatsWithoutCell, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { listRows } from '../src/core/excel-in/cellMapLists';
import { deadSeats, mapCheck, slotLabel } from '../src/core/excel-in/cellMapEdit';
import { cadreServices } from '../src/core/excel-in/cellMapSources';
import { fullName } from '../src/core/model/person';
import type { Cadre } from '../src/core/model/cadreRecord';
import type { AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';

const D = '2026-11-16';
const cadre = (id: string, last: string, more: Partial<Cadre> = {}): Cadre => ({ id, rank: 'ΛΓΟΣ', hk: 'ΛΓΟΣ', last, first: 'ΝΙΚΟΣ', active: true, ...more });
const withCadre = (): AppState => {
  const s = fakeState(40);
  return {
    ...s,
    cadreList: [cadre('c1', 'ΑΛΕΞΙΟΥ', { spec: 'ΤΘ', phone: '6900000001', weapon: 'W-77', pos: 1 }), cadre('c2', 'ΒΑΣΙΛΕΙΟΥ', { pos: 0 })],
    cadreDuties: [{ id: 'd1', date: D, svc: 'ayd', cid: 'c1' }],
    settings: { ...s.settings, cadreDuty: { groups: [{ id: 'g1', name: 'Αξιωματικοί', services: [{ id: 'ayd', name: 'ΑΥΔΜ', short: 'Α', perDay: 1, h24: true, hkCol: '' }] }], limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } }, rest: 1, carry: true, fairHol: true } },
  };
};
const map = (slots: MapSlot[], more: Partial<CellMap> = {}): CellMap => ({ id: 'm', kind: 'services', phase: 'sven', name: 'Φ', sheet: 'Φ', hash: 'h', done: true, slots, ...more });
const vals = (s: AppState, slots: MapSlot[], d = D) => mapValues(s, d, map(slots)).map((x) => x.value);
const st = (pid: number, type: Status['type'], from = D, to = D): Status => ({ id: 's' + pid + type, pid, type, from, to } as Status);

describe('A2: υπηρεσία στελέχους (cd:)', () => {
  it('ο στελεχιακός της μέρας γράφει τα μέρη του· κανείς = κενό κελί', () => {
    const s = withCadre();
    const slots: MapSlot[] = (['who', 'name', 'last', 'first', 'rank', 'whoSpec', 'spec', 'phone', 'wpn', 'asm', 'si', 'father'] as const).map((part, i) => ({ ref: 'A' + (i + 1), t: 'seat', k: 'cd:ayd', part }));
    expect(vals(s, slots)).toEqual(['ΛΓΟΣ ΑΛΕΞΙΟΥ ΝΙΚΟΣ', 'ΑΛΕΞΙΟΥ ΝΙΚΟΣ', 'ΑΛΕΞΙΟΥ', 'ΝΙΚΟΣ', 'ΛΓΟΣ', 'ΛΓΟΣ (ΤΘ) ΑΛΕΞΙΟΥ ΝΙΚΟΣ', 'ΤΘ', '6900000001', 'W-77', null, null, null]);
    expect(vals(s, slots, '2026-11-17').every((v) => v === null)).toBe(true);   // άλλη μέρα: κανείς
    expect(vals(s, [{ ref: 'A1', t: 'seat', k: 'cd:unknown', part: 'who' }])).toEqual([null]);
  });
  it('δύο στην ίδια υπηρεσία: ο πρώτος με τη σειρά του στελεχιακού δυναμολογίου', () => {
    const s = withCadre(); const two = { ...s, cadreDuties: [{ id: 'd1', date: D, svc: 'ayd', cid: 'c1' }, { id: 'd2', date: D, svc: 'ayd', cid: 'c2' }] };
    expect(vals(two, [{ ref: 'A1', t: 'seat', k: 'cd:ayd', part: 'last' }])).toEqual(['ΒΑΣΙΛΕΙΟΥ']);   // pos 0 πριν από pos 1
  });
  it('δεν μετρά ως θέση: ούτε στο «κάθε θέση έχει κελί», ούτε νεκρή θέση· έχει όνομα στην οθόνη', () => {
    const s = withCadre(); const m = map([{ ref: 'A1', t: 'seat', k: 'cd:ayd', part: 'who' }]);
    s.guards[D] = { th1: s.people[0].id };
    expect(seatsWithoutCell(s, D, m, ['th1'])).toEqual(['th1']);
    expect(deadSeats([], m.slots)).toEqual([]);
    expect(mapCheck([{ value: 'x', label: 'Χ', seats: [{ k: 'th1', label: 'Θ1' }] }], m.slots, []).noCell).toHaveLength(1);
    expect(cadreServices(s.settings)).toEqual([{ value: 'cd:ayd', label: 'ΑΥΔΜ' }]);
    expect(slotLabel(m.slots[0], [], m.slots, cadreServices(s.settings))).toBe('Υπηρεσία στελέχους ΑΥΔΜ · Βαθμός και ονοματεπώνυμο');
  });
});

describe('A3: νέα μέρη θέσης και λίστας', () => {
  it('αριθμός όπλου, Ο/Σ, τηλέφωνο, ΑΣΜ, Σ.Ι., πατρώνυμο, βαθμός (Ο/Σ) και όνομα· κενό = κενό κελί, ποτέ το παλιό', () => {
    const s = fakeState(40); const p = { ...s.people[0], weapon: '12345', spec: 'ΤΘ', phone: '6911111111', asm: '777', si: 'ΝΑΙ', father: 'ΓΙΩΡΓΟΣ', rank: 'ΣΤΡ', origin: '' };
    const q = { ...s.people[1], weapon: undefined, spec: '', phone: '', asm: '', si: '', father: '' };
    const s2: AppState = { ...s, people: [p, q, ...s.people.slice(2)], guards: { [D]: { th1: p.id, th2: q.id } } };
    const parts = ['wpn', 'spec', 'phone', 'asm', 'si', 'father', 'whoSpec'] as const;
    const slots = (k: string): MapSlot[] => parts.map((part, i) => ({ ref: 'A' + (i + 1), t: 'seat', k, part }));
    expect(vals(s2, slots('th1'))).toEqual(['12345', 'ΤΘ', '6911111111', '777', 'ΝΑΙ', 'ΓΙΩΡΓΟΣ', 'ΣΤΡ (ΤΘ) ' + fullName(p)]);
    expect(vals(s2, slots('th2'))).toEqual([null, null, null, null, null, null, ('ΣΤΡ ' + fullName(q)).trim()]);   // χωρίς Ο/Σ: δεν μένουν άδειες παρενθέσεις
    expect(vals(s2, slots('th3'))).toEqual(Array(7).fill(null));   // θέση χωρίς άτομο
  });
  it('μόνο τα μέρη με όνομα μετρούν ως κελί ονόματος· ένα κελί όπλου δεν φτάνει', () => {
    const s = fakeState(40); s.guards[D] = { th1: s.people[0].id };
    const only = (part: 'wpn' | 'whoSpec' | 'rank'): CellMap => map([{ ref: 'A1', t: 'seat', k: 'th1', part }]);
    expect(seatsWithoutCell(s, D, only('wpn'), ['th1'])).toEqual(['th1']);
    expect(seatsWithoutCell(s, D, only('rank'), ['th1'])).toEqual(['th1']);
    expect(seatsWithoutCell(s, D, only('whoSpec'), ['th1'])).toEqual([]);
  });
  it('λίστα ονομάτων: wpn και whoSpec', () => {
    const s = fakeState(40); const p = { ...s.people[3], weapon: 'Ζ9', spec: 'ΠΖ' }; const s2: AppState = { ...s, people: s.people.map((x) => (x.id === p.id ? p : x)), statuses: [st(p.id, 'NOS')] };
    expect(vals(s2, [{ ref: 'A1', t: 'list', state: 'st:NOS', i: 0, part: 'wpn' }, { ref: 'B1', t: 'list', state: 'st:NOS', i: 0, part: 'whoSpec' }]).slice(0, 1)).toEqual(['Ζ9']);
    expect(vals(s2, [{ ref: 'B1', t: 'list', state: 'st:NOS', i: 0, part: 'whoSpec' }])[0]).toContain('(ΠΖ)');
  });
});

describe('A4: ώρες της μέρας και λίστες ΔΝ', () => {
  it('{out} {back} {backDn}: η αλλαγή της μέρας νικά τη γραμμή της εβδομάδας', () => {
    const s = fakeState(10);
    expect(mapText('{out}-{back}-{backDn}', D, s)).toBe('17:00-22:00-06:00');
    // P-164: the ΔΝ return of the exits of day D is kept on D+1 (the screen says «η επιστροφή ΔΝ» of the next day)
    const s2: AppState = { ...s, dayPlan: { [D]: { out: '18:30', backOut: '23:15', backDn: '08:00' }, '2026-11-17': { backDn: '21:00' } } };
    expect(mapText('ΑΠΟ {out} ΕΩΣ {back}, ΔΝ {backDn} ΤΗΣ {date}', D, s2)).toBe('ΑΠΟ 18:30 ΕΩΣ 23:15, ΔΝ 21:00 ΤΗΣ 16/11/2026');
    expect(mapText('{out}', '2026-11-17', s2)).toBe('17:00');
    expect(vals(s2, [{ ref: 'A1', t: 'text', text: 'ΕΞΟΔΟΣ {out}' }])).toEqual(['ΕΞΟΔΟΣ 18:30']);
  });
  it('P-164: χωρίς δική του ώρα, η επιστροφή ΔΝ στη στήλη ret και στο {backDn} είναι της επόμενης μέρας (21:00 αντί 06:00)', () => {
    const s0 = fakeState(40); const base: AppState = { ...s0, statuses: [st(12, 'DN')] };
    const s: AppState = { ...base, dayPlan: { '2026-11-17': { backDn: '21:00' } } };
    expect(listRows(base, D, 'out:DN').map((x) => x.ret)).toEqual(['06:00']);
    expect(listRows(s, D, 'out:DN').map((x) => x.ret)).toEqual(['21:00']);
    expect(vals(s, [{ ref: 'A1', t: 'list', state: 'out:DN', i: 0, part: 'ret' }, { ref: 'A2', t: 'text', text: 'ΕΠΙΣΤΡΟΦΗ {backDn}' }])).toEqual(['21:00', 'ΕΠΙΣΤΡΟΦΗ 21:00']);
  });
  it('out:DN = οι ΔΝ, out:EXIT = οι εξοδούχοι χωρίς ΔΝ, με τη σειρά του out:OUT· ret = ώρα επιστροφής', () => {
    const s0 = fakeState(40); const s: AppState = { ...s0, statuses: [st(4, 'OUT'), st(9, 'OUT'), st(12, 'DN'), st(15, 'DN')], dayPlan: { [D]: { backOut: '23:15' }, '2026-11-17': { backDn: '07:00' } } };   // η ΔΝ της μέρας γυρίζει το πρωί της επόμενης, όπως λέει το έντυπο της εφαρμογής (ΓΥΡΝΑ …)
    const all = listRows(s, D, 'out:OUT'); const dn = listRows(s, D, 'out:DN'); const ex = listRows(s, D, 'out:EXIT');
    expect(all).toHaveLength(4); expect(dn.map((x) => x.p.id).sort()).toEqual([12, 15]); expect(ex.map((x) => x.p.id).sort()).toEqual([4, 9]);
    expect(dn.map((x) => x.p.id)).toEqual(all.filter((x) => [12, 15].includes(x.p.id)).map((x) => x.p.id));
    expect(ex.map((x) => x.p.id)).toEqual(all.filter((x) => [4, 9].includes(x.p.id)).map((x) => x.p.id));
    expect(ex.map((x) => x.ret)).toEqual(['23:15', '23:15']); expect(dn.map((x) => x.ret)).toEqual(['07:00', '07:00']);
    const slots: MapSlot[] = [{ ref: 'A1', t: 'list', state: 'out:DN', i: 0, part: 'ret' }, { ref: 'A2', t: 'list', state: 'out:EXIT', i: 0, part: 'ret' }, { ref: 'A3', t: 'list', state: 'st:NOS', i: 0, part: 'ret' }];
    expect(vals(s, slots)).toEqual(['07:00', '23:15', null]);
    expect(listRows(s, D, 'room:1').every((x) => x.ret === '')).toBe(true);
  });
});

describe('Ανάγνωση από τις ρυθμίσεις: νέες τιμές και σκουπίδια', () => {
  const ok = (slots: unknown[]) => cellMapsOf({ cellMaps: [{ id: 'a', kind: 'services', phase: 'spen', name: 'ΚΥ', sheet: 'ΚΥ', hash: 'abc', done: true, slots }] as unknown as CellMap[] });
  it('δέχεται cd:, τα νέα μέρη και τις νέες λίστες· απορρίπτει ό,τι δεν υπάρχει', () => {
    const good = [{ ref: 'C5', t: 'seat', k: 'cd:ayd', part: 'whoSpec' }, { ref: 'C6', t: 'seat', k: 'th1', part: 'wpn' }, { ref: 'D1', t: 'list', state: 'out:DN', i: 0, part: 'ret' }, { ref: 'D2', t: 'list', state: 'out:EXIT', i: 0, part: 'wpn' }, { ref: 'D3', t: 'text', text: '{out} {back} {backDn}' }];
    expect(ok(good)[0].slots).toEqual(good);
    expect(ok([{ ref: 'C5', t: 'seat', k: 'cd:ayd', part: 'zzz' }])).toEqual([]);
    expect(ok([{ ref: 'C5', t: 'seat', k: 'th1', part: 'ret' }])).toEqual([]);   // «ret» είναι μόνο στήλη λίστας
    expect(ok([{ ref: 'C5', t: 'list', state: 'out:XX', i: 0, part: 'ret' }])).toEqual([]);
  });
});

describe('Εξαγωγή με χάρτη: αριθμός όπλου', () => {
  it('το κελί του όπλου παίρνει τον αριθμό της μέρας και δεν μένει το παλιό όταν δεν υπάρχει', async () => {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'ΣΤΡ ΠΑΛΙΟΣ'; ws.getCell('B1').value = 'ΠΑΛΙΟΣ-9'; ws.getCell('B2').value = 'ΠΑΛΙΟΣ-8'; ws.getCell('A9').value = 'Ω';
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const s0 = fakeState(40); const s: AppState = { ...s0, people: s0.people.map((x, i) => (i === 0 ? { ...x, weapon: '4521' } : x)), guards: { [D]: { th1: s0.people[0].id, th2: s0.people[1].id } } };
    const m = map([{ ref: 'B1', t: 'seat', k: 'th1', part: 'wpn' }, { ref: 'B2', t: 'seat', k: 'th2', part: 'wpn' }], { hash: tplHash(buf) });
    const r = await fillWithMap(buf, s, D, m);
    const out = new ExcelJS.Workbook(); await out.xlsx.load(r.data as unknown as ArrayBuffer);
    expect(out.getWorksheet('Φ')!.getCell('B1').value).toBe('4521');
    expect(out.getWorksheet('Φ')!.getCell('B2').value ?? null).toBeNull();
  });
});
