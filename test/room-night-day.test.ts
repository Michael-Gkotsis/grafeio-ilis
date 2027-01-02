// «Απόψε» of another day counts who is in the strength on that day, not today. Made-up people only.
import { describe, expect, it } from 'vitest';
import { tonightCount } from '../src/core/rooms/tonight';
import { facesOf } from '../src/renderer/pages/rooms/model/faces';
import { cadre, roomPlan, world } from './support/room-world';

const BEFORE = '2027-01-04';
const DAY = '2027-01-05';

const leftToday = () => {
  const plan = roomPlan('rc', null, 1, 0);
  plan.items[0]!.slots = [
    { no: '1', who: ['c:a'] },
    { no: '2', who: ['c:b'] },
  ];
  const gone = cadre('a', { active: false, outOn: DAY });
  return { plan, s: world([], { roomPlans: [plan], cadreList: [gone, cadre('b')] }) };
};

describe('the night of another day', () => {
  it('counts a member who left since, on the days he was still there', () => {
    const { s } = leftToday();
    expect(tonightCount(s, BEFORE).rc).toEqual({ in: 2, of: 2 });
    expect(tonightCount(s, DAY).rc).toEqual({ in: 1, of: 1 });
  });
  it('shows him on his bed of that day', () => {
    const { plan, s } = leftToday();
    const night = { day: BEFORE, at: () => ({ in: true }) };
    expect(
      facesOf(s, plan, { night: night.at, on: { day: night.day, settings: s.settings } })(plan.items[0]!, 0)?.who,
    ).toBe('c:a');
    expect(facesOf(s, plan)(plan.items[0]!, 0)?.who).toBeUndefined();
  });
});
