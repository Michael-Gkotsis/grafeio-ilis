// A weapon that is out stays «Εκτός» when its man leaves the strength or is deleted, and keeps the number that left.
import { describe, expect, it } from 'vitest';
import { apply } from '../src/core/commands';
import type { Command } from '../src/core/commands';
import { weaponInfo, weaponsOut, outPeople, goneOut, inOutText } from '../src/core/weapons/weaponInfo';
import { openMoveList, outCountOn } from '../src/core/weapons/weaponView';
import { weaponSheets } from '../src/core/weapons/weaponSheets';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const DAY = '2027-01-04';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: DAY, newId: () => 'i' + n++ });

function armed(): AppState {
  const s = fakeState(6);
  s.people = s.people.map((p) => ({ ...p, active: true, weapon: String(1000 + p.id), wtype: 'G3A3' }));
  return run(s, { t: 'weaponOut', pids: [1, 2], reason: 'ΒΟΛΗ', day: DAY, time: '10:00' }).state;
}
const count = (s: AppState) => {
  const info = weaponInfo(s, DAY, '12:00');
  const all = [...s.people, ...goneOut(s)];
  return [
    weaponsOut(all, info).length,
    outPeople(all, info).length,
    outCountOn(s, DAY, '12:00'),
    openMoveList(s, info).length,
  ];
};

describe('weapon out of a man who left', () => {
  it('stays counted, and goes in with «Είσοδος»', () => {
    let s = armed();
    s = run(s, { t: 'leaveStrength', pids: [1], on: DAY, at: '11:00', why: 'ΜΕΤΑΘΕΣΗ', unassign: true }).state;
    s = run(s, { t: 'leaveStrength', pids: [2], on: DAY, at: '11:00', why: 'ΜΕΤΑΘΕΣΗ' }).state;
    expect(count(s)).toEqual([2, 2, 2, 2]);
    const out = weaponSheets(s, DAY).find((x) => x.name === 'ΕΚΤΟΣ ΟΠΛΟΒΑΣΤΟΥ')!;
    expect(out.rows.length).toBe(2);
    expect(JSON.stringify(out.rows)).toContain('1001');
    const id = s.weaponLog.find((m) => m.pid === 1)!.id;
    s = run(s, { t: 'weaponIn', ids: [id], day: DAY, time: '12:00' }).state;
    expect(count(s)).toEqual([1, 1, 1, 1]);
  });

  it('a deleted man still counts', () => {
    let s = armed();
    s = run(s, { t: 'leaveStrength', pids: [1], on: DAY, at: '11:00', why: 'ΜΕΤΑΘΕΣΗ', unassign: true }).state;
    s = run(s, { t: 'deletePerson', pid: 1 }).state;
    expect(count(s)).toEqual([2, 2, 2, 2]);
    expect(weaponSheets(s, DAY).find((x) => x.name === 'ΕΚΤΟΣ ΟΠΛΟΒΑΣΤΟΥ')!.rows.length).toBe(2);
  });
});

describe('the number changes while the weapon is out', () => {
  it('the command says so and «Εκτός» keeps the number that left', () => {
    let s = armed();
    const r = run(s, { t: 'setWeapons', changes: [{ pid: 1, weapon: '2000' }] });
    expect(r.text).toContain('Το όπλο 1001 είναι εκτός από 04/01');
    s = r.state;
    const info = weaponInfo(s, DAY, '12:00');
    expect(s.weaponLog.find((m) => m.pid === 1)!.weapon).toBe('1001');
    expect(inOutText(s.people[0], info)).toContain('1001');
    expect(inOutText(s.people[1], info)).not.toContain('1002');
  });

  it('also when the weapon is taken from his card or only its type changes; not for another man', () => {
    const s = armed();
    expect(run(s, { t: 'setWeapons', changes: [{ pid: 2, weapon: '' }] }).text).toContain('Το όπλο 1002 είναι εκτός');
    expect(run(s, { t: 'setWeapons', changes: [{ pid: 2, wtype: 'FN' }] }).text).toContain('Το όπλο 1002 είναι εκτός');
    expect(run(s, { t: 'setWeapons', changes: [{ pid: 3, weapon: '3000' }] }).text).not.toContain('εκτός');
  });
});
