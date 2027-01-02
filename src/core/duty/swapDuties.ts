// «Ανταλλαγή υπηρεσιών» (main #436, Michael 1/12, 7b): two cells of the calendar (or the action in the Θέσεις) exchange duty.
//
// Purpose: `swapPlan` (what changes and which rules break), `swapOnce` («Μετρά για 1» after the swap), `swapText` (history).
//   (a) two duties, same or another day: each one takes the seat of the other that day; (b) one duty and an EMPTY cell of
//   another soldier on the SAME day: the duty passes to him.
// Does NOT: write the state (the command `swapDuties` in core/commands/handlers/swapDuties.ts) or ask the user (renderer).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: the checks are the ones of «Ανταλλαγή» (`swapPosts`): `guardUnavailable` = status, capability, 2nd duty, rest, limit,
//   Σ.Ι./armed seat. The command and the dialog share this one plan, so the dialog shows what the command will do.
// Covering test: test/swap-duties-7b.test.ts.
import { dm, type ISODate } from '../lib/dates';
import { postTxt } from '../model/blocks';
import type { Post } from '../model/duty';
import type { Guards } from '../model/dutyRules';
import { shortName } from '../model/person';
import type { AppState } from '../model/state';
import { guardUnavailable } from './dutyCheck';
import { monthDuties, onceWho } from './dutyIndex';
import { dutyStats } from './dutyStats';
import { seatMap } from './indexes';
import { postBy, postsOn } from './posts';
import { stayPos } from './stay';
import { seatWishWarns } from './wishes';
import { lastResort, statusWarn } from './leaveHours';
import { needWarn, withNeed } from './needRule';
import { secondDuty } from './twoPerDay';
import { strictOnly } from './unarmed';
import { noWeaponWarn } from './weaponWarn';

/** One cell: the soldier, the day ('YYYY-MM-DD') and his seat that day; without `k` the cell is empty. */
export interface SwapCell {
  pid: number;
  date: ISODate;
  k?: string;
}
/** A seat on a day. */
export interface SwapSeat {
  date: ISODate;
  post: Post;
}
/** One per person: the duty he leaves (`from`) and the duty he takes (`to`); null = none. */
export interface SwapMove {
  pid: number;
  from: SwapSeat | null;
  to: SwapSeat | null;
}
/** The plan of a swap. */
export interface SwapPlan {
  /** Not possible even with a reason. */
  hard: string | null;
  /** Rules that break (they need a reason). */
  soft: string[];
  /** Days that are past (they need the unlock of the day). */
  past: ISODate[];
  moves: SwapMove[];
  /** The calendar after the swap. */
  guards: Guards | null;
  /** Holidays/weekends of each one (as the «Έλεγχος υπηρεσιών»). */
  hol: { pid: number; before: number; after: number }[];
  /** Duties of the month, for each month that changes. */
  month: { pid: number; ym: string; before: number; after: number }[];
  /** Seats with «Ίδια άτομα»: only this day changes, not the team of the period (main full check 4/12). */
  stay: string[];
  /** Wishes and «Όχι μαζί» the swap goes against: a warning line, never a block; missing = none. */
  warn?: string[];
  /** The soft warnings of the seat picker for each new seat (screen only, never in the history); missing = none. */
  notes?: string[];
}
const bad = (hard: string): SwapPlan => ({
  hard,
  soft: [],
  past: [],
  moves: [],
  guards: null,
  hol: [],
  month: [],
  stay: [],
});

// One line for each seat that leaves a «Ίδια άτομα» period; the same seat twice gives one line.
function stayLines(moves: SwapMove[]): string[] {
  const lines = moves.flatMap((m) => {
    const ps = m.from && stayPos(m.from.post.stay, m.from.date);
    if (!m.from || !ps) return [];
    return [
      `${m.from.post.label}: «Ίδια άτομα» ${dm(ps.start)}–${dm(ps.end)}. Αλλάζει μόνο η ${dm(m.from.date)}, τις άλλες μέρες μένει η ίδια ομάδα.`,
    ];
  });
  return [...new Set(lines)];
}

// The seat of a cell: null = empty cell; a text = the seat is not there any more (it changed after the click).
function seatOf(s: AppState, c: SwapCell, nm: (id: number) => string): Post | null | string {
  if (!c.k) return null;
  const post = postsOn(s.settings, c.date).find((x) => x.k === c.k);
  if (!post) return 'Η θέση ' + (postBy(s, c.k)?.label || c.k) + ' δεν υπάρχει ' + dm(c.date);
  if (s.guards[c.date]?.[c.k] !== c.pid)
    return nm(c.pid) + ': δεν έχει πια την υπηρεσία ' + post.label + ' ' + dm(c.date);
  return post;
}

// The soft warnings of each new seat, in the words and the order of the seat line of the Θέσεις (GuardBlocks.tsx).
function seatNotes(work: AppState, moves: SwapMove[], nm: (id: number) => string): string[] {
  return moves.flatMap(({ pid, to }) => {
    if (!to) return [];
    const { date, post } = to;
    const first =
      lastResort(work.statuses, date, pid, post, work.settings.lists) ||
      strictOnly(work, date, pid, post) ||
      statusWarn(work, date, pid) ||
      secondDuty(work, date, pid, post.k);
    const head = nm(pid) + ' (' + dm(date) + ', ' + post.label + '): ';
    return [withNeed(needWarn(work, date, pid, post), first), noWeaponWarn(work, pid, post)].flatMap((w) =>
      w ? [head + w] : [],
    );
  });
}

