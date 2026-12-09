// «Σήμερα» after days away: what ended since the last time the app was used, and who came back.
// Purpose: `sinceDay` (the first day to look at) and `cameBack` (soldiers whose leave ended in that window), so the card
//   «Λήγουν» names the records that ended and the men who came back at the weekend (P-105 a, b).
// Does NOT: read the store, draw anything or change a record; the expired records come from `scanRecords` (view.ts).
// Owner layer: renderer/pages/today. Why: «Έληξαν και αφαιρέθηκαν 2 καταχωρήσεις» named nobody, and a man who came back
//   from leave was not named at all.
// Covering test: test/pr29-today-ended.test.ts.
import { TYPES, type AppState, type AuditEntry, type Person, type Status } from '../../../../shared/domain';
import { addDays, type ISODate } from '../../../../shared/dates';
import { live } from '../../../../shared/ranks';

/** The longest look back, in days (a leave that ended a month ago is not news). */
export const LOOK_BACK = 7;

/**
 * The first day «Σήμερα» looks at for things that ended: the day of the last real action of the previous session
 * (`id <= seenUntil`, not an automatic one), else yesterday; never more than {@link LOOK_BACK} days back.
 * @param audit - the audit list of the store
 * @param seenUntil - the id of the last action seen in the previous session
 * @param today - ISODate, local app time
 */
export function sinceDay(audit: AuditEntry[], seenUntil: number, today: ISODate): ISODate {
  const yesterday = addDays(today, -1);
  const last = audit
    .filter((e) => e.id <= seenUntil && e.source !== 'auto')
    .reduce<AuditEntry | undefined>((a, e) => (!a || e.id > a.id ? e : a), undefined);
  const floor = addDays(today, -LOOK_BACK);
  const day = last ? last.day : yesterday;
  return [floor, yesterday, day].sort()[1];
}

/**
 * The soldiers whose leave (or any absence that is not an exit) ended from `since` up to yesterday and who are not away
 * on another status today: they came back while nobody looked.
 * @param state - the app state
 * @param pm - people by id
 * @param today - ISODate, local app time
 * @param since - the result of {@link sinceDay}
 */
export function cameBack(state: AppState, pm: ReadonlyMap<number, Person>, today: ISODate, since: ISODate): Status[] {
  const yesterday = addDays(today, -1);
  const seen = new Set<number>();
  const all = live(state);
  return all
    .filter((s) => TYPES[s.type].cat === 'abs' && !s.open && !s.pending && s.to >= since && s.to <= yesterday)
    .filter((s) => pm.get(s.pid)?.active)
    .sort((a, b) => a.to.localeCompare(b.to))
    .filter((s) => {
      // away again on a longer status: not back
      if (
        all.some((x) => x.pid === s.pid && TYPES[x.type].cat === 'abs' && x.from <= today && (x.open || x.to >= today))
      )
        return false;
      if (seen.has(s.pid)) return false;
      seen.add(s.pid);
      return true;
    });
}
