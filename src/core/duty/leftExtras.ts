// What else still names a man who is gone, in the duties: a permanent post and cadre duties of the schedule.
//
// Purpose: `leftExtras` = one plain line for each, shown under the list of seats of an office with desks.
// Does NOT: change anything (only the user's press does) or judge a seat (leftSeats.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: «Εκτός δύναμης» / «Διαγραφή» of another desk is masked, so the duty desk keeps these records (improvement 2).
//   The screen asks only in an office with desks: one office on one PC stays as it was.
// Covering test: test/left-extras.test.ts.
import { dm, type ISODate } from '../lib/dates';
import { shortName } from '../model/person';
import type { AppState } from '../model/state';
import { dutyCfgOf, serviceOf } from '../cadre/dutyCfg';
import { seatMap } from './indexes';
import { postBy } from './posts';

const GONE = 'Διαγράφηκε';

/** The permanent posts whose person is out of the strength or deleted. */
function fixedLines(s: AppState): string[] {
  const names = seatMap(s);
  return Object.entries(s.settings.fixed ?? {}).flatMap(([k, pid]) => {
    const p = pid ? names.get(pid) : undefined;
    if (!p || p.active) return [];
    const why = p.deleted ? GONE : p.outOn ? 'Εκτός δύναμης από ' + dm(p.outOn) : 'Εκτός δύναμης';
    return ['Μόνιμη θέση ' + (postBy(s, k)?.label || k) + ': ' + shortName(p) + ' · ' + why];
  });
}

/** The cadre duties from `today` on of a member who is out (from his day) or no longer in the list. */
function cadreLines(s: AppState, today: ISODate): string[] {
  const cfg = dutyCfgOf(s.settings);
  const members = new Map((s.cadreList ?? []).map((c) => [c.id, c] as const));
  const tombs = new Map((s.gone ?? []).flatMap((p) => (p.cid ? [[p.cid, p] as const] : [])));
  return [...(s.cadreDuties ?? [])]
    .filter((x) => x.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((x) => {
      const c = members.get(x.cid);
      if (c && (c.active || (c.outOn && x.date < c.outOn))) return [];
      const name = c ? c.rank + ' ' + c.last : tombs.has(x.cid) ? shortName(tombs.get(x.cid)!) : 'στέλεχος';
      const why = !c ? GONE : c.outOn ? 'Εκτός δύναμης από ' + dm(c.outOn) : 'Εκτός δύναμης';
      const service = serviceOf(cfg, x.svc)?.svc.short || x.svc;
      return ['Υπηρεσία στελεχών ' + service + ' ' + dm(x.date) + ': ' + name + ' · ' + why];
    });
}

/**
 * The lines, permanent posts first.
 * @see test/left-extras.test.ts
 */
export function leftExtras(s: AppState, today: ISODate): string[] {
  return [...fixedLines(s), ...cadreLines(s, today)];
}
