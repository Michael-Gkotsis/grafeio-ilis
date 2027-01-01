// The θάλαμοι of στελέχη, the rules: rows, numbers, who may be picked, names, copies and beds.
import { describe, expect, it } from 'vitest';
import { bedChoices, doorsAway, lockChoices, noBedCadre, outsideCadre } from '../src/renderer/pages/rooms/model/cadre';
import { bedMove, freeByRoom } from '../src/renderer/pages/rooms/model/acts';
import { viewOf } from '../src/renderer/pages/rooms/model/kinds';
import { noBedRows, overview } from '../src/renderer/pages/rooms/model/overview';
import { copyTargets, nameProblem, newName, roomRows } from '../src/renderer/pages/rooms/model/view';
import { proposal } from '../src/renderer/pages/rooms/model/spreadView';
import { roomIndex } from '../src/core/rooms/roomIndex';
import { setupHide } from '../src/renderer/shared/lib/functions';
import { cadre, error, roomPlan, step, whoOn, world } from './support/room-world';

// Θάλαμος 1 (p:1, p:2) and «Στελεχών»: k lives in, o goes home.
const base = () =>
  world([1, 1], {
    roomPlans: [roomPlan('r1', 1, 2, 3), roomPlan('c1', null, 2, 2)],
    cadreList: [cadre('k', { livesIn: true }), cadre('o')],
  });

describe('rows and numbers', () => {
  it('gives each θάλαμος a key: the room number or the plan id', () => {
    const rows = roomRows(base());
    expect(rows.find((r) => r.room === 1)).toMatchObject({ kind: 's', key: '1' });
    expect(rows.at(-1)).toMatchObject({ kind: 'c', key: 'c1', name: 'Στελεχών' });
    expect(rows.at(-1)!.room).toBeUndefined();
  });

  it('shows both sides with a switch, one side when the other function is closed', () => {
    const s = base();
    expect(viewOf(s, '')).toEqual({ kinds: { s: true, c: true }, choice: true });
    expect(viewOf(s, 'c').kinds).toEqual({ s: false, c: true });
    const onlyCadre = { ...s, settings: { ...s.settings, hide: setupHide('cadre') } };
    expect(viewOf(onlyCadre, 's')).toEqual({ kinds: { s: false, c: true }, choice: false });
    const onlySoldiers = { ...s, settings: { ...s.settings, hide: setupHide('people') } };
    expect(viewOf(onlySoldiers, 'c')).toEqual({ kinds: { s: true, c: false }, choice: false });
  });

  it('keeps the θάλαμοι of στελέχη in a unit with 0 rooms', () => {
    const s = world([null], { roomPlans: [roomPlan('c1', null, 1, 1)] });
    s.settings = { ...s.settings, rooms: { ...s.settings.rooms!, n: 0 } };
    expect(viewOf(s, '').kinds).toEqual({ s: false, c: true });
  });

  it('counts and lists each side', () => {
    const s = base();
    const cards = overview(s, { s: false, c: true });
    expect(cards.cards.map((c) => c.key)).toEqual(['c1']);
    expect(cards.total).toMatchObject({ beds: 4, noBed: 1 });
    expect(noBedRows(s, '', { s: false, c: true })).toMatchObject([{ who: 'c:k', room: '', go: 'c1' }]);
    expect(noBedRows(s, '').map((r) => r.who)).toEqual(['p:1', 'p:2', 'c:k']);
  });
});

