// Who can take a new status on a day of the sample: in the strength, not away, not promised to a request.
//
// Purpose: `makeFree` and `freeMan`: the choice of the soldier for each event, so no command is refused.
// Does NOT: judge duties (the app's fill does).
// Owner layer: scripts (dev tool only).
// Why: the events are placed by a formula; without this two of them could fall on one man.
// Covering test: test/dev-offices-sample.test.ts.
import { addDays, type ISODate } from '../../src/core/lib/dates';
import type { Person } from '../../src/core/model/person';
import type { World } from './sampleRun';

export interface Free {
  /** Days a man is promised: a request waiting, or he is leaving. */
  held: { pid: number; from: ISODate; to: ISODate }[];
}

export const makeFree = (): Free => ({ held: [] });

function isFree(w: World, free: Free, p: Person, from: ISODate, to: ISODate): boolean {
  if (!p.active) return false;
  const lo = addDays(from, -1);
  const hi = addDays(to, 1);
  const away = w.s.statuses.some((s) => s.pid === p.id && s.from <= hi && (s.open || (s.to || s.from) >= lo));
  return !away && !free.held.some((h) => h.pid === p.id && h.from <= hi && h.to >= lo);
}

/** The first free man from place `offset` on, or null. */
export function freeMan(w: World, free: Free, offset: number, from: ISODate, to: ISODate): number | null {
  const n = w.s.people.length;
  for (let k = 0; k < n; k++) {
    const p = w.s.people[(offset + k) % n];
    if (isFree(w, free, p, from, to)) return p.id;
  }
  return null;
}
