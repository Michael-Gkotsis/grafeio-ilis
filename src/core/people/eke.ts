// «Σε ΕΚΕ», training for a specialty in unit mode: the state on a day, the checks, the badge.
// Purpose: `ekeState`, `ekeWhy`, `cleanEke`, `ekeBadge` (re-exported by unitMode.ts).
// Does NOT: touch duties, outs or the ΗΚΑΙ, or save anything (command `setEke`).
// Owner layer: core/people. Why: a separate file, so that rosterLists.ts (filter `eke`) and unitMode.ts do not import each other.
// Covering test: test/eke.test.ts.
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';

// «Σε ΕΚΕ», training for a specialty (Michael 24/11): the soldier comes to the unit for a period (from–to, `to` optional).
// The specialty trained is `eid`. Information only: a badge in the list, a filter and columns in Έντυπα; it does not touch duties, outs or the ΗΚΑΙ.
export type EkeState = 'now' | 'soon' | 'none';
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** now: valid on the day; soon: starts later; none: has none or it ended. Without «from» (only «to») it holds from the start up to «to». */
export function ekeState(p: Pick<Person, 'eke'>, day: ISODate): EkeState {
  const e = p.eke;
  if (!e || (!e.from && !e.to)) return 'none';
  if (e.from && e.from > day) return 'soon';
  return !e.to || day <= e.to ? 'now' : 'none';
}
/** Why these days are not accepted (empty = fine): a wrong format or a day that does not exist, «to» before «from». */
export function ekeWhy(from?: string | null, to?: string | null): string {
  const bad = (v: string) => {
    const t = new Date(v + 'T12:00:00Z');
    return !ISO_DAY.test(v) || Number.isNaN(+t) || t.toISOString().slice(0, 10) !== v;
  };
  for (const v of [from, to]) if (v && bad(v)) return 'Λάθος ημερομηνία στην ΕΚΕ';
  return from && to && from > to ? 'Το «Έως» της ΕΚΕ δεν μπορεί να είναι πριν από το «Από»' : '';
}
/** The ΕΚΕ as it is stored: only what has a value; nothing = no ΕΚΕ. */
export const cleanEke = (from?: string | null, to?: string | null): Person['eke'] =>
  from || to ? { ...(from ? { from: from as ISODate } : {}), ...(to ? { to: to as ISODate } : {}) } : undefined;
/** The badge next to the name: «ΕΚΕ έως 12/12» (now), «ΕΚΕ από 07/12» (starts later), «ΕΚΕ» (now, no end); nothing when it ended or there is none. */
export function ekeBadge(p: Pick<Person, 'eke'>, day: ISODate): { text: string; now: boolean } | null {
  const st = ekeState(p, day);
  if (st === 'none') return null;
  const e = p.eke as NonNullable<Person['eke']>;
  const short = (d: ISODate) => d.slice(8) + '/' + d.slice(5, 7);
  return st === 'soon'
    ? { text: 'ΕΚΕ από ' + short(e.from as ISODate), now: false }
    : { text: e.to ? 'ΕΚΕ έως ' + short(e.to) : 'ΕΚΕ', now: true };
}
