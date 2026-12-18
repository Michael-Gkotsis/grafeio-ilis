// Judge a new leave against the rights and limits of a soldier (G1).
//
// Purpose: `leaveCheck` = warnings, the one reason a leave is NOT given, and how many days it goes over a limit.
// Does NOT: save the leave or ask the clerk anything (the window of a later PR does).
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: Michael 17/12: a man goes over a limit only when his card allows it (`Person.overOk`). Going over his own right
//   (days not earned yet) only warns.
// Covering test: test/leave-rules.test.ts.
import { daysBetween, type ISODate } from '../lib/dates';
import { shortName, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';
import { commonLimit, commonUsed, rightOf, usedDays } from './balance';
import { ruleOf } from './rules';

/** The answer: `warn` = lines to show, `block` = why the leave is not given (null = it may be given), `over` = days over a limit. */
export interface LeaveVerdict {
  warn: string[];
  block: string | null;
  over: number;
}

/** «κανονικής» for «Κανονική»: the genitive of a kind that ends in «ή»; other names stay as they are. */
const genitive = (name: string): string => (/ή$/.test(name) ? name.slice(0, -1).toLowerCase() + 'ής' : name);
const who = (p: Person | undefined): string => (p ? rankTxt(p) + ' ' + shortName(p) : '');

/**
 * `p` asks for leave of `key` from `from` to `to` (both days count). Lines, in order:
 *  - ΤΑΠ for a permanent resident: warn only;
 *  - more than he has earned (`rightOf` now, else the whole service): warn «ΣΤΡ ΝΙΚΑΣ Α.: με αυτή περνά τις 18 μέρες κανονικής κατά 2.»
 *    (before the end of his service: «… τις 12 μέρες κανονικής που κέρδισε ως τώρα κατά 4 (σε όλη τη θητεία 18).»);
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
  const rule = ruleOf(s.settings, key);
  const name = who(p);
  const n = Math.max(1, daysBetween(from, to));
  const used = usedDays(s, p, key, today, skipId);
  if (rule.earn.k === 'border' && p.resident)
    v.warn.push(name + ': μόνιμος κάτοικος της περιοχής, δεν δικαιούται ' + rule.name + '. Μπορείς να τη δώσεις.');
  const right = rightOf(s, p, key, today);
  const have = right.now ?? right.total;
  // A man who has not earned the whole service yet reads «που κέρδισε ως τώρα … (σε όλη τη θητεία 18)», so «τις 0 μέρες»
  // of a new man does not look like no right at all.
  const part = right.now !== null && right.total !== null && right.now < right.total;
  if (have !== null && used + n > have && !(rule.earn.k === 'border' && p.resident))
    v.warn.push(
      name +
        ': με αυτή περνά τις ' +
        have +
        ' μέρες ' +
        genitive(rule.name) +
        (part ? ' που κέρδισε ως τώρα' : '') +
        ' κατά ' +
        (used + n - have) +
        (part ? ' (σε όλη τη θητεία ' + right.total + ')' : '') +
        '.',
    );
  const limits: { text: string; over: number }[] = [];
  if (rule.max !== null && used + n > rule.max)
    limits.push({
      text: 'το όριο (' + rule.max + ' μέρες ' + genitive(rule.name) + ')',
      over: used + n - rule.max,
    });
  if (rule.inLimit) {
    const cap = commonLimit(s, p);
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
 * with no right or an unknown man. `left` never goes below 0, `after` may (the warning line says it).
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
  const right = rightOf(s, p, key, today);
  const have = right.now ?? right.total;
  if (have === null) return null;
  const used = usedDays(s, p, key, today, skipId);
  return { left: Math.max(0, have - used), after: have - used - Math.max(1, daysBetween(from, to)) };
}
