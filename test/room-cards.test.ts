// Θάλαμοι on the other screens (step 4b): the words of the cards and the form, who «Σήμερα» counts, the beds of «Νέα ΕΣΣΟ…»,
// and the numbers after a man leaves, is deleted, moves or is imported again.
import { describe, expect, it } from 'vitest';
import { freshState } from '../src/core/esso/esso';
import { applyRooms, roomLines, spreadRooms, withoutRoom, type NewMan } from '../src/core/esso/roomPlan';
import { bedlessNow, drawnBeds } from '../src/core/rooms/beds';
import { coverageOf, noBedList } from '../src/core/rooms/coverage';
import type { AppState } from '../src/core/model/state';
import type { Command } from '../src/shared/commands';
import { cardPlaces, freedBedText } from '../src/renderer/entities/room-place';
import { bedTask } from '../src/renderer/pages/today/model/bedTask';
import { sortJobs } from '../src/renderer/pages/today/model/jobOrder';
import type { Nav } from '../src/renderer/shared/model';
import { cadre, item, roomPlan, roundTrip, step, world } from './support/room-world';

const put = (s: AppState, plan: string, id: string, i: number, who: string[]) => ({
  ...s,
  roomPlans: s.roomPlans!.map((p) =>
    p.id !== plan
      ? p
      : {
          ...p,
          items: p.items.map((it) =>
            it.id !== id ? it : { ...it, slots: it.slots!.map((x, j) => (j === i ? { ...x, who: who as never } : x)) },
          ),
        },
  ),
});

/** Θάλαμος 1: 2 bunks, 2 φοριαμοί. Soldiers 1, 2 in it, 3 in Θάλαμος 2 (no drawing), 4 with none. One cadre who lives in. */
function base(): AppState {
  let s = world([1, 1, 2, null], {
    cadreList: [cadre('k', { livesIn: true }), cadre('m')],
    roomPlans: [roomPlan('r1', 1, 2, 2)],
  });
  s = put(s, 'r1', 'b1', 1, ['p:1']);
  s = put(s, 'r1', 'l1', 0, ['p:1', 'p:2', 'c:k']);
  return s;
}

describe('the words on the cards', () => {
  it('bed with its level, φοριαμοί with the others, a link with him chosen', () => {
    expect(cardPlaces(base(), 'p:1')).toEqual({
      bed: { text: '1 κάτω (1Κ)', to: { rmId: 1, rmWho: 'p:1' } },
      lockers: { text: 'Φ1 (με άλλους 2)', to: { rmId: 1, rmWho: 'p:1' } },
    });
  });
  it('a door in another θάλαμος says its name; a single bed is its number', () => {
    let s = base();
    s = { ...s, roomPlans: [...s.roomPlans!, roomPlan('r2', 2, 0, 1)] };
    s = put(s, 'r2', 'l1', 0, ['p:1']);
    expect(cardPlaces(s, 'p:1').lockers!.text).toBe('Φ1 (με άλλους 2) · Φ1, Θάλαμος 2');
    const single = {
      ...base(),
      roomPlans: [{ ...roomPlan('r1', 1, 0, 0), items: [item('s', 'bed1', { no: '10', slots: [{ who: ['p:2'] }] })] }],
    };
    expect(cardPlaces(single, 'p:2').bed!.text).toBe('10');
  });
  it('«Χωρίς κρεβάτι» only with a drawing of his θάλαμος; for the cadre only when he lives in', () => {
    const s = base();
    expect(cardPlaces(s, 'p:2').bed).toEqual({ text: 'Χωρίς κρεβάτι', to: { rmId: 1, rmWho: 'p:2' } });
    expect(cardPlaces(s, 'p:3')).toEqual({ bed: null, lockers: null });
    expect(cardPlaces(s, 'c:k').bed).toEqual({ text: 'Χωρίς κρεβάτι', to: { rmTab: 'nobed' } });
    expect(cardPlaces(s, 'c:k').lockers!.text).toBe('Φ1, Θάλαμος 1 (με άλλους 2)');
    expect(cardPlaces(s, 'c:m').bed).toBeNull();
    expect(cardPlaces({ ...s, roomPlans: undefined }, 'p:1')).toEqual({ bed: null, lockers: null });
  });
  it('the form says which bed gets free, only when the θάλαμος changes', () => {
    expect(freedBedText(base(), 1, 2)).toBe('Το κρεβάτι 1Κ στον Θάλαμο 1 ελευθερώνεται.');
    expect(freedBedText(base(), 1, null)).toBe('Το κρεβάτι 1Κ στον Θάλαμο 1 ελευθερώνεται.');
    expect(freedBedText(base(), 1, 1)).toBe('');
    expect(freedBedText(base(), 2, 2)).toBe('');
  });
});

