// The leaves that ended today, for the box «Τέλος άδειας σήμερα» of «Σήμερα» (PR 3.1, P-136, Q4).
// Purpose: `endedToday` lists the men whose leave ended today at an hour that has passed and who have no answer yet;
//   `seenAdd` / `seenIds` keep «Γύρισε» (came back, nothing to do) in the optional pref `endSeen`; `notBackParams` = what
//   «Δεν γύρισε…» gives the declaration dialog (ADK from the end day and hour).
// Does NOT: change the automatic count (a man whose leave ended counts present by itself, Michael's choice) or write.
// Owner layer: renderer/pages/today. Why: 26 leaves ended at 20:00 and nothing asked «did they all come back?».
// Covering test: test/pr31-returns-core.test.ts.
import { TYPES, type AppState, type Person, type Status } from '../../../../shared/domain';
import { mins } from '../../../../shared/hours';
import { hasTimes } from '../../../../shared/hours';
import { awayNow, strengthOn } from '../../../../shared/rules';
import type { RouteParams } from '../../../shared/model';

/** One man whose leave ended today. */
export interface EndedRow {
  st: Status;
  p: Person;
  /** «HH:MM», the hour the leave ended. */
  at: string;
}

/**
 * The leaves of men in the strength that ended TODAY at an hour up to `nowM`, in the order of the hour. A man leaves the
 * list when he has another absence that still holds (he did not come back and was declared), or when the user said he came
 * back (`seen`).
 * @param seen - ids from `seenIds`
 * @param nowM - minutes since midnight, local time
 */
export function endedToday(s: AppState, today: string, nowM: number, seen: ReadonlySet<string>): EndedRow[] {
  const people = new Map(strengthOn(s, today).map((p) => [p.id, p]));
  return s.statuses
    .filter(
      (x) =>
        TYPES[x.type].cat === 'abs' &&
        hasTimes(x.type) &&
        !x.pending &&
        !x.open &&
        x.to === today &&
        !!x.toTime &&
        mins(x.toTime) <= nowM &&
        people.has(x.pid) &&
        !seen.has(x.id) &&
        !s.statuses.some(
          (y) => y !== x && y.pid === x.pid && !y.pending && TYPES[y.type].away && awayNow(y, today, nowM),
        ),
    )
    .map((st) => ({ st, p: people.get(st.pid)!, at: st.toTime! }))
    .sort((a, b) => a.at.localeCompare(b.at) || a.p.last.localeCompare(b.p.last, 'el'));
}

/** The ids kept in `endSeen` for `today` (a pref of another day counts for nothing). */
export function seenIds(endSeen: string | undefined, today: string): Set<string> {
  const [day, list = ''] = (endSeen ?? '').split(':');
  return new Set(day === today && list ? list.split(',') : []);
}

/** The new value of `endSeen` with `ids` added for `today`. */
export const seenAdd = (endSeen: string | undefined, today: string, ids: string[]): string =>
  today + ':' + [...new Set([...seenIds(endSeen, today), ...ids])].join(',');

/** The params of `nav.declare` for «Δεν γύρισε…»: an unexcused absence from the day and hour the leave ended. */
export const notBackParams = (r: EndedRow, today: string): RouteParams => ({
  pids: [r.p.id],
  type: 'ADK',
  from: today,
  fromTime: r.at,
});
