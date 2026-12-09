// PR 2.10: the day a daily screen opens on (P-127, P-113).
import { describe, expect, it } from 'vitest';
import { openDayOf } from '../src/core/duty/openDay';

describe('openDayOf', () => {
  it('opens on today before the change hour', () => {
    expect(openDayOf('2026-12-22', 8 * 60 + 30, '14:00')).toEqual({ day: '2026-12-22', late: false, start: '14:00' });
  });
  it('opens on tomorrow from the change hour and says why', () => {
    expect(openDayOf('2026-12-22', 14 * 60, '14:00')).toEqual({ day: '2026-12-23', late: true, start: '14:00' });
    expect(openDayOf('2026-12-31', 13 * 60 + 30, '13:00').day).toBe('2027-01-01');
  });
});
