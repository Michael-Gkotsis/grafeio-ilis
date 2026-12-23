// The words, rows and commands of «Κανόνες αδειών στρατιωτών» (G1 part 2, mockups 1 and 2).
//
// Purpose: `ruleRows` (one row per leave kind with its sentence), `earnSentence`, `forMonthsLine` («για 9 μήνες βγαίνει 15 μέρες»),
//   the draft of the window «Άλλαξε» (`draftOf`, `ruleOfDraft`), `ruleCmd` / `commonCmd` / `resetCmd` (ONE `setSettings` each, only
//   what differs from the default is stored) and `resetPlan` (the lines of the question «Όπως τα έφερε η εφαρμογή»).
// Does NOT: draw anything (ui/LeaveRules.tsx, ui/LeaveRuleDialog.tsx), count days (core/leaves/balance.ts) or read the store.
// Owner layer: renderer/features/list-edit (pure, tested).
// Why: the screens are only markup; every word and rule is here so a test can read it.
// @decision Michael 17/12: each leave kind has its own rule that the clerk can change.
// @decision Michael 23/12: the ΕΠΟΠ and the ΟΒΑ have their own rules (`set`; `con` = the conscripts, the table as before).
// Covering test: test/leave-rules-view.test.ts, test/leave-rules-ui.test.ts.
import type { Command } from '../../../../core/commands/types';
import { leaveRuleId } from '../../../../core/fek/rules';
import {
  commonPerMonth,
  defaultRule,
  HON_KEY,
  kindKey,
  rulesOf,
  SICK_KEY,
  storedRules,
  TAP_KEY,
  type FullRule,
} from '../../../../core/leaves/rules';
import { periodsOf } from '../../../../core/leaves/service';
import { LEAVE_SET_NAME, type LeaveSet } from '../../../../core/leaves/sets';
import type { LeaveEarn, LeaveRule } from '../../../../core/model/leaveRule';
import type { Settings } from '../../../../core/model/settings';
import { listRows } from '../../../../core/people/ranks';

/** The kinds of «Πόσες μέρες δικαιούται», in the order of the select. */
export const EARN_KINDS = ['none', 'per', 'year', 'total', 'child', 'border'] as const;
export type EarnKind = (typeof EARN_KINDS)[number];

/** The words of the select. */
export const EARN_LABEL: Record<EarnKind, string> = {
  none: 'Καμία (με απόφαση)',
  per: 'Μέρες για κάθε Μ μήνες θητείας',
  year: 'Μέρες κάθε χρόνο',
  total: 'Μέρες συνολικά',
  child: 'Μέρες για κάθε παιδί',
  border: 'Μέρες για κάθε πλήρη μήνα στην παραμεθόριο',
};

const days = (n: number): string => (n === 1 ? '1 μέρα' : n + ' μέρες');
const months = (n: number): string => (n === 1 ? '1 μήνα' : n + ' μήνες');

/** The kinds of the select for a set: the days of the border area are a conscript rule. */
export const earnKindsOf = (set: LeaveSet): EarnKind[] => EARN_KINDS.filter((k) => set === 'con' || k !== 'border');

/** When the days of a yearly rule count: all from the first day, or a sixth for each 2 full months. */
export const GROWS = [
  { value: '', label: 'Όλες από την αρχή της χρονιάς' },
  { value: 'first', label: 'Τη χρονιά που κατατάχθηκε σταδιακά, μετά όλες' },
  { value: 'every', label: 'Κάθε χρονιά σταδιακά' },
] as const;
export type Grow = (typeof GROWS)[number]['value'];

/** «3 μέρες ανά 2 μήνες», «με απόφαση»… */
export function earnSentence(e: LeaveEarn): string {
  if (e.k === 'per') return days(e.days) + ' ανά ' + months(e.months);
  if (e.k === 'year') return days(e.days) + ' τον χρόνο';
  if (e.k === 'total') return days(e.days) + ' συνολικά';
  if (e.k === 'child') return days(e.days) + ' ανά παιδί';
  if (e.k === 'border') return days(e.days) + ' ανά πλήρη μήνα στην παραμεθόριο';
  return 'με απόφαση';
}

/** The days a rule gives for `n` months of service (`periodsOf`, cut by the most); null when it does not depend on them. */
export function earnForMonths(r: Pick<FullRule, 'earn' | 'max'>, n: number): number | null {
  const e = r.earn;
  const raw = e.k === 'per' ? periodsOf(n, e.months, e.rest) * e.days : e.k === 'total' ? e.days : null;
  return raw === null ? null : r.max === null ? raw : Math.min(raw, r.max);
}

