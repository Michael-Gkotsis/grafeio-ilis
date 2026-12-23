// The rules of every leave kind: keys, default values and the full rule a unit has (G1).
//
// Purpose: `leaveKeyOf` (the key of a leave status), `SET_DEFAULTS` (ΚΥΑ Φ.400/34/292616/Σ4753/2016 start values),
//   `rulesOf` / `ruleOf` (default + what the clerk changed), `notServiceTypes`.
// Does NOT: count days (balance.ts), judge a leave (check.ts) or write settings.
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: one place says how many days each kind gives; the screens and papers of later PRs only read it.
// @decision Michael 17/12: a man goes over a LIMIT only when his card allows it.
// Covering test: test/leave-rules.test.ts.
import { readLeaveRule, type LeaveEarn, type LeaveRule, type ServiceAllowance } from '../model/leaveRule';
import type { Settings } from '../model/settings';
import { LEAVE_KINDS, type Status, type TypeKey } from '../model/status';
import { leaveNameKey } from '../people/kinds';
import { listRows, TAP_LEAVE } from '../people/ranks';
import type { LeaveSet } from './sets';

/** A rule with every choice filled: `max` null = no most; `asService` null = every day counts as service. */
export interface FullRule {
  key: string;
  name: string;
  earn: LeaveEarn;
  max: number | null;
  inLimit: boolean;
  asService: ServiceAllowance | null;
}

/** Key of the Τιμητική and of the Αναρρωτική. */
export const HON_KEY = 't:HON';
export const SICK_KEY = 't:SICK';
/** Key of a leave KIND (the name without accents, dots and the word «άδεια»). */
export const kindKey = (name: string | undefined): string => 'k:' + leaveNameKey(name);
/** Key of the ready ΤΑΠ kind. */
export const TAP_KEY = kindKey(TAP_LEAVE.name);

/** Status types whose days do not count as service when the unit has no own list: λιποταξία, αδικαιολόγητη απουσία, άγνοια. */
export const DEFAULT_NOT_SERVICE: TypeKey[] = ['LIP', 'ADK', 'AGN'];

/** The leave key of a status: a kind of LEAVE, the Τιμητική, the Αναρρωτική; null for every other status. */
export function leaveKeyOf(st: Pick<Status, 'type' | 'kind'>): string | null {
  if (st.type === 'LEAVE') return kindKey(st.kind);
  if (st.type === 'HON') return HON_KEY;
  if (st.type === 'SICK') return SICK_KEY;
  return null;
}

const NONE: LeaveEarn = { k: 'none' };
type Values = Omit<FullRule, 'key' | 'name'>;
/** Start values of the conscripts by key (ΚΥΑ 2016). A key with no row here is only counted: no days earned, not in the common limit. */
const CONSCRIPT: Record<string, Values> = {
  [kindKey('Κανονική')]: {
    earn: { k: 'per', days: 3, months: 2, rest: true },
    max: 30,
    inLimit: true,
    asService: null,
  },
  [kindKey('Ειδική')]: { earn: NONE, max: null, inLimit: true, asService: null },
  [SICK_KEY]: { earn: NONE, max: null, inLimit: true, asService: { days: 3, months: 2, rest: true } },
  [HON_KEY]: { earn: NONE, max: 40, inLimit: false, asService: null },
  [TAP_KEY]: { earn: { k: 'border', days: 2 }, max: null, inLimit: false, asService: null },
};
const PLAIN: Values = { earn: NONE, max: null, inLimit: false, asService: null };
const yearly = (days: number, grow?: 'first' | 'every'): Values => ({
  ...PLAIN,
  earn: { k: 'year', days, ...(grow ? { grow } : {}) },
});
/** Key of the leave «Μικρής διάρκειας» of the στελέχη, the ΕΠΟΠ and the ΟΒΑ (it has a rule only when the unit has the kind). */
export const SHORT_KEY = kindKey('Μικρής διάρκειας');

