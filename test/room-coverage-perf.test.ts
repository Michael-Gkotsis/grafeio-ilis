// Κατόψεις: cards and lists ask for many people, so the index and the rows must be quick.
import { describe, expect, it } from 'vitest';
import { coverageOf, placesOf } from '../src/core/rooms/coverage';
import { spreadBeds } from '../src/core/rooms/spread';
import { roomPlan, step, world } from './support/room-world';

describe('the places of 300 people in 40 θαλάμους', () => {
  it('answers for 300 people and 40 θαλάμους fast', () => {
    const plans = Array.from({ length: 40 }, (_, i) => roomPlan('r' + i, i + 1, 5, 8));
    let s = world(
      Array.from({ length: 300 }, (_, i) => (i % 40) + 1),
      { roomPlans: plans },
    );
    s = { ...s, settings: { ...s.settings, rooms: { n: 40, per: 8 } as never } };
    s = step(s, { t: 'spreadPlaces', beds: spreadBeds(s).give, lockers: [] });
    coverageOf(s); // warm up
    const fresh = { ...s, people: [...s.people] };
    const t = performance.now();
    coverageOf(fresh);
    for (const p of fresh.people) placesOf(fresh, `p:${p.id}`);
    // the goal is 5 ms for the index and the rows; the limit is wide so a busy machine does not fail
    expect(performance.now() - t).toBeLessThan(100);
  });
});
