// The holidays inside the days of a month fill (P-104 b): one sentence for the result window.
// Purpose: `fillHolidays` lists the days that are an official or own holiday (not a plain Saturday or Sunday).
// Does NOT: fill anything or change a rule; the holiday rules are in core/duty/holidays.ts.
// Owner layer: renderer/pages/guard (pure). Why: the fill result said nothing about 25/12 and 26/12 inside the days.
// Covering test: test/pr217-month-fill.test.ts.
import { dm, type ISODate } from '../../../../shared/dates';
import type { Settings } from '../../../../shared/domain';
import { holOf } from '../../../../core/duty/holidays';

/**
 * «Αργίες μέσα στις μέρες: 25/12 Χριστούγεννα, 26/12 Σύναξη της Θεοτόκου».
 * @param dates the days the fill worked on
 * @returns `''` when no day is a holiday
 */
export function fillHolidays(settings: Settings, dates: ISODate[]): string {
  const list = dates.flatMap((d) => {
    const name = holOf(settings, d);
    return name ? [dm(d) + ' ' + name] : [];
  });
  return list.length ? 'Αργίες μέσα στις μέρες: ' + list.join(', ') + '.' : '';
}
