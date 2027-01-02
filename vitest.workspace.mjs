import fs from 'node:fs';
import { configDefaults, defineWorkspace } from 'vitest/config';

// Test tiers. `npm test` = the fast tier (every file but SLOW and PERF: projects fast, fast-shared and screens),
// `npm run test:slow` = slow (SLOW) and then perf (PERF), `npm run test:all` = the fast tier + slow and then perf; CI
// runs fast and slow + perf on every PR. A file belongs in SLOW when most of its time goes to loops over many seeds /
// random states (fuzz, soak, property sweeps), or it takes more than ~8 s alone. Deterministic example tests stay fast
// even when slow-ish. A test that asserts a wall-clock limit goes in PERF, as its own `<feature>-perf.test.ts` (the
// rest of the feature file stays in its tier): the perf project runs one file at a time and the scripts run it in a
// separate `vitest run` after the others, so nothing else uses the CPU while it measures. `{,-*}` keeps a split file
// (name-part.test.ts) in its tier. `npx vitest run test/<name>.test.ts` runs a file of any tier.
export const SLOW = [
  'test/strength-consistency{,-*}.test.ts', // 25 seeds × days
  'test/elegxos-2611-p8-soak{,-*}.test.ts', // SOAK_SEEDS
  'test/elegxos-2611-p1-fuzz{,-*}.test.ts', // seeded command fuzz
  'test/elegxos-2611-p2-mitroo{,-*}.test.ts', // 30 random command orders
  'test/elegxos-2611-p3-monimoi-ypiresia.test.ts', // seeded ΗΚΑΙ/ΗΚΑΛ states
  'test/duty-fuzz{,-*}.test.ts', // months of simulated autofill
  'test/wishes-units.test.ts', // 200 random units and month fills with wishes
  'test/closed-tables-walk.test.ts', // every view and panel of «Αναλύσεις» for 10 sets of closed functions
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
  'test/analytics-property.test.ts', // 500 seeds of random states and questions
  'test/levels-changes-slow.test.ts', // L2.6: 20 seeds of 3 companies × 60 days, packages in any order
  'test/analytics-formula-property.test.ts', // 300 seeds of random formulas
  'test/levels-relay-slow.test.ts', // L5.3: 20 seeds x 50 steps of four levels, files late, doubled or lost
  'test/levels-desk-sync-slow.test.ts', // L3.3b: 40 seeds x 30 days of three desks, files late, doubled, old or lost
  'test/levels-desk-one-value-slow.test.ts', // one final value: random days of three desks, equal at the end
  'test/dev-offices-sample.test.ts', // dev build: 14 sample offices of six weeks each
];

// Wall-clock thresholds: perf.test.ts, perf-full.test.ts and the `-perf` part of a feature's tests.
export const PERF = ['test/perf{,-*}.test.ts', 'test/*-perf.test.ts'];

const SCREENS = 'test/screens-*.test.ts';

// The fast tier is split in two. `fast-shared` runs its files one after another in each worker thread with ONE
// module graph: a file no longer re-imports ExcelJS, React, sql.js and src, which was most of the tier's time. `fast`
// runs every other fast file in a fresh thread, as before. vitest 1.6 reads the pool's isolation from the root config
// only, and turning it off there also reuses the threads (and processes) of every other project, where state that stays
// in externals between files broke tests (JSZip in the cell-map screens, a frozen Date). So `npm test` runs fast-shared
// in a second `vitest run` with `--poolOptions.threads.isolate=false`; without that flag it runs isolated, only slower.
// A fast file is isolated when its text matches one of ISOLATE_IF, because sharing would leak its state into the next
// file of the same thread: mocks, spies, stubs and fake timers; a jsdom environment; process.env or global writes;
// the screens harness (ambient state); a setter of src module state (main/app/state.ts, images dir, sample sizes,
// caches, the ambient setters); or a helper with a module-level id counter (outs-gen, duty-sim, the sweep fill, the
// fuzz/soak sims). A new file is classified by this rule, with no list to update. When a shared file fails only after
// another file (a shuffled run, `--sequence.shuffle`), add the cause here. The ambient clock, namesakes and unit kind
// that code under test sets are reset before every shared file (test/support/shared-reset.ts).
const ISOLATE_IF = [
  /\bvi\.(mock|doMock|unmock|stubGlobal|stubEnv|spyOn|useFakeTimers|setSystemTime|resetModules|importActual)\b/,
  /@vitest-environment/,
  /process\.env(\.\w+|\[[^\]]+\])\s*(=(?!=)|\?\?=|\|\|=)|delete process\.env/,
  /\b(globalThis|global|window|self)(\s+as\s[^)]+\))?(\.\w+|\[[^\]]+\])\s*=(?!=)|Object\.defineProperty\((globalThis|global|window)/,
  /\b(loadWorld|makeWorld|applyAmbient)\b/,
  /\b(setClock|clockOf|setUnitKind|noteNamesakes|setRankNamesOn|setSample|setImageDir|setBookReader|setStore|setWin|setFormsDirty|setFormsHold|setRepDirty|setAutoBusy|setAutoTimer|setSeenUntil|setSessionStart|setEssoBusy|setUpd|resetXlsCacheState|resetPrefetch|useWorker)\b/,
  /from '\.\/(outs-gen|duty-sim|sweep-2026-11-24-fill|[\w-]+-sim)'/,
];
// Every test file whose text matches ISOLATE_IF (slow, perf and screens files are excluded from both fast projects).
const TEST_DIR = new URL('test/', import.meta.url);
const ISOLATED = fs
  .readdirSync(TEST_DIR, { recursive: true })
  .map((f) => String(f).replaceAll('\\', '/'))
  .filter(
    (f) => f.endsWith('.test.ts') && ISOLATE_IF.some((re) => re.test(fs.readFileSync(new URL(f, TEST_DIR), 'utf8'))),
  )
  .map((f) => 'test/' + f);
const NOT_FAST = [...configDefaults.exclude, ...SLOW, ...PERF, SCREENS];

export default defineWorkspace([
  { extends: './vitest.config.mjs', test: { name: 'fast', include: ISOLATED, exclude: NOT_FAST } },
  {
    extends: './vitest.config.mjs',
    test: {
      name: 'fast-shared',
      include: ['test/**/*.test.ts'],
      exclude: [...NOT_FAST, ...ISOLATED],
      setupFiles: ['test/support/shared-reset.ts'],
      // With the CLI flag above (`npm test`), the worker keeps the modules from file to file.
      poolOptions: { threads: { isolate: false } },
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
