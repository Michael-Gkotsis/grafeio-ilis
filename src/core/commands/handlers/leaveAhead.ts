// What a departure on a LATER day clears at once: the seats and exits of the man from the day he leaves.
//
// Purpose: `clearAhead` empties them (up to the day before a return) and `clearedText` says it; «Εκτός δύναμης…», «Κίνηση
//   δύναμης» and «Απόλυση ΕΣΣΟ» use the same words.
// Does NOT: write the move or apply it (unitMoves.ts, leaveStrength.ts); bring anything back when a move is cancelled.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: the seats stayed with a man who is not there that day until the day itself came (bug of 2/1/2027).
// Covering test: test/strength-day-moves.test.ts.
import { addDays, dm, type ISODate } from '../../lib/dates';
import { leaveExits, leaveSeatsFrom, type LeaveSeat } from '../../people/leaveGroup';
import type { AppState } from '../../model/state';
import { setGuard } from '../guards';

const NAMED = 4; // seats named in the text; the rest is «και N ακόμα»

/** One man who goes: from `on` (`at` = the hour, '' = the whole day) up to the day before `back`. */
export interface Going {
  pid: number;
  on: ISODate;
  at: string;
  back?: ISODate;
}

export interface Cleared {
  state: AppState;
  seats: LeaveSeat[];
  /** How many exits went or end earlier. */
  exits: number;
}

function clearOne(s: AppState, g: Going, today: ISODate): Cleared {
  const ids = new Set([g.pid]);
  const seats = leaveSeatsFrom(s, ids, g.on, g.at, today).filter((x) => !g.back || x.date < g.back);
  const state = seats.reduce((w, x) => setGuard(w, x.date, x.k, null), s);
  const all = leaveExits(state, ids, g.on, today);
  // with a return, an exit from that day on stays
  const drop = new Set(all.drop.filter((id) => !g.back || state.statuses.some((x) => x.id === id && x.from < g.back!)));
  const trim = new Set(all.trim);
  const from = g.on > today ? g.on : today;
  if (!drop.size && !trim.size) return { state, seats, exits: 0 };
  const statuses = state.statuses
    .filter((x) => !drop.has(x.id))
    .map((x) => (trim.has(x.id) ? { ...x, to: addDays(from, -1), open: false } : x));
  return { state: { ...state, statuses }, seats, exits: drop.size + trim.size };
}

/** Empties the seats and ends the exits of each man who goes. */
export function clearAhead(s: AppState, going: Going[], today: ISODate): Cleared {
  return going.reduce<Cleared>(
    (acc, g) => {
      const r = clearOne(acc.state, g, today);
      return { state: r.state, seats: [...acc.seats, ...r.seats], exits: acc.exits + r.exits };
    },
    { state: s, seats: [], exits: 0 },
  );
}

/** « · αδειάζουν 2 θέσεις: Θ1α 15/01, … · έξοδοι που φεύγουν 1»; '' when nothing was cleared. */
export function clearedText(seats: LeaveSeat[], exits: number): string {
  const named = [...seats]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, NAMED)
    .map((x) => x.label + ' ' + dm(x.date));
  const seatsTxt = seats.length
    ? ' · αδειάζουν ' +
      seats.length +
      (seats.length === 1 ? ' θέση: ' : ' θέσεις: ') +
      named.join(', ') +
      (seats.length > NAMED ? ' και ' + (seats.length - NAMED) + ' ακόμα' : '')
    : '';
  return seatsTxt + (exits ? ' · έξοδοι που φεύγουν ' + exits : '');
}
