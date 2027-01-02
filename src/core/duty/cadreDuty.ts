// The duty of a cadre member on a day and its ΗΚΑΙ column: the one reader of «is he on a duty, and where does it count».
//
// Purpose: `cadreDutyOn` = the schedule of the cadre (`cadreDuties`) first, else his seat of the duties of the unit
//   (a «Μόνο στελέχη» service: `guards`, or the log of a joined state).
// Does NOT: read declared absences (core/cadre/cadre.ts does) or count the form (hkaiCount.ts).
// Owner layer: core/duty (no fs, no Electron, no React).
// Why: the ΗΚΑΙ counted a seat as a duty while «Στελέχη» said «Παρών»; both read this now (review 02/01/2027).
// Covering test: test/cadre-seat-state.test.ts.
import type { ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { svcColOf } from '../people/hkRows';
import { hkColOk, rosterCol } from './indexes';
import { postBy } from './posts';
import { type DutyCol, dutyColsOn } from './svcCol';

/** A duty of a cadre member on a day: the column it counts in, and the post when it is a seat. */
export interface CadreDayDuty {
  col: string;
  /** True when it comes from the schedule of the cadre; else from a seat. */
  roster: boolean;
  /** The post label of the seat ('' when unknown). */
  label: string;
}

const seated = (s: Pick<AppState, 'guards' | 'dutyLog'>, pid: number, d: ISODate): boolean =>
  Object.values(s.guards[d] ?? {}).includes(pid) || !!s.dutyLog[d]?.some((e) => e.pid === pid);

/**
 * The label of the seat that gave the column (the last one, as `dutyColsOn` takes the last). A joined state has no
 * seats: the entry that carries the column carries the label of its office too.
 */
export function seatLabel(s: AppState, pid: number, d: ISODate, col: string): string {
  const posts = Object.entries(s.guards[d] ?? {}).flatMap(([k, id]) => {
    const p = id === pid ? postBy(s, k) : undefined;
    return p && svcColOf(p.kind, p.hkCol, s.settings.lists) === col ? [p.label] : [];
  });
  return posts[posts.length - 1] ?? s.dutyLog[d]?.find((e) => e.pid === pid && e.hk && e.l)?.l ?? '';
}

/**
 * The duty of the cadre member `c` on `d`, or undefined. A schedule duty with a column wins over a seat.
 * @param onDuty `dutyColsOn(s, d)` when the caller has it (a loop over many members)
 */
export function cadreDutyOn(
  s: AppState,
  c: Cadre,
  d: ISODate,
  onDuty?: Map<number, DutyCol>,
): CadreDayDuty | undefined {
  const roster = rosterCol(s, c.id, d);
  if (roster) return { col: hkColOk(roster, s.settings.lists), roster: true, label: '' };
  if (c.pid == null || (!onDuty && !seated(s, c.pid, d))) return undefined;
  const dk = (onDuty ?? dutyColsOn(s, d)).get(c.pid);
  if (!dk) return undefined;
  const col = hkColOk(dk.col, s.settings.lists);
  return { col, roster: false, label: seatLabel(s, c.pid, d, dk.col) };
}
