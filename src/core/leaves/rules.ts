// The rules of every leave kind: keys, default values and the full rule a unit has (G1).
//
// Purpose: `leaveKeyOf` (the key of a leave status), `SET_DEFAULTS` (ΚΥΑ Φ.400/34/292616/Σ4753/2016 start values),
//   `rulesOf` / `ruleOf` (default + what the clerk changed), `defaultFor`, `ownKindKey`, `notServiceTypes`.
// Does NOT: count days (balance.ts), judge a leave (check.ts) or write settings.
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: one place says how many days each kind gives; the screens and papers of later PRs only read it.
// @decision Michael 17/12: a man goes over a LIMIT only when his card allows it.
// Covering test: test/leave-rules.test.ts.
import { readLeaveRule, type LeaveEarn, type LeaveRule, type ServiceAllowance } from '../model/leaveRule';
import type { Settings } from '../model/settings';
import { LEAVE_KINDS, type Status, type TypeKey } from '../model/status';
import { leaveNameKey } from '../people/kinds';
import { listRows } from '../people/ranks';
import { READY_LEAVES, TAP_LEAVE } from '../people/readyItems';
import type { LeaveSet } from './sets';

/** A rule with every choice filled: `max` null = no most; `asService` null = every day counts as service. */
export interface FullRule {
  key: string;
  name: string;
  earn: LeaveEarn;
  max: number | null;
  inLimit: boolean;
  asService: ServiceAllowance | null;
  /** Most days and fewest days each time, and how many times in the service; null = no limit. They only warn. */
  each: number | null;
  least: number | null;
  times: number | null;
  /** Holidays and weekends at the two ends of the leave are not charged. */
  offDays: boolean;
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
/** A kind with no rule: only counted. */
const PLAIN: Values = {
  earn: NONE,
  max: null,
  inLimit: false,
  asService: null,
  each: null,
  least: null,
  times: null,
  offDays: false,
};
const values = (v: Partial<Values>): Values => ({ ...PLAIN, ...v });
const per = (days: number, months: number): LeaveEarn => ({ k: 'per', days, months, rest: true });
/** «Άτυπη»: given by the unit, never charged (all three sets). */
const UNCHARGED: Record<string, Values> = { [kindKey('Άτυπη')]: values({ earn: { k: 'free' } }) };
/** Αγροτική, Φοιτητική, Θεομηνίας (ΚΥΑ 2016, άρθρα 32, 33, 34): 3 days for each δίμηνο, at most 20, in the common limit. */
const STUDY: Values = values({ earn: per(3, 2), max: 20, inLimit: true });

/** Start values of the conscripts by key (ΚΥΑ 2016). A key with no row here is only counted: no days earned, not in the common limit. */
const CONSCRIPT: Record<string, Values> = {
  [kindKey('Κανονική')]: values({ earn: per(3, 2), max: 30, inLimit: true, offDays: true }), // άρθρα 29, 44 παρ. 3
  [kindKey('Ειδική')]: values({ inLimit: true }),
  [SICK_KEY]: values({ inLimit: true, asService: { days: 3, months: 2, rest: true } }), // άρθρο 31
  [HON_KEY]: values({ max: 40 }), // άρθρο 30 παρ. 1
  [TAP_KEY]: values({ earn: { k: 'border', days: 2 } }),
  ...UNCHARGED,
  [kindKey('Αιμοδοσίας')]: values({ each: 4, times: 2 }), // άρθρο 30, inside the days of the Τιμητική
  [kindKey('Ορκωμοσίας')]: values({ each: 4, times: 1 }), // άρθρο 30, inside the days of the Τιμητική
  [kindKey('Αγροτική')]: STUDY,
  [kindKey('Φοιτητική')]: STUDY,
  [kindKey('Θεομηνίας')]: STUDY,
  [kindKey('Προσωπική')]: values({ max: 10, inLimit: true }), // άρθρο 35
  [kindKey('Επικίνδυνης εργασίας')]: values({ earn: per(5, 2), max: 30 }), // άρθρο 36
  [kindKey('Γονική')]: values({ earn: { k: 'child', days: 5 }, least: 2 }), // άρθρο 37
};
const yearly = (days: number, grow?: 'first' | 'every'): Values =>
  values({ earn: { k: 'year', days, ...(grow ? { grow } : {}) } });
/** Key of the leave «Μικρής διάρκειας» of the στελέχη, the ΕΠΟΠ and the ΟΒΑ (it has a rule only when the unit has the kind). */
export const SHORT_KEY = kindKey('Μικρής διάρκειας');

/**
 * Start values by set. ΕΠΟΠ (ΚΥΑ 2016, άρθρα 2 and 3): Κανονική 30 days each year, 5 for each δίμηνο in the year he came in; Μικρής
 * διάρκειας 10 each year. ΟΒΑ (άρθρο 42): Κανονική 5 for each full δίμηνο, Μικρής διάρκειας 10 and Αναρρωτική 30 for each year of
 * ανακατάταξη. Neither has the common limit, the ΤΑΠ or a most: going over the right only warns.
 */
const SET_DEFAULTS: Record<LeaveSet, Record<string, Values>> = {
  con: CONSCRIPT,
  pro: { ...UNCHARGED, [kindKey('Κανονική')]: { ...yearly(30, 'first'), offDays: true }, [SHORT_KEY]: yearly(10) },
  oba: {
    ...UNCHARGED,
    [kindKey('Κανονική')]: { ...yearly(30, 'every'), offDays: true },
    [SHORT_KEY]: yearly(10),
    [SICK_KEY]: yearly(30),
  },
};

/** The default rule of a key (`PLAIN` for a kind the ΚΥΑ does not name). */
export const defaultRule = (key: string, name: string, set: LeaveSet = 'con'): FullRule => ({
  key,
  name,
  ...(SET_DEFAULTS[set][key] || PLAIN),
});

const READY_KEYS = new Set(READY_LEAVES.map((r) => kindKey(r.item.name)));

/**
 * True when `key` is the name of a ready kind but the unit has its OWN item of that name (made before, or by hand): that
 * one keeps no ΦΕΚ rule. A stored copy of the ready item (`ready`) is not «own».
 */
export const ownKindKey = (s: Pick<Settings, 'lists'>, key: string): boolean =>
  READY_KEYS.has(key) && !!s.lists?.leaveKinds?.add?.some((x) => !x.ready && kindKey(x.name) === key);

/** A row of one of the nine ready kinds (not the unit's own kind of that name). */
export const isReadyRow = (s: Pick<Settings, 'lists'>, key: string): boolean => READY_KEYS.has(key) && !ownKindKey(s, key);

/** The default rule of a key in this unit: `defaultRule`, or no rule when the name is the unit's own kind. */
export const defaultFor = (s: Pick<Settings, 'lists'>, key: string, name: string, set: LeaveSet = 'con'): FullRule =>
  ownKindKey(s, key) ? { key, name, ...PLAIN } : defaultRule(key, name, set);

/** The status types that do not count as service in this unit. */
export const notServiceTypes = (s: Pick<Settings, 'notService'>): TypeKey[] =>
  Array.isArray(s.notService) ? s.notService : DEFAULT_NOT_SERVICE;

/** The common limit of a unit: days for each month of service (3 when the clerk set nothing). */
export function commonPerMonth(s: Pick<Settings, 'leaveCommon'>): number {
  const v = s.leaveCommon?.perMonth;
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 3;
}

/** One rule: its default with the clerk's changes on top. */
function merged(d: FullRule, stored: unknown, set: LeaveSet): FullRule {
  if (!stored) return d;
  const r: LeaveRule = readLeaveRule(stored);
  const pick = <T>(v: T | undefined, def: T): T => (v === undefined ? def : v);
  const out: FullRule = {
    ...d,
    earn: r.earn || d.earn,
    max: pick(r.max, d.max),
    inLimit: set === 'con' && pick(r.inLimit, d.inLimit), // the common limit is a conscript rule
    asService: pick(r.asService, d.asService),
    each: pick(r.each, d.each),
    least: pick(r.least, d.least),
    times: pick(r.times, d.times),
    offDays: pick(r.offDays, d.offDays),
  };
  // «δεν χρεώνεται»: no most and never in the common limit
  return out.earn.k === 'free' ? { ...out, max: null, inLimit: false } : out;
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
    if (!out[key]) out[key] = merged(defaultFor(s, key, name, set), stored[key], set);
  };
  for (const n of LEAVE_KINDS) put(kindKey(n), n);
  put(SICK_KEY, 'Αναρρωτική');
  put(HON_KEY, 'Τιμητική');
  for (const r of listRows(s.lists, 'leaveKinds', { border: !!s.border })) put(kindKey(r.name), r.name);
  for (const k of Object.keys(stored)) put(k, k.replace(/^[tk]:/, ''));
  return out;
}

/** The full rule of ONE key (the default when the unit does not know it). */
export const ruleOf = (s: RuleSettings, key: string, set: LeaveSet = 'con'): FullRule =>
  rulesOf(s, set)[key] || defaultFor(s, key, key.replace(/^[tk]:/, ''), set);
