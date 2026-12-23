// The saved shapes of «Ευεργετικά Μέτρα» (PA.4): the own measures of the unit and the measures a cadre member has.
//
// Purpose: `Measure` (what it is called, what it stops, how long it lasts, days of warning) in `Settings.measures`, and
//   `MemberMeasure` (who has it, from when, until when, why) in `CadreDutyPerson.measures`.
// Does NOT: read or clean anything (core/cadre/measureRead.ts) or decide who may do a duty (core/cadre/measures.ts).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: Michael 15/12 chose «version B»: an own, extendable list. Every field is optional and additive: an older version
//   ignores them. The four built-in measures (none, only, no24, noDow) are NOT here: they stay in `CadreDutyPerson`.
// Covering test: test/pa4-measures-core.test.ts.
import type { ISODate } from '../lib/dates';

/**
 * What a measure stops. A member who has the measure is not put on a service when ANY of the parts matches.
 * - `all`: every service. - `except`: every service that is not in this list (service ids).
 * - `h24`: the 24-hour services. - `endsAfter`: «HH:MM», services that end after this time (an overnight service ends on
 *   the next day, so it ends after any time of the day it starts).
 * - `dows`: weekdays (0 = Sunday). - `holidays`: official and own holidays.
 * - `night`: services that touch 22:00–06:00. - `nightMax`: at most N night duties in the calendar month.
 * - `pairNight`: never a night duty on a day when the partner (`MemberMeasure.with`) has one.
 */
export interface MeasureStops {
  all?: true;
  except?: string[];
  h24?: true;
  endsAfter?: string;
  dows?: number[];
  holidays?: true;
  night?: true;
  nightMax?: number;
  pairNight?: true;
}

/**
 * How long a measure lasts: `none` = no end · `until` = the day written for each member · `months` = N months from the
 * start (the end is the day before the same day N months later).
 */
export type MeasureLength = { t: 'none' } | { t: 'until' } | { t: 'months'; n: number };

/** An own measure. `id` is 'm1', 'm2'…; `warn` = days before the end «Λήξεις» warns (missing = 14); `hidden` = off the list. */
export interface Measure {
  id: string;
  name: string;
  stops: MeasureStops;
  length: MeasureLength;
  warn?: number;
  /** The member's reason is asked when the measure is given. */
  ask?: true;
  hidden?: true;
}

/**
 * A member's measure: `mid` = the id of the measure, `to` (when written) wins over the end the length gives, `with` = the id
 * of the partner (a measure with `pairNight`; the rule holds for both).
 */
export interface MemberMeasure {
  mid: string;
  from: ISODate;
  to?: ISODate;
  why?: string;
  with?: string;
}
