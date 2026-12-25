// The rules of the leaves of the στελέχη: the shape of one rule and of what the unit changed.
//
// Purpose: `CadreLeaveRule`, `CadreRuleId`, `CadreLeaveRules` (the optional `Settings.cadreLeaveRules`).
// Does NOT: hold the defaults or read a stored value (core/cadre/leaveRules.ts).
// Owner layer: core/model (types only).
// @decision Michael 23/12 (ΦΕΚ proposals 15 and 8 for στελέχη).
// Covering test: test/cadre-leave-rules.test.ts.

/** The kinds that have a rule: Κανονική and μικρής διάρκειας by their status code, the ready ones by these ids. */
export type CadreRuleId =
  | 'ka'
  | 'amd'
  | 'move'
  | 'marriage'
  | 'birth'
  | 'death'
  | 'blood'
  | 'study'
  | 'school'
  | 'sick';

/** One rule. A missing field = no check; in the stored changes `null` = the clerk turned the check off. */
export interface CadreLeaveRule {
  /** Days in a year (see `period`). */
  year?: number | null;
  /** 'year' (default) = 1/1 – 31/12; 'school' = 1/9 – 30/6. */
  period?: 'year' | 'school';
  /** Least calendar days each time. */
  least?: number | null;
  /** Most days each time (calendar, or working with `work`, or charged with `offDays`). */
  most?: number | null;
  /** `most` and `year` count working days. */
  work?: boolean;
  /** Most days in each two months of the school year. */
  perTwo?: number | null;
  /** Non-working days before and after the leave are not charged. */
  offDays?: boolean;
  /** Not right after a Κανονική. */
  apart?: boolean;
  /** 'MM-DD': the last day of the year the leave is given. */
  until?: string | null;
  /** 'MM-DD': the days of last year, used first, hold up to this day of the next one; null = the whole year. */
  carryUntil?: string | null;
}

/** What the unit changed, by kind: only the differences from the ΚΥΑ. */
export type CadreLeaveRules = Partial<Record<CadreRuleId, CadreLeaveRule>>;
