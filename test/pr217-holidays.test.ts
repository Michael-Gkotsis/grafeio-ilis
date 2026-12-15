// PR 2.17 (P-029): an own holiday in the past gives a warning; «Κάθε χρόνο» repeats it in every place holidays count.
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../src/shared/domain';
import { holName, isHol, dutyStats } from '../src/shared/rules';
import {
  addChange,
  allHolidays,
  dropChange,
  generatedHolidays,
  nextYearly,
  pastWarning,
} from '../src/renderer/pages/guard/model/setup/holidaysView';
import { fakeState } from './fixtures';

const st = (x: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...x });

describe('P-029: own holidays', () => {
  it('warns for a past day unless it repeats', () => {
    expect(pastWarning('2026-01-20', '2026-12-10', false)).toMatch(/έχει περάσει/);
    expect(pastWarning('2026-01-20', '2026-12-10', true)).toBe('');
    expect(pastWarning('2026-12-20', '2026-12-10', false)).toBe('');
    expect(pastWarning('', '2026-12-10', false)).toBe('');
  });
  it('«Κάθε χρόνο» counts from its own year on, through the one function (holName / isHol)', () => {
    const c = addChange(st(), '2026-01-20', 'Εορτή μονάδας', true);
    const s = st(c.patch);
    expect(s.holidaysYearly).toEqual(['01-20']);
    expect(holName(s, '2026-01-20')).toBe('Εορτή μονάδας');
    expect(holName(s, '2027-01-20')).toBe('Εορτή μονάδας');
    expect(isHol(s, '2029-01-20')).toBe(true);
    expect(isHol(s, '2025-01-20')).toBe(false); // before its first year
    expect(isHol(st(addChange(st(), '2026-01-20', 'Χ').patch), '2027-01-20')).toBe(false); // one-day holiday
  });
  it('29/02 repeats only in a leap year', () => {
    const s = st(addChange(st(), '2024-02-29', 'Χ', true).patch);
    expect(isHol(s, '2028-02-29')).toBe(true);
    expect(holName(s, '2027-02-29')).toBe('');
  });
  it('weekend fairness counts it (dutyStats follows the yearly list)', () => {
    const base = fakeState(10);
    const s = { ...base, guards: { '2027-01-20': { th1: 3 } } };
    expect(dutyStats(s).get(3)!.hol).toBe(0);
    const s2 = { ...s, settings: { ...s.settings, ...addChange(s.settings, '2026-01-20', 'Χ', true).patch } };
    expect(dutyStats(s2).get(3)!.hol).toBe(1);
  });
  it('the card lists it at its next day and «Σβήσε» removes the saved date and the repeat', () => {
    const s = st(addChange(st(), '2026-01-20', 'Εορτή', true).patch);
    const rows = allHolidays(s, generatedHolidays('2026-12-10'), '2026-12-10');
    const row = rows.find((x) => !x.gen && x.v === 'Εορτή')!;
    expect(row.k).toBe('2027-01-20');
    expect(row.src).toBe('2026-01-20');
    const d = dropChange(s, row);
    expect(d.patch.holidays).toEqual({});
    expect(d.patch.holidaysYearly).toEqual([]);
    expect(nextYearly('2026-12-25', '2026-12-10')).toBe('2026-12-25');
  });
});
