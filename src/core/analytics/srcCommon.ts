// What every source builder shares: the context, the day fields and the small helpers.
//
// Purpose: `Ctx` / `makeCtx` (the state, the range and the person facts, made once per person), `Source`,
//   `Built`, `whoKey`, `eachDay`, `overlap`, `DAY_FIELDS` / `dayFacts`, `pvOf`.
// Does NOT: build the rows of a source (srcPeople.ts, srcStatus.ts, srcDuty.ts, srcRegister.ts, srcDays.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: every source joins the same person fields and the same day fields; keeping them here means a field is
//   described once and cached once per person for a whole query.
// Covering tests: test/analytics-query.test.ts.
import { addDays, dayOrd, isWeekend, type ISODate } from '../lib/dates';
import { isHol } from '../duty/holidays';
import { seatMap } from '../duty/indexes';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { NO_PERSON, PERSON_FIELDS, personFacts } from './personFields';
import type { DayRange, FactRow, FieldDef, Query, SourceId, Val } from './types';

/** The state, the range, who is who, and the person facts (made once for each person in one query). */
export interface Ctx {
  s: AppState;
  range: DayRange;
  /** Soldiers, the cadre seats and the deleted people, by number. */
  seats: Map<number, Person>;
  /** The person fields of a person (cached). */
  facts: (p: Person) => Record<string, Val>;
  /** The day fields of a day (cached: a year of exits asks the same days thousands of times). */
  day: (d: ISODate) => Record<string, Val>;
}
/** The context of a query over `s` for `range`. */
export function makeCtx(s: AppState, range: DayRange): Ctx {
  const cache = new Map<Person, Record<string, Val>>();
  const days = new Map<ISODate, Record<string, Val>>();
  return {
    s,
    range,
    seats: seatMap(s),
    facts: (p) => {
      let f = cache.get(p);
      if (!f) {
        f = personFacts(s, p);
        cache.set(p, f);
      }
      return f;
    },
    day: (d) => {
      let f = days.get(d);
      if (!f) {
        f = dayFacts(s, d);
        days.set(d, f);
      }
      return f;
    },
  };
}
/** Rows and, for a source with fields known only from the data (the ΗΚΑΙ cells), those fields. */
export interface Built {
  rows: FactRow[];
  extra?: FieldDef[];
}
/** One source: what is counted, its fields, and how its rows are made. `dynPrefix` = keys that start so are numbers made from the data. */
export interface Source {
  id: SourceId;
  label: string;
  fields: FieldDef[];
  dynPrefix?: string;
  /** A Greek sentence when the query cannot be answered by this source (too many days, no measure named), else null. */
  check?: (q: Query) => string | null;
  build: (c: Ctx, q: Query) => Built;
}
/** The person key of the drill: 'c:<id>' for a cadre member, 'p:<id>' for a soldier. */
export const whoKey = (p: Person): string => (p.cid !== undefined ? 'c:' + p.cid : 'p:' + p.id);
/** The days from `a` to `b`, both counted (= `daysBetween`, with no `Date`: it runs for every row). */
export const daysIn = (a: ISODate, b: ISODate): number => dayOrd(b) - dayOrd(a) + 1;
/** The days of the range, both included. */
export function eachDay(r: DayRange): ISODate[] {
  const n = Math.max(0, daysIn(r.from, r.to));
  return Array.from({ length: n }, (_, i) => addDays(r.from, i));
}
/** How many days of `[from, to]` fall inside the range (both ends count). */
export function overlap(from: ISODate, to: ISODate, r: DayRange): number {
  const a = from > r.from ? from : r.from;
  const b = to < r.to ? to : r.to;
  return b < a ? 0 : daysIn(a, b);
}
/** The fields of a row that is one day. */
export const DAY_FIELDS: FieldDef[] = [
  { key: 'day', label: 'Μέρα', type: 'date' },
  { key: 'holiday', label: 'ΣΚ ή αργία', type: 'bool' },
  { key: 'weekend', label: 'Σαββατοκύριακο', type: 'bool' },
];
/** The values of the day fields of day `d`. */
export const dayFacts = (s: AppState, d: ISODate): Record<string, Val> => ({
  day: d,
  holiday: isHol(s.settings, d),
  weekend: isWeekend(d),
});
/** The person fields of the row's person; none = every person field empty. */
export const PERSON_KEYS = PERSON_FIELDS.map((f) => f.key);
/**
 * The person fields of the row's person (`FactRow.pv`), shared by every row of that person: a year of duties is
 * thousands of rows of the same 150 people, and copying ~40 keys into each row was most of the time of a query
 * (measured 15/12, test/analytics-perf.test.ts). None = every person field empty.
 */
export const pvOf = (c: Ctx, p: Person | undefined | null): Record<string, Val> => (p ? c.facts(p) : NO_PERSON);
