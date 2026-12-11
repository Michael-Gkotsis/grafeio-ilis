// biome-ignore-all format: moved from test/perf.test.ts as it is (dense lines); the checks are the same
// Performance guard, the new features (check of 25/11, Π7): the same limits and the same measurements as test/perf.test.ts, in
// their own file, split off so that building the state (bench/state.ts full, most of the time) ran in parallel with the rest
// (the `perf` project now runs its files one at a time).
// The limits are far above today's times: they catch only a real regression. Details: npm run bench:full.
import { describe, it, expect } from 'vitest';
import { apply } from '../src/shared/commands';
import { addDays } from '../src/shared/dates';
import { benchState } from '../bench/state';
import { autoFill, dutySheet, monthCheck } from '../src/shared/cadreDuty';
import { registry } from '../src/core/assets/assets';

const END = '2026-10-16';
const ms = (f: () => unknown) => { const a = performance.now(); f(); return performance.now() - a; };

describe('απόδοση με ρεαλιστικά δεδομένα', () => {
  const ctx = { today: END, newId: (() => { let i = 0; return () => 'p' + ++i; })() };
  // check of 25/11 (Π7): also what came in 13/11–24/11 (bench/state.ts full): 30 services of up to 10 people/shift, «Μόνο στελέχη»,
  // permanent ones, limit, 60 cadre with a schedule, 620 register entries. Today's times: ~10 ms each, the soldiers' autofill of ~100 seats ~200 ms
  it('νέες λειτουργίες (στελέχη, μητρώο, πολλές υπηρεσίες) μένουν γρήγορες', () => {
    const f = benchState({ n: 180, days: 35, end: END, full: true });
    expect(f.assets!.length).toBeGreaterThan(600); expect(f.cadreDuties!.length).toBeGreaterThan(50);
    expect(ms(() => autoFill(f, addDays(END, 20).slice(0, 7)))).toBeLessThan(300);
    expect(ms(() => dutySheet(f, END.slice(0, 7)))).toBeLessThan(200);
    expect(ms(() => monthCheck(f, END.slice(0, 7)))).toBeLessThan(200);
    expect(ms(() => registry({ ...f, assets: [...f.assets!] }))).toBeLessThan(200);
    expect(ms(() => apply(f, { t: 'autofill', date: addDays(END, 1) }, ctx))).toBeLessThan(4000);
  }, 60_000);
});
