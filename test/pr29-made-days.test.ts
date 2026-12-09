// PR 2.9 (P-259 a): the days a ΗΚΑΙ / Εξοδούχοι paper was made for, and «Χθες δεν βγήκε ΗΚΑΙ».
import { describe, expect, it } from 'vitest';
import { MADE_KEEP, missedDay, noteMade } from '../src/core/forms/madeDays';

describe('madeDays', () => {
  it('adds the day of a made ΗΚΑΙ and the three days of a ΠΣΚ exit list, and ignores the other kinds', () => {
    expect(noteMade(undefined, 'hkai', '2026-12-08')).toEqual({ hkai: ['2026-12-08'] });
    expect(noteMade({ hkai: ['2026-12-08'] }, 'outsPsk', '2026-12-11')).toEqual({
      hkai: ['2026-12-08'],
      outs: ['2026-12-11', '2026-12-12', '2026-12-13'],
    });
    expect(noteMade(undefined, 'froura', '2026-12-08')).toBeUndefined();
    expect(noteMade({ hkai: ['2026-12-08'] }, 'hkai', '2026-12-08')).toBeUndefined();
  });

  it('keeps the newest days only, oldest first', () => {
    const days = Array.from({ length: MADE_KEEP }, (_, i) => '2026-11-' + String(i + 1).padStart(2, '0'));
    const r = noteMade({ hkai: days }, 'hkai', '2026-12-01');
    expect(r?.hkai).toHaveLength(MADE_KEEP);
    expect(r?.hkai?.[MADE_KEEP - 1]).toBe('2026-12-01');
    expect(r?.hkai?.[0]).toBe('2026-11-02');
  });

  it('says a day was missed only when an earlier day was made and this one was not', () => {
    const made = { hkai: ['2026-12-05', '2026-12-07'] };
    expect(missedDay(made, 'hkai', '2026-12-06')).toBe(true);
    expect(missedDay(made, 'hkai', '2026-12-07')).toBe(false);
    expect(missedDay(made, 'outs', '2026-12-06')).toBe(false); // never made: not told off
    expect(missedDay(undefined, 'hkai', '2026-12-06')).toBe(false);
    expect(missedDay({ hkai: ['2026-12-07'] }, 'hkai', '2026-12-06')).toBe(false); // first use
  });
});

describe('newestMade', () => {
  it('prefers the made days of the source status over the ones of Boot', async () => {
    const { newestMade } = await import('../src/core/forms/madeDays');
    const boot = { hkai: ['2026-12-07'] };
    const status = { hkai: ['2026-12-07', '2026-12-08'] };
    expect(newestMade(status, boot)).toBe(status);
    expect(newestMade(undefined, boot)).toBe(boot);
    expect(newestMade(undefined, undefined)).toBeUndefined();
  });
});
