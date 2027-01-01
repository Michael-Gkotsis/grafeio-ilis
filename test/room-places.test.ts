// Κατόψεις: the commands that put people on beds and φοριαμοί, broken and kept places, who lives in, and their undo.
import { describe, expect, it } from 'vitest';
import type { Command } from '../src/shared/commands';
import type { Give } from '../src/core/rooms/places';
import { readRoomPlans } from '../src/core/rooms/readPlans';
import {
  cadre,
  error,
  placeData,
  roomOf,
  roomPlan,
  roundTrip,
  run,
  slot,
  step,
  whoOn,
  world,
} from './support/room-world';

const at = (plan: string, item: string, i = 0) => ({ plan, item, slot: i });
const base = () =>
  world([3, 3, null, 5], {
    roomPlans: [roomPlan('r3', 3, 3, 2), roomPlan('r5', 5, 2, 2), roomPlan('st', null, 2, 2)],
    cadreList: [cadre('k'), cadre('m')],
  });
const give = (who: Give['who'], plan: string, item: string, i = 0, mode?: 'swap' | 'out'): Command => ({
  t: 'giveBed',
  who,
  ...at(plan, item, i),
  ...(mode && { mode }),
});

describe('giveBed', () => {
  it('puts a soldier on a bed, gives him the room and says who and where', () => {
    const r = run(base(), give('p:3', 'r3', 'b1', 1));
    expect(whoOn(r.state, 'r3', 'b1', 1)).toEqual(['p:3']);
    expect(roomOf(r.state, 3)).toBe(3);
    expect(r.text).toMatch(/Ι\.?.*: κρεβάτι 1Κ, Θάλαμος 3$/);
    expect(r.files).toEqual([]);
  });
  it('frees his old bed, also in another θάλαμος', () => {
    const s = step(base(), give('p:1', 'r3', 'b1'));
    const next = step(s, give('p:1', 'r5', 'b2', 1));
    expect(whoOn(next, 'r3', 'b1')).toEqual([]);
    expect(roomOf(next, 1)).toBe(5);
    expect(run(next, give('p:1', 'r5', 'b2', 1)).text).toBe('');
  });
  it('a cadre member takes any bed and gets no room; a soldier takes no cadre bed', () => {
    const s = step(base(), give('c:k', 'r3', 'b1'));
    expect(whoOn(s, 'r3', 'b1')).toEqual(['c:k']);
    expect(s.cadreList[0]).not.toHaveProperty('room');
    expect(error(s, give('p:1', 'st', 'b1'))).toContain('στελεχών');
  });
  it('refuses a taken place without a mode and names the man', () => {
    const s = step(base(), give('p:1', 'r3', 'b1'));
    expect(error(s, give('p:2', 'r3', 'b1'))).toContain(s.people[0].last);
  });
  it('«out»: the other stays without a bed in his room', () => {
    const s = step(base(), give('p:1', 'r3', 'b1'));
    const r = run(s, give('p:3', 'r3', 'b1', 0, 'out'));
    expect(whoOn(r.state, 'r3', 'b1')).toEqual(['p:3']);
    expect(roomOf(r.state, 1)).toBe(3);
    expect(r.text).toContain('χωρίς κρεβάτι');
  });
  it('«swap»: the two change bed and room', () => {
    const s = step(step(base(), give('p:1', 'r3', 'b1')), give('p:4', 'r5', 'b1'));
    const next = step(s, give('p:4', 'r3', 'b1', 0, 'swap'));
    expect(whoOn(next, 'r3', 'b1')).toEqual(['p:4']);
    expect(whoOn(next, 'r5', 'b1')).toEqual(['p:1']);
    expect([roomOf(next, 1), roomOf(next, 4)]).toEqual([5, 3]);
  });
  it('«swap» with a new one who had no bed leaves the other without one', () => {
    const s = step(base(), give('p:1', 'r3', 'b1'));
    const next = step(s, give('p:3', 'r3', 'b1', 0, 'swap'));
    expect(whoOn(next, 'r3', 'b1')).toEqual(['p:3']);
    expect(roomOf(next, 1)).toBe(3);
    expect(JSON.stringify(next.roomPlans).match(/p:1/g)).toBeNull();
  });
  it('«swap» never moves a soldier to a cadre plan', () => {
    const s = step(step(base(), give('c:k', 'st', 'b1')), give('p:1', 'r3', 'b1'));
    expect(error(s, give('c:k', 'r3', 'b1', 0, 'swap'))).toContain('στελεχών');
  });
  it('drops a ref that does not count when the place is written, and his other old beds', () => {
    let s = step(base(), give('p:1', 'r3', 'b1'));
    s = { ...s, people: s.people.map((p) => (p.id === 1 ? { ...p, room: 5 } : p)) };
    s = step(s, give('p:1', 'r5', 'b1'));
    expect(whoOn(s, 'r3', 'b1')).toEqual([]);
    const other = step(s, give('p:2', 'r5', 'b1', 0, 'out'));
    expect(whoOn(other, 'r5', 'b1')).toEqual(['p:2']);
  });
  it('refuses a broken place; a kept one needs «out» and the keeping ends', () => {
    const off = step(base(), { t: 'setPlace', ...at('r3', 'b1'), st: 'off' });
    expect(error(off, give('p:1', 'r3', 'b1', 0, 'out'))).toContain('Χαλασμένη');
    const held = step(base(), { t: 'setPlace', ...at('r3', 'b1'), st: 'hold', txt: 'ΝΕΟ' });
    expect(error(held, give('p:1', 'r3', 'b1'))).toContain('ΝΕΟ');
    expect(slot(step(held, give('p:1', 'r3', 'b1', 0, 'out')), 'r3', 'b1')).toEqual({ who: ['p:1'] });
  });
});

