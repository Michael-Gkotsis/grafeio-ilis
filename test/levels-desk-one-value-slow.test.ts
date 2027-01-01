// Improvement 1, step 2 (slow tier): many random seeds of three desks; every desk must end with the same travelling data as
// the main desk. Adds, changes, deletes, undo, areas that move, a desk offline, a restore on a desk, the full database with
// waiting own rows, shared folder and USB mixed.
import { describe, expect, it } from 'vitest';
import { runSeed, travel } from './support/desk-random';

const SEEDS = Number(process.env.DESK_SEEDS ?? 60);
const FROM = Number(process.env.DESK_FROM ?? 100);

describe('one final value, random days', () => {
  it(`${SEEDS} seeds`, async () => {
    for (let seed = FROM; seed < FROM + SEEDS; seed++) {
      const w = await runSeed(seed, { steps: 120 });
      expect(travel(w.d2), `d2, seed ${seed}`).toEqual(travel(w.main));
      expect(travel(w.d3), `d3, seed ${seed}`).toEqual(travel(w.main));
      for (const pc of w.all) pc.store.close();
    }
  }, 600000);
});
