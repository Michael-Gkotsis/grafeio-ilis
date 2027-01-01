// Step 3: the pass that finds the seats of men who are out costs a few milliseconds (it runs on «Σήμερα»). Made-up data only.
import { describe, expect, it } from 'vitest';
import { leftSeats } from '../src/core/duty/leftSeats';
import { fakeState } from './fixtures';

describe('leftSeats speed', () => {
  // measured on 400 days of 40 seats: median 1 ms, slowest 3 ms; the limit leaves room for a slow CI machine
  it('400 days of 40 seats: the best of 5 runs is under 15 ms', () => {
    const b = fakeState(200);
    const day = Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['s' + i, i + 1]));
    const days = Array.from({ length: 400 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
    const s = { ...b, guards: Object.fromEntries(days.map((d) => [d, day])) };
    const times = Array.from({ length: 5 }, () => {
      const t = performance.now();
      expect(leftSeats(s, days)).toEqual([]);
      return performance.now() - t;
    });
    expect(Math.min(...times)).toBeLessThan(15);
  });
});
