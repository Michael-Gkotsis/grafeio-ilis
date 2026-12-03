// «Συμπλήρωση μήνα…» (Υπηρεσίες › Θέσεις): the days of each choice and the fill step of one day.
//
// Purpose: `monthRange` (the days of «Υπόλοιπο του μήνα» / «Όλος ο επόμενος μήνας» / «Δικό μου διάστημα»),
//   `emptySeats`, `fillStep` (one day, the same fill as the command `autofillRange`) and `monthDays` (what the
//   command `fillMonth` gets: only the seats that were empty and got a person).
// Does NOT: write anything (the command `fillMonth`, core/commands/handlers/duties.ts) or show the progress
//   (renderer/pages/guard/ui/MonthFillDialog.tsx runs the steps one day at a time).
// Owner layer: core/cadre (pure: no fs, no Electron, no React); it fills the cadre seats too (`fillSeats`), so it is
//   not in core/duty.
// Why: main #427 (Michael 1/12): the screen fills the days one by one with a pause between them (the screen stays
//   alive, the bar and «Σταμάτα» work), then sends ONE command, so the whole month is one undo, also after «Σταμάτα».
// Covering test: test/month-fill.test.ts.
import { addDays, daysBetween, type ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { fillDay } from '../duty/autofill';
import { postsOn } from '../duty/posts';
import { fillSeats } from './dutyFill';

/** The longest «Δικό μου διάστημα», in days. */
export const MONTH_MAX = 62;
/** The choice: rest of this month, all of the next month, or own range. */
export type MonthKind = 'rest' | 'next' | 'own';
/** One day of the command `fillMonth`: seat key → id of the person put there. */
export interface MonthDay {
  date: ISODate;
  seats: Record<string, number>;
}
/** The days of a choice; `days` counts every day of the range, `dates` only the days with empty seats. */
export interface MonthRange {
  from: ISODate;
  to: ISODate;
  dates: ISODate[];
  days: number;
  error?: string;
}

/** How many seats of day `d` are empty. */
export const emptySeats = (s: AppState, d: ISODate): number => {
  const g = s.guards[d] || {};
  return postsOn(s.settings, d).filter((x) => !g[x.k]).length;
};

const monthEnd = (d: ISODate): ISODate => {
  const y = +d.slice(0, 4);
  const m = +d.slice(5, 7);
  return addDays(m === 12 ? y + 1 + '-01-01' : y + '-' + String(m + 1).padStart(2, '0') + '-01', -1);
};

// «Δικό μου διάστημα»: the range the user picked, or why it cannot run.
function ownRange(today: ISODate, own?: { from?: ISODate; to?: ISODate }): MonthRange | { from: ISODate; to: ISODate } {
  const from = own?.from || '';
  const to = own?.to || '';
  if (!from || !to) return { from, to, dates: [], days: 0, error: 'Διάλεξε από ποια μέρα ως ποια.' };
  if (to < from) return { from, to, dates: [], days: 0, error: 'Η τελευταία μέρα είναι πριν από την πρώτη.' };
  if (daysBetween(from, to) > MONTH_MAX)
    return { from, to, dates: [], days: 0, error: 'Το διάστημα είναι ως ' + MONTH_MAX + ' μέρες.' };
  return { from: from < today ? today : from, to }; // past days are never touched
}

/**
 * The days the fill works on: never past days; days without an empty seat are left out of `dates`.
 * @param own the range, only for `own`
 * @returns `error` says why it cannot run (own range only)
 */
export function monthRange(
  s: AppState,
  kind: MonthKind,
  today: ISODate,
  own?: { from?: ISODate; to?: ISODate },
): MonthRange {
  let r: { from: ISODate; to: ISODate };
  if (kind === 'rest') r = { from: emptySeats(s, today) > 0 ? today : addDays(today, 1), to: monthEnd(today) };
  else if (kind === 'next') {
    const from = addDays(monthEnd(today), 1);
    r = { from, to: monthEnd(from) };
  } else {
    const o = ownRange(today, own);
    if ('error' in o) return o as MonthRange;
    r = o;
  }
  const dates: ISODate[] = [];
  let n = 0;
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) {
    n++;
    if (emptySeats(s, d) > 0) dates.push(d);
  }
  return { from: r.from, to: r.to, dates, days: n };
}

/**
 * One step: day `d` is filled exactly as in `autofillRange` (the next day sees the new state; the look-ahead in the
 * month is core/duty/monthPlan.ts, main #508/#522).
 */
export function fillStep(
  s: AppState,
  d: ISODate,
  rooms?: readonly number[] | null,
): { state: AppState; n: number; empty: number; warn: string[] } {
  const r = fillDay(s, d, rooms, fillSeats);
  return {
    state: { ...s, guards: r.guards, ...(r.cadreList ? { cadreList: r.cadreList } : {}) },
    n: r.n,
    empty: r.empty.length,
    warn: r.warn,
  };
}

/** What the command gets: only the seats that were empty in `before` and got a person in `after`. */
export function monthDays(
  before: AppState,
  after: AppState,
  dates: ISODate[],
): { days: MonthDay[]; cadreList?: Cadre[] } {
  const days = dates.flatMap((date) => {
    const b = before.guards[date] || {};
    const a = after.guards[date] || {};
    const seats: Record<string, number> = {};
    for (const k in a) if (!b[k]) seats[k] = a[k];
    return Object.keys(seats).length ? [{ date, seats }] : [];
  });
  return { days, ...(after.cadreList !== before.cadreList ? { cadreList: after.cadreList } : {}) };
}
