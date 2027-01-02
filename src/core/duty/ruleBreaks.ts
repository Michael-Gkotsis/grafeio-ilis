// Seats that hold a soldier the rules forbid now («Θέσεις που σπάνε κανόνα», sim findings P-160, P-167).
//
// Purpose: `ruleBreaks` lists the FILLED seats of some days whose soldier breaks a HARD rule today: the same reasons
//   the person picker refuses (`guardUnavailable`: leave or medical hours, «Ποιος κάνει τι» / Σ.Ι. / «Καμία υπηρεσία»,
//   rest rules, the limit of duties, a second duty that does not fit). The warned last choices of the fill are no break:
//   a recent holiday, and the limit of duties when nobody else can take the seat. On a seat of a «Ίδια άτομα» duty the
//   limit is never a break (P-218, Michael 7/12).
//   A seat whose holder is out of the strength or deleted (soldier or cadre) is listed first of all (`leftSeats.ts`).
// Does NOT: judge the warnings that are only a note (`noWeaponWarn`, `strictOnly`, `lastResort`, `statusWarn`), judge the rules of cadre
//   seats (a seat of a cadre member has its own schedule and fill, `core/cadre`), change anything or look at the
//   past (the caller passes the days).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: a rule can change after a month was filled (e.g. Σ.Ι. Ι4 «Δεν κάνει Λ/Υ – Δ/Υ»): the seat stays full, so the screens
//   said «πλήρης ✓». The duty index is built once for all the days (hot path: a month x every seat). The person is
//   judged for the seat he holds: `guardUnavailable` already skips the seat `k` itself when it looks for another duty.
// Covering test: test/rule-breaks.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { guardUnavailable } from './dutyCheck';
import { dutyIndexOf } from './dutyIndex';
import { withoutLimit } from './dutyLimit';
import { dutyPool } from './indexes';
import { leftJudge, type RuleBreak } from './leftSeats';
import { postsOn } from './posts';
import type { Post } from '../model/duty';
import { stayPos } from './stay';

export type { RuleBreak } from './leftSeats';

/**
 * The filled seats of `days` (ISODates) whose holder is gone, and the soldier seats that break a hard rule now, in the
 * order of the days and of the seats. Seats of a duty out of its days (`postsOn`) are not looked at; a cadre member who
 * is in the strength is not judged.
 * @see test/rule-breaks.test.ts
 */
export function ruleBreaks(s: AppState, days: readonly ISODate[]): RuleBreak[] {
  const out: RuleBreak[] = [];
  const idx = dutyIndexOf(s);
  const left = leftJudge(s);
  // the fill takes a man with a recent holiday, with a warning, when the others are not enough
  const lax: AppState = { ...s, rules: { ...s.rules, noConsecHol: false } };
  for (const date of days) {
    const g = s.guards[date];
    if (!g) continue;
    for (const post of postsOn(s.settings, date)) {
      const pid = g[post.k];
      if (!pid) continue;
      const gone = left(date, post.k, pid);
      if (gone) {
        out.push({ date, key: post.k, pid, why: gone, left: true });
        continue;
      }
      if (pid < 0) continue;
      const why = brokenRule(lax, date, pid, post, idx);
      if (why) out.push({ date, key: post.k, pid, why });
    }
  }
  return out;
}

/**
 * The rule the holder of a seat breaks, or null. `lax` is the state without the holiday rule. The limit of duties alone
 * counts only while somebody else could take the seat (else the fill had no other choice).
 * @decision Michael 7/12 (P-218 a): on a «Ίδια άτομα» seat the limit never counts (only he changes a team).
 */
function brokenRule(lax: AppState, date: ISODate, pid: number, post: Post, idx: Map<number, Set<ISODate>>) {
  const why = guardUnavailable(lax, date, pid, post.k, idx);
  if (!why) return null;
  const hard = withoutLimit(() => guardUnavailable(lax, date, pid, post.k, idx));
  if (hard) return why;
  if (stayPos(post.stay, date)) return null;
  const other = dutyPool(lax).some((p) => p.id !== pid && !guardUnavailable(lax, date, p.id, post.k, idx));
  return other ? why : null;
}