describe('leaveBed and φοριαμοί', () => {
  it('leaveBed frees the bed; with none it refuses', () => {
    const s = step(base(), give('p:1', 'r3', 'b1'));
    const next = step(s, { t: 'leaveBed', who: 'p:1' });
    expect(whoOn(next, 'r3', 'b1')).toEqual([]);
    expect(error(next, { t: 'leaveBed', who: 'p:1' })).toContain('δεν έχει κρεβάτι');
  });
  it('any number of people on a door and of doors for a person, in any plan', () => {
    const lock = (who: Give['who'], plan: string, item: string, on = true): Command => ({
      t: 'giveLocker',
      who,
      on,
      ...at(plan, item),
    });
    let s = step(base(), lock('p:1', 'r3', 'l1'));
    s = step(s, lock('c:k', 'r3', 'l1'));
    s = step(s, lock('p:1', 'st', 'l2'));
    expect(whoOn(s, 'r3', 'l1')).toEqual(['p:1', 'c:k']);
    expect(whoOn(s, 'st', 'l2')).toEqual(['p:1']);
    expect(run(s, lock('p:1', 'r3', 'l1')).text).toBe('');
    expect(whoOn(step(s, lock('p:1', 'r3', 'l1', false)), 'r3', 'l1')).toEqual(['c:k']);
    const none = step(s, { t: 'leaveLockers', who: 'p:1' });
    expect([whoOn(none, 'r3', 'l1'), whoOn(none, 'st', 'l2')]).toEqual([['c:k'], []]);
    const off = step(base(), { t: 'setPlace', ...at('r3', 'l1'), st: 'off' });
    expect(error(off, lock('p:1', 'r3', 'l1'))).toContain('Χαλασμένη');
  });
});

describe('setPlace', () => {
  it('a broken place keeps its man for the repair', () => {
    const s = step(base(), give('p:1', 'r3', 'b1'));
    const off = run(s, { t: 'setPlace', ...at('r3', 'b1'), st: 'off' });
    expect(off.text).toContain('Κρεβάτι 1Α, Θάλαμος 3: χαλασμένο');
    const back = step(off.state, { t: 'setPlace', ...at('r3', 'b1'), st: null });
    expect(slot(back, 'r3', 'b1')).toEqual({ who: ['p:1'] });
  });
  it('«hold» needs a text of 1..40 and nobody', () => {
    const hold = (txt: string): Command => ({ t: 'setPlace', ...at('r3', 'b1'), st: 'hold', txt });
    expect(error(base(), hold('  '))).toContain('Γράψε');
    expect(error(base(), hold('x'.repeat(41)))).toContain('Γράψε');
    expect(error(step(base(), give('p:1', 'r3', 'b1')), hold('ΝΕΟ'))).toContain('είναι');
    expect(slot(step(base(), hold(' ΝΕΟ ')), 'r3', 'b1')).toEqual({ st: 'hold', txt: 'ΝΕΟ' });
  });
});

