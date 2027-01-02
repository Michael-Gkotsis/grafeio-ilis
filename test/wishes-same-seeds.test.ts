// With no wishes and no pairs the fill gives the same result, bit for bit, as before they existed.
// Purpose: sha1 of seeded fills (45 days each, with custom services, strict unarmed, rest days) and of the «Επόμενος» order.
// The hashes were made with the code of main BEFORE wishes. Fake names only.
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { orderFor } from '../src/core/duty/nextFor';
import { postsOn } from '../src/core/duty/posts';
import { addDays } from '../src/core/lib/dates';
import { idsFrom, simulate, type SimOpts } from './duty-sim';

const CASES: SimOpts[] = [
  { seed: 1, n: 40, days: 45 },
  { seed: 2, n: 30, days: 45, rules: { restDays: 0, strictUnarmed: true } },
  { seed: 3, n: 60, days: 45, custom: true },
  { seed: 4, n: 25, days: 45, custom: true, rules: { restDays: 2, rotate: false } },
  { seed: 5, n: 80, days: 45, rules: { strictUnarmed: true, newAvg: true } },
];

const hashOf = (o: SimOpts): string => {
  idsFrom(0);
  const sim = simulate(o);
  const next = addDays(sim.days[sim.days.length - 1], 1);
  const order = postsOn(sim.s.settings, next).map((x) => orderFor(sim.s, next, x.k));
  return crypto
    .createHash('sha1')
    .update(JSON.stringify([sim.s.guards, sim.log, order]))
    .digest('hex');
};

describe('χωρίς επιθυμίες: η συμπλήρωση δεν αλλάζει', () => {
  it('ίδια θέση προς θέση με πριν', () => {
    expect(CASES.map(hashOf)).toMatchInlineSnapshot(`
      [
        "5c60ed4a474f7e95ce81c1c9ed68189dc42db651",
        "5637e3d584893e90e75b4243c188ebc28775ffdd",
        "90fa42c749caef5c10c87383b0a419d3df4673c6",
        "e7f2f62db758ef35781fa8da9362b1ceb84cd95c",
        "f0b83cee08db72a96b8098ef80a301a2319b0df8",
      ]
    `);
  });
});
