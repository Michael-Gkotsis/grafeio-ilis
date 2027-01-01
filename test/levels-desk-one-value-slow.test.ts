// Improvement 1, step 2 (slow tier): many random seeds of three desks; every desk must end with the same travelling data as
// the main desk. Adds, changes, deletes, undo, areas that move, a desk offline, a restore on a desk, the full database with
// waiting own rows, shared folder and USB mixed.
import path from 'path';
import { describe, expect, it } from 'vitest';
import { comparePrints } from '../src/core/org';
import { printFile } from '../src/main/shared/db/dataPrint';
import { WASM, type Pc } from './support/desk-sync-world';
import { runSeed, travel } from './support/desk-random';

const SEEDS = Number(process.env.DESK_SEEDS ?? 60);
const FROM = Number(process.env.DESK_FROM ?? 100);

const mark = async (pc: Pc) => {
  pc.store.flush();
  return (await printFile(WASM, path.join(pc.dir, 'ilh.db'))).mark;
};

describe('one final value, random days', () => {
  it(`${SEEDS} seeds`, async () => {
    for (let seed = FROM; seed < FROM + SEEDS; seed++) {
      const w = await runSeed(seed, { steps: 120 });
      expect(travel(w.d2), `d2, seed ${seed}`).toEqual(travel(w.main));
      expect(travel(w.d3), `d3, seed ${seed}`).toEqual(travel(w.main));
      // the fingerprint gives the same answer as the full compare
      expect(comparePrints(await mark(w.main), await mark(w.d2)), `print d2, seed ${seed}`).toEqual([]);
      expect(comparePrints(await mark(w.main), await mark(w.d3)), `print d3, seed ${seed}`).toEqual([]);
      for (const pc of w.all) pc.store.close();
    }
  }, 600000);
});