/** The live line under the window: «Για 9 μήνες βγαίνει 15 μέρες · για 12 μήνες: 18». */
export function forMonthsLine(r: Pick<FullRule, 'earn' | 'max'>): string {
  if (r.earn.k === 'none') return 'Δεν υπάρχει δικαίωμα: οι μέρες δίνονται με απόφαση.';
  if (r.earn.k === 'child') return 'Οι μέρες εξαρτώνται από τα παιδιά του.';
  if (r.earn.k === 'border') return 'Οι μέρες εξαρτώνται από τους πλήρεις μήνες στην παραμεθόριο.';
  if (r.earn.k === 'year') {
    const all = 'Κάθε χρόνο ' + days(r.earn.days);
    const some = Math.floor(r.earn.days / 6) + ' για κάθε 2 πλήρεις μήνες';
    if (r.earn.grow === 'first') return all + ' · τη χρονιά που κατατάχθηκε ' + some + '.';
    return r.earn.grow === 'every' ? all + ', ' + some + '.' : all + '.';
  }
  const a = earnForMonths(r, 9);
  const b = earnForMonths(r, 12);
  return 'Για 9 μήνες βγαίνει ' + days(a ?? 0) + ' · για 12 μήνες: ' + (b ?? 0);
}

/** One row of the table «Κανόνες αδειών στρατιωτών». */
export interface RuleRow {
  key: string;
  name: string;
  rule: FullRule;
  sentence: string;
  /** «30» or «—». */
  most: string;
  inLimit: boolean;
}

type RuleSettings = Pick<Settings, 'lists' | 'leaveRules' | 'leaveSets' | 'border'>;

/** The rows: Κανονική, Ειδική, Αναρρωτική, Τιμητική, then ΤΑΠ (conscripts, while the unit is in a border area) and the own kinds. */
export function ruleRows(s: RuleSettings, set: LeaveSet = 'con'): RuleRow[] {
  const all = rulesOf(s, set);
  const own = listRows(s.lists, 'leaveKinds', !!s.border)
    .filter((r) => !r.builtin && !r.hidden)
    .map((r) => kindKey(r.name));
  const keys = [...new Set([kindKey('Κανονική'), kindKey('Ειδική'), SICK_KEY, HON_KEY, ...own])];
  return keys
    .filter((k) => all[k] && (set === 'con' || k !== TAP_KEY))
    .map((key) => {
      const rule = all[key];
      return {
        key,
        name: rule.name,
        rule,
        sentence: earnSentence(rule.earn),
        most: rule.max === null ? '—' : String(rule.max),
        inLimit: rule.inLimit,
      };
    });
}

/** The last row: «Κοινό όριο: 3 μέρες για κάθε μήνα θητείας (12 μήνες: 36 · 9 μήνες: 27)». */
export const commonLine = (perMonth: number): string =>
  'Κοινό όριο: ' +
  days(perMonth) +
  ' για κάθε μήνα θητείας (12 μήνες: ' +
  perMonth * 12 +
  ' · 9 μήνες: ' +
  perMonth * 9 +
  ')';

/** The boxes of the window «Άλλαξε»: texts, so a half-typed number is not lost. */
export interface RuleDraft {
  kind: EarnKind;
  grow: Grow;
  days: string;
  months: string;
  max: string;
  inLimit: boolean;
  /** Αναρρωτική: the days over N per M months do not count as service (null = the kind has no such choice). */
  svc: { days: string; months: string } | null;
  /** The switch of `svc`: off = every day counts as service (stored as `asService: null`). */
  svcOn: boolean;
  /** «Μέρες για κάθε Μ μήνες»: the months left over give the days of one more period (`LeaveEarn.rest`). */
  rest: boolean;
}

/** The draft of a rule. */
export function draftOf(r: FullRule): RuleDraft {
  const e = r.earn;
  return {
    kind: e.k,
    grow: e.k === 'year' ? e.grow || '' : '',
    days: e.k === 'none' ? '' : String(e.days),
    months: e.k === 'per' ? String(e.months) : '2',
    max: r.max === null ? '' : String(r.max),
    inLimit: r.inLimit,
    svc: r.asService
      ? { days: String(r.asService.days), months: String(r.asService.months) }
      : r.key === SICK_KEY
        ? { days: '3', months: '2' } // the numbers a switch turned on again starts with (the ΚΥΑ ones)
        : null,
    svcOn: !!r.asService,
    rest: e.k === 'per' ? !!e.rest : true,
  };
}

