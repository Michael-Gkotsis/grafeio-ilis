// The warnings of a leave of a στέλεχος that is being written.
//
// Purpose: `cadreLeaveNotes` gives the Greek sentences for the rules of leaveRules.ts that the leave does not keep.
// Does NOT: block or write anything, or say that a balance goes below 0 (balance.ts `leaveOverdraft` does).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// @decision Michael 23/12 (ΦΕΚ proposal 15): ALL of it only warns.
// Covering test: test/cadre-leave-rules.test.ts.
import { isHol } from '../duty/holidays';
import { addDays, daysBetween, dm, type ISODate } from '../lib/dates';
import type { CadreAbs } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { cadreAbsOf } from '../people/kinds';
import { absOf, daysTxt, leaveCfgOf, quotaBalances, usesQuota } from './balance';
import { daysCharged, keepOutside } from './leaveDays';
import { type CadreLeaveRule, type CadreRuleId, cadreRuleIdOf, cadreRuleOf } from './leaveRules';

/** The leave as typed: `id` of the record when it is a correction, `free` = its days that are not charged. */
export interface CadreLeaveCand {
  id?: string;
  kind: string;
  from: ISODate;
  to: ISODate;
  free?: number;
}

type NotesState = Pick<AppState, 'cadreAbs' | 'cadreGrants' | 'settings'>;

interface Ctx {
  s: NotesState;
  cid: string;
  cand: CadreLeaveCand;
  rule: CadreLeaveRule;
  id: CadreRuleId;
  name: string;
  /** His other records, cut where the new one falls. */
  rest: CadreAbs[];
}

/** «Η άδεια …»: the start of every sentence, by rule. */
const SUBJECT: Record<CadreRuleId, string> = {
  ka: 'Η Κανονική',
  amd: 'Η άδεια μικρής διάρκειας',
  move: 'Η άδεια μετάθεσης',
  marriage: 'Η άδεια γάμου',
  birth: 'Η άδεια γέννησης τέκνου',
  death: 'Η άδεια θανάτου συγγενούς',
  blood: 'Η άδεια αιμοδοσίας',
  study: 'Η φοιτητική άδεια',
  school: 'Η άδεια σχολικής παρακολούθησης',
  sick: 'Η άδεια ασθένειας τέκνου',
};

const days = (n: number): string => daysTxt(n) + (n === 1 ? ' μέρα' : ' μέρες');
const dayMonth = (md: string): string => md.slice(3) + '/' + md.slice(0, 2);

// the days that count against the rule, as a leave of these days would be charged
function charged(c: Ctx, a: Pick<CadreAbs, 'from' | 'to' | 'free'>, lo: ISODate, hi: ISODate): number {
  const working = !!c.rule.work || leaveCfgOf(c.s.settings).count === 'working';
  return daysCharged(a, lo, hi, working, c.s.settings);
}

const sameRule = (c: Ctx, a: CadreAbs): boolean => cadreRuleIdOf(a.kind, c.s.settings.lists) === c.id;

/** «το λιγότερο» and «ως N κάθε φορά». */
function lengthNotes(c: Ctx): string[] {
  const { rule, cand, s, cid } = c;
  const out: string[] = [];
  const calendar = daysBetween(cand.from, cand.to);
  if (rule.least && calendar < rule.least) {
    const year = +cand.from.slice(0, 4);
    const bal = quotaBalances(s, cid, year, c.rest).find((b) => usesQuota(b.quota, cand.kind, s.settings.lists));
    // a man with fewer days left than the least may take what is left
    if (!bal || bal.left >= rule.least)
      out.push(`${c.name} δίνεται ως ${days(rule.least)} το λιγότερο κάθε φορά. Εδώ είναι ${calendar}.`);
  }
  if (rule.most != null) {
    const n = charged(c, cand, cand.from, cand.to);
    if (n > rule.most) {
      const word = rule.work
        ? rule.most === 1
          ? 'εργάσιμη μέρα'
          : 'εργάσιμες μέρες'
        : rule.most === 1
          ? 'μέρα'
          : 'μέρες';
      const here = !rule.work && n < calendar ? 'χρεώνονται' : 'είναι';
      out.push(`${c.name} είναι ως ${daysTxt(rule.most)} ${word} κάθε φορά. Εδώ ${here} ${n}.`);
    }
  }
  return out;
}

// the end of a Κανονική that ends right before the new leave (only non-working days between), or ''
function kaBefore(c: Ctx): ISODate {
  const free = (from: ISODate, to: ISODate): boolean => {
    for (let d = from; d < to; d = addDays(d, 1)) if (!isHol(c.s.settings, d)) return false;
    return true;
  };
  const ka = c.rest.find(
    (a) =>
      a.to < c.cand.from && cadreAbsOf(a.kind, c.s.settings.lists)?.[0] === 'ka' && free(addDays(a.to, 1), c.cand.from),
  );
  return ka?.to || '';
}

/** «Όχι αμέσως μετά από Κανονική» and «ως 30/12». */
function placeNotes(c: Ctx): string[] {
  const { rule, cand } = c;
  const before = rule.apart ? kaBefore(c) : '';
  return [
    ...(before ? [`${c.name} δεν δίνεται αμέσως μετά από Κανονική (ως ${dm(before)}).`] : []),
    ...(rule.until && cand.to > cand.from.slice(0, 4) + '-' + rule.until
      ? [`${c.name} δίνεται ως ${dayMonth(rule.until)}.`]
      : []),
  ];
}

/** The year (or school year) of a day, as its first and last day. */
export function leaveYearOf(d: ISODate, period: CadreLeaveRule['period']): [ISODate, ISODate] {
  const y = +d.slice(0, 4);
  if (period !== 'school') return [y + '-01-01', y + '-12-31'];
  const first = d.slice(5) >= '09-01' ? y : y - 1;
  return [first + '-09-01', first + 1 + '-06-30'];
}

