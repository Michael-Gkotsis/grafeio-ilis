// The period of the duty totals: the ready choices and the reading of «Από» / «Έως».
//
// Purpose: `tallySpan` («Όλες»), `tallyChips` (the choices with the words of «Αναλύσεις»), `tallyPeriod` (the period of
//   two stored texts), `DAY_MAX` / `lastMonths` for «Ανά μέρα».
// Does NOT: count anything.
// Owner layer: core/cadre (pure). Why: the screen and the check of the arguments in main use the same rules.
// Covering test: test/duty-totals.test.ts.
import { addDays, dayOrd, weekday, type ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { resolvePeriod } from '../tableview/period';
import type { PeriodSpec } from '../tableview/types';
import type { Split, TallyPerson } from './dutyTally';

/** The longest period (about 10 years); a longer one is cut. */
export const TALLY_MAX_DAYS = 3660;
/** The longest period that the screen shows day by day (3 months). */
export const DAY_MAX = 93;

/** A period, both days included. */
export interface Span {
  from: ISODate;
  to: ISODate;
}

/** One ready choice. */
export interface Chip extends Span {
  label: string;
}

/** A real date «YYYY-MM-DD» between 2000 and 2100. */
export const isDay = (d: unknown): d is ISODate =>
  typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) && addDays(d, 0) === d;

/** How many days the period has. */
export const spanDays = (p: Span): number => dayOrd(p.to) - dayOrd(p.from) + 1;

/** Puts the days in order (an «Έως» before «Από» becomes «Από») and cuts a period that is too long. */
function ordered(from: ISODate, to: ISODate): Span {
  const end = to < from ? from : to;
  const max = addDays(from, TALLY_MAX_DAYS - 1);
  // ISO days compare as text
  return { from, to: [end, max].sort()[0] };
}

const lastDayOf = (ym: string): ISODate => addDays(addDays(ym + '-28', 4).slice(0, 7) + '-01', -1);

/** «Όλες»: from the first duty to the last one (also the programme ahead), with today; a month by hand whole. */
export function tallySpan(people: TallyPerson[], today: ISODate): Span {
  let from = today;
  let to = today;
  const take = (a: ISODate, b: ISODate) => {
    if (a < from) from = a;
    if (b > to) to = b;
  };
  for (const p of people) {
    for (const x of p.days) take(x.d, x.d);
    for (const h of p.hand) take(h.ym + '-01', lastDayOf(h.ym));
  }
  return ordered(from, to);
}

/** The stored «Από» / «Έως»; anything that is not two dates is `all`. */
export function tallyPeriod(from: unknown, to: unknown, all: Span): Span {
  return isDay(from) && isDay(to) ? ordered(from, to) : all;
}

/** The ready choices: «Όλες», week, month, previous month, 3 months, the ΕΣΣΟ series (when known) and the year. */
export function tallyChips(s: Pick<AppState, 'settings'>, today: ISODate, all: Span): Chip[] {
  const chip = (label: string, spec: PeriodSpec): Chip[] => {
    const p = resolvePeriod(s, spec, { today, now: 0 });
    return p.ok ? [{ label, from: p.from, to: p.to }] : [];
  };
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  const year = today.slice(0, 4);
  return [
    { label: 'Όλες', ...all },
    ...chip('Αυτή η εβδομάδα', { k: 'range', from: monday, to: addDays(monday, 6) }),
    ...chip('Αυτός ο μήνας', { k: 'month' }),
    ...chip('Προηγούμενος μήνας', { k: 'month', ym: addDays(today.slice(0, 7) + '-01', -1).slice(0, 7) }),
    ...chip('3 μήνες', { k: 'months3' }),
    ...chip('Όλη η σειρά ΕΣΣΟ', { k: 'esso' }),
    ...chip('Αυτός ο χρόνος', { k: 'range', from: year + '-01-01', to: year + '-12-31' }),
  ];
}

/** The last 3 months of a period (the month of «Έως» and the two before), not before its «Από». */
export function lastMonths(p: Span): Span {
  const y = +p.to.slice(0, 4);
  const m = +p.to.slice(5, 7) - 3;
  const first = (m < 0 ? y - 1 : y) + '-' + String(((m + 12) % 12) + 1).padStart(2, '0') + '-01';
  return { from: [first, p.from].sort()[1], to: p.to };
}

const SPLITS: Split[] = ['s', 'd', 'w', 'm'];

/** The arguments of the export, or the reason they are not good. An unknown split is the totals per service. */
export function dutyTotalsArgs(
  who: unknown,
  from: unknown,
  to: unknown,
  split: unknown,
): { error: string } | { who: 'cadre' | 'soldiers'; from: ISODate; to: ISODate; split: Split } {
  if (who !== 'cadre' && who !== 'soldiers') return { error: 'Δεν είναι γνωστό για ποιους είναι το αρχείο.' };
  if (!isDay(from) || !isDay(to)) return { error: 'Γράψε σωστές ημερομηνίες.' };
  if (to < from) return { error: 'Το «Έως» είναι πριν από το «Από».' };
  if (spanDays({ from, to }) > TALLY_MAX_DAYS) return { error: 'Το διάστημα είναι πιο μεγάλο από 10 χρόνια.' };
  return { who, from, to, split: SPLITS.find((x) => x === split) ?? 's' };
}
