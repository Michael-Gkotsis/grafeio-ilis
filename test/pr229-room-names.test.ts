// PR 2.29 (M-24): rooms with own names, or 0 rooms. Pure rules, the command moveRoom, the card rules and the papers.
// Fake names only.
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/core/commands';
import { groupOf } from '../src/core/reports/groups';
import { rosterSheets } from '../src/core/people/rosterLists';
import { upper } from '../src/core/lib/text';
import {
  makePlatoons,
  platoonsOf,
  roomCell,
  roomList,
  roomName,
  roomNums,
  roomPaperWord,
  roomSearch,
  roomTxt,
  roomWord,
  roomsOn,
  unitOf,
  type AppState,
  type RoomSettings,
} from '../src/shared/domain';
import { fillOuts } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import { roomChips } from '../src/renderer/entities/person/model/rooms';
import { searchPeople } from '../src/renderer/entities/person/model/search';
import {
  fitNames,
  namesProblem,
  numRooms,
  roomsDirty,
  roomsSave,
  storedRooms,
} from '../src/renderer/pages/settings/model/roomsView';
import { roomsTxt } from '../src/renderer/pages/outs/model/view';
import { benchState } from '../bench/state';
import { fakeState } from './fixtures';

const NAMED: RoomSettings = { n: 4, per: 2, names: ['Θάλαμος α', '', 'Κτίριο 2 · ισόγειο'] };
const withRooms = <S extends AppState>(s: S, rooms: RoomSettings | undefined): S => ({
  ...s,
  settings: { ...s.settings, ...(rooms ? { rooms } : {}) },
});

describe('the one function for the room word', () => {
  it('rooms as they are today: «Θ4», «—» for no room, nothing changes', () => {
    const st = { rooms: { n: 8, per: 4 } };
    expect(roomName(st, 4)).toBe('Θ4');
    expect(roomWord(st, null)).toBe('—');
    expect(roomTxt({ room: 4 } as never)).toBe('Θ4');
    expect(roomTxt({ room: 4 } as never, st)).toBe('Θ4');
    expect(roomCell(st, 4)).toBe(4);
    expect(roomCell(undefined, 4)).toBe(4);
    expect(roomPaperWord(st, 4)).toBe('Θ4');
    expect(roomNums(st, [1, 2])).toBe('1, 2');
    expect(roomsTxt([1, 2, 3, 4], st)).toBe('1–4');
  });

  it('an own name wins (as typed on screen, in capitals on a paper); an empty name stays «Θ3»', () => {
    const st = { rooms: NAMED };
    expect(roomName(st, 1)).toBe('Θάλαμος α');
    expect(roomName(st, 2)).toBe('Θ2');
    expect(roomName(st, 4)).toBe('Θ4');
    expect(roomWord(st, 3)).toBe('Κτίριο 2 · ισόγειο');
    expect(roomList(st, [1, 2])).toBe('Θάλαμος α, Θ2');
    expect(roomCell(st, 1)).toBe(upper('Θάλαμος α'));
    expect(roomCell(st, 2)).toBe(2);
    expect(roomPaperWord(st, 2)).toBe('Θ2');
    expect(roomsTxt([1, 2, 3], st)).toBe('Θάλαμος α, Θ2, Κτίριο 2 · ισόγειο');
  });

  it('a name of a room that does not exist (any more) is not used', () => {
    const st = { rooms: { n: 2, per: 2, names: ['Α', 'Β', 'Γ'] } };
    expect(roomName(st, 3)).toBe('Θ3');
  });

  it('a search finds «Θ1» AND the own name', () => {
    const st = { rooms: NAMED };
    expect(roomSearch(st, 1)).toContain('Θ1');
    expect(roomSearch(st, 1)).toContain('Θάλαμος α');
    expect(roomSearch(st, 2)).toBe('Θ2');
    expect(roomSearch(st, null)).toBe('');
    const s = withRooms(fakeState(16), NAMED);
    const byName = searchPeople(s.people, 'κτιριο', s.settings).map((p) => p.room);
    expect(byName.length).toBeGreaterThan(0);
    expect(new Set(byName)).toEqual(new Set([3]));
    const byCode = searchPeople(s.people, 'θ3', s.settings).map((p) => p.room);
    expect(new Set(byCode)).toEqual(new Set([3]));
  });

  it('room chips of the picker: «θ» and the name find the room; 0 rooms gives none', () => {
    const s = withRooms(fakeState(16), NAMED);
    expect(roomChips(s.people, 'θ3', [], undefined, s.settings).map((c) => c.label)).toEqual(['Κτίριο 2 · ισόγειο']);
    expect(roomChips(s.people, 'κτιριο', [], undefined, s.settings).map((c) => c.room)).toEqual([3]);
    expect(roomChips(s.people, 'θ', [], undefined).length).toBeGreaterThan(0);
    const none = withRooms(fakeState(16), { n: 0, per: 4 });
    expect(roomChips(none.people, 'θ', [], undefined, none.settings)).toEqual([]);
  });
});

