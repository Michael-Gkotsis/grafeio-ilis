// Small text and date helpers of the personal card: capitals, days, the chosen range.
//
// Purpose: `caps`, `codeCaps` (capitals that keep a seat code as written), `dayCell`, `rangeOf`, `touches`.
// Does NOT: know the state or the sections.
// Owner layer: core/card (pure).
// Why: hard rule 2: every text of an Excel is in capitals, but a seat code such as «Θ1α» stays exact.
// Covering test: test/person-card-core.test.ts.
import { dm, dmy, dow, type ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { CardRange } from './types';

/** Capitals of the paper; null/undefined → ''. Line breaks stay. */
export const caps = (v: unknown): string => upper(v ?? '').trim();

/** `caps` for a text that may hold a seat code: «Σ1α», «Θ1β» keep their small letter. */
export const codeCaps = (v: unknown): string =>
  caps(v).replace(/(\p{L}+\d+)([ΑΒΓ])(?![\p{L}\d])/gu, (_m, code: string, ab: string) => code + ab.toLowerCase());

/** «ΔΕΥ 05/10»; with `year` also «/26» (lists that hold more than one year). */
export const dayCell = (d: ISODate, year = false): string =>
  caps(dow(d)) + ' ' + dm(d) + (year ? '/' + d.slice(2, 4) : '');

/** «05/10/2026», or '' with no day. */
export const day = (d: ISODate | undefined): string => (d ? dmy(d) : '');

/** The first and last day of a range, for the day `today`. */
export function rangeOf(r: CardRange, today: ISODate): [ISODate, ISODate] {
  if (r.k === 'span') return [r.from, r.to];
  if (r.k === 'year') return [today.slice(0, 4) + '-01-01', today.slice(0, 4) + '-12-31'];
  return ['0001-01-01', '9999-12-31'];
}

/** True when the days `from`..`to` share at least one day with the range. */
export const touches = (range: [ISODate, ISODate], from: ISODate, to: ISODate = from): boolean =>
  from <= range[1] && to >= range[0];
