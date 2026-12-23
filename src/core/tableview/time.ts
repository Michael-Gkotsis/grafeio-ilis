// The time steps of a period: days, weeks or months.
//
// Purpose: `bucketsOf(from, to, step)` = the steps of a period, cut to it; `bucketDays` = the days a step folds.
// Does NOT: count anything or know the table engine (the duty checks can use it too: it imports only the dates).
// Owner layer: core/tableview (pure).
// Why: a week is Monday to Sunday and its heading is its first day; the rows of a table and its split columns must cut
//   the period the same way.
// Covering test: test/tableview-time.test.ts.
import { addDays, dayOrd, dm, dow, MONTHS, parseD, type ISODate } from '../lib/dates';

/** The size of a step. */
export type TimeStep = 'day' | 'week' | 'month';

/** One step of a period. */
export interface Bucket {
  /** The first day of the step inside the period. */
  key: ISODate;
  from: ISODate;
  to: ISODate;
  /** «Τετ 23/12», «30/11» (the first day of a week) or «Δεκέμβριος» (with the year when the period has two). */
  label: string;
  /** The days of a step that the period cuts («21/12–23/12»; «1 μέρα» for a week cut to its first day). */
  sub?: string;
}

/** The last day of the step that holds `d`. */
function stepEnd(d: ISODate, step: TimeStep): ISODate {
  if (step === 'day') return d;
  if (step === 'week') return addDays(d, 6 - ((parseD(d).getDay() + 6) % 7));
  return addDays(nextMonth(d), -1);
}

const nextMonth = (d: ISODate): ISODate => {
  const y = +d.slice(0, 4);
  const m = +d.slice(5, 7);
  return (m === 12 ? y + 1 : y) + '-' + String((m % 12) + 1).padStart(2, '0') + '-01';
};

const fullDays = (from: ISODate, step: TimeStep): number =>
  step === 'week' ? 7 : step === 'day' ? 1 : dayOrd(nextMonth(from)) - dayOrd(from.slice(0, 8) + '01');

function labelOf(from: ISODate, step: TimeStep, years: boolean): string {
  if (step === 'day') return dow(from) + ' ' + dm(from);
  if (step === 'week') return dm(from);
  return MONTHS[+from.slice(5, 7) - 1] + (years ? ' ' + from.slice(0, 4) : '');
}

/**
 * The steps of `from`..`to` (both included, ISO days), in order. The first and last may be shorter than a full step;
 * then `sub` says their days. An empty list when `from` is after `to`.
 */
export function bucketsOf(from: ISODate, to: ISODate, step: TimeStep): Bucket[] {
  const years = from.slice(0, 4) !== to.slice(0, 4);
  const out: Bucket[] = [];
  for (let a = from; a <= to; a = addDays(out[out.length - 1].to, 1)) {
    const end = stepEnd(a, step);
    const b = end < to ? end : to;
    const cut = dayOrd(b) - dayOrd(a) + 1 < fullDays(a, step);
    out.push({
      key: a,
      from: a,
      to: b,
      label: labelOf(a, step, years),
      // a week cut to one day has that day as its heading: its days would only say the date again
      ...(cut ? { sub: a !== b ? dm(a) + '–' + dm(b) : step === 'week' ? '1 μέρα' : dm(a) } : {}),
    });
  }
  return out;
}

/**
 * The days a step folds: when the period holds today, a step with days up to today folds only those; a step all after
 * today folds all its days.
 * @param holds - the period holds today
 */
export function bucketDays(b: Pick<Bucket, 'from' | 'to'>, today: ISODate, holds: boolean): ISODate[] {
  const to = holds && b.from <= today && today < b.to ? today : b.to;
  return Array.from({ length: dayOrd(to) - dayOrd(b.from) + 1 }, (_, i) => addDays(b.from, i));
}