describe('0 rooms', () => {
  const zero = { rooms: { n: 0, per: 4 } as RoomSettings };
  it('roomsOn is false, nothing breaks, an older version reading n: 0 gets no platoons', () => {
    expect(roomsOn(zero)).toBe(false);
    expect(roomsOn(undefined)).toBe(true);
    expect(makePlatoons(0, 4)).toEqual([]);
    expect(platoonsOf(zero)).toEqual([]);
    expect(unitOf({ room: 3 }, zero)).toBe('—');
    expect(unitOf({ room: null }, zero)).toBe('—');
  });
  it('the room of a man is empty on a paper and on a card line', () => {
    expect(roomCell(zero, 3)).toBe('');
    expect(roomPaperWord(zero, 3)).toBe('');
    expect(roomTxt({ room: null } as never, zero)).toBe('');
    expect(roomTxt({ room: null } as never)).toBe('—');
  });
  it('the report field and the room group follow the same rules', () => {
    const s = withRooms(fakeState(8), NAMED);
    const p = s.people[0];
    expect(groupOf(s, p as never, 'room')).toMatchObject({ label: expect.any(String) });
    expect(groupOf(s, p as never, 'room').label).toBe(upper('Θάλαμος α'));
    expect(groupOf(fakeState(8), p as never, 'room').label).toBe('ΘΑΛΑΜΟΣ 1');
  });
});

describe("«Βάλ' τους σε θάλαμο…»: the command moveRoom", () => {
  const ctx = { today: '2026-12-10', newId: () => 'x' } as never;
  it('moves the men to a room that exists, in one command; the old state stays as it was', () => {
    const s0 = withRooms(fakeState(10), { n: 2, per: 2 });
    const lost = s0.people.filter((p) => (p.room ?? 0) > 2);
    expect(lost.length).toBeGreaterThan(0);
    const r = apply(s0, { t: 'moveRoom', pids: lost.map((p) => p.id), room: 2 }, ctx);
    expect(r.state.people.filter((p) => (p.room ?? 0) > 2)).toEqual([]);
    expect(r.text).toContain(String(lost.length));
    expect(s0.people.filter((p) => (p.room ?? 0) > 2).length).toBe(lost.length);
  });
  it('can set no room; refuses a room that does not exist, also with 0 rooms', () => {
    const s0 = withRooms(fakeState(4), { n: 0, per: 4 });
    const ids = s0.people.map((p) => p.id);
    expect(apply(s0, { t: 'moveRoom', pids: ids, room: null }, ctx).state.people.every((p) => p.room == null)).toBe(
      true,
    );
    expect(() => apply(s0, { t: 'moveRoom', pids: ids, room: 1 }, ctx)).toThrow();
    expect(() => apply(s0, { t: 'moveRoom', pids: [], room: null }, ctx)).toThrow();
  });
});

describe('the card: names and 0 rooms', () => {
  it('0 is a count; a card with no name saves exactly what it saved before', () => {
    expect(numRooms('', 40)).toBe(0);
    expect(numRooms('0', 40)).toBe(0);
    expect(numRooms('7.9', 40)).toBe(7);
    expect(numRooms('99', 40)).toBe(40);
    const s = fakeState(3);
    const stored = storedRooms(s.settings, s.rules);
    expect(stored.names).toEqual(Array(8).fill(''));
    expect(roomsSave(stored).rooms).toEqual({ n: 8, per: 4 });
    expect(roomsSave({ ...stored, n: 0, names: [], pl: [] }).rooms).toEqual({ n: 0, per: 4 });
  });
  it('names are cleaned, kept per room and make the form dirty', () => {
    const s = fakeState(3);
    const stored = storedRooms(s.settings, s.rules);
    const form = { ...stored, names: fitNames([' Θάλαμος   α ', '', 'Β'], 8) };
    expect(roomsDirty(form, stored)).toBe(true);
    const out = roomsSave(form);
    expect(out.rooms.names?.slice(0, 3)).toEqual(['Θάλαμος α', '', 'Β']);
    expect(out.text).toContain('Θάλαμος α');
    expect(fitNames(['a', 'b', 'c'], 2)).toEqual(['a', 'b']);
  });
  it('refuses two rooms with one name, or the code of another room', () => {
    expect(namesProblem(['Α', 'α'])).toBe('Δύο θάλαμοι λέγονται «α».');
    expect(namesProblem(['Θ2', ''])).toBe('Το όνομα «Θ2» είναι το όνομα άλλου θαλάμου.');
    expect(namesProblem(['Θ1', 'Β'])).toBeNull();
    expect(namesProblem(['', ''])).toBeNull();
  });
});

