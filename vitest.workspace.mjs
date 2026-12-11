import { configDefaults, defineWorkspace } from 'vitest/config';

// Two test tiers. `npm test` = fast (every file but SLOW), `npm run test:slow` = slow (SLOW), `npm run test:all` = both;
// CI runs both on every PR. A file belongs in SLOW when most of its time goes to loops over many seeds / random
// states (fuzz, soak, property sweeps) or to wall-clock thresholds, and it takes more than ~8 s alone.
// Deterministic example tests stay fast even when slow-ish. `{,-*}` keeps a split file (name-part.test.ts) in its tier.
// `npx vitest run test/<name>.test.ts` runs a file of either tier.
export const SLOW = [
  'test/strength-consistency{,-*}.test.ts', // 25 seeds × days
  'test/elegxos-2611-p8-soak{,-*}.test.ts', // SOAK_SEEDS
  'test/elegxos-2611-p1-fuzz{,-*}.test.ts', // seeded command fuzz
  'test/elegxos-2611-p2-mitroo{,-*}.test.ts', // 30 random command orders
  'test/elegxos-2611-p3-monimoi-ypiresia.test.ts', // seeded ΗΚΑΙ/ΗΚΑΛ states
  'test/duty-fuzz{,-*}.test.ts', // months of simulated autofill
  'test/duty-limit-seeds.test.ts', // seeded 60-day autofill hashes (duty-limit.test.ts = examples, fast)
  'test/duty-unit-grid.test.ts', // FUZZ_N
  'test/hkai-title-date-random{,-*}.test.ts', // seeds × variants
  'test/tpl-map{,-fuzz*}.test.ts', // FUZZ_N (not tpl-map-screen)
  'test/template-fuzz{,-*}.test.ts', // FUZZ_N
  'test/outs-combos{,-*}.test.ts', // 300 seeds
  'test/outs-all.test.ts', // random states
  'test/perf{,-*}.test.ts', // wall-clock thresholds
  'test/roster-unit{,-*}.test.ts', // FUZZ_N
  'test/weapon-unit.test.ts', // FUZZ_N
  'test/unit-lists.test.ts', // FUZZ_N
  'test/form-edit.test.ts',
  'test/form-edit-weird.test.ts', // FUZZ_N
  'test/cadre-service.test.ts', // seeded autofill hashes
  'test/sweep-cadre-leave.test.ts',
  'test/sweep-cadre-duty.test.ts',
  'test/sweep-assets.test.ts', // 80-300 seeds
  'test/shape-accuracy.test.ts',
  'test/profile-engine.test.ts',
  'test/back-adaptive.test.ts', // FUZZ_N
  'test/service-hkcol.test.ts', // random states
];

const SCREENS = 'test/screens-*.test.ts';

export default defineWorkspace([
  {
    extends: './vitest.config.mjs',
    test: { name: 'fast', include: ['test/**/*.test.ts'], exclude: [...configDefaults.exclude, ...SLOW, SCREENS] },
  },
  // Part of the fast tier. Workspace projects ignore poolMatchGlobs (vitest 1.6), so the screen snapshots get their own
  // project in forks: they pin process.env.TZ, which a worker thread does not honour (see vitest.config.mjs).
  { extends: './vitest.config.mjs', test: { name: 'screens', include: [SCREENS], pool: 'forks' } },
  { extends: './vitest.config.mjs', test: { name: 'slow', include: SLOW } },
]);
