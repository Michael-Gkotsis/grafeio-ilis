// The exchange of «Βαριές υπηρεσίες» makes no new break: two duties of a day never come to overlap or leave no gap.
import { describe, expect, it } from 'vitest';
import { apply } from '../src/core/commands';
import { alreadyOn } from '../src/core/duty/dutyCheck';
import { fillDay } from '../src/core/duty/autofill';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { duringSecondPass } from '../src/core/duty/twoPerDay';
import { addDays } from '../src/core/lib/dates';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const START = '2027-01-04';
const DAYS = Array.from({ length: 12 }, (_, i) => addDays(START, i));
const ctx = { today: START, newId: () => 'w1' };

function unit(men: number, w: number, weigh: boolean): AppState {
  let s = fakeState(men);
  s = { ...s, settings: { ...s.settings, mode: 'unit' } };
  const rules = {
    ...s.rules,
    twoPerDay: 'last',
    restDays: 0,
    noConsecHol: false,
    weigh: weigh || undefined,
  } as AppState['rules'];
  s = apply(s, { t: 'setRules', rules, text: 'βάρος', weights: { th: 1, mg: w } }, ctx).state;
  return DAYS.reduce((st, d) => ({ ...st, guards: fillDay(st, d).guards }), s);
}

const overlaps = (s: AppState): string[] =>
  DAYS.flatMap((d) =>
    Object.entries(s.guards[d] || {}).flatMap(([k, pid]) => {
      const why = duringSecondPass(() => alreadyOn(s, d, pid, k));
      return why ? [d + ' ' + k + ' ' + why] : [];
    }),
  );

describe('«Βαριές υπηρεσίες» in a small unit with two duties a day', () => {
  it('no seat of a man overlaps another one, and no more breaks than without weights', () => {
    for (const w of [1.5, 2, 3, 5])
      for (const men of [12, 13, 14, 15, 16, 18, 20]) {
        const on = unit(men, w, true);
        const at = men + ' men, weight ' + w;
        expect(overlaps(on), at).toEqual([]);
        expect(ruleBreaks(on, DAYS), at).toEqual([]);
        expect(ruleBreaks(unit(men, w, false), DAYS), at).toEqual([]);
      }
  });
});
