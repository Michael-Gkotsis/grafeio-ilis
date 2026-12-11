import { configDefaults, defineWorkspace } from 'vitest/config';

// Test tiers. `npm test` = fast (every file but SLOW and PERF, with the screens project), `npm run test:slow` = slow
// (SLOW) and then perf (PERF), `npm run test:all` = fast + screens + slow and then perf; CI runs fast and slow + perf on
// every PR. A file belongs in SLOW when most of its time goes to loops over many seeds / random states (fuzz, soak,
// property sweeps), or it takes more than ~8 s alone. Deterministic example tests stay fast even when slow-ish.
// A test that asserts a wall-clock limit goes in PERF, as its own `<feature>-perf.test.ts` (the rest of the feature file
// stays in its tier): the perf project runs one file at a time and the scripts run it in a separate `vitest run`
// after the others, so nothing else uses the CPU while it measures. `{,-*}` keeps a split file (name-part.test.ts) in
// its tier. `npx vitest run test/<name>.test.ts` runs a file of any tier.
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
  'test/tpl-map-fuzz*.test.ts', // FUZZ_N (tpl-map.test.ts = examples, fast)
  'test/template-fuzz{,-*}.test.ts', // FUZZ_N
  'test/outs-combos{,-*}.test.ts', // 300 seeds
  'test/outs-all.test.ts', // random states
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

// Wall-clock thresholds: perf.test.ts, perf-full.test.ts and the `-perf` part of a feature's tests.
export const PERF = ['test/perf{,-*}.test.ts', 'test/*-perf.test.ts'];

const SCREENS = 'test/screens-*.test.ts';

export default defineWorkspace([
  {
    extends: './vitest.config.mjs',
    test: {
      name: 'fast',
      include: ['test/**/*.test.ts'],
      exclude: [...configDefaults.exclude, ...SLOW, ...PERF, SCREENS],
    },
  },
  // Part of the fast tier. Workspace projects ignore poolMatchGlobs (vitest 1.6), so the screen snapshots get their own
  // project in forks: they pin process.env.TZ, which a worker thread does not honour (see vitest.config.mjs).
  { extends: './vitest.config.mjs', test: { name: 'screens', include: [SCREENS], pool: 'forks' } },
  {
    extends: './vitest.config.mjs',
    test: { name: 'slow', include: SLOW, exclude: [...configDefaults.exclude, ...PERF] },
  },
  // One file at a time in one thread. Per project only poolOptions.threads.singleThread does this in vitest 1.6: the pool
  // reads fileParallelism and maxWorkers from the root config, so in a project they still ran 4 files at once (checked
  // with the start/end times of the JSON reporter).
  {
    extends: './vitest.config.mjs',
    test: { name: 'perf', include: PERF, poolOptions: { threads: { singleThread: true } } },
  },
]);
