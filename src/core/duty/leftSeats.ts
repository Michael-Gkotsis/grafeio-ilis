// Seats whose holder is no longer here: out of the strength, deleted, or not known at all (improvement 2, Michael 01/01/2027).
//
// Purpose: `leftJudge` says why the holder of one seat is gone; `leftSeats` lists such seats of some days; `leftTitle`
//   is the plain title of a list that has one; `RuleBreak` is the row both this file and ruleBreaks.ts give.
// Does NOT: judge the duty rules (ruleBreaks.ts), change a seat, or look at the past (the caller passes today and later).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: with desks the «Εκτός δύναμης» of the people desk cannot empty the seats of the duty desk, and a unit learns only
//   from the next package that a company's man left; every screen said «πλήρης». One office on one PC empties the seats
//   in the same command, so it finds nothing here. Cheap on purpose (no `guardUnavailable`): «Σήμερα» walks every filled day.
// Covering test: test/left-seats.test.ts.
import { dm, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { belowIndex } from '../org/pool';
import { seatLeaves } from '../people/leaveGroup';
import { leavingMove, leavingText } from '../people/leaving';
import { cadreOf, personMap } from './indexes';
import { postsOn } from './posts';

/** One filled seat whose holder cannot keep it: the day, the seat key, the person and the reason. */
export interface RuleBreak {
  date: ISODate;
  /** The seat key (`Post.k`). */
  key: string;
  /** The person (`pid` > 0 a soldier, < 0 a cadre member who is out). */
  pid: number;
  /** The reason, in Greek. */
  why: string;
  /** True when he is out of the strength or deleted (not a broken duty rule). */
  left?: true;
}

const OUT = 'Εκτός δύναμης';
const outSince = (on: ISODate | undefined): string => (on ? OUT + ' από ' + dm(on) : OUT);

/** «1 θέση θέλει άλλο άτομο», «4 θέσεις θέλουν άλλο άτομο». True also for a list that mixes men who left and broken rules. */
export const leftTitle = (k: number): string => (k === 1 ? '1 θέση θέλει άλλο άτομο' : k + ' θέσεις θέλουν άλλο άτομο');

/**
 * Makes the judge of one state: `(date, seat key, pid)` → the reason the holder is gone, or null.
 * - Out of the strength: from the day he left; on that day only a seat he no longer holds (`seatLeaves`, his hour).
 * - A planned «Εκτός δύναμης…» counts from its day and hour, before the day comes.
 * - Deleted: on days after the delete, as one PC empties only those.
 * - A soldier of an office below is judged only when the state holds a person of that office (its pool is loaded).
 * - A cadre seat number that nobody has says nothing.
 * @see test/left-seats.test.ts
 */
export function leftJudge(s: AppState): (date: ISODate, k: string, pid: number) => string | null {
  const pm = personMap(s.people);
  const gone = new Map((s.gone ?? []).map((p) => [p.id, p] as const));
  let slots: Set<number | null> | null = null;
  const loaded = (slot: number): boolean => {
    slots ??= new Set([...s.people, ...gone.values()].map((p: Person) => belowIndex(p.id)));
    return slots.has(slot);
  };
  const deleted = (date: ISODate, p: Person): string | null => (p.deleted && date <= p.deleted ? null : 'Διαγράφηκε');
  return (date, k, pid) => {
    if (pid < 0) {
      const c = cadreOf(s, pid);
      if (!c) {
        const tomb = gone.get(pid);
        return tomb ? deleted(date, tomb) : null;
      }
      if (c.outOn && date < c.outOn) return null;
      // a member still in the strength with a day = a planned «Εκτός δύναμης…»
      if (c.active) return c.outOn ? 'Φεύγει από τη δύναμη ' + dm(c.outOn) : null;
      return outSince(c.outOn);
    }
    const p = pm.get(pid);
    if (p) {
      if (p.active) {
        // a planned «Εκτός δύναμης…» (it has an hour): one PC empties these seats at the press, another desk cannot
        const m = leavingMove(s, date, pid);
        return m?.at && seatLeaves(s, k, date, m.on, m.at) ? leavingText(m) : null;
      }
      if (p.outOn && !seatLeaves(s, k, date, p.outOn, p.outAt ?? '')) return null;
      return outSince(p.outOn);
    }
    const tomb = gone.get(pid);
    if (tomb) return deleted(date, tomb);
    const slot = belowIndex(pid);
    return slot === null || loaded(slot) ? OUT : null;
  };
}

/**
 * The seats of `days` held by someone who is gone, in the order of the days. Seats of a duty out of its days (`postsOn`)
 * are not listed.
 * @see test/left-seats.test.ts
 */
export function leftSeats(s: AppState, days: readonly ISODate[]): RuleBreak[] {
  const judge = leftJudge(s);
  return days.flatMap((date) => {
    const hits = Object.entries(s.guards[date] ?? {}).flatMap(([key, pid]): RuleBreak[] => {
      const why = pid ? judge(date, key, pid) : null;
      return why ? [{ date, key, pid, why, left: true }] : [];
    });
    if (!hits.length) return hits;
    const on = new Set(postsOn(s.settings, date).map((x) => x.k));
    return hits.filter((h) => on.has(h.key));
  });
}
