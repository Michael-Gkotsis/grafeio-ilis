// «Κρεβάτι» / «Φοριαμός» on a unit's own form and the list «Κρεβάτια: Θάλαμος 3»: the values, the stored map, and that
// an older version refuses such a map instead of printing half of it.
import { describe, expect, it } from 'vitest';
import { cellMapsOf, mapValues, listsOver, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { bedRows, isBedSource } from '../src/core/excel-in/cellMapBeds';
import { listGroups, listRows } from '../src/core/excel-in/cellMapLists';
import { pickStates, storedMulti } from '../src/core/excel-in/cellMapMulti';
import { storedMap } from '../src/core/excel-in/cellMapCombo';
import { placeWords } from '../src/core/rooms/placeText';
import { thingsWorld, TODAY } from './support/tableview-things-world';

const s = thingsWorld();
const map = (slots: MapSlot[]): CellMap => ({
  id: 'm',
  kind: 'services',
  phase: 'sven',
  name: 'x',
  sheet: 'Φ',
  hash: 'a'.repeat(40),
  done: true,
  slots,
});
const value = (slots: MapSlot[], at = s) => mapValues(at, TODAY, map(slots)).map((v) => v.value);
const man = s.people.find((p) => p.active && placeWords(s, `p:${p.id}`).bed && placeWords(s, `p:${p.id}`).lockers)!;
const guards = { ...s, guards: { ...s.guards, [TODAY]: { k1: man.id } } };
const beds = (ref: string, i: number, part: 'bed' | 'name' | 'locker' | 'note'): MapSlot => ({
  ref,
  t: 'list',
  state: 'beds:1',
  i,
  part,
});

describe('the places of a person in a cell', () => {
  it('a seat writes the number of the bed and of the φοριαμός', () => {
    const want = placeWords(s, `p:${man.id}`);
    const slots: MapSlot[] = [
      { ref: 'A1', t: 'seat', k: 'k1', part: 'bed' },
      { ref: 'A2', t: 'seat', k: 'k1', part: 'locker' },
      { ref: 'A3', t: 'seat', k: 'k1', part: 'rank', parts: ['last', 'bed', 'locker'], fmt: '{1} {2} {3}' },
      { ref: 'A4', t: 'seat', k: 'empty', part: 'bed' },
    ];
    expect(value(slots, guards)).toEqual([want.bed, want.lockers, `${man.last} ${want.bed} ${want.lockers}`, null]);
  });
});

describe('the list of the beds of a θάλαμος', () => {
  const rows = bedRows(s, 'beds:1');
  it('one row for each level in order, the free ones with their number and no name', () => {
    expect(rows.map((r) => r.bed)).toEqual(['1Α', '1Κ', '2Α', '2Κ', '3Α', '3Κ', '4Α', '4Κ']);
    expect(rows.filter((r) => r.who)).toHaveLength(5);
    const free = rows.findIndex((r) => !r.who);
    const full = rows.flatMap((_r, i) => [beds('A' + (i + 2), i, 'bed'), beds('B' + (i + 2), i, 'name')]);
    const got = value(full);
    expect(got.filter((_v, i) => i % 2 === 0)).toEqual(rows.map((r) => r.bed));
    expect(got[free * 2 + 1]).toBeNull();
  });
  it('a θάλαμος of στελέχη writes the cadre', () => {
    const got = listRows(s, TODAY, 'beds:c:pc');
    expect(got).toHaveLength(2);
    expect(got.filter((r) => r.who)).toHaveLength(2);
    const name = s.cadreList.find((c) => `c:${c.id}` === got[0].who)!.last;
    expect(got[0].p.last).toBe(name);
  });
  it('an own field of a στέλεχος on a bed comes from his card, not from a soldier', () => {
    const who = listRows(s, TODAY, 'beds:c:pc')[0].who!;
    const field = {
      id: 'f1',
      name: 'ΠΙΝΑΚΙΔΑ',
      kind: 'text' as const,
      who: 'both' as const,
      desk: 'main',
      vals: { [who]: 'ΑΒ 12' },
    };
    const slot: MapSlot = { ref: 'A1', t: 'list', state: 'beds:c:pc', i: 0, part: 'own', parts: ['of:f1', 'bed'] };
    expect(value([slot], { ...s, ownFields: [field] })[0]).toBe('ΑΒ 12 ' + listRows(s, TODAY, 'beds:c:pc')[0].bed);
  });
  it('a broken bed says so and holds nobody', () => {
    const plans = s.roomPlans!.map((p) =>
      p.id !== 'p1'
        ? p
        : { ...p, items: p.items.map((it) => (it.id === 'b1' ? { ...it, slots: [{ st: 'off' as const }, {}] } : it)) },
    );
    const got = bedRows({ ...s, roomPlans: plans }, 'beds:1');
    expect(got[0]).toMatchObject({ bed: '1Α', note: 'ΧΑΛΑΣΜΕΝΟ' });
    expect(got[0].who).toBeUndefined();
  });
  it('more levels than cells is a warning with the numbers; a gone κάτοψη empties the cells', () => {
    const over = listsOver(s, TODAY, map([beds('B1', 0, 'name')]));
    expect(over[0]).toMatchObject({ label: 'Κρεβάτια: Θάλαμος 1', people: 8, cells: 1 });
    expect(over[0].left).toHaveLength(7);
    expect(over[0].left.every(Boolean)).toBe(true);
    expect(value([beds('B1', 0, 'name')], { ...s, roomPlans: [] })).toEqual([null]);
  });
  it('is offered only with a κάτοψη and stands alone', () => {
    const groups = listGroups(s.settings, s.roomPlans).find((g) => g.label === 'Κρεβάτια')!;
    expect(groups.items.map((i) => i.value)).toEqual(['beds:1', 'beds:2', 'beds:c:pc']);
    expect(groups.items.every((i) => isBedSource(i.value))).toBe(true);
    expect(listGroups(s.settings, []).map((g) => g.label)).not.toContain('Κρεβάτια');
    expect(pickStates(['st:NOS'], 'beds:1')).toEqual(['beds:1']);
    expect(pickStates(['beds:1'], 'st:NOS')).toEqual(['st:NOS']);
  });
});

describe('what is stored', () => {
  const read = (slots: unknown[]) => cellMapsOf({ cellMaps: [map(slots as MapSlot[])] });
  it('the new parts and source read back', () => {
    const slots: MapSlot[] = [
      { ref: 'A1', t: 'seat', k: 'k1', part: 'bed' },
      { ref: 'A2', t: 'list', state: 'beds:c:pc', i: 0, part: 'locker' },
      { ref: 'A3', t: 'seat', k: 'k1', part: 'last', parts: ['bed', 'last'] },
    ];
    const kept = storedMap(storedMulti(map(slots)));
    expect(cellMapsOf({ cellMaps: [kept] })[0].slots).toEqual(slots);
  });
  // an older version knows none of these words, so its reader gives null for the cell and drops the whole map: the same
  // path is taken here by words this version does not know
  it('a word the reader does not know refuses the whole map', () => {
    const known = { ref: 'A1', t: 'list', state: 'st:NOS', i: 0, part: 'name' };
    expect(read([known])).toHaveLength(1);
    expect(read([known, { ref: 'A2', t: 'seat', k: 'k1', part: 'bunk' }])).toEqual([]);
    expect(read([known, { ...known, ref: 'A3', state: 'bunks:1' }])).toEqual([]);
  });
  it('a list of beds joined with another source is not read', () => {
    const slot = { ref: 'A1', t: 'list', state: 'multi:beds:1', more: ['st:NOS'], i: 0, part: 'name' };
    expect(read([slot])).toEqual([]);
  });
});
