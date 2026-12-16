// biome-ignore-all format: dense test code, like the other cell-map tests
// PC.2 (Michael 15/12, mockup C4): a person cell that joins many parts. Values by hand, fake names only.
import { describe, it, expect } from 'vitest';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { cellMapsOf, mapValues, isSeatPart, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { comboProps, comboText, personGet, cadreGet, storedMap, asComboFields } from '../src/core/excel-in/cellMapCombo';
import { comboFmts } from '../src/core/reports/combo';
import { addPart, dropPart, movePart, comboSlot, comboOfSlot, START_COMBO, type Combo } from '../src/renderer/features/cell-map/model/combo';
import { applySlots } from '../src/renderer/features/cell-map/model/draft';
import type { Cadre } from '../src/core/model/cadreRecord';
import type { Person } from '../src/core/model/person';
import type { AppState } from '../src/core/model/state';

const D = '2026-11-16';
const ctx: Ctx = { today: D, newId: () => 'u1' };
const base = (): AppState => fakeState(40);
const alfa = (s: AppState, more: Partial<Person> = {}): Person => ({ ...s.people[0], rank: 'ΣΤΡ', origin: '', spec: 'ΠΖ', last: 'ΑΛΦΑ', first: 'ΑΝΤΩΝΙΟΣ', father: 'ΓΙΩΡΓΟΣ', asm: '123', phone: '6900000000', room: 3, si: 'Ι2', weapon: 'W9', ...more });
const withAlfa = (more: Partial<Person> = {}): { s: AppState; p: Person } => { const s = base(); const p = alfa(s, more); return { s: { ...s, people: [p, ...s.people.slice(1)], guards: { [D]: { th1: p.id } } }, p }; };
const map = (slots: MapSlot[]): CellMap => ({ id: 'm', kind: 'services', phase: 'sven', name: 'Φ', sheet: 'Φ', hash: 'h', done: true, slots });
const seat = (ref: string, more: object = {}): MapSlot => ({ ref, t: 'seat', k: 'th1', part: 'who', ...more }) as MapSlot;
const fourParts = { parts: ['rank', 'spec', 'last', 'first'] };

describe('comboText: the forms of Έντυπα (comboFmts, fillFmt)', () => {
  it('every ready form of 4 parts, in order', () => {
    const { p } = withAlfa(); const get = personGet(p);
    expect(comboFmts(4).map((fmt) => comboText({ parts: ['rank', 'spec', 'last', 'first'], fmt }, get))).toEqual([
      'ΣΤΡ ΠΖ ΑΛΦΑ ΑΝΤΩΝΙΟΣ', 'ΣΤΡ (ΠΖ ΑΛΦΑ ΑΝΤΩΝΙΟΣ)', 'ΣΤΡ - ΠΖ - ΑΛΦΑ - ΑΝΤΩΝΙΟΣ', 'ΣΤΡ/ΠΖ/ΑΛΦΑ/ΑΝΤΩΝΙΟΣ', 'ΣΤΡ, ΠΖ, ΑΛΦΑ, ΑΝΤΩΝΙΟΣ']);
    // no form = the first ready form; the own form of the mockup
    expect(comboText({ parts: ['rank', 'spec', 'last', 'first'] }, get)).toBe('ΣΤΡ ΠΖ ΑΛΦΑ ΑΝΤΩΝΙΟΣ');
    expect(comboText({ parts: ['rank', 'spec', 'last', 'first'], fmt: '{3} {4} - {1} ({2})' }, get)).toBe('ΑΛΦΑ ΑΝΤΩΝΙΟΣ - ΣΤΡ (ΠΖ)');
    expect(comboText({ parts: ['wpn', 'room', 'asm', 'phone', 'father', 'si'], fmt: '{1}|{2}|{3}|{4}|{5}|{6}' }, get)).toBe('W9|3|123|6900000000|ΓΙΩΡΓΟΣ|Ι2');
  });
  it('a missing part leaves no empty brackets and no double separators', () => {
    const { p } = withAlfa({ spec: '' }); const get = personGet(p);
    expect(comboText({ parts: ['rank', 'spec', 'last', 'first'], fmt: '{1} ({2}) {3} {4}' }, get)).toBe('ΣΤΡ ΑΛΦΑ ΑΝΤΩΝΙΟΣ');
    expect(comboText({ parts: ['rank', 'spec', 'last', 'first'], fmt: '{3} {4} - {1} ({2})' }, get)).toBe('ΑΛΦΑ ΑΝΤΩΝΙΟΣ - ΣΤΡ');
    expect(comboText({ parts: ['spec', 'last'], fmt: '{1} - {2}' }, get)).toBe('ΑΛΦΑ');
    expect(comboText({ parts: ['room'], fmt: '{1}' }, personGet({ ...p, room: null }))).toBe('');
  });
  it('the first name as an initial', () => {
    const { p } = withAlfa(); const get = personGet(p);
    expect(comboText({ parts: ['rank', 'last', 'first'], fmt: '{1} {2} {3}', init: true }, get)).toBe('ΣΤΡ ΑΛΦΑ Α.');
    expect(comboText({ parts: ['rank', 'last', 'first'], fmt: '{1} {2} {3}', init: true }, personGet({ ...p, first: '' }))).toBe('ΣΤΡ ΑΛΦΑ');
  });
  it('a cadre member has no room, father, ΑΣΜ or Σ.Ι.', () => {
    const c: Cadre = { id: 'c1', rank: 'ΛΓΟΣ', hk: 'ΛΓΟΣ', last: 'ΒΗΤΑ', first: 'ΝΙΚΟΣ', active: true, spec: 'ΤΘ' };
    expect(comboText({ parts: ['rank', 'spec', 'last', 'first', 'room', 'asm'], fmt: '{1} ({2}) {3} {4} {5} {6}' }, cadreGet(c))).toBe('ΛΓΟΣ (ΤΘ) ΒΗΤΑ ΝΙΚΟΣ');
  });
});

describe('mapValues: seat, cadre duty and list cells with a combination', () => {
  it('the seat cell gives the combination; a plain cell gives its part as before; nobody = empty cell', () => {
    const { s } = withAlfa();
    const slots = [seat('D5', { ...fourParts, fmt: '{1} ({2}) {3} {4}', part: 'last' }), seat('E5', { part: 'who' }), seat('F5', { parts: ['last', 'first'], init: true, fmt: '{1} {2}', part: 'last' })];
    expect(mapValues(s, D, map(slots)).map((x) => x.value)).toEqual(['ΣΤΡ (ΠΖ) ΑΛΦΑ ΑΝΤΩΝΙΟΣ', 'ΣΤΡ ΑΛΦΑ ΑΝΤΩΝΙΟΣ', 'ΑΛΦΑ Α.']);
    expect(mapValues(s, '2026-11-17', map(slots)).map((x) => x.value)).toEqual([null, null, null]);
  });
  it('a cadre duty cell and a list cell', () => {
    const { s } = withAlfa(); const c: Cadre = { id: 'c1', rank: 'ΛΓΟΣ', hk: 'ΛΓΟΣ', last: 'ΒΗΤΑ', first: 'ΝΙΚΟΣ', active: true, spec: 'ΤΘ' };
    const s2: AppState = { ...s, cadreList: [c], cadreDuties: [{ id: 'd1', date: D, svc: 'ayd', cid: 'c1' }] };
    expect(mapValues(s2, D, map([{ ref: 'A1', t: 'seat', k: 'cd:ayd', part: 'rank', parts: ['rank', 'spec', 'last'], fmt: '{1} ({2}) {3}' }])).map((x) => x.value)).toEqual(['ΛΓΟΣ (ΤΘ) ΒΗΤΑ']);
    const room1 = s.people.filter((p) => p.active && p.room === 1)[0];
    const v = mapValues(s, D, map([{ ref: 'B1', t: 'list', state: 'room:1', i: 0, part: 'last', parts: ['last', 'first'], fmt: '{1}, {2}', init: true }, { ref: 'B2', t: 'list', state: 'room:1', i: 0, part: 'last' }])).map((x) => x.value);
    expect(v[0]).toBe(room1.last + ', ' + room1.first.slice(0, 1) + '.'); expect(v[1]).toBe(room1.last);
  });
});

describe('the reader and the older version', () => {
  const combo = seat('D5', { part: 'last', ...fourParts, fmt: '{1} ({2}) {3} {4}', init: true });
  it('a map with a combination is saved with part «combo»: a version before PC.2 cannot read the cell and does not use the map', () => {
    const { s } = withAlfa(); const m = map([combo, seat('E5')]);
    const out = apply(s, { t: 'setCellMap', map: m as never, text: 'Χ' }, ctx).state;
    const stored = (out.settings.cellMaps as { slots: { part: string; parts?: string[] }[] }[])[0].slots;
    expect(stored[0].part).toBe('combo'); expect(stored[0].parts).toEqual(['rank', 'spec', 'last', 'first']); expect(stored[1].part).toBe('who');
    // what the old reader asked of a seat cell: a known `part`
    expect(isSeatPart(stored[0].part)).toBe(false); expect(isSeatPart(stored[1].part)).toBe(true);
    // this version reads it back whole, with the kept part
    const back = cellMapsOf(out.settings)[0].slots[0];
    expect(back).toMatchObject({ t: 'seat', part: 'last', parts: ['rank', 'spec', 'last', 'first'], fmt: '{1} ({2}) {3} {4}', init: true });
    // a map with no combination stays as it was (same object)
    const plain = map([seat('E5')]); expect(storedMap(plain)).toBe(plain);
  });
  it('bad fields: a cell with parts that cannot be read makes the map unusable; a bad form or look is cleaned', () => {
    const at = (x: object) => cellMapsOf({ cellMaps: [{ ...map([]), slots: [{ ref: 'A1', t: 'seat', k: 'th1', part: 'combo', ...x }] }] });
    expect(at({ parts: ['rank', 'last'] })).toHaveLength(1);
    expect(at({ parts: [] })).toHaveLength(0); expect(at({ parts: ['rank', 'nope'] })).toHaveLength(0); expect(at({ parts: 'rank' })).toHaveLength(0);
    expect(at({ parts: Array(9).fill('rank') })).toHaveLength(0); expect(at({})).toHaveLength(0);   // part «combo» with no parts
    expect(at({ parts: ['rank'], fmt: 5 })).toHaveLength(0);
    expect(at({ parts: ['rank', 'last'], fmt: '', init: 'yes' })[0].slots[0]).toEqual({ ref: 'A1', t: 'seat', k: 'th1', part: 'last', parts: ['rank', 'last'] });
    expect(asComboFields({})).toBeUndefined();
  });
  it('a list cell is stored the same way', () => {
    const { s } = withAlfa();
    const out = apply(s, { t: 'setCellMap', map: map([{ ref: 'B1', t: 'list', state: 'room:1', i: 0, part: 'last', parts: ['last', 'first'] }]) as never, text: 'Χ' }, ctx).state;
    expect((out.settings.cellMaps as { slots: { part: string }[] }[])[0].slots[0].part).toBe('combo');
    expect(cellMapsOf(out.settings)[0].slots[0]).toMatchObject({ t: 'list', part: 'last', parts: ['last', 'first'] });
  });
});

describe('the composer and the proposals of the same column', () => {
  it('actions: add, drop, move; a ready form follows the number of parts; the last part stays', () => {
    let c: Combo = { ...START_COMBO, fmt: '{1} ({2} {3} {4})' };   // the 2nd ready form of 4 parts
    c = addPart(c, 'father'); expect(c.parts).toEqual(['rank', 'spec', 'last', 'first', 'father']); expect(c.fmt).toBe('{1} ({2} {3} {4} {5})');   // the 2nd ready form of 5 parts
    expect(addPart({ ...START_COMBO, fmt: '{1} ({2}) {3} {4}' }, 'father').fmt).toBe('{1} ({2}) {3} {4}');   // an own form stays
    c = addPart(c, 'father'); expect(c.parts).toHaveLength(5);   // each part once
    c = dropPart(c, 4); expect(c.parts).toEqual(['rank', 'spec', 'last', 'first']);
    c = movePart(c, 2, -1); expect(c.parts).toEqual(['rank', 'last', 'spec', 'first']); expect(movePart(c, 0, -1)).toBe(c);
    expect(dropPart({ parts: ['rank'], init: false }, 0).parts).toEqual(['rank']);
    // the cell keeps a part with a name in it, and the combination comes back from the cell
    const cell = comboSlot({ ref: 'D5', t: 'seat', k: 'th1', part: 'who' }, { parts: ['rank', 'last'], fmt: '{1} {2}', init: true });
    expect(cell).toMatchObject({ part: 'last', parts: ['rank', 'last'], fmt: '{1} {2}', init: true });
    expect(comboOfSlot(cell)).toEqual({ parts: ['rank', 'last'], fmt: '{1} {2}', init: true });
    expect(comboSlot({ ref: 'D5', t: 'seat', k: 'th1', part: 'who' }, { parts: ['rank', 'spec'], init: false })).toMatchObject({ part: 'rank' });
  });
  it('a combination on D5 gives its form to the open proposals of column D (names only); answered cells and other columns stay', () => {
    const prop = (ref: string, part: string = 'who', k = 'th2') => ({ ref, t: 'seat', k, part }) as MapSlot;
    const props = [prop('D6'), prop('D7', 'name', 'th3'), prop('E6'), prop('D8', 'rank', 'th4'), { ref: 'D9', t: 'text', text: 'Χ' } as MapSlot];
    const put = comboSlot(seat('D5'), { parts: ['rank', 'last'], fmt: '{1} {2}', init: false });
    const after = comboProps(props, [put]);
    expect(after[0]).toMatchObject({ ref: 'D6', k: 'th2', part: 'last', parts: ['rank', 'last'], fmt: '{1} {2}' });
    expect(after[1]).toMatchObject({ ref: 'D7', k: 'th3', parts: ['rank', 'last'] });
    expect(after[2]).toBe(props[2]); expect(after[3]).toBe(props[3]); expect(after[4]).toBe(props[4]);
    // the draft action does it, and the answered cell leaves the proposals
    const d = applySlots({ slots: [], props: [...props, prop('D5')], skip: [] }, [put]);
    expect(d.props.find((x) => x.ref === 'D5')).toBeUndefined(); expect(d.props.find((x) => x.ref === 'D6')).toMatchObject({ parts: ['rank', 'last'] });
    // a plain cell changes nothing
    expect(comboProps(props, [seat('D5')])).toBe(props);
  });
});