describe('who goes where', () => {
  it('offers only στελέχη for a bed of their θάλαμος, and στελέχη at the end of a soldiers one', () => {
    const s = base();
    const own = bedChoices(s, s.roomPlans![1]);
    expect(own.map((g) => [g.title, g.rows.map((r) => r.who)])).toEqual([
      ['Χωρίς κρεβάτι', ['c:k']],
      ['Με κρεβάτι', []],
      ['Μένουν έξω', ['c:o']],
    ]);
    expect(bedChoices(s, s.roomPlans![0]).at(-1)).toMatchObject({ title: 'Στελέχη' });
  });

  it('puts the soldiers last for a φοριαμός of στελέχη', () => {
    const s = base();
    const groups = lockChoices(s, [], s.roomPlans![1]);
    expect(groups.map((g) => g.title)).toEqual(['Χωρίς φοριαμό', 'Με φοριαμό', 'Στρατιώτες']);
    expect(groups[2].rows.map((r) => r.who)).toEqual(['p:1', 'p:2']);
  });

  it('gives no soldier a bed of στελέχη', () => {
    const s = base();
    const at = roomIndex(s).slots.find((x) => x.plan.id === 'c1' && x.bed)!;
    expect(bedMove(at, 'p:1')).toMatchObject({ why: expect.stringContaining('Στρατιώτης') });
    expect(bedMove(at, 'c:k')).toHaveProperty('cmd');
    expect(freeByRoom(s, 'r1', true).map((r) => r.id)).toEqual(['c1']);
  });

  it('marks a man who lives out as living in when he gets a bed, and the swapped one too', () => {
    const s = step(base(), { t: 'giveBed', who: 'c:o', plan: 'c1', item: 'b1', slot: 0 });
    expect(s.cadreList[1].livesIn).toBe(true);
    expect(whoOn(s, 'c1', 'b1', 0)).toEqual(['c:o']);
    expect(outsideCadre(s)).toEqual([]);
    expect(noBedCadre(s).map((r) => r.who)).toEqual(['c:k']);
  });

  it('names the φοριαμοί of a man in other θάλαμοι', () => {
    let s = step(base(), { t: 'giveLocker', who: 'c:k', on: true, plan: 'r1', item: 'l1', slot: 0 });
    s = step(s, { t: 'giveLocker', who: 'p:1', on: true, plan: 'r1', item: 'l1', slot: 0 });
    expect(doorsAway(s, 'c:k', 'c1')).toMatchObject([{ text: 'Φ1 · Θάλαμος 1, με άλλον 1', rmId: 1 }]);
    expect(doorsAway(s, 'c:k', 'r1')).toEqual([]);
  });

  it('spreads only the side on the screen', () => {
    const s = base();
    const o = { move: false, share: false };
    const beds = (x: { beds: { who: string }[] }) => x.beds.map((g) => g.who);
    expect(beds(proposal(s, null, o, { s: false, c: true }))).toEqual(['c:k']);
    expect(beds(proposal(s, null, o, { s: true, c: false }))).toEqual(['p:1', 'p:2']);
  });
});

describe('names and copies', () => {
  it('proposes the next free letter and refuses an empty or a used name', () => {
    const s = base();
    expect(newName(s)).toBe('Στελέχη Α');
    const named = step(s, { t: 'saveRoomPlan', plan: { ...s.roomPlans![1], name: 'Στελέχη Α' } });
    expect(newName(named)).toBe('Στελέχη Β');
    expect(nameProblem(named, ' ')).not.toBe('');
    expect(nameProblem(named, 'στελέχη α')).toContain('Υπάρχει');
    expect(nameProblem(named, 'στελέχη α', 'c1')).toBe('');
    expect(nameProblem(named, 'α'.repeat(41))).not.toBe('');
  });

  it('copies between the kinds and keeps the name of a θάλαμος of στελέχη', () => {
    const s = base();
    expect(copyTargets(s, 1).at(-1)).toMatchObject({ plan: 'c1', has: true });
    const into = step(s, { t: 'copyRoomPlan', id: 'r1', rooms: [], into: ['c1'] });
    const c = into.roomPlans!.find((p) => p.id === 'c1')!;
    expect([c.kind, c.name, c.room, c.items.length]).toEqual(['c', 'Στελεχών', undefined, 5]);
    const out = step(s, { t: 'copyRoomPlan', id: 'c1', rooms: [2] });
    expect(out.roomPlans!.find((p) => p.room === 2)!.items).toHaveLength(4);
    expect(error(s, { t: 'copyRoomPlan', id: 'c1', rooms: [], into: ['c1'] })).toBe('Διάλεξε θαλάμους.');
    expect(error(s, { t: 'copyRoomPlan', id: 'r1', rooms: [], into: ['x'] })).toBe('Η κάτοψη δεν υπάρχει.');
  });
});
