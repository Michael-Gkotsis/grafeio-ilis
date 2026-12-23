// The rule of one leave kind (G1): how many days he earns, the most days, the common limit, what does not count as service.
//
// Purpose: the `LeaveRule` shape stored in `Settings.leaveRules` and `readLeaveRule`, the reader that never throws.
// Does NOT: know the default rules or count days (core/leaves/rules.ts and balance.ts do).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: the rule is data the clerk can change; an older version ignores the key, a newer file must never break the reader.
// Covering test: test/leave-rules.test.ts.

/**
 * How a leave kind earns days: none (by decision), N per M months of service, N in all, N each year, N per child, N per full
 * border month, or free = «δεν χρεώνεται» (no right, no most, no warning). `grow` of 'year' = the year fills up by a sixth for each 2 full months of service: in the year he came in
 * ('first') or in each year ('every'); missing = the whole number from its first day. `rest` = the full months left over at the end of the service give the days of one more period (ΚΥΑ 2016, άρθρο 29).
 */
export type LeaveEarn =
  | { k: 'none' }
  | { k: 'free' }
  | { k: 'per'; days: number; months: number; rest?: true }
  | { k: 'total'; days: number }
  | { k: 'year'; days: number; grow?: 'first' | 'every' }
  | { k: 'child'; days: number }
  | { k: 'border'; days: number };

/**
 * One leave rule. `max` = the most days; `inLimit` = it counts in the common limit; `asService` = the days above `days` per
 * `months` of service do NOT count as service (the discharge moves later).
 */
export interface LeaveRule {
  earn?: LeaveEarn;
  /** The most days; `null` = no most (a stored `null` clears a default most, e.g. Κανονική 30). */
  max?: number | null;
  inLimit?: boolean;
  /** `null` = off: every day counts as service (a stored `null` clears the default of the Αναρρωτική). */
  asService?: ServiceAllowance | null;
  /** Most days each time; `null` = no limit. Only a warning, like `least` and `times`. */
  each?: number | null;
  /** Fewest days each time; `null` = no limit. */
  least?: number | null;
  /** How many times in the whole service; `null` = no limit. */
  times?: number | null;
  /** Holidays and weekends at the start and the end of the leave are not charged (ΚΥΑ 2016, άρθρο 44 παρ. 3). */
  offDays?: boolean;
}

/** `days` per `months` of service that still count as service; `rest` as in `LeaveEarn`. */
export interface ServiceAllowance {
  days: number;
  months: number;
  rest?: true;
}

const num = (v: unknown, min: number, max = 10000): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null;

const rest = (o: Record<string, unknown>): { rest?: true } => (o.rest === true ? { rest: true } : {});

function readEarn(v: unknown): LeaveEarn | undefined {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  if (!o) return undefined;
  if (o.k === 'none' || o.k === 'free') return { k: o.k };
  const days = num(o.days, 0);
  if (days === null) return undefined;
  if (o.k === 'total' || o.k === 'child' || o.k === 'border') return { k: o.k, days };
  if (o.k === 'year') return { k: 'year', days, ...(o.grow === 'first' || o.grow === 'every' ? { grow: o.grow } : {}) };
  const months = num(o.months, 1, 120);
  return o.k === 'per' && months !== null ? { k: 'per', days, months, ...rest(o) } : undefined;
}

/** Reads one stored rule; junk gives `{}` (the default rule), never a throw. Unknown fields are dropped. */
export function readLeaveRule(v: unknown): LeaveRule {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  if (!o) return {};
  const r: LeaveRule = {};
  const earn = readEarn(o.earn);
  if (earn) r.earn = earn;
  const max = num(o.max, 0);
  if (o.max === null) r.max = null;
  else if (max !== null) r.max = max;
  if (typeof o.inLimit === 'boolean') r.inLimit = o.inLimit;
  const a = o.asService && typeof o.asService === 'object' ? (o.asService as Record<string, unknown>) : null;
  const days = a ? num(a.days, 0) : null;
  const months = a ? num(a.months, 1, 120) : null;
  if (o.asService === null) r.asService = null;
  else if (days !== null && months !== null) r.asService = { days, months, ...rest(a!) };
  for (const k of ['each', 'least', 'times'] as const) {
    const n = num(o[k], 0);
    if (o[k] === null) r[k] = null;
    else if (n !== null) r[k] = n;
  }
  if (typeof o.offDays === 'boolean') r.offDays = o.offDays;
  return r;
}
