import { defineConfig } from 'vitest/config';

// Shared options of both test tiers; the tiers themselves (which files) are the projects of vitest.workspace.mjs.
// The screen HTML snapshots pin the OS time zone (process.env.TZ). That only works in a child process, not in a worker
// thread, and the Settings clock card and the shell tooltip print the Windows time on purpose
// (see test/support/screens-harness.ts). So these files run in forks (the `screens` project of vitest.workspace.mjs;
// projects ignore poolMatchGlobs); every other test runs in worker threads. `pool` is set by name because the default is
// forks since vitest 2, and with forks the `poolOptions.threads` of the perf and fast-shared runs do nothing.
// testTimeout 20 s: under parallel load on a shared host, tests that take 0.3-2.4 s alone hit the 5 s default.
// TEST_SHIFT_DAYS=<n> runs the tests as if today were n days later (test/support/date-shift.ts); every project of the
// workspace extends this file. With no env nothing is installed.
const shift = process.env.TEST_SHIFT_DAYS ? { setupFiles: ['test/support/date-shift.ts'] } : {};

export default defineConfig({
  test: { pool: 'threads', testTimeout: 20000, ...shift },
});
