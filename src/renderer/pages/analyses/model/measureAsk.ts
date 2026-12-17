// The questions a card and the page of a measure ask, and how a loaded table is found again.
//
// Purpose: pure functions: `cardJobs` (the 1 to 3 questions of a card), `pageJobs` (the questions of the page), `jobKey`
//   (the key of an answer in the kept map: scope + measure + days + role), `monthsIn` (how many months a range touches),
//   `splitFieldOf` (the field the bars are split by: the office in «Όλη η Μονάδα», else the first split of the measure).
// Does NOT: send a question (useMeasureData.ts) or read the answers (measureView.ts).
// Owner layer: renderer/pages/analyses. Why: one place says which questions a measure needs, so the cards and the page
//   never ask the same thing twice (the kept answers have the same keys) and a test can count them.
// Covering test: test/analyses-home.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { measureQuery, sameDaysBefore } from '../../../../core/analytics/measureUse';
import { SOURCES, fieldIn } from '../../../../core/analytics/sources';
import type { DayRange, Dim, Query, Table } from '../../../../core/analytics/types';
import { factsOf, totalOf, type Facts } from './measureView';

/** What a question is for: the role is part of the key of its answer. */
export type Role = 'main' | 'part' | 'cmp' | 'cmpPart' | 'months' | 'split' | 'splitPart' | 'why' | 'whyCmp' | 'who';
/** A question with the key of its answer. */
export interface Job {
  key: string;
  query: Query;
}

/** The key of an answer: the measure, the days and the role (the scope is added by the store). */
export const jobKey = (def: MeasureDef, range: DayRange, role: Role): string =>
  def.id + '|' + range.from + '|' + range.to + '|' + role;
/** How many calendar months a range touches. */
export const monthsIn = (r: DayRange): number =>
  (+r.to.slice(0, 4) - +r.from.slice(0, 4)) * 12 + +r.to.slice(5, 7) - +r.from.slice(5, 7) + 1;
/** The field the bars are split by: the office in «Όλη η Μονάδα» (when the source has it), else the first split. */
export function splitFieldOf(def: MeasureDef, all: boolean): string | undefined {
  if (all && fieldIn(SOURCES[def.base.source], 'office')) return 'office';
  return def.splits?.[0];
}
const dim = (field: string): Dim => ({ field });

/** The questions of a card: the number (and its «%» part), the same days before (a period), and the small chart. */
export function cardJobs(def: MeasureDef, range: DayRange, all: boolean): Job[] {
  const q = measureQuery(def, range);
  const jobs: Job[] = [{ key: jobKey(def, range, 'main'), query: q.main }];
  if (q.part) jobs.push({ key: jobKey(def, range, 'part'), query: q.part });
  if (def.per === 'day') return jobs;
  const before = sameDaysBefore(range);
  jobs.push({ key: jobKey(def, range, 'cmp'), query: measureQuery(def, before).main });
  if (monthsIn(range) >= 2)
    jobs.push({
      key: jobKey(def, range, 'months'),
      query: { ...def.base, range, by: [{ field: 'day', by: 'month' }] },
    });
  else {
    const f = splitFieldOf(def, all);
    if (f) jobs.push({ key: jobKey(def, range, 'split'), query: measureQuery(def, range, dim(f)).main });
  }
  return jobs;
}

/**
 * The questions of the page: the card's, the compare days (`compare`), the bars by the split at the LAST day (per 'day')
 * or over the days (per 'period'), and the table of «Γιατί / Πού άλλαξε» (a «%» measure has none: a change of a share
 * cannot be added up by reason).
 */
export function pageJobs(def: MeasureDef, range: DayRange, all: boolean, compare: boolean): Job[] {
  const jobs = cardJobs(def, range, all).filter((j) => !j.key.endsWith('|months') && !j.key.endsWith('|split'));
  const before = sameDaysBefore(range);
  if (def.per === 'day' && compare) {
    const b = measureQuery(def, before);
    jobs.push({ key: jobKey(def, range, 'cmp'), query: b.main });
    if (b.part) jobs.push({ key: jobKey(def, range, 'cmpPart'), query: b.part });
  }
  const f = splitFieldOf(def, all);
  if (f) {
    const last: DayRange = def.per === 'day' ? { from: range.to, to: range.to } : range;
    const s = measureQuery(def, last, dim(f));
    jobs.push({ key: jobKey(def, range, 'split'), query: s.main });
    if (s.part) jobs.push({ key: jobKey(def, range, 'splitPart'), query: s.part });
  }
  if (def.per === 'period' && monthsIn(range) >= 2)
    jobs.push({
      key: jobKey(def, range, 'months'),
      query: { ...def.base, range, by: [{ field: 'day', by: 'month' }] },
    });
  const why = def.partOf ? undefined : (def.why ?? def.splits?.[0]);
  if (why) {
    jobs.push({ key: jobKey(def, range, 'why'), query: measureQuery(def, range, dim(why)).main });
    if (def.per === 'period')
      jobs.push({ key: jobKey(def, range, 'whyCmp'), query: measureQuery(def, before, dim(why)).main });
  }
  // the value of each person («Ποιοι είναι»): only a sum has one (days, kilometres), of the last day for a per-day measure
  if (def.base.measure.kind === 'sum' && !def.partOf) {
    const last: DayRange = def.per === 'day' ? { from: range.to, to: range.to } : range;
    jobs.push({ key: jobKey(def, range, 'who'), query: measureQuery(def, last, dim('$who')).main });
  }
  return [...new Map(jobs.map((j) => [j.key, j])).values()];
}
/** True when the page explains a change by a REASON (`why`), false when by a place (the first split). */
export const hasReason = (def: MeasureDef): boolean => !!def.why;

/** The loaded tables of a measure, by role (undefined = not answered yet, null = failed). */
export type Answers = Partial<Record<Role, Table | null>>;
/** Finds the answers of `def` for `range` with `get` (the kept map). */
export function answersOf(def: MeasureDef, range: DayRange, get: (key: string) => Table | null | undefined): Answers {
  const roles: Role[] = ['main', 'part', 'cmp', 'cmpPart', 'months', 'split', 'splitPart', 'why', 'whyCmp', 'who'];
  return Object.fromEntries(roles.map((r) => [r, get(jobKey(def, range, r))]));
}
/** «01/11–15/11»: the days before, as the words after «από». */
export const rangeShort = (r: DayRange): string =>
  r.from.slice(8, 10) + '/' + r.from.slice(5, 7) + '–' + r.to.slice(8, 10) + '/' + r.to.slice(5, 7);
/** The facts of a measure for `range` from its answers; `ready` = the main question is answered. */
export function factsFrom(def: MeasureDef, range: DayRange, a: Answers): Facts & { ready: boolean } {
  const cmp = a.cmp ? totalOf(a.cmp, def.partOf ? a.cmpPart : null) : null;
  const f = factsOf(def, a.main ?? null, def.partOf ? (a.part ?? null) : null, cmp, rangeShort(sameDaysBefore(range)));
  return { ...f, ready: a.main !== undefined && (!def.partOf || a.part !== undefined) };
}