describe('the papers', () => {
  const D = '2026-10-12';
  const tpl = () => fs.readFileSync(path.join(__dirname, '..', 'templates', 'exodouxoi.xlsx'));
  // the room column of the sheet ΠΑΡΑΜΕΝΟΝΤΕΣ (the header row says «ΘΑΛΑΜΟΣ»)
  async function roomColumn(s: AppState): Promise<(string | number | null)[]> {
    const wb = await Workbook.open((await fillOuts(tpl(), s, D, {})).data);
    const v = await wb.values('ΠΑΡΑΜΕΝΟΝΤΕΣ', 80, 10);
    const head = v.findIndex((r) => r.includes('ΘΑΛΑΜΟΣ'));
    const col = v[head].indexOf('ΘΑΛΑΜΟΣ');
    return v
      .slice(head + 1)
      .map((r) => r[col] as string | number | null)
      .filter((x) => x != null && x !== '');
  }
  const base = () => benchState({ n: 30, days: 5, end: D });

  it('Εξοδούχοι: rooms as today = the room numbers, and unnamed = the same bytes', async () => {
    const s = base();
    const plain = await fillOuts(tpl(), s, D, {});
    const same = await fillOuts(tpl(), withRooms(s, { n: 8, per: 4, names: ['', '', ''] }), D, {});
    expect(same.data.equals(plain.data)).toBe(true);
    const col = await roomColumn(s);
    expect(col.length).toBeGreaterThan(0);
    expect(col.every((x) => typeof x === 'number')).toBe(true);
  });
  it('Εξοδούχοι: an own name goes out in capitals, the other rooms keep their number', async () => {
    const col = await roomColumn(withRooms(base(), { n: 8, per: 4, names: ['Θάλαμος α'] }));
    expect(col).toContain('ΘΑΛΑΜΟΣ Α');
    expect(col.filter((x) => typeof x === 'number').length).toBeGreaterThan(0);
    expect(col.filter((x) => typeof x === 'string').every((x) => x === upper(String(x)))).toBe(true);
  });
  it('Εξοδούχοι: with 0 rooms the room column stays empty', async () => {
    expect(await roomColumn(withRooms(base(), { n: 0, per: 4 }))).toEqual([]);
  });

  it('Δυναμολόγιο: the number today, the name in capitals, empty with 0 rooms', () => {
    const roomsOf = (s: AppState) => rosterSheets(s, D)[0].rows.map((r) => r[8]);
    const s = base();
    expect(roomsOf(s).every((x) => typeof x === 'number')).toBe(true);
    expect(roomsOf(withRooms(s, { n: 8, per: 4, names: ['', '', ''] }))).toEqual(roomsOf(s));
    const named = roomsOf(withRooms(s, { n: 8, per: 4, names: ['Θάλαμος α'] }));
    expect(named).toContain('ΘΑΛΑΜΟΣ Α');
    expect(named.filter((x) => typeof x === 'number').length).toBeGreaterThan(0);
    expect(new Set(roomsOf(withRooms(s, { n: 0, per: 4 })))).toEqual(new Set(['']));
  });
});

describe('«Λήξεις» (PE.1) says the room with the same word', () => {
  it('the second line of «Ποιος» is the own name, else «Θ3»', async () => {
    const { whoCell } = await import('../src/renderer/pages/ends/model/view');
    const r = { who: [{ id: 'a', cadre: false, name: 'ΣΤΡ ΑΛΦΑ Α.', room: 1 }], whoText: '' };
    expect(whoCell(r, { rooms: NAMED }).sub).toBe('Θάλαμος α');
    expect(whoCell(r).sub).toBe('Θ1');
  });
});
