// biome-ignore-all format: dense test code, like the other cell-map tests
// Stage 3c: own fields of the card in the cells of the map (seat, cadre duty, list), alone or inside a combination.
// Values by hand, fake names only.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { fillWithMap, tplHash } from '../src/main/shared/forms/cellFill';
import { cellMapsOf, mapValues, isSeatPart, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { asComboFields, comboPartOf, comboProps, comboSample, partName, personGet } from '../src/core/excel-in/cellMapCombo';
import { goneFieldWarned, goneFieldWarnings, ownPart } from '../src/core/excel-in/cellMapOwn';
import { columnKey, COMBO_PARTS, isNamePart } from '../src/core/excel-in/cellMapTypes';
import { listSlots, mapCheck, freeSeats, slotLabel } from '../src/core/excel-in/cellMapEdit';
import { seatHasCell } from '../src/core/excel-in/cellMapSeats';
import { shareInto } from '../src/core/excel-in/cellMapShare';
import { movePlan, moveMap } from '../src/core/excel-in/cellMapMove';
import { comboOfSlot, comboSlot, freeParts } from '../src/renderer/features/cell-map/model/combo';
import type { Cadre } from '../src/core/model/cadreRecord';
import type { OwnField } from '../src/core/model/ownField';
import type { AppState } from '../src/core/model/state';

const D = '2026-11-16';
const ctx: Ctx = { today: D, newId: () => 'u1' };
const cadre: Cadre = { id: 'c1', rank: 'ΛΓΟΣ', hk: 'ΛΓΟΣ', last: 'ΒΗΤΑ', first: 'ΝΙΚΟΣ', active: true };
const field = (id: string, name: string, more: Partial<OwnField> = {}): OwnField => ({ id, desk: 'main', name, kind: 'text', who: 'pc', vals: {}, ...more });
const base = (more: Partial<OwnField> = {}): AppState => {
  const s = fakeState(40);
  const p = { ...s.people[0], rank: 'ΣΤΡ', last: 'ΑΛΦΑ', first: 'ΑΝΤΩΝΙΟΣ', room: 1 };
  return {
    ...s, people: [p, ...s.people.slice(1)], guards: { [D]: { th1: p.id, th2: s.people[1].id } }, cadreList: [cadre], cadreDuties: [{ id: 'd1', date: D, svc: 'ayd', cid: 'c1' }],
    ownFields: [field('fa', 'Άδεια οδήγησης', { vals: { ['p:' + p.id]: 'γάμμα', 'c:c1': 'δέλτα' }, ...more }), field('fd', 'Ημ. εξέτασης', { kind: 'date', who: 'p', vals: { ['p:' + p.id]: '2026-03-05' } }), field('fy', 'Καπνιστής', { kind: 'yes', vals: { ['p:' + p.id]: '1' } })],
  };
};
const map = (slots: MapSlot[], more: Partial<CellMap> = {}): CellMap => ({ id: 'm', kind: 'services', phase: 'sven', name: 'Φ', sheet: 'Φ', hash: 'h', done: true, slots, ...more });
const alone = (ref: string, k: string, f = 'fa'): MapSlot => ({ ref, t: 'seat', k, part: 'own', parts: [`of:${f}`] });
const inList = (ref: string, i: number, f = 'fa'): MapSlot => ({ ref, t: 'list', state: 'room:1', i, part: 'own', parts: [`of:${f}`] });

describe('an own field in the stored map', () => {
  it('alone it is a combination of one part, stored as «combo»; a version before this one refuses the whole map', () => {
    const s = base();
    const cell = comboSlot({ ref: 'A1', t: 'seat', k: 'th1', part: 'who' }, { parts: ['of:fa'], init: false });
    expect(cell).toMatchObject({ part: 'own', parts: ['of:fa'] });
    const out = apply(s, { t: 'setCellMap', map: map([cell]) as never, text: 'Χ' }, ctx).state;
    const stored = (out.settings.cellMaps as { slots: { part: string; parts: string[] }[] }[])[0].slots[0];
    expect(stored).toMatchObject({ part: 'combo', parts: ['of:fa'] });
    // the old reader: a known `part`, else every part of `parts` from the fixed list
    expect(isSeatPart(stored.part)).toBe(false);
    expect(stored.parts.every((x) => (COMBO_PARTS as readonly string[]).includes(x))).toBe(false);
    const back = cellMapsOf(out.settings)[0].slots[0];
    expect(back).toMatchObject({ t: 'seat', part: 'own', parts: ['of:fa'] });
    expect(comboOfSlot(back)).toMatchObject({ parts: ['of:fa'] });
    expect(asComboFields({ parts: ['rank', 'of:fa'] })).toEqual({ parts: ['rank', 'of:fa'] });
    expect(asComboFields({ parts: ['of:'] })).toBeNull(); expect(asComboFields({ parts: ['nope:fa'] })).toBeNull();
  });
  it('no check takes an own-only cell for a name or a rank', () => {
    expect(comboPartOf(['of:fa'], true)).toBe('own'); expect(comboPartOf(['of:fa'], false)).toBe('own');
    expect(comboPartOf(['of:fa', 'last'], true)).toBe('last'); expect(comboPartOf(['of:fa', 'room'], false)).toBe('room');
    expect(isNamePart('own')).toBe(false);
    const slots = [alone('D5', 'th1')];
    const svc = { value: 'g', label: 'Θ', seats: [{ k: 'th1' }, { k: 'th2' }] } as never;
    expect(mapCheck([svc], slots, []).noCell[0].seats.map((x) => x.k)).toEqual(['th1', 'th2']);
    // a name column still starts at the first seat; each own field is a column of its own
    expect(seatHasCell(slots, 'th1', 'who')).toBe(false);
    expect(seatHasCell(slots, 'th1', 'own', [], ['of:fa'])).toBe(true);
    expect(seatHasCell(slots, 'th1', 'own', [], ['of:fd'])).toBe(false);
    expect(freeSeats(svc, slots, 'own', ['E5'], ['of:fd'])[0]).toBe('th1');
    expect(columnKey({ part: 'own', parts: ['of:fa'] })).not.toBe(columnKey({ part: 'own', parts: ['of:fd'] }));
    expect(listSlots([inList('B1', 0)], ['C1'], 'room:1', 'own', {}, ['of:fd'])[0]).toMatchObject({ i: 0 });
    expect(listSlots([inList('B1', 0)], ['B2'], 'room:1', 'own', {}, ['of:fa'])[0]).toMatchObject({ i: 1 });
  });
  it('the proposals of the name column keep their names', () => {
    const props: MapSlot[] = [{ ref: 'D6', t: 'seat', k: 'th2', part: 'who' }];
    expect(comboProps(props, [alone('D5', 'th1')])).toBe(props);
  });
  it('the copies of a map keep the parts: the other set, a changed file', () => {
    const src = map([alone('B3', 'cd:ayd'), alone('B4', 'th1')]);
    const r = shareInto(src, map([alone('B9', 'p1')], { id: 'x', phase: 'spen' }), { id: 'n', phase: 'spen' });
    expect(r.ok && r.map.slots.map((x) => ('parts' in x ? x.ref + x.parts![0] : x.ref)).sort()).toEqual(['B3of:fa', 'B9of:fa']);
    const sheet = { texts: { A1: 'ΤΙΤΛΟΣ', A2: 'ΘΕΣΗ' }, fx: [], kids: [] };
    const m = map([alone('B3', 'th1')]);
    const moved = moveMap(m, movePlan(sheet, sheet, m), sheet, sheet, 'h2');
    expect(moved.map.slots[0]).toMatchObject({ ref: 'B3', parts: ['of:fa'] });
  });
});

describe('the value of a cell', () => {
  it('seat, cadre duty and list: the words of a paper; not set = empty; a man of an office below = empty', () => {
    const s = base();
    const slots = [alone('A1', 'th1'), alone('A2', 'th2'), alone('A3', 'cd:ayd'), alone('A4', 'th1', 'fd'), alone('A5', 'th1', 'fy'), inList('A6', 0)];
    expect(mapValues(s, D, map(slots)).map((x) => x.value)).toEqual(['ΓΑΜΜΑ', null, 'ΔΕΛΤΑ', '05/03/2026', 'ΝΑΙ', 'ΓΑΜΜΑ']);
    const combo: MapSlot = { ref: 'B1', t: 'seat', k: 'th1', part: 'last', parts: ['last', 'of:fa'], fmt: '{1} ({2})' };
    expect(mapValues(s, D, map([combo]))[0].value).toBe('ΑΛΦΑ (ΓΑΜΜΑ)');
    const below = { ...s.people[0], id: 1_000_000 + s.people[0].id };
    expect(mapValues({ ...s, people: [...s.people, below], guards: { [D]: { th1: below.id } } }, D, map([alone('A1', 'th1')]))[0].value).toBeNull();
    // a field of cadre only is not read from a soldier
    expect(mapValues(base({ who: 'c' }), D, map([alone('A1', 'th1'), alone('A3', 'cd:ayd')])).map((x) => x.value)).toEqual([null, 'ΔΕΛΤΑ']);
  });
  it('the screen: names, the parts offered, the sample', () => {
    const s = base();
    const all = s.ownFields!;
    expect(ownPart(all[0])).toBe('of:fa'); expect(partName('of:fa', all)).toBe('Άδεια οδήγησης'); expect(partName('of:zz', all)).toBe('Πεδίο που δεν υπάρχει');
    expect(slotLabel(alone('A1', 'th1'), [{ value: 'g', label: 'Θαλαμοφύλακες', seats: [{ k: 'th1', label: 'Α' }] } as never], [], [], all)).toContain('Άδεια οδήγησης');
    const free = freeParts({ parts: ['rank', 'of:fa'], init: false }, all);
    expect(free).toContain('of:fd'); expect(free).not.toContain('of:fa'); expect(free.indexOf('of:fd')).toBeGreaterThan(free.indexOf('last'));
    expect(comboSample({ parts: ['last', 'of:fa'], fmt: '{1} ({2})' }, s.people[0], all)).toBe('ΑΛΦΑ (ΓΑΜΜΑ)');
    expect(personGet(s.people[0])('of:fa')).toBe('');
  });
});

describe('a field that is gone or hidden', () => {
  const slots = [alone('A1', 'th1'), alone('A2', 'th2'), inList('A3', 0), alone('A4', 'th1', 'fd')];
  it('one warning for each field, with the number of cells', () => {
    expect(goneFieldWarnings(base(), map(slots))).toEqual([]);
    const hidden = goneFieldWarnings(base({ hidden: true }), map(slots));
    expect(hidden).toEqual(['Το πεδίο «Άδεια οδήγησης» δεν υπάρχει πια: 3 κελιά βγήκαν κενά.']);
    expect(goneFieldWarnings(base(), map([alone('A1', 'th1', 'zz')]))).toEqual(['Ένα δικό σου πεδίο του χάρτη δεν υπάρχει πια: 1 κελί βγήκε κενό.']);
    const combo: MapSlot = { ref: 'B1', t: 'seat', k: 'th1', part: 'last', parts: ['last', 'of:fa'] };
    expect(goneFieldWarnings(base({ hidden: true }), map([combo]))).toEqual(['Το πεδίο «Άδεια οδήγησης» δεν υπάρχει πια: λείπει από 1 κελί.']);
    expect(hidden.every(goneFieldWarned)).toBe(true);
    expect(goneFieldWarned('Το πεδίο «Χ» είναι άλλο.')).toBe(false);
  });
  it('the export writes the values and says the gone field', async () => {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getColumn(1).width = 60; ws.getCell('A2').value = 'ΠΑΛΙΟ';
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const read = async (st: AppState) => {
      const r = await fillWithMap(buf, st, D, map([alone('A1', 'th1'), alone('A2', 'th2'), alone('A3', 'cd:ayd')], { hash: tplHash(buf) }));
      const out = new ExcelJS.Workbook(); await out.xlsx.load(r.data as unknown as ArrayBuffer); const o = out.getWorksheet('Φ')!;
      return { cells: ['A1', 'A2', 'A3'].map((ref) => String(o.getCell(ref).value ?? '')), warnings: r.warnings };
    };
    const ok = await read(base());
    expect(ok.cells).toEqual(['ΓΑΜΜΑ', '', 'ΔΕΛΤΑ']);
    expect(ok.warnings.filter(goneFieldWarned)).toEqual([]);
    const gone = await read(base({ hidden: true }));
    expect(gone.cells).toEqual(['', '', '']);
    expect(gone.warnings.filter(goneFieldWarned)).toHaveLength(1);
  });
});
