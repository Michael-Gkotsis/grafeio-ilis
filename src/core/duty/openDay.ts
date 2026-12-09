// The day a daily screen opens on: today before the change hour, tomorrow from it.
// Purpose: `openDayOf` gives the day Υπηρεσίες › Θέσεις, Εξοδούχοι and Ημερήσια Διαταγή open on, and whether it is tomorrow
//   because of the hour (so the screen can say it: «Δείχνει αύριο (μετά τις 14:00)»).
// Does NOT: read the clock (the caller passes the minutes), keep a chosen day (the route does) or change any output.
// Owner layer: core/duty (pure). Why: P-127 / P-113: the screens opened on tomorrow all day and gave the paper of the wrong day.
// Covering test: test/pr210-open-day.test.ts.
import { addDays, type ISODate } from '../lib/dates';

/** Minutes since midnight of «HH:MM» (an unreadable text gives 0). */
const toMin = (hm: string): number => {
  const m = /^(\d{1,2}):(\d\d)$/.exec(hm);
  return m ? +m[1] * 60 + +m[2] : 0;
};

/** The day a daily screen opens on and why. */
export interface OpenDay {
  /** ISODate: `today` before the change hour, the next day from it. */
  day: ISODate;
  /** True when `day` is tomorrow because the change hour has passed. */
  late: boolean;
  /** The change hour as «HH:MM» (the duty-cycle start of the settings). */
  start: string;
}

/**
 * @param today - ISODate, local time
 * @param nowMin - minutes since midnight, local time
 * @param dutyStart - «HH:MM», the start of the duty cycle (`dutyStartOf(settings)`)
 * @decision Michael 9/12: after the change hour the daily screens open on tomorrow and say so.
 */
export function openDayOf(today: ISODate, nowMin: number, dutyStart: string): OpenDay {
  const late = nowMin >= toMin(dutyStart);
  return { day: late ? addDays(today, 1) : today, late, start: dutyStart };
}