describe('the numbers after a man leaves, is deleted, moves or is imported', () => {
  const cmds: [string, Command][] = [
    ['leaveStrength', { t: 'leaveStrength', pids: [1], on: '2027-01-01', at: '00:00', why: 'ΜΕΤΑΘΕΣΗ' }],
    ['deletePerson', { t: 'deletePerson', pid: 1 }],
    ['moveRoom', { t: 'moveRoom', pids: [1], room: 2 }],
    ['importPeople', { t: 'importPeople', rows: [], source: 'x.xlsx', deactivateMissing: true }],
  ];
  it.each(cmds)('%s changes no plan, the bed gets free, and the undo brings him back', async (_n, cmd) => {
    const s = base();
    const { after, undone, before } = await roundTrip(s, cmd);
    expect(after.roomPlans).toEqual(before.roomPlans);
    expect(coverageOf(after).total.s.taken).toBe(0);
    expect(coverageOf(undone)).toEqual(coverageOf(before));
    expect(coverageOf(before).total.s.taken).toBe(1);
  });
});

describe('«Σήμερα»: Χωρίς κρεβάτι', () => {
  const nav = { go: () => {} } as unknown as Nav;
  it('counts those with a drawn θάλαμος, those with none while a bed is free, and the cadre who live in', () => {
    expect(bedlessNow(base())).toEqual(['p:2', 'p:4', 'c:k']);
    expect(noBedList(base())).toContain('p:3');
    expect(bedTask(base(), nav)[0]).toMatchObject({ title: 'Χωρίς κρεβάτι: 3', btn: 'Δες τους' });
  });
  it('with no free bed the man with no θάλαμος and the cadre are not asked; with no drawing or nobody there is no job', () => {
    let s = base();
    for (const [id, i, who] of [
      ['b1', 0, 'p:2'],
      ['b2', 0, 'c:m'],
      ['b2', 1, 'c:k'],
    ] as const)
      s = put(s, 'r1', id, i, [who]);
    s = { ...s, people: s.people.map((p) => (p.id === 2 ? { ...p, room: 1 } : p)) };
    expect(bedlessNow(s)).toEqual([]);
    expect(bedTask(s, nav)).toEqual([]);
    expect(bedTask({ ...base(), roomPlans: undefined }, nav)).toEqual([]);
    expect(bedTask({ ...base(), settings: { ...base().settings, hide: ['@2', 'rooms'] } }, nav)).toEqual([]);
  });
  it('comes after the jobs of today that have an hour, and before tomorrow', () => {
    const t = { key: 'a', due: '2027-01-01T13:00' };
    const u = { key: 'b', due: '2027-01-02T08:00' };
    const rest = { key: 'noBed', rest: true as const };
    expect(sortJobs([rest, u, t], '2027-01-01').map((x) => x.key)).toEqual(['a', 'noBed', 'b']);
  });
});

describe('«Νέα ΕΣΣΟ…»: the beds of a drawn θάλαμος', () => {
  const men = (n: number): NewMan[] => Array.from({ length: n }, (_, k) => ({ k, name: 'Α' + k, room: null }));
  it('are the fine ones of the drawing; the cadre on them are taken; the typed limit of that room does not count', () => {
    let s = base();
    s = put(s, 'r1', 'b2', 0, ['c:m']);
    const broken = {
      ...s,
      roomPlans: s.roomPlans!.map((p) => ({
        ...p,
        items: p.items.map((it) => (it.id === 'b2' ? { ...it, slots: [it.slots![0], { st: 'off' as const }] } : it)),
      })),
    };
    expect(drawnBeds(broken)).toEqual({ '1': { beds: 3, cadre: 1 } });
    const lines = roomLines(s.settings, [], {}, [1], { '1': 50 }, drawnBeds(broken));
    expect(lines[0]).toMatchObject({ beds: 3, free: 1, drawn: true });
    expect(lines[1]).toMatchObject({ beds: null, free: null });
    const spread = spreadRooms(lines, men(3));
    expect(Object.values(spread.picks).filter((r) => r === 1)).toHaveLength(1);
    expect(withoutRoom(men(3), spread.picks, 8)).toHaveLength(0);
  });
  it('the whole way: the man who stays keeps his bed, a new man gets the room chosen for him and waits for a bed', () => {
    const s = base();
    const fresh = freshState(s, { s: 'Α', y: 2027 }, '2027-01-01', '/new', undefined, new Set([1]));
    const rows = applyRooms([{ last: 'ΝΕΟΣ', first: 'ΕΝΑΣ', rank: 'ΣΤΡ', room: null, essos: '2027 Α΄' } as never], {
      0: 1,
    });
    const next = step(fresh, { t: 'importPeople', rows, source: 'x', deactivateMissing: false });
    expect(cardPlaces(next, 'p:1').bed!.text).toBe('1 κάτω (1Κ)');
    expect(cardPlaces(next, 'c:k').lockers).not.toBeNull();
    const young = next.people.find((p) => p.last === 'ΝΕΟΣ')!;
    expect(young.room).toBe(1);
    expect(cardPlaces(next, `p:${young.id}`).bed!.text).toBe('Χωρίς κρεβάτι');
    expect(coverageOf(next).total.s.taken).toBe(1);
  });
});
