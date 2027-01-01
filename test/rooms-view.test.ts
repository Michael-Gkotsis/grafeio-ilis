// The pure parts of the screen «Θάλαμοι»: the cards, the words, the copy list and the drawing changes.
//
// Covering for: src/renderer/pages/rooms/model/{view,draw}.ts.
import { describe, expect, it } from 'vitest';
import type { RoomItem, RoomPlan } from '../src/core/model/roomPlan';
import { fakeState } from './fixtures';
import * as V from '../src/renderer/pages/rooms/model/view';
import * as D from '../src/renderer/pages/rooms/model/draw';

let seq = 0;
const id = () => 'n' + ++seq;
const bunk = (itemId: string, no: string, x: number): RoomItem => ({
  id: itemId,
  k: 'bed2',
  x,
  y: 0,
  w: 200,
  h: 90,
  no,
  slots: [{}, {}],
});
const lock = (itemId: string, no: string, x: number): RoomItem => ({
  id: itemId,
  k: 'lock1',
  x,
  y: 200,
  w: 50,
  h: 50,
  slots: [{ no }],
});
const plan = (room: number, items: RoomItem[]): RoomPlan => ({
  id: 'p' + room,
  kind: 's',
  room,
  name: '',
  w: 860,
  h: 610,
  items,
});
const state = () => {
  const s = fakeState(4);
  s.settings = { ...s.settings, rooms: { ...s.settings.rooms!, n: 3 } };
  s.people = s.people.map((p, i) => ({ ...p, active: true, room: i < 3 ? 1 : 2 }));
  const a = bunk('a', '1', 0);
  a.slots = [{ who: [`p:${s.people[0].id}`] }, { who: [`p:${s.people[1].id}`] }];
  s.roomPlans = [plan(1, [a, bunk('b', '2', 300), lock('l', '1', 0)]), plan(9, [])];
  return s;
};

describe('the overview', () => {
  it('has a row for every room of the unit and for a plan of a room that is gone', () => {
    const rows = V.roomRows(state());
    expect(rows.map((r) => [r.room, !!r.plan, r.exists])).toEqual([
      [1, true, true],
      [2, false, true],
      [3, false, true],
      [9, true, false],
    ]);
    expect(V.countsLine(rows[0].plan!)).toBe('4 κρεβάτια · 1 φοριαμός');
    expect(V.totals(rows)).toEqual({ beds: 4, lockers: 1, off: 0 });
    expect(V.sources(rows, 2).map((r) => r.room)).toEqual([1, 9]);
  });

  it('says who loses a bed', () => {
    const s = state();
    expect(V.loseText(s, s.roomPlans![0])).toBe('2 άτομα χάνουν το κρεβάτι τους.');
    expect(V.loseText(s, s.roomPlans![1])).toBe('');
    expect(V.copyTargets(s, 2)).toEqual([
      { room: 1, name: 'Θάλαμος 1', has: true, note: 'έχει κάτοψη, θα αλλάξει, 2 άτομα χάνουν τη θέση τους' },
      { room: 3, name: 'Θάλαμος 3', has: false, note: '' },
    ]);
  });

  it('names a piece and its places', () => {
    expect(V.pieceTitle(bunk('a', '3', 0), 'x')).toBe('Κουκέτα 3');
    expect(V.pieceSub(bunk('a', '3', 0))).toBe('2 κρεβάτια: 3Α, 3Κ');
    expect(V.pieceTitle(lock('l', '7', 0), 'x')).toBe('Φοριαμός Φ7');
  });
});

describe('the drawing changes', () => {
  it('starts a new room of 8,60 x 6,10 with a door', () => {
    const p = D.newRoomPlan(2, id);
    expect([p.w, p.h, p.room, p.items.map((i) => i.k)]).toEqual([860, 610, 2, ['door']]);
  });

  it('gives a copy a new id, empty places and the next free number', () => {
    const old = { ...bunk('a', '1', 0), slots: [{ who: ['p:1' as const] }, { st: 'off' as const }] };
    const copy = D.makeItem(id)({ ...old, x: 300 });
    const p = D.withNumbers(plan(1, [old, copy]));
    expect(p.items[1]).toMatchObject({ no: '2', slots: [{}, {}] });
    expect(p.items[1].id).not.toBe('a');
  });

  it('finds numbers used twice', () => {
    expect(D.clashIds([bunk('a', '1', 0), bunk('b', '1', 300), lock('l', '1', 0)])).toEqual(['a', 'b']);
    expect(D.clashIds([lock('l', '2', 0), lock('m', '2', 60)])).toEqual(['l', 'm']);
  });

  it('changes the kind in place, or says why not', () => {
    const p = plan(1, [lock('l', '1', 0), lock('m', '2', 55)]);
    expect(D.changeKind(p, 'l', 'lock2')).toBe('Δεν χωράει εδώ.');
    const wide = D.changeKind(p, 'm', 'lock3') as RoomPlan;
    expect(wide.items[1]).toMatchObject({ k: 'lock3', w: 150, slots: [{ no: '2' }, { no: '3' }, { no: '4' }] });
    const single = D.changeKind(plan(1, [bunk('a', '1', 0)]), 'a', 'bed1') as RoomPlan;
    expect(single.items[0]).toMatchObject({ k: 'bed1', slots: [{}] });
  });

  it('marks a place broken and fine again', () => {
    const off = D.setSlotState(plan(1, [bunk('a', '1', 0)]), 'a', 1, 'off');
    expect(off.items[0].slots).toEqual([{}, { st: 'off' }]);
    expect(D.setSlotState(off, 'a', 1, undefined).items[0].slots).toEqual([{}, {}]);
  });

  it('proposes beds and φοριαμοί for the soldiers of the room', () => {
    expect(D.wantFor(state(), 1)).toEqual({ bunks: 2, singles: 0, lockers: 3, gap: 30 });
    expect(D.wantFor(state(), 3)).toEqual({ bunks: 10, singles: 0, lockers: 16, gap: 30 });
  });
});