/** «Μένουν 2 από τις 10 μέρες της χρονιάς»: for each year the leave touches. */
function yearNotes(c: Ctx): string[] {
  const { rule, cand, s } = c;
  // a kind of a quota of the unit is counted by that quota
  if (rule.year == null || leaveCfgOf(s.settings).quotas.some((q) => usesQuota(q, cand.kind, s.settings.lists)))
    return [];
  const year = rule.year;
  const starts = new Map([cand.from, cand.to].map((d) => leaveYearOf(d, rule.period)).map((p) => [p[0], p]));
  return [...starts.values()].flatMap(([lo, hi]) => {
    const mine = charged(c, cand, lo, hi);
    const used = c.rest.reduce((n, a) => (sameRule(c, a) ? n + charged(c, a, lo, hi) : n), 0);
    const left = Math.max(0, year - used);
    if (!mine || mine <= left) return [];
    const of = rule.period === 'school' ? 'της σχολικής χρονιάς' : 'της χρονιάς';
    return [
      `${left === 1 ? 'Μένει' : 'Μένουν'} ${daysTxt(left)} από τις ${daysTxt(year)} μέρες ${of}. Εδώ είναι ${mine}.`,
    ];
  });
}

// the two months of the school year: [name, first 'MM', last day of the second month]
const TWO_MONTHS: [string, string, string][] = [
  ['Ιανουάριος–Φεβρουάριος', '01-01', '02-29'],
  ['Μάρτιος–Απρίλιος', '03-01', '04-30'],
  ['Μάιος–Ιούνιος', '05-01', '06-30'],
  ['Σεπτέμβριος–Οκτώβριος', '09-01', '10-31'],
  ['Νοέμβριος–Δεκέμβριος', '11-01', '12-31'],
];

/** At most so many days in each two months of the school year. */
function twoMonthNotes(c: Ctx): string[] {
  const { rule, cand } = c;
  const most = rule.perTwo;
  if (most == null) return [];
  const years = [...new Set([+cand.from.slice(0, 4), +cand.to.slice(0, 4)])];
  return years.flatMap((y) =>
    TWO_MONTHS.flatMap(([name, first, last]) => {
      const lo = y + '-' + first;
      // '02-29' is only a bound for the comparison of texts
      const hi = y + '-' + last;
      const mine = charged(c, cand, lo, hi);
      const used = c.rest.reduce((n, a) => (sameRule(c, a) ? n + charged(c, a, lo, hi) : n), 0);
      if (!mine || used + mine <= most) return [];
      return used
        ? [`Στο δίμηνο ${name} πήρε ήδη ${days(used)}.`]
        : [`Στο δίμηνο ${name} δίνεται ως ${days(most)}. Εδώ είναι ${mine}.`];
    }),
  );
}

/** The days of last year are gone after `carryUntil` (only when the leave needs them and the balance does not say it). */
function carryNotes(c: Ctx): string[] {
  const { rule, cand, s, cid } = c;
  const year = +cand.from.slice(0, 4);
  const limit = year + '-' + rule.carryUntil;
  if (!rule.carryUntil || cand.to <= limit) return [];
  const cfg = leaveCfgOf(s.settings);
  const quota = cfg.quotas.find((q) => usesQuota(q, cand.kind, s.settings.lists));
  const carried = (s.cadreGrants || []).reduce(
    (n, g) => (g.cid === cid && g.year === year && g.kind === 'carry' && g.quota === quota?.id ? n + g.days : n),
    0,
  );
  if (!quota || carried <= 0) return [];
  const all: CadreAbs[] = [...c.rest, { id: '', cid, kind: cand.kind, from: cand.from, to: cand.to, free: cand.free }];
  const early = all.reduce(
    (n, a) =>
      usesQuota(quota, a.kind, s.settings.lists)
        ? n + daysCharged(a, year + '-01-01', limit, cfg.count === 'working', s.settings)
        : n,
    0,
  );
  const lost = Math.max(0, carried - early);
  const left = quotaBalances(s, cid, year, all).find((b) => b.quota.id === quota.id)?.left ?? 0;
  if (!lost || left < 0 || left >= lost) return [];
  const until = dayMonth(rule.carryUntil);
  return [
    lost === 1 ? `Η 1 μέρα από πέρσι ίσχυε ως ${until}.` : `Οι ${daysTxt(lost)} μέρες από πέρσι ίσχυαν ως ${until}.`,
  ];
}

/**
 * @param cid - the member
 * @param cand - the leave as typed
 * @returns the warnings (none for a kind with no rule, a wrong range, or a correction of the same kind that is not longer)
 */
export function cadreLeaveNotes(s: NotesState, cid: string, cand: CadreLeaveCand): string[] {
  const id = cadreRuleIdOf(cand.kind, s.settings.lists);
  if (!id || cand.to < cand.from) return [];
  const old = cand.id ? (s.cadreAbs || []).find((a) => a.id === cand.id) : undefined;
  if (
    old &&
    cadreRuleIdOf(old.kind, s.settings.lists) === id &&
    daysBetween(cand.from, cand.to) <= daysBetween(old.from, old.to)
  )
    return [];
  const c: Ctx = {
    s,
    cid,
    cand,
    id,
    rule: cadreRuleOf(s.settings, id),
    name: SUBJECT[id],
    rest: keepOutside(s.settings, absOf(s, cid), cand),
  };
  return [...lengthNotes(c), ...placeNotes(c), ...yearNotes(c), ...twoMonthNotes(c), ...carryNotes(c)];
}
