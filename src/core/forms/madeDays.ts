// The days a ΗΚΑΙ or Εξοδούχοι paper was made for, and the question «Χθες δεν βγήκε ΗΚΑΙ;».
//
// Purpose: `noteMade` adds the days of a just-made paper to the short list kept in `meta.json` (`madeDays`);
//   `missedDay` says whether a paper of a kind was not made for a day although the unit made it before.
// Does NOT: read or write the file, or know React (main calls `noteMade`, «Σήμερα» calls `missedDay`).
// Owner layer: core (pure). Why: made forms are forgotten the day after their last day (forms.json), so «Σήμερα» had no
//   way to know that yesterday's ΗΚΑΙ was never made (P-259 a). Additive: an older version ignores the key.
// Covering test: test/pr29-made-days.test.ts.
import { addDays, pskDays, type ISODate } from '../lib/dates';
import type { ExportKind } from '../model/exportKind';

/** The days remembered per kind (ISODate, oldest first). */
export interface MadeDays {
  hkai?: string[];
  outs?: string[];
}

/** How many days are kept per kind (a week and a weekend is enough for «Χθες»). */
export const MADE_KEEP = 14;

/** The days one made file covers, and the key it belongs to; none for the kinds that are not tracked. */
function coverOf(kind: ExportKind | undefined, date: ISODate): { key: keyof MadeDays; days: ISODate[] } | undefined {
  if (kind === 'hkai') return { key: 'hkai', days: [date] };
  if (kind === 'outs') return { key: 'outs', days: [date] };
  if (kind === 'outsPsk') return { key: 'outs', days: pskDays(date) };
  return undefined;
}

/**
 * The list after a paper was made.
 * @param prev - what meta.json holds now (missing = nothing yet)
 * @param kind - the kind of the made file
 * @param date - ISODate the file starts on
 * @returns the new value, or `undefined` when nothing changes (not a tracked kind, or the days are already there)
 */
export function noteMade(
  prev: MadeDays | undefined,
  kind: ExportKind | undefined,
  date: ISODate,
): MadeDays | undefined {
  const c = coverOf(kind, date);
  if (!c) return undefined;
  const have = prev?.[c.key] ?? [];
  const days = [...new Set([...have, ...c.days])].sort();
  if (days.length === have.length) return undefined;
  return { ...prev, [c.key]: days.slice(-MADE_KEEP) };
}

/**
 * True when the unit made this paper on an earlier day but not for `day`: the paper of that day is missing.
 * A unit that never made one (or has just started) is never told off.
 * @param made - `meta.json` madeDays (as the screen got it)
 * @param kind - `hkai` or `outs`
 * @param day - ISODate to check, usually yesterday
 */
export function missedDay(made: MadeDays | undefined, kind: keyof MadeDays, day: ISODate): boolean {
  const l = made?.[kind] ?? [];
  if (l.includes(day)) return false;
  // used before `day`, and not only in the last day or two of a restored list
  return l.some((d) => d < day && d >= addDays(day, -MADE_KEEP));
}

/**
 * The `madeDays` «Σήμερα» should trust: the one that came with the newest source status (main pushes it after every
 * export), else the one `Boot` gave at the start. Both come from `meta.json`, so the status one is never older.
 * @param fromStatus - `madeDays` of the last source status, missing before the first answer
 * @param fromBoot - `madeDays` of `Boot`
 * @see test/pr29-made-days.test.ts
 */
export function newestMade(fromStatus: MadeDays | undefined, fromBoot: MadeDays | undefined): MadeDays | undefined {
  return fromStatus ?? fromBoot;
}
