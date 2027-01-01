// The day shift of the test runs: «now» moves by whole days, a date built from arguments does not.
//
// Purpose: `installDateShift` on a private `Date`, so this file does not depend on TEST_SHIFT_DAYS.
// Covering: test/support/date-shift.ts.
import { describe, expect, it } from 'vitest';
import { installDateShift } from './support/date-shift';

// the real constructor also in a shifted run: the shifted one answers for the same prototype
const Base = new Date(0).constructor as DateConstructor;
const DAY = 86_400_000;

describe('installDateShift', () => {
  it('moves now, new Date() and Date() by whole days at the same local time', () => {
    const host = { Date: Base };
    installDateShift(10, host);
    const real = new Base();
    const shifted = new host.Date();
    const days = (shifted.getTime() - real.getTime()) / DAY;
    expect(Math.abs(days - 10)).toBeLessThan(0.05);
    expect(shifted.getHours()).toBe(real.getHours());
    expect(Math.abs(host.Date.now() - shifted.getTime())).toBeLessThan(1000);
    expect((host.Date as unknown as () => string)()).toBe(new Base(host.Date.now()).toString());
    expect(shifted).toBeInstanceOf(Base);
    expect(shifted).toBeInstanceOf(host.Date);
  });
  it('leaves a date built from arguments and the static readers alone', () => {
    const host = { Date: Base };
    installDateShift(-3, host);
    expect(new host.Date(2027, 0, 1).getTime()).toBe(new Base(2027, 0, 1).getTime());
    expect(new host.Date('2027-01-01T10:00:00Z').getTime()).toBe(Base.parse('2027-01-01T10:00:00Z'));
    expect(host.Date.UTC(2027, 0, 1)).toBe(Base.UTC(2027, 0, 1));
  });
  it('installs once, and nothing for 0 days', () => {
    const host = { Date: Base };
    installDateShift(0, host);
    expect(host.Date).toBe(Base);
    installDateShift(5, host);
    const once = host.Date;
    installDateShift(5, host);
    expect(host.Date).toBe(once);
  });
});
