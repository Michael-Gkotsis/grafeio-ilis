// biome-ignore-all format: dense test, as the other ported duty tests
// Duty simulation (duty-sim): N soldiers, months of autofill day by day, as the sergeant does it. Checks the invariants
// (nobody in two seats, no rule broken silently, no empty seat that could be filled) and that the sharing stays fair:
// in the quiet simulation (same soldiers, no leaves) the differences are small; in the busy one (leaves, medical, Σ.Ι., posts,
// newcomers, people leaving, seats set by hand) everyone gets about their share. Only made-up names.
// One part of the duty-fuzz*.test.ts files (split so the parts run in parallel; same simulations and checks; the
// shared checks are in duty-fuzz-shared.ts). duty-sim numbers new services with one counter per module: idsFrom starts
// it where the single file had it before this part, so every simulation is the same as before the split.
import { beforeAll, describe } from 'vitest';
import { idsFrom } from './duty-sim';
import { BUSY_CASES, BUSY_TITLE, busyCase } from './duty-fuzz-shared';

beforeAll(() => idsFrom(8));

describe(BUSY_TITLE, () => {
  for (const [name, o] of BUSY_CASES.slice(0, 7)) busyCase(name, o);
});