const whole = (t: string, min: number, top: number): number | null => {
  const n = Number(t);
  return t.trim() !== '' && Number.isInteger(n) && n >= min && n <= top ? n : null;
};

/** The rule a draft says, or the Greek reason it is not ready. */
export function ruleOfDraft(d: RuleDraft, base: FullRule): { ok: true; rule: FullRule } | { ok: false; error: string } {
  let earn: LeaveEarn = { k: 'none' };
  if (d.kind !== 'none') {
    const n = whole(d.days, 0, 1000);
    if (n === null) return { ok: false, error: 'Γράψε πόσες μέρες (ακέραιο αριθμό)' };
    if (d.kind === 'per') {
      const m = whole(d.months, 1, 120);
      if (m === null) return { ok: false, error: 'Γράψε για πόσους μήνες θητείας (1 έως 120)' };
      earn = { k: 'per', days: n, months: m, ...(d.rest ? { rest: true as const } : {}) };
    } else if (d.kind === 'year') earn = { k: 'year', days: n, ...(d.grow ? { grow: d.grow } : {}) };
    else earn = { k: d.kind, days: n };
  }
  let max: number | null = null;
  if (d.max.trim() !== '') {
    max = whole(d.max, 0, 1000);
    if (max === null) return { ok: false, error: 'Το «πολύ» είναι ακέραιος αριθμός ημερών, ή άδειο' };
  }
  let asService = base.asService;
  if (d.svc && !d.svcOn) asService = null;
  else if (d.svc) {
    const a = whole(d.svc.days, 0, 1000);
    const b = whole(d.svc.months, 1, 120);
    if (a === null || b === null) return { ok: false, error: 'Συμπλήρωσε σωστά τις μέρες που δεν μετρούν ως θητεία' };
    // the leftover month (άρθρο 31 παρ. 3): as the rule has it; a switch turned on again starts with it
    asService = { days: a, months: b, ...(!base.asService || base.asService.rest ? { rest: true as const } : {}) };
  }
  return { ok: true, rule: { ...base, earn, max, inLimit: d.inLimit, asService } };
}

/** What differs from the default rule of the key: null when nothing (the key is then removed). */
export function ruleDiff(r: FullRule, set: LeaveSet = 'con'): LeaveRule | null {
  const d = defaultRule(r.key, r.name, set);
  const out: LeaveRule = {};
  if (JSON.stringify(r.earn) !== JSON.stringify(d.earn)) out.earn = r.earn;
  if (r.max !== d.max) out.max = r.max;
  if (r.inLimit !== d.inLimit) out.inLimit = r.inLimit;
  if (JSON.stringify(r.asService) !== JSON.stringify(d.asService)) out.asService = r.asService;
  return Object.keys(out).length ? out : null;
}

type Stored = Pick<Settings, 'leaveRules' | 'leaveSets'>;

/** The settings with the stored rules of a set replaced; an empty list leaves no key. */
function withStored(s: Stored, set: LeaveSet, rules: Record<string, LeaveRule>): Partial<Settings> {
  const some = Object.keys(rules).length ? rules : undefined;
  if (set === 'con') return { leaveRules: some };
  const { [set]: _old, ...rest } = s.leaveSets || {};
  const next = some ? { ...rest, [set]: some } : rest;
  return { leaveSets: Object.keys(next).length ? next : undefined };
}
/** « (ΕΠΟΠ)» in the history line; '' for the conscripts. */
const setTail = (set: LeaveSet): string => (set === 'con' ? '' : ' (' + LEAVE_SET_NAME[set] + ')');

/** ONE `setSettings` of the rules of the set with one rule changed (a rule back to the default removes its key). */
export function ruleCmd(s: Stored, r: FullRule, set: LeaveSet = 'con'): Command {
  const next = { ...storedRules(s, set) };
  const diff = ruleDiff(r, set);
  if (diff) next[r.key] = diff;
  else delete next[r.key];
  return {
    t: 'setSettings',
    settings: withStored(s, set, next),
    text: 'κανόνας άδειας «' + r.name + '»' + setTail(set),
  };
}

