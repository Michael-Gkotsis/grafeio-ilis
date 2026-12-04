// The duty seats a move out of the strength would empty.
//
// Purpose: `moveSeats` lists the seats (day + post) of a soldier that disappear when an `addMove` out is applied, for the
//   warning in the «Κίνηση δύναμης…» dialog and the toast button «Βρες αντικαταστάτη».
// Does NOT: write the rules again or change the state: it runs the same `addMove` command on a copy and compares the seats.
// Owner layer: core/people (pure: no fs, no Electron, no React); it may import core/commands because no command imports it.
// Why: Michael 4/12 (Q3): a soldier who leaves used to lose his seats with no word to the user. For a move on a later day the
//   command runs with `today` = that day, because that is when the seats empty.
// Covering test: test/move-seats.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { apply, type Command } from '../commands';
import { postBy } from '../duty/posts';

/** One emptied seat: the day, the post key and the post label. */
export interface MoveSeat {
  date: ISODate;
  k: string;
  label: string;
}

/**
 * The seats of `cmd.pid` from `today` on that the move empties, sorted by day then label. Empty for a return (`dir: 'in'`)
 * or a move the command refuses (the screen shows that error on its own).
 * @see test/move-seats.test.ts
 */
export function moveSeats(s: AppState, cmd: Extract<Command, { t: 'addMove' }>, today: ISODate): MoveSeat[] {
  if (cmd.dir !== 'out') return [];
  let next: AppState;
  try {
    next = apply(s, cmd, { today: cmd.on > today ? cmd.on : today, newId: () => 'sim' }).state;
  } catch {
    return [];
  }
  const out: MoveSeat[] = [];
  for (const d of Object.keys(s.guards)) {
    if (d < today) continue;
    for (const [k, pid] of Object.entries(s.guards[d])) {
      if (pid === cmd.pid && next.guards[d]?.[k] !== pid) out.push({ date: d, k, label: postBy(s, k)?.label || k });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label, 'el'));
}
