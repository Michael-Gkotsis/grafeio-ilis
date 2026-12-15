// PE.1 «Λήξεις»: the days of warning (defaults, reader that never throws, one number per item, the switch of a kind).
import { describe, expect, it } from 'vitest';
import { DEFAULT_END_DAYS, readEndDays, todayDaysOf, warnDaysFor, SKIP_ON_DAYS } from '../src/core/ends/endDays';
import { endStep } from '../src/core/ends/step';

describe('readEndDays', () => {
  it('never throws and drops junk', () => {
    for (const bad of [
      null,
      undefined,
      5,
      'x',
      [],
      { kinds: 7 },
      { kinds: { leave: 'a', zzz: 3 } },
      { items: { leave: [] } },
    ])
      expect(readEndDays(bad)).toEqual({});
  });
  it('keeps numbers 0..365 rounded, false, and the days of «Σήμερα»', () => {
    expect(
      readEndDays({
        kinds: { leave: 4.4, med: false, pun: 9999, move: -3 },
        items: { move: { A: 5, B: 'x', C: false } },
        today: 99,
      }),
    ).toEqual({ kinds: { leave: 4, med: false, pun: 365, move: 0 }, items: { move: { A: 5, C: false } }, today: 7 });
  });
});

describe('warnDaysFor', () => {
  it('gives the defaults of B21', () => {
    expect(warnDaysFor({}, 'leave', 'Κανονική άδεια')).toBe(3);
    expect(warnDaysFor({}, 'leave', 'Τιμητική άδεια')).toBe(1);
    expect(warnDaysFor({}, 'med', 'ΕΥ')).toBe(3);
    expect(warnDaysFor({}, 'pun', 'ΚΡΑΤΗΣΗ')).toBe(2);
    expect(warnDaysFor({}, 'move', 'Απόσπαση')).toBe(14);
    expect(warnDaysFor({}, 'move', 'ΣΧΟΛΕΙΟ')).toBe(7);
    expect(warnDaysFor({}, 'move', 'Εκτός δύναμης')).toBe(7);
    expect(warnDaysFor({}, 'cadre', 'Κανονική άδεια')).toBe(7);
    expect(warnDaysFor({}, 'esso', '2025 Γ΄')).toBe(14);
    expect(warnDaysFor({}, 'skip')).toBeNull();
    expect(DEFAULT_END_DAYS.kinds.measure).toBe(7);
    expect(todayDaysOf({})).toBe(2);
  });
  it('an item number wins over the kind, and a kind that is off wins over everything', () => {
    expect(warnDaysFor({ kinds: { move: 10 }, items: { move: { ΣΧΟΛΕΙΟ: 3 } } }, 'move', 'ΣΧΟΛΕΙΟ')).toBe(3);
    expect(warnDaysFor({ kinds: { move: 10 } }, 'move', 'ΣΧΟΛΕΙΟ')).toBe(10);
    expect(warnDaysFor({ kinds: { move: false }, items: { move: { ΣΧΟΛΕΙΟ: 3 } } }, 'move', 'ΣΧΟΛΕΙΟ')).toBeNull();
    expect(warnDaysFor({ items: { leave: { 'ΑΝΑΡΡΩΤΙΚΗ ΑΔΕΙΑ': false } } }, 'leave', 'Αναρρωτική άδεια')).toBeNull();
    expect(warnDaysFor({ kinds: { skip: SKIP_ON_DAYS } }, 'skip')).toBe(2);
  });
});

describe('endStep', () => {
  it('is 1 on the first day of the warning, 5 on the last day, and 0 before the warning', () => {
    expect(endStep(15, 14)).toBe(0);
    expect(endStep(14, 14)).toBe(1);
    expect(endStep(7, 14)).toBe(3);
    expect(endStep(0, 14)).toBe(5);
    expect(endStep(-2, 3)).toBe(5);
    expect(endStep(3, 3)).toBe(1);
    expect(endStep(1, 1)).toBe(1);
    expect(endStep(0, 0)).toBe(5);
  });
  it('grows by day', () => {
    const steps = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((d) => endStep(d, 14));
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    expect(new Set(steps).size).toBe(5);
  });
});
