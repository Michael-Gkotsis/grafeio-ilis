// The night duties a member has in the schedule and on the posts, for the measures with a night limit or a partner.
//
// Purpose: `scheduleNights` (the `NightDuties` of measures.ts, read from `dutyIndex`).
// Does NOT: judge a rule (measures.ts) or count the duties of a month for the limits (dutyCount.ts).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: kept apart from measures.ts, which the carry of dutyCount.ts imports (no import cycle).
// @decision Michael 23/12 (proposal 14).
// Covering test: test/fek-measures.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { postBy } from '../duty/posts';
import { dutyIndex, type DayDuty } from './dutyCount';
import { dutyCfgOf, serviceOf } from './dutyCfg';
import { postNight, svcNight, type NightDuties } from './measures';

/** The night duties of one day, each with the id of its service ('' = a post with none). `ignore` = a duty to leave out. */
function nightsOn(s: AppState, x: DayDuty | undefined, ignore?: string): string[] {
  if (!x) return [];
  const roster = x.roster.flatMap((y) => {
    if (y.id === ignore) return [];
    const svc = serviceOf(dutyCfgOf(s.settings), y.svc)?.svc;
    return svc && svcNight(s.settings, svc) ? [svc.id] : [];
  });
  const seat = x.seat.flatMap((y) => {
    if (y.svc) return svcNight(s.settings, y.svc) ? [y.svc.id] : [];
    const post = y.k ? postBy(s, y.k) : undefined;
    return post && postNight(post) ? [''] : [];
  });
  return [...roster, ...seat];
}

/** The night duties of the saved schedule. Nothing is read until a rule asks. `ignore` = a duty of the schedule being changed. */
export function scheduleNights(s: AppState, ignore?: string): NightDuties {
  return {
    month(cid, ym, d, svc) {
      const days: [ISODate, DayDuty][] = [...(dutyIndex(s).get(cid) || [])];
      return days.reduce((n, [day, x]) => {
        if (!day.startsWith(ym)) return n;
        const ids = nightsOn(s, x, ignore);
        // the duty being judged does not count against itself
        return n + (day === d ? ids.filter((id) => id !== svc).length : ids.length);
      }, 0);
    },
    on: (cid, d) => nightsOn(s, dutyIndex(s).get(cid)?.get(d)).length > 0,
  };
}
