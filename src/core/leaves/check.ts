// Judge a new leave against the rights and limits of a soldier (G1).
//
// Purpose: `leaveCheck` = warnings, the one reason a leave is NOT given, and how many days it goes over a limit.
// Does NOT: save the leave or ask the clerk anything (the window of a later PR does).
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: Michael 17/12: a man goes over a limit only when his card allows it (`Person.overOk`). Going over his own right
//   (days not earned yet) only warns.
// Covering test: test/leave-rules.test.ts.
import { addDays, daysBetween, dmy, type ISODate } from '../lib/dates';
import { shortName, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';
import { commonLimit, commonUsed, rightOf, ruleFor, usedDays, yearFor, type Right } from './balance';
import type { YearSpan } from './sets';

/** The answer: `warn` = lines to show, `block` = why the leave is not given (null = it may be given), `over` = days over a limit. */
export interface LeaveVerdict {
  warn: string[];
  block: string | null;
  over: number;
}

/** «κανονικής» for «Κανονική»: the genitive of a kind that ends in «ή»; other names stay as they are. */
const genitive = (name: string): string => (/ή$/.test(name) ? name.slice(0, -1).toLowerCase() + 'ής' : name);
type Core = Pick<AppState, 'statuses' | 'people' | 'settings'>;
const who = (p: Person | undefined): string => (p ? rankTxt(p) + ' ' + shortName(p) : '');

/** The days of a leave that fall in one leave year (`year`), with the right and the days used of that year. */
interface Part {
  year: YearSpan | null;
  n: number;
  used: number;
  right: Right;
}

/**
 * The leave cut by leave year: one part (`year` null) for a rule over his whole service; a leave over New Year gives two. A year that
 * does not hold `today` is judged with its whole right.
 */
function partsOf(s: Core, p: Person, key: string, days: [ISODate, ISODate], today: ISODate, skipId?: string): Part[] {
  const [from, to] = days;
  const out: Part[] = [];
  for (let day = from; ; ) {
    const year = yearFor(s, p, key, day);
    const ref = !year || (today >= year.from && today <= year.to) ? today : year.to;
    const end = year && year.to < to ? year.to : to;
    out.push({
      year,
      n: Math.max(1, daysBetween(day, end)),
      used: usedDays(s, p, key, today, skipId, year),
      right: rightOf(s, p, key, ref),
    });
    if (end >= to) return out;
    day = addDays(end, 1);
  }
}

/** « του 2026», « του έτους από 10/02/2026» (ΟΒΑ), '' for a rule over the whole service. */
const yearWords = (y: YearSpan | null): string =>
  !y ? '' : y.from.endsWith('-01-01') ? ' του ' + y.from.slice(0, 4) : ' του έτους από ' + dmy(y.from);

/** The warning of a part that goes over the right (see `leaveCheck`), or null. */
function overRight(part: Part, name: string, kind: string): string | null {
  const { right, used, n, year } = part;
  const have = right.now ?? right.total;
  // A man who has not earned the whole service yet reads «που κέρδισε ως τώρα … (σε όλη τη θητεία 18)», so «τις 0 μέρες»
  // of a new man does not look like no right at all.
  const some = right.now !== null && right.total !== null && right.now < right.total;
  if (have === null || used + n <= have) return null;
  return (
    name +
    ': με αυτή περνά τις ' +
    have +
    ' μέρες ' +
    genitive(kind) +
    yearWords(year) +
    (some ? ' που κέρδισε ως τώρα' : '') +
    ' κατά ' +
    (used + n - have) +
    (some ? (year ? ' (σε όλο το έτος ' : ' (σε όλη τη θητεία ') + right.total + ')' : '') +
    '.'
  );
}

/**
 * `p` asks for leave of `key` from `from` to `to` (both days count). Lines, in order:
 *  - ΤΑΠ for a permanent resident: warn only;
 *  - more than he has earned (`rightOf` now, else the whole service): warn «ΣΤΡ ΝΙΚΑΣ Α.: με αυτή περνά τις 18 μέρες κανονικής κατά 2.»
 *    (before the end of his service: «… τις 12 μέρες κανονικής που κέρδισε ως τώρα κατά 4 (σε όλη τη θητεία 18).»);
 *    A rule that counts by the year (ΕΠΟΠ, ΟΒΑ) is judged for each leave year: «… τις 30 μέρες κανονικής του 2026 κατά 2.»;
 *  - over «Το πολύ» of the kind or over the common limit: a block «… Δεν έχει άδεια να περάσει το όριο.», or, when his card has
 *    `overOk` (and `over` is within its `days`), a warn «… (επιτρέπεται: <why>)».
 * `block` holds the first blocking line. An unknown pid gives no limit line (no person, no card).
 * `skipId` = the status a window is changing (Διόρθωση, Παράταση): its days are not counted twice.
 *
 * The block is for the WINDOWS only (Δήλωση, Αιτήσεις): the commands `declare`, `decideRequest`, `approveMany` and every import
 * NEVER refuse a leave because of a limit, so an Excel read-back never loses a leave. Michael 17/12: «each person can go
 * through the limit if allowed so».
 */
export function leaveCheck(
  s: Pick<AppState, 'statuses' | 'people' | 'settings'>,
  pid: number,
  key: string,
  from: ISODate,
  to: ISODate,
  today: ISODate,
  skipId?: string,
): LeaveVerdict {
  const p = s.people.find((x) => x.id === pid);
  const v: LeaveVerdict = { warn: [], block: null, over: 0 };
  if (!p) return v;
  const rule = ruleFor(s, p, key);
  const name = who(p);
  const n = Math.max(1, daysBetween(from, to));
  const parts = partsOf(s, p, key, [from, to], today, skipId);
  const resident = rule.earn.k === 'border' && p.resident;
  if (resident)
    v.warn.push(name + ': μόνιμος κάτοικος της περιοχής, δεν δικαιούται ' + rule.name + '. Μπορείς να τη δώσεις.');
  if (!resident) v.warn.push(...parts.map((x) => overRight(x, name, rule.name)).filter((x): x is string => x !== null));
  const limits: { text: string; over: number }[] = [];
  const top = rule.max;
  if (top !== null)
    limits.push(
      ...parts
        .filter((x) => x.used + x.n > top)
        .map((x) => ({
          text: 'το όριο (' + top + ' μέρες ' + genitive(rule.name) + yearWords(x.year) + ')',
          over: x.used + x.n - top,
        })),
    );
  const cap = commonLimit(s, p);
  if (rule.inLimit && cap !== null) {
    const taken = commonUsed(s, p, today, skipId);
    if (taken + n > cap) limits.push({ text: 'το κοινό όριο (' + cap + ')', over: taken + n - cap });
  }
  for (const l of limits) {
    v.over = Math.max(v.over, l.over);
    const line = name + ': με αυτή περνά ' + l.text + ' κατά ' + l.over;
    const ok = p.overOk && (p.overOk.days === undefined || l.over <= p.overOk.days);
    if (ok) v.warn.push(line + ' (επιτρέπεται: ' + p.overOk!.why + ').');
    else {
      v.warn.push(line + '. Δεν έχει άδεια να περάσει το όριο.');
      v.block = v.block || line + '. Δεν έχει άδεια να περάσει το όριο.';
    }
  }
  return v;
}

/** What is left of the right of one kind: `left` now and `after` this leave (can be below 0). */
export interface LeaveLeft {
  left: number;
  after: number;
}

/**
 * «μένουν N · με αυτή μένουν M» for a kind that has a right (days earned so far, else the whole service); null for a kind
 * with no right or an unknown man. For a rule by the year: the year of the first day. `left` never goes below 0, `after` may (the warning line says it).
 */
export function leaveLeft(
  s: Pick<AppState, 'statuses' | 'people' | 'settings'>,
  pid: number,
  key: string,
  from: ISODate,
  to: ISODate,
  today: ISODate,
  skipId?: string,
): LeaveLeft | null {
  const p = s.people.find((x) => x.id === pid);
  if (!p) return null;
  const { right, used, n } = partsOf(s, p, key, [from, to], today, skipId)[0];
  const have = right.now ?? right.total;
  return have === null ? null : { left: Math.max(0, have - used), after: have - used - n };
}
