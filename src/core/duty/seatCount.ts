// The count of duties of the month of a day: ONE number for the seat line and the picker (PR 2.19, P-201 b, P-265 c).
//
// Purpose: `monthCountOf` (duties of the person in the month of `date`, the day itself counts when he has it) and
//   `monthCountText` («3 υπηρεσίες τον μήνα»).
// Does NOT: judge the limit of duties (`limitWhy`) or the total of all months (the fairness numbers of `whyText`).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: the seat said «3 υπηρεσίες» (all months), the picker «0 υπηρεσίες τον μήνα» on the 1st day of the month: two
//   functions, two numbers. Now both screens call this one.
// Covering test: test/pr219-seat-count.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import type { dutyIndexOf } from './dutyIndex';
import { monthDuties } from './dutyIndex';

/** Duties of `pid` in the month of `date`, with the day itself (hand counts and «Μετρά για 1» as in the limit). */
export function monthCountOf(s: AppState, date: ISODate, pid: number, idx?: ReturnType<typeof dutyIndexOf>): number {
  return monthDuties(s, date, pid, idx, true);
}

/** «1 υπηρεσία τον μήνα» / «3 υπηρεσίες τον μήνα». */
export const monthCountText = (n: number): string => n + (n === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' τον μήνα';
