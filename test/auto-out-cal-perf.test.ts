// The wall-clock check of test/auto-out-cal.test.ts (automatic outs in the month calendar, Michael 4/12, PR 2): with the
// setting on, calModel for 150 soldiers × 31 days costs at most 50 ms more than with it off. Moved here unchanged so it
// runs in the `perf` project (one file at a time, nothing else running); the cell, command and Excel checks stay in
// test/auto-out-cal.test.ts. Only fake names.
import { describe, expect, it } from 'vitest';
import type { AppState, Status, TypeKey } from '../src/shared/domain';
import { calModel } from '../src/core/cadre/monthCal';
import { autoOutsOn } from '../src/core/outs/autoOut';
import { fakeState } from './fixtures';

// the setup of test/auto-out-cal.test.ts that the check uses (copied)
const YM = '2026-12',
  D = '2026-12-03',
  FROM = '2026-12-01';
let q = 0;
const mk = (extra: Partial<AppState> = {}, on = true, mode: 'unit' | 'centre' = 'unit', n = 12): AppState => {
  const s = fakeState(n);
  return {
    ...s,
    people: s.people.map((p) => ({ ...p, post: null })),
    settings: { ...s.settings, mode, ...(on ? { autoOut: { from: FROM } } : {}) },
    ...extra,
  };
};
const st = (pid: number, type: TypeKey, from: string, extra: Partial<Status> = {}): Status => ({
  id: 'k' + ++q,
  pid,
  type,
  from,
  to: extra.to || from,
  ...extra,
});

describe('Ημερολόγιο μήνα: ταχύτητα με αυτόματους εξοδούχους', () => {
  it('150 στρατιώτες × 31 μέρες: το setting ανοιχτό δεν κοστίζει πάνω από 50 ms', () => {
    const guards: AppState['guards'] = {};
    for (let i = 1; i <= 31; i++)
      guards['2026-12-' + String(i).padStart(2, '0')] = { th1: (i % 150) + 1, th2: ((i + 7) % 150) + 1 };
    const sts: Status[] = [];
    for (let i = 0; i < 40; i++)
      sts.push(
        st(i * 3 + 1, i % 2 ? 'STEP' : 'LEAVE', '2026-12-' + String(1 + (i % 20)).padStart(2, '0'), {
          to: '2026-12-' + String(5 + (i % 20)).padStart(2, '0'),
        }),
      );
    const base = mk({ guards, statuses: sts }, false, 'unit', 150);
    const on = { ...base, settings: { ...base.settings, autoOut: { from: FROM } } };
    const time = (s: AppState) => {
      calModel(s, YM, 'all');
      let best = 1e9;
      for (let k = 0; k < 5; k++) {
        const t0 = performance.now();
        calModel({ ...s, statuses: [...s.statuses] }, YM, 'all');
        best = Math.min(best, performance.now() - t0);
      }
      return best;
    };
    const tOff = time(base),
      tOn = time(on);
    console.log(
      'calModel 150×31: κλειστό ' +
        tOff.toFixed(1) +
        ' ms, ανοιχτό ' +
        tOn.toFixed(1) +
        ' ms (διαφορά ' +
        (tOn - tOff).toFixed(1) +
        ' ms)',
    );
    expect(tOn - tOff).toBeLessThan(50);
    expect(autoOutsOn(on, D).outs.size).toBeGreaterThan(50);
  });
});