/** ONE `setSettings` of the common limit (3 = the default = no key). */
export const commonCmd = (perMonth: number): Command => ({
  t: 'setSettings',
  settings: { leaveCommon: perMonth === 3 ? undefined : { perMonth } },
  text: 'κοινό όριο αδειών: ' + days(perMonth) + ' για κάθε μήνα θητείας',
});

/** The days that count as service, in words. */
const svcWords = (a: FullRule['asService']): string =>
  a ? 'ως θητεία ' + days(a.days) + ' ανά ' + months(a.months) : 'όλες ως θητεία';
const rests = (r: boolean): string => (r ? 'μετρά και ο μήνας που περισσεύει' : 'δεν μετρά ο μήνας που περισσεύει');
const growWords = (e: LeaveEarn): string => GROWS.find((g) => g.value === ((e.k === 'year' && e.grow) || ''))!.label;

/** «3 μέρες ανά 2 μήνες → 4 μέρες ανά 2 μήνες»: the parts of the right, the same sentence said once. */
function earnParts(a: LeaveEarn, b: LeaveEarn): string[] {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (earnSentence(a) !== earnSentence(b)) return [earnSentence(a) + ' → ' + earnSentence(b)];
  if (a.k === 'per' && b.k === 'per') return [rests(!!a.rest) + ' → ' + rests(!!b.rest)];
  return [growWords(a) + ' → ' + growWords(b)];
}

/**
 * What differs from the rule of the ΦΕΚ, one line («Άλλαξε από το ΦΕΚ: …»); null when nothing differs or no ΦΕΚ gives
 * this kind (own kinds, «Ειδική»).
 * @decision Michael 23/12 (proposal 17).
 */
export function fekDiff(r: FullRule, set: LeaveSet = 'con'): string | null {
  if (!leaveRuleId(set, r.key)) return null;
  const d = defaultRule(r.key, r.name, set);
  const most = (n: number | null) => (n === null ? 'χωρίς ανώτατο' : 'το πολύ ' + n);
  const limit = (on: boolean) => (on ? 'μετρά στο κοινό όριο' : 'δεν μετρά στο κοινό όριο');
  const svc = JSON.stringify(d.asService) === JSON.stringify(r.asService);
  const parts = [
    ...earnParts(d.earn, r.earn),
    ...(d.max === r.max ? [] : [most(d.max) + ' → ' + most(r.max)]),
    ...(d.inLimit === r.inLimit ? [] : [limit(d.inLimit) + ' → ' + limit(r.inLimit)]),
    ...(svc ? [] : [svcWords(d.asService) + ' → ' + svcWords(r.asService)]),
  ];
  return parts.length ? 'Άλλαξε από το ΦΕΚ: ' + parts.join(' · ') : null;
}

/** The same line for the common limit of the conscripts. */
export const commonFekDiff = (perMonth: number): string | null =>
  perMonth === commonPerMonth({}) ? null : 'Άλλαξε από το ΦΕΚ: ' + commonPerMonth({}) + ' → ' + perMonth;

/** One line of the question: what a rule is now and what it becomes. */
const brief = (r: FullRule): string =>
  earnSentence(r.earn) + (r.max === null ? '' : ' · το πολύ ' + r.max) + (r.inLimit ? ' · κοινό όριο' : '');

/** What «Όπως τα έφερε η εφαρμογή» changes, or null when every rule is already as the app gave it. */
export function resetPlan(s: RuleSettings & Pick<Settings, 'leaveCommon'>, set: LeaveSet = 'con'): string[] | null {
  const all = rulesOf(s, set);
  const lines = Object.keys(storedRules(s, set)).flatMap((key) => {
    const now = all[key];
    return now ? [now.name + ': ' + brief(now) + ' → ' + brief(defaultRule(key, now.name, set))] : [];
  });
  const per = commonPerMonth(s);
  if (set === 'con' && per !== 3) lines.push('Κοινό όριο: ' + days(per) + ' ανά μήνα → ' + days(3) + ' ανά μήνα');
  return lines.length ? lines : null;
}

/** ONE `setSettings` that removes every stored rule of the set (and the common limit, a conscript rule). */
export const resetCmd = (s: Stored = {}, set: LeaveSet = 'con'): Command => ({
  t: 'setSettings',
  settings: { ...withStored(s, set, {}), ...(set === 'con' ? { leaveCommon: undefined } : {}) },
  text: 'κανόνες αδειών' + setTail(set) + ': όπως τα έφερε η εφαρμογή',
});
