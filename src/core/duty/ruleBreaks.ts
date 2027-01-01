// Seats that hold a soldier the rules forbid now («Θέσεις που σπάνε κανόνα», sim findings P-160, P-167).
//
// Purpose: `ruleBreaks` lists the FILLED seats of some days whose soldier breaks a HARD rule today: the same reasons
//   the person picker refuses (`guardUnavailable`: leave or medical hours, «Ποιος κάνει τι» / Σ.Ι. / «Καμία υπηρεσία»,
//   rest and holiday rules, the limit of duties, a second duty that does not fit). On a seat of a «Ίδια άτομα» duty the
//   limit of duties alone is not a break (P-218, Michael 7/12).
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
import { leftJudge, type RuleBreak } from './leftSeats';
import { postsOn } from './posts';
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
      // P-218 (a): a man of a «Ίδια άτομα» team over the limit of duties is no break: the user accepted it when he
      // made the team, and only he changes a team
      const why = stayPos(post.stay, date)
        ? withoutLimit(() => guardUnavailable(s, date, pid, post.k, idx))
        : guardUnavailable(s, date, pid, post.k, idx);
      if (why) out.push({ date, key: post.k, pid, why });
    }
  }
  return out;
}
