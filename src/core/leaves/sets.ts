// Which leave rules a soldier of «Στρατιώτες» follows: the conscript ones, the ΕΠΟΠ ones or the ΟΒΑ ones.
//
// Purpose: `leaveSetOf` (by his rank and origin, or the choice on his card) and `yearSpan` (the leave year that holds a day).
// Does NOT: know the numbers of a set (rules.ts) or count days (balance.ts).
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: ΚΥΑ 2016 (ΦΕΚ Β΄ 2808): άρθρα 1 to 27 are for the στελέχη and the ΕΠΟΠ, άρθρο 42 for the ΟΒΑ, άρθρα 28 to 41 for the
//   conscripts. An ΕΠΟΠ who is kept in «Στρατιώτες» got the conscript leaves and a discharge day.
// @decision Michael 23/12: «τα θέλουμε όλα», every rule of the ΦΕΚ, and the clerk can change it.
// Covering test: test/leave-sets.test.ts.
import { EPOP_ROWS, hkRankOf } from '../duty/indexes';
import { addDays, type ISODate } from '../lib/dates';
import type { UserLists } from '../model/lists';
import type { Person } from '../model/person';
import { isEpopOrigin, itemKey } from '../people/ranks';
import { addMonths, fullMonths } from './months';

/** `con` = conscript, `pro` = ΕΠΟΠ, `oba` = ΟΒΑ. */
export const LEAVE_SETS = ['con', 'pro', 'oba'] as const;
export type LeaveSet = (typeof LEAVE_SETS)[number];
/** The words of each set on the screens. */
export const LEAVE_SET_NAME: Record<LeaveSet, string> = { con: 'Θητεία', pro: 'ΕΠΟΠ', oba: 'ΟΒΑ' };

/** What the choice reads; a card with no rank and no origin is a conscript. */
export type Who = Partial<Pick<Person, 'rank' | 'origin' | 'leaveSet'>>;

/** The set his rank and origin give, without the choice on his card. */
export function autoLeaveSet(p: Who, lists?: UserLists): LeaveSet {
  if (isEpopOrigin(p.origin)) return itemKey(p.origin || '') === itemKey('ΟΒΑ') ? 'oba' : 'pro';
  const word = /(?:^|[^Α-Ω])(ΕΠΟΠ|ΟΒΑ)(?:[^Α-Ω]|$)/.exec((p.rank || '').toUpperCase().replace(/\./g, ''))?.[1];
  if (word) return word === 'ΟΒΑ' ? 'oba' : 'pro';
  const row = EPOP_ROWS.indexOf(hkRankOf(p.rank || '', lists, p.origin));
  return row < 0 ? 'con' : row === 0 ? 'pro' : 'oba';
}

const cache = new WeakMap<Who, { lists?: UserLists; set: LeaveSet }>();

/** The set he follows: the choice on his card (`Person.leaveSet`), else `autoLeaveSet`. Cached per person object and Λίστες. */
export function leaveSetOf(p: Who, lists?: UserLists): LeaveSet {
  if (p.leaveSet && LEAVE_SETS.includes(p.leaveSet)) return p.leaveSet;
  const c = cache.get(p);
  if (c && c.lists === lists) return c.set;
  const set = autoLeaveSet(p, lists);
  cache.set(p, { lists, set });
  return set;
}

/** The first and the last day of a leave year. */
export interface YearSpan {
  from: ISODate;
  to: ISODate;
}

/**
 * The leave year that holds `day`: the calendar year; for an ΟΒΑ with a day of enlistment on his card, the year of his
 * ανακατάταξη (άρθρο 42: «για κάθε έτος ανακατάταξης»), which starts on that day each year.
 */
export function yearSpan(p: Pick<Person, 'enlist'>, set: LeaveSet, day: ISODate): YearSpan {
  if (set === 'oba' && p.enlist && p.enlist <= day) {
    const n = Math.floor(fullMonths(p.enlist, addDays(day, -1)) / 12);
    return { from: addMonths(p.enlist, 12 * n), to: addDays(addMonths(p.enlist, 12 * (n + 1)), -1) };
  }
  const y = day.slice(0, 4);
  return { from: y + '-01-01', to: y + '-12-31' };
}