/**
 * Start values by set. ΕΠΟΠ (ΚΥΑ 2016, άρθρα 2 and 3): Κανονική 30 days each year, 5 for each δίμηνο in the year he came in; Μικρής
 * διάρκειας 10 each year. ΟΒΑ (άρθρο 42): Κανονική 5 for each full δίμηνο, Μικρής διάρκειας 10 and Αναρρωτική 30 for each year of
 * ανακατάταξη. Neither has the common limit, the ΤΑΠ or a most: going over the right only warns.
 */
const SET_DEFAULTS: Record<LeaveSet, Record<string, Values>> = {
  con: CONSCRIPT,
  pro: { [kindKey('Κανονική')]: yearly(30, 'first'), [SHORT_KEY]: yearly(10) },
  oba: { [kindKey('Κανονική')]: yearly(30, 'every'), [SHORT_KEY]: yearly(10), [SICK_KEY]: yearly(30) },
};

/** The default rule of a key (`PLAIN` for a kind the ΚΥΑ does not name). */
export const defaultRule = (key: string, name: string, set: LeaveSet = 'con'): FullRule => ({
  key,
  name,
  ...(SET_DEFAULTS[set][key] || PLAIN),
});

/** The status types that do not count as service in this unit. */
export const notServiceTypes = (s: Pick<Settings, 'notService'>): TypeKey[] =>
  Array.isArray(s.notService) ? s.notService : DEFAULT_NOT_SERVICE;

/** The common limit of a unit: days for each month of service (3 when the clerk set nothing). */
export function commonPerMonth(s: Pick<Settings, 'leaveCommon'>): number {
  const v = s.leaveCommon?.perMonth;
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 3;
}

/** One rule: the default of its key with the clerk's changes on top. */
function merged(key: string, name: string, stored: unknown, set: LeaveSet): FullRule {
  const d = defaultRule(key, name, set);
  if (!stored) return d;
  const r: LeaveRule = readLeaveRule(stored);
  return {
    ...d,
    earn: r.earn || d.earn,
    max: r.max === undefined ? d.max : r.max,
    inLimit: set === 'con' && (r.inLimit === undefined ? d.inLimit : r.inLimit), // the common limit is a conscript rule
    asService: r.asService === undefined ? d.asService : r.asService,
  };
}

type RuleSettings = Pick<Settings, 'lists' | 'leaveRules' | 'leaveSets' | 'border'>;

/** What the clerk changed in the rules of a set. */
export const storedRules = (s: Pick<Settings, 'leaveRules' | 'leaveSets'>, set: LeaveSet): Record<string, LeaveRule> =>
  (set === 'con' ? s.leaveRules : s.leaveSets?.[set]) || {};

/**
 * Every leave key the unit has, each with its full rule: the base kinds, the Αναρρωτική, the Τιμητική, the unit's own kinds,
 * ΤΑΠ while `settings.border` is set (or the user has an own kind of that name), and any key the clerk stored a rule for.
 * `set` = whose rules (missing = the conscripts).
 */
export function rulesOf(s: RuleSettings, set: LeaveSet = 'con'): Record<string, FullRule> {
  const stored = storedRules(s, set);
  const out: Record<string, FullRule> = {};
  const put = (key: string, name: string) => {
    if (!out[key]) out[key] = merged(key, name, stored[key], set);
  };
  for (const n of LEAVE_KINDS) put(kindKey(n), n);
  put(SICK_KEY, 'Αναρρωτική');
  put(HON_KEY, 'Τιμητική');
  for (const r of listRows(s.lists, 'leaveKinds', !!s.border)) put(kindKey(r.name), r.name);
  for (const k of Object.keys(stored)) put(k, k.replace(/^[tk]:/, ''));
  return out;
}

/** The full rule of ONE key (the default when the unit does not know it). */
export const ruleOf = (s: RuleSettings, key: string, set: LeaveSet = 'con'): FullRule =>
  rulesOf(s, set)[key] || defaultRule(key, key.replace(/^[tk]:/, ''), set);