describe('spreadPlaces and setLivesIn', () => {
  const beds: Give[] = [
    { ...at('r3', 'b1', 1), who: 'p:3' },
    { ...at('st', 'b1', 1), who: 'c:k' },
  ];
  const lockers: Give[] = [
    { ...at('r3', 'l1'), who: 'p:3' },
    { ...at('r3', 'l1'), who: 'p:1', with: 1 },
  ];
  it('applies the list in one step', () => {
    const r = run(base(), { t: 'spreadPlaces', beds, lockers });
    expect(whoOn(r.state, 'r3', 'b1', 1)).toEqual(['p:3']);
    expect(whoOn(r.state, 'r3', 'l1')).toEqual(['p:3', 'p:1']);
    expect(roomOf(r.state, 3)).toBe(3);
    expect(r.text).toBe('Μοίρασμα θέσεων: 2 κρεβάτια, 2 φοριαμοί');
  });
  it('refuses when a place is taken or broken by now', () => {
    const cmd: Command = { t: 'spreadPlaces', beds, lockers };
    expect(error(step(base(), give('p:1', 'r3', 'b1', 1)), cmd)).toContain('δεν είναι ελεύθερη');
    expect(error(step(base(), { t: 'setPlace', ...at('r3', 'l1'), st: 'off' }), cmd)).toContain('δεν είναι ελεύθερη');
    expect(error(step(base(), give('p:3', 'r5', 'b1')), cmd)).toContain('έχει ήδη');
  });
  it('setLivesIn marks the cadre; saveCadre keeps it', () => {
    const r = run(base(), { t: 'setLivesIn', cids: ['k', 'm'], on: true });
    expect(r.text).toBe('2 στελέχη: μένουν στη μονάδα');
    const k = r.state.cadreList[0];
    expect(k.livesIn).toBe(true);
    const { livesIn: _l, ...sent } = k;
    expect(step(r.state, { t: 'saveCadre', cadre: { ...sent, phone: '1' } }).cadreList[0].livesIn).toBe(true);
    const off = step(r.state, { t: 'setLivesIn', cids: ['k'], on: false });
    expect(off.cadreList[0]).not.toHaveProperty('livesIn');
  });
});

describe('one undo each, through the database', () => {
  const full = () => {
    let s = step(base(), give('p:1', 'r3', 'b1'));
    s = step(s, give('p:4', 'r5', 'b1'));
    return step(s, { t: 'giveLocker', who: 'p:1', on: true, ...at('r3', 'l2') });
  };
  const commands: Command[] = [
    give('p:4', 'r3', 'b1', 0, 'swap'),
    { t: 'leaveBed', who: 'p:1' },
    { t: 'giveLocker', who: 'c:k', on: true, ...at('r3', 'l2') },
    { t: 'leaveLockers', who: 'p:1' },
    { t: 'setPlace', ...at('r3', 'b2'), st: 'hold', txt: 'ΝΕΟ' },
    { t: 'spreadPlaces', beds: [{ ...at('r3', 'b2'), who: 'p:3' }], lockers: [{ ...at('r3', 'l1'), who: 'p:3' }] },
    { t: 'setLivesIn', cids: ['k'], on: true },
  ];
  it.each(commands.map((c) => [c.t, c] as const))('%s', async (_name, c) => {
    const { before, after, undone } = await roundTrip(full(), c);
    expect(placeData(after)).not.toEqual(placeData(before));
    expect(placeData(undone)).toEqual(placeData(before));
    expect(readRoomPlans(after.roomPlans)).toEqual(after.roomPlans);
  });
});
