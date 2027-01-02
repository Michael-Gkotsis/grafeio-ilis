// Last year's leave days are used first: which year pays for the leave days of January.
//
// Purpose: `yearCarry` = for one member, one quota and one year: the days last year left, how many of them this year's
//   leaves used up to the last day they hold, and how many of this year's own days next January used. `carryLimit` = that
//   last day; `carrySource` = the numbers of a member; `prevDays` = what a tile says about last year.
// Does NOT: count the days of one leave (leaveDays.ts), read the quotas (balance.ts) or warn (leaveNotes.ts). Nothing is
//   stored: every balance is counted again from the leaves, so a leave written before this rule is right too.
// Owner layer: core/cadre (pure: no fs, no Electron, no React). Why: apart from balance.ts (file size limit).
// @decision Michael 25/12: last year's days go first, then the new year's; the last day is a setting
//   («Κανόνες αδειών στελεχών»). ΚΥΑ Φ.400/34/292616 (ΦΕΚ Β΄ 2808/2016), άρθρο 2 παρ. 3: up to the end of January.
// Covering test: test/cadre-leave-carry.test.ts.
import type { ISODate } from '../lib/dates';
import type { CadreAbs, CadreGrant, CadreLeaveCfg, LeaveQuota } from '../model/cadreRecord';
import type { Settings } from '../model/settings';
import { daysCharged, daysInYear } from './leaveDays';
import { cadreRuleOf } from './leaveRules';

/** The first year that takes days of the year before by itself: the app has no leaves from before 2026. */
export const CARRY_FIRST_YEAR = 2027;

/** What `yearCarry` asks about a year of one member and one quota. All numbers are charged days. */
export interface CarrySource {
  /** The days of the year itself: the yearly ones and the extra ones (a year before `CARRY_FIRST_YEAR`: all it has). */
  own: (year: number) => number;
  /** The days his leaves use inside the calendar year. */
  total: (year: number) => number;
  /** The part of `total` up to the last day on which last year's days hold. */
  early: (year: number) => number;
  /** «Υπόλοιπο από πέρσι» written by hand for the year, or null. */
  typed: (year: number) => number | null;
  /**
   * The app has a leave of his, or days of a quota written by hand, in the year or before it (else its 30 days are not a
   * real balance: he may be new to the app). Another status (ΕΥ, a move…) says nothing about his leaves.
   */
  known: (year: number) => boolean;
}

/** The days that go from one year to the next. */
export interface YearCarry {
  /** Days last year left, as the app counts them. */
  counted: number;
  /** Days last year left that are used: the number written by hand, else `counted`. */
  days: number;
  /** How many of `days` the leaves of this year used. */
  used: number;
  /** How many days of this year the leaves of next January used. */
  next: number;
}

const ZERO = { counted: 0, days: 0, used: 0 };

// what the year has left of its own days, before next January takes any
function leftOf(c: CarrySource, year: number): number {
  return Math.max(0, c.own(year) - (c.total(year) - fromLast(c, year).used));
}

function fromLast(c: CarrySource, year: number): Omit<YearCarry, 'next'> {
  if (year < CARRY_FIRST_YEAR) return ZERO;
  const counted = c.known(year - 1) ? leftOf(c, year - 1) : 0;
  const days = Math.max(0, c.typed(year) ?? counted);
  return { counted, days, used: Math.min(days, c.early(year)) };
}

/** The days that come into `year` from the year before and go out of it to the next one. */
export function yearCarry(c: CarrySource, year: number): YearCarry {
  // a number written by hand may be more than the app counts: the old year never goes below 0 because of it
  const next = Math.min(fromLast(c, year + 1).used, leftOf(c, year));
  return { ...fromLast(c, year), next };
}

/** The days that last year left to a quota, for the screen. */
export interface PrevDays extends Omit<YearCarry, 'next'> {
  /** The last day they hold; missing = the whole year. */
  until?: ISODate;
  /** `days` was written by hand. */
  typed: boolean;
}

/**
 * The last day on which last year's days of `quota` hold in `year` (31/12 when the rule has no limit), or null for a
 * quota that takes no days from last year by itself (only the Κανονική does).
 */
export function carryLimit(settings: Settings, quota: LeaveQuota, year: number): ISODate | null {
  if (year < CARRY_FIRST_YEAR || !quota.kinds.includes('ka')) return null;
  return year + '-' + (cadreRuleOf(settings, 'ka').carryUntil || '12-31');
}

/** The sum of the days of the grants of one kind. */
export const sumDays = (grants: CadreGrant[], kind: CadreGrant['kind']): number =>
  grants.filter((g) => g.kind === kind).reduce((n, g) => n + g.days, 0);

/**
 * @param of - `uses`: his statuses that use the quota, `leaves`: every leave of his, `grants`: his grants of every year
 */
export function carrySource(
  settings: Settings,
  q: LeaveQuota,
  count: CadreLeaveCfg['count'],
  of: { uses: CadreAbs[]; leaves: CadreAbs[]; grants: CadreGrant[] },
): CarrySource {
  const grants = (y: number) => of.grants.filter((g) => g.year === y && g.quota === q.id);
  return {
    own: (y) =>
      (q.all ? q.perYear : 0) + sumDays(grants(y), 'extra') + (y < CARRY_FIRST_YEAR ? sumDays(grants(y), 'carry') : 0),
    total: (y) => of.uses.reduce((n, a) => n + daysInYear(a, y, count, settings), 0),
    early: (y) => {
      const limit = carryLimit(settings, q, y);
      if (!limit) return 0;
      return of.uses.reduce((n, a) => n + daysCharged(a, y + '-01-01', limit, count === 'working', settings), 0);
    },
    typed: (y) => {
      const typed = grants(y).filter((g) => g.kind === 'carry');
      return typed.length ? sumDays(typed, 'carry') : null;
    },
    known: (y) =>
      of.grants.some((g) => g.year <= y && g.quota !== 'apal') || of.leaves.some((a) => a.from <= y + '-12-31'),
  };
}

/** What the tile of `year` says about the days of the year before. */
export function prevDays(settings: Settings, src: CarrySource, c: YearCarry, year: number): PrevDays {
  const until = cadreRuleOf(settings, 'ka').carryUntil;
  return {
    counted: c.counted,
    days: c.days,
    used: c.used,
    typed: src.typed(year) != null,
    ...(until ? { until: year + '-' + until } : {}),
  };
}
