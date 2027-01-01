// Setup file that moves «today» of a test run by TEST_SHIFT_DAYS days (vitest.config.mjs adds it only with the env set).
//
// Purpose: find tests, and app code, that pass only on the day they were written: `new Date()`, `Date()` and `Date.now()`
//   answer n days later, at the same local time. A date built from arguments is not changed.
// Does NOT: run without the env, move the times of files on disk or the clock of child processes and worker threads
//   that a test starts, or change a time a test froze with `vi.setSystemTime`.
// Owner layer: test support only. Why: a test of «Σήμερα» failed only on a Friday.
// Covering test: test/date-shift.test.ts; the nightly job of .github/workflows/nyxta.yml runs the fast tier with it.
const DONE = Symbol.for('grafeio.dateShift');

/** Replaces `globalThis.Date` once; a worker that keeps its globals from file to file must not shift twice. */
export function installDateShift(days: number, host: { Date: DateConstructor } = globalThis): void {
  const Real = host.Date;
  if (!Number.isInteger(days) || !days || (Real as unknown as { [DONE]?: boolean })[DONE]) return;
  const from = new Real();
  const to = new Real(from.getTime());
  to.setDate(to.getDate() + days);
  const offset = to.getTime() - from.getTime();
  const now = () => Real.now() + offset;
  host.Date = new Proxy(Real, {
    construct: (target, args, newTarget) => Reflect.construct(target, args.length ? args : [now()], newTarget),
    apply: () => new Real(now()).toString(),
    get: (target, key, receiver) => (key === DONE ? true : key === 'now' ? now : Reflect.get(target, key, receiver)),
  });
}

const env = process.env.TEST_SHIFT_DAYS;
if (env) {
  if (!Number.isInteger(Number(env))) throw new Error('TEST_SHIFT_DAYS must be a whole number of days: ' + env);
  installDateShift(Number(env));
}
