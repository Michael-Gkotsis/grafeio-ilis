// PR 2.8: the count of seats that changed after a duty paper was printed.
import { describe, expect, it } from 'vitest';
import { seatsChangedCount, seatsOfDays } from '../src/core/forms/paperSeats';
import { changedLine } from '../src/core/forms/paperState';
import type { Guards } from '../src/core/model/dutyRules';

const g: Guards = { '2026-12-10': { a: 1, b: 2 }, '2026-12-11': { a: 3 } };

describe('paperSeats', () => {
  it('copies only the days of the file', () => {
    expect(seatsOfDays(g, ['2026-12-10', '2026-12-12'])).toEqual({ '2026-12-10': { a: 1, b: 2 } });
  });
  it('counts filled, emptied and other person once each', () => {
    const printed = seatsOfDays(g, ['2026-12-10', '2026-12-11']);
    const now: Guards = { '2026-12-10': { a: 9, c: 4 }, '2026-12-11': { a: 3 } };
    expect(seatsChangedCount(printed, now)).toBe(3);
    expect(seatsChangedCount(printed, g)).toBe(0);
  });
  it('is unknown with no printed copy', () => {
    expect(seatsChangedCount(undefined, g)).toBeUndefined();
  });
  it('adds the count to the line', () => {
    const rec = { date: '2026-12-10', at: '07:35', printedAt: '07:35', printedDay: '2026-12-09' };
    const T = '2026-12-09';
    expect(changedLine('ΦΡΟΥΡΑΣ', { ...rec, seatsChanged: 2 }, T)).toBe(
      'Το χαρτί της ΦΡΟΥΡΑΣ που τύπωσες 07:35 άλλαξε (2 θέσεις)',
    );
    expect(changedLine('ΦΡΟΥΡΑΣ', { ...rec, seatsChanged: 1 }, T)).toMatch(/\(1 θέση\)$/);
    expect(changedLine('ΦΡΟΥΡΑΣ', { ...rec, seatsChanged: 0 }, T)).toMatch(/άλλαξε$/);
    expect(changedLine('ΦΡΟΥΡΑΣ', rec, T)).toMatch(/άλλαξε$/);
  });
});
