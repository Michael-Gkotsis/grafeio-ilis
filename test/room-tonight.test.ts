// Κατόψεις: who sleeps in the camp tonight.
import { describe, expect, it } from 'vitest';
import type { AppState } from '../src/core/model/state';
import type { Status, TypeKey } from '../src/core/model/status';
import { tonightCount, tonightOf } from '../src/core/rooms/tonight';
import { postsOf } from '../src/core/duty/posts';
import { cadre, roomPlan, step, world } from './support/room-world';

const DAY = '2027-01-05';
const status = (pid: number, type: TypeKey, from = DAY, to = DAY, o: Partial<Status> = {}): Status => ({
  id: 's' + pid + type + from,
  pid,
  type,
  from,
  to,
  ...o,
});
const of = (s: AppState, who: `p:${number}` | `c:${string}`) => tonightOf(s, DAY)(who);
const one = (...statuses: Status[]) => of(world([3], { statuses }), 'p:1');

describe('a soldier', () => {
  it('is in when nothing says otherwise', () => {
    expect(one()).toEqual({ in: true });
  });
  it('leave, hospital and άγνοια keep him out, also on the last day with no return time', () => {
    expect(one(status(1, 'LEAVE', '2027-01-01', DAY))).toMatchObject({ in: false, why: 'leave' });
    expect(one(status(1, 'NOS'))).toMatchObject({ in: false, why: 'hospital' });
    expect(one(status(1, 'AGN'))).toMatchObject({ in: false, why: 'away' });
  });
  it('is in after a return time that day, and before a leave of tomorrow', () => {
    expect(one(status(1, 'LEAVE', '2027-01-01', DAY, { toTime: '20:00' }))).toEqual({ in: true });
    expect(one(status(1, 'LEAVE', '2027-01-06', '2027-01-09'))).toEqual({ in: true });
  });
  it('a plain Έξοδος comes back; ΔΝ does not', () => {
    expect(one(status(1, 'OUT'))).toEqual({ in: true });
    expect(one(status(1, 'DN'))).toMatchObject({ in: false, why: 'exit' });
  });
  it('is in on a duty of that night, with its name', () => {
    const s = world([3]);
    const post = postsOf(s.settings)[0];
    const r = of({ ...s, guards: { [DAY]: { [post.k]: 1 } } }, 'p:1');
    expect(r).toMatchObject({ in: true, why: 'duty' });
    expect(r.txt).toContain(post.label);
  });
  it('a duty with no seat counts too', () => {
    const s = world([3], { dutyLog: { [DAY]: [{ pid: 1, kind: 'guard', x: 'u', l: 'Σκοπιά Μονάδας' }] } as never });
    expect(of(s, 'p:1')).toEqual({ in: true, why: 'duty', txt: 'Σκοπιά Μονάδας' });
  });
  it('out of the strength is away', () => {
    const s = world([3]);
    s.people[0] = { ...s.people[0], active: false };
    expect(of(s, 'p:1')).toMatchObject({ in: false, why: 'away' });
  });
});

describe('a cadre member and the count', () => {
  const base = () =>
    world([3, 3], {
      roomPlans: [roomPlan('r3', 3, 1, 0), roomPlan('st', null, 1, 0)],
      cadreList: [cadre('k', { livesIn: true })],
    });
  const absent = (kind: string): AppState => ({
    ...base(),
    cadreAbs: [{ id: 'a', cid: 'k', kind, from: DAY, to: DAY }],
  });
  it('reads the cadre statuses', () => {
    expect(of(base(), 'c:k')).toEqual({ in: true });
    expect(of(absent('ka'), 'c:k')).toMatchObject({ in: false, why: 'leave' });
    expect(of(absent('nos'), 'c:k')).toMatchObject({ in: false, why: 'hospital' });
    expect(of(absent('fp'), 'c:k')).toMatchObject({ in: false, why: 'away' });
    expect(of(absent('yp'), 'c:k')).toEqual({ in: true });
  });
  it('counts per θάλαμος the people with a bed', () => {
    let s = absent('ka');
    s = step(s, { t: 'giveBed', who: 'p:1', plan: 'r3', item: 'b1', slot: 0 });
    s = step(s, { t: 'giveBed', who: 'p:2', plan: 'r3', item: 'b1', slot: 1 });
    s = step(s, { t: 'giveBed', who: 'c:k', plan: 'st', item: 'b1', slot: 0 });
    s = { ...s, statuses: [status(2, 'DN')] };
    expect(tonightCount(s, DAY)).toEqual({ r3: { in: 1, of: 2 }, st: { in: 0, of: 1 } });
  });
});
