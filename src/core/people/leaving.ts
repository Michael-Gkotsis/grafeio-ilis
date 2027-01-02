// A planned departure of a soldier (unit mode): from its day he is out of the strength, so he takes no duty.
//
// Purpose: `leavingBlock`, the reason the duty rules give for a soldier whose «φεύγει» move applies on or before a day;
//   `leavingMove` = that move (leftSeats.ts reads its hour), `leavingText` = its words.
// Does NOT: apply the move (core/commands/handlers/unitMoves.ts) or clear the posts.
// Owner layer: core/people (pure; no fs, Electron or React).
// Why: the move applies on the morning of its day and takes the soldier off every post from then; the auto-fill and
//   the manual picker must not put him back (check Π6, 25/11).
//   A future «ημ. εισαγωγής» blocks the days before it too, in unit and centre mode (fairness audit 4/12, problem 1).
// Covering tests: test/elegxos-2611-p6-leaving.test.ts, test/arrival-date.test.ts.
import { isUnit } from '../model/mode';
import type { ISODate } from '../lib/dates';
import type { Move, Person } from '../model/person';
import type { AppState } from '../model/state';

// Index per people array, only of the people with waiting moves: the fill calls this thousands of times.
const waitingIdx = new WeakMap<readonly Person[], Map<number, Move[]>>();

function waitingMoves(people: readonly Person[]): Map<number, Move[]> {
  let idx = waitingIdx.get(people);
  if (idx) return idx;
  idx = new Map();
  for (const p of people) {
    const waiting = (p.moves || []).filter((m) => !m.done);
    waiting.sort((a, b) => a.on.localeCompare(b.on));
    if (waiting.length) idx.set(p.id, waiting);
  }
  waitingIdx.set(people, idx);
  return idx;
}

// Arrival day per soldier (inOn), for the soldiers who did not come back from a move: for those inOn is the day of
// return, not the first arrival (as core/statuses/imer.ts outCell). Index per people array, like waitingIdx.
const arriveIdx = new WeakMap<readonly Person[], Map<number, ISODate>>();

// The one rule of «came back from a move»: a departure before `inOn` makes it the return day, so it is not an arrival. A
// departure after it leaves it the arrival: the days before he came are still not his.
const arrivalOf = (p: Person): ISODate | undefined =>
  p.inOn && !p.moves?.some((m) => m.dir === 'out' && m.done && !m.st && m.on <= (p.inOn as ISODate)) ? p.inOn : undefined;

/**
 * True when the soldier has not arrived on day `d`: his arrival day (`inOn`) is after `d`. He counts in the strength from
 * that day, not from the day he was written. False for a soldier who came back from a move (his `inOn` is the return).
 * @decision Michael 4/12 (Q4): the numbers and lists of one day leave him out before his arrival day.
 * @see test/arrival-date.test.ts
 */
export const notYet = (p: Person, d: ISODate): boolean => {
  const a = arrivalOf(p);
  return !!a && d < a;
};

function arrivals(people: readonly Person[]): Map<number, ISODate> {
  let idx = arriveIdx.get(people);
  if (idx) return idx;
  idx = new Map();
  for (const p of people) {
    const a = arrivalOf(p);
    if (a) idx.set(p.id, a);
  }
  arriveIdx.set(people, idx);
  return idx;
}

/**
 * «Δεν έχει έρθει ακόμα (έρχεται 15/12)» before the arrival day of the soldier (unit and centre).
 * «Φεύγει από τη δύναμη 05/12 (μετάθεση: 2 ΤΘ)»: the reason when a «φεύγει» move of the soldier applies on or before
 * `date` and no later «ξαναμπαίνει» of his own comes before the day (unit only). Null for cadre (pid ≤ 0) and when
 * nothing applies.
 */
export function leavingBlock(s: Pick<AppState, 'people' | 'settings'>, date: ISODate, pid: number): string | null {
  const arr = pid > 0 ? arrivals(s.people).get(pid) : undefined;
  if (arr && date < arr) return 'Δεν έχει έρθει ακόμα (έρχεται ' + arr.slice(8) + '/' + arr.slice(5, 7) + ')';
  const out = leavingMove(s, date, pid);
  return out && leavingText(out);
}

/** The waiting «φεύγει» move that applies to the soldier on `date` (the rule of `leavingBlock`), or null. */
export function leavingMove(s: Pick<AppState, 'people' | 'settings'>, date: ISODate, pid: number): Move | null {
  if (pid <= 0) return null;
  const all = waitingMoves(s.people).get(pid);
  // PR 2.1: outside unit mode only a move of «Εκτός δύναμης…» (it has an hour, `at`) blocks; an old waiting move does not
  const moves = isUnit(s.settings) ? all : all?.filter((m) => m.at);
  if (!moves?.length) return null;
  let out: Move | null = null;
  for (const m of moves) {
    if (m.on > date) break;
    out = m.dir === 'out' ? m : null;
  }
  return out;
}

/** «Φεύγει από τη δύναμη 05/12 (μετάθεση: 2 ΤΘ)». */
export function leavingText(out: Move): string {
  const why = [out.why, out.where].filter(Boolean).join(': ');
  return 'Φεύγει από τη δύναμη ' + out.on.slice(8) + '/' + out.on.slice(5, 7) + (why ? ' (' + why + ')' : '');
}