// The holidays and the duties of each month, before and after.
function counts(s: AppState, work: AppState, moves: SwapMove[], dates: ISODate[]): Pick<SwapPlan, 'hol' | 'month'> {
  const before = dutyStats(s),
    after = dutyStats(work);
  const hol = moves.map(({ pid }) => ({ pid, before: before.get(pid)?.hol || 0, after: after.get(pid)?.hol || 0 }));
  const month: SwapPlan['month'] = [];
  for (const m of moves)
    for (const d of new Set(dates)) {
      const ym = d.slice(0, 7);
      if (month.some((x) => x.pid === m.pid && x.ym === ym)) continue;
      const b = monthDuties(s, d, m.pid, undefined, true),
        a = monthDuties(work, d, m.pid, undefined, true);
      if (b !== a) month.push({ pid: m.pid, ym, before: b, after: a });
    }
  return { hol, month };
}

/**
 * The plan of a swap of the cells `a` and `b` (`today` = 'YYYY-MM-DD', for the past days). Two duties exchange seats;
 * a duty and an empty cell of another soldier on the same day: the duty passes to him.
 * @decision Michael 1/12 (main #436): the rules of «Ανταλλαγή»; a broken rule needs a reason, a past day the unlock.
 * @see test/swap-duties-7b.test.ts
 */
export function swapPlan(s: AppState, a: SwapCell, b: SwapCell, today: ISODate): SwapPlan {
  if (a.pid === b.pid) return bad('Διάλεξε δύο διαφορετικούς στρατιώτες');
  if (!a.k && !b.k) return bad('Κανένα από τα δύο κελιά δεν έχει υπηρεσία');
  const seats = seatMap(s);
  const nm = (id: number) => (seats.get(id) ? shortName(seats.get(id)!) : '?');
  const sa = seatOf(s, a, nm),
    sb = seatOf(s, b, nm);
  if (typeof sa === 'string') return bad(sa);
  if (typeof sb === 'string') return bad(sb);
  const g: Guards = { ...s.guards };
  const set = (date: ISODate, k: string, pid: number) => {
    g[date] = { ...(g[date] || {}), [k]: pid };
  };
  const moves: SwapMove[] = [];
  if (sa && sb) {
    set(a.date, a.k!, b.pid);
    set(b.date, b.k!, a.pid);
    const A = { date: a.date, post: sa },
      B = { date: b.date, post: sb };
    moves.push({ pid: a.pid, from: A, to: B }, { pid: b.pid, from: B, to: A });
  } else {
    // one duty + an empty cell of the other: the same day
    const [duty, empty, post] = sa ? [a, b, sa] : [b, a, sb as Post];
    if (duty.date !== empty.date) return bad('Το κενό κελί πρέπει να είναι την ίδια μέρα με την υπηρεσία');
    set(duty.date, duty.k!, empty.pid);
    const X = { date: duty.date, post };
    moves.push({ pid: duty.pid, from: X, to: null }, { pid: empty.pid, from: null, to: X });
  }
  const work: AppState = { ...s, guards: g };
  // the rules: each one in his new seat and day (the same check as «Ανταλλαγή»)
  const soft = moves.flatMap((m) => {
    const r = m.to && guardUnavailable(work, m.to.date, m.pid, m.to.post.k);
    return r && m.to ? [nm(m.pid) + ' (' + dm(m.to.date) + ', ' + m.to.post.label + '): ' + r] : [];
  });
  const days = moves.flatMap((m) => [m.from?.date, m.to?.date]).filter((d): d is ISODate => !!d);
  const past = [...new Set(days)].filter((d) => d < today).sort();
  const warn = moves.flatMap((m) =>
    m.to
      ? seatWishWarns(work, m.to.date, m.pid, m.to.post).map((w) => nm(m.pid) + ' (' + dm(m.to!.date) + '): ' + w)
      : [],
  );
  const notes = seatNotes(work, moves, nm);
  return {
    ...(warn.length ? { warn } : {}),
    ...(notes.length ? { notes } : {}),
    hard: null,
    soft,
    past,
    moves,
    guards: g,
    ...counts(s, work, moves, [a.date, b.date]),
    stay: stayLines(moves),
  };
}

/**
 * «Μετρά για 1» after a swap: whoever changed his number of duties on a day loses the old answer (it holds only for the
 * number that was asked); the screen asks again when he has 2.
 * @returns the new state.dutyOnce, the same object when nothing changes.
 * @see test/swap-duties-7b.test.ts
 */
export function swapOnce(s: AppState, next: Guards, moves: SwapMove[]): AppState['dutyOnce'] {
  if (!s.dutyOnce) return s.dutyOnce;
  const n = (gg: Guards, d: ISODate, pid: number) =>
    Object.values(gg[d] || {}).filter((x) => x === pid).length +
    (s.dutyLog?.[d] || []).filter((e) => e.pid === pid).length;
  let once = s.dutyOnce;
  for (const m of moves)
    for (const d of new Set([m.from?.date, m.to?.date])) {
      const who = onceWho(s, m.pid);
      if (!d || !who || !once?.[d]?.includes(who)) continue;
      if (n(s.guards, d, m.pid) === n(next, d, m.pid)) continue;
      const list = once[d].filter((x) => x !== who);
      once = { ...once };
      if (list.length) once[d] = list;
      else delete once[d];
    }
  return once;
}

/**
 * The history text: the names, days and seats of both.
 * @see test/swap-duties-7b.test.ts
 */
export function swapText(s: AppState, moves: SwapMove[]): string {
  const seats = seatMap(s);
  const sd = (x: SwapSeat | null) => (x ? dm(x.date) + ' ' + postTxt(x.post) : 'κενό');
  return moves.map((x) => shortName(seats.get(x.pid)!) + ' (' + sd(x.from) + ' → ' + sd(x.to) + ')').join(' ↔ ');
}
