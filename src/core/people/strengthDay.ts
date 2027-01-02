// Who is in the strength ON A DAY: the one rule for every number and list that speaks about a day.
//
// Purpose: `soldierOn`, `cadreOn`, `departureOn` (the departure whose first day out is the day), `plannedMoveOn` and
//   `movesDue` (the daily job has a departure or return to apply).
// Does NOT: apply a move (core/commands/handlers/unitMoves.ts) or answer «is he in the strength NOW» (`active`).
// Owner layer: core/people (pure: no fs, no Electron, no React); imports leaving.ts only.
// Why: `active` is true NOW. A planned departure leaves the man `active`, and a man who left yesterday was there the
//   day before. Every number of a day must ask this file (bugs of 2/1/2027).
// Covering test: test/strength-day.test.ts.
import { dm, type ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { Move, Person } from '../model/person';
import type { Settings } from '../model/settings';
import { isUnit } from '../model/mode';
import { notYet } from './leaving';

type SettingsIn = { settings: Settings };

/**
 * The move «Εκτός δύναμης» that keeps the soldier out on day d, also after he came back: from its day up to the return
 * (the move `in` with of, else the first later one). Moves that kept him in the strength (m.st) do not count: their
 * status shows them.
 * @decision Michael 1/12 (main #428)
 */
export function outMoveAt(p: Pick<Person, 'moves'>, d: ISODate): Move | undefined {
  const mv = p.moves;
  if (!mv?.length) return undefined;
  for (const m of mv) {
    if (m.dir !== 'out' || !m.done || m.st || m.on > d) continue;
    const back = returnOf(mv, m);
    if (!back || d < back.on) return m;
  }
  return undefined;
}

const returnOf = (mv: Move[], m: Move): Move | undefined =>
  mv.find((x) => x.dir === 'in' && x.done && x.of === m.id) ||
  mv.filter((x) => x.dir === 'in' && x.done && x.on > m.on).sort((a, b) => a.on.localeCompare(b.on))[0];

// A planned move counts like `leavingMove`: in unit mode, or when it has an hour («Εκτός δύναμης…»).
const planned = (settings: Settings, m: Move): boolean => !m.done && (isUnit(settings) || !!m.at);

/** The last planned move that applies on or before `d` (out or back), or undefined. */
export function plannedMoveOn(s: SettingsIn, p: Pick<Person, 'moves'>, d: ISODate): Move | undefined {
  let last: Move | undefined;
  for (const m of p.moves || []) if (m.on <= d && planned(s.settings, m) && (!last || m.on >= last.on)) last = m;
  return last;
}

/** The done departure that keeps him out on `d`. An active man with no return written is old data: he stays in. */
function pastOut(p: Person, d: ISODate): Move | undefined {
  const m = outMoveAt(p, d);
  return m && (!p.active || returnOf(p.moves!, m)) ? m : undefined;
}

/**
 * True when the soldier is in the strength on day `d`: arrived, and not gone (a done or planned departure applies from
 * its day until a return). A man who is out today was there before `outOn`; with no `outOn` he is on no day.
 * @see test/strength-day.test.ts
 */
export function soldierOn(s: SettingsIn, p: Person, d: ISODate): boolean {
  // hot path: every man × every day; most men have none of these
  if (!p.moves?.length && !p.outOn && !p.inOn) return p.active;
  if (notYet(p, d)) return false;
  if (p.moves?.length) {
    const next = plannedMoveOn(s, p, d);
    if (next) return next.dir === 'in';
    if (pastOut(p, d)) return false;
  }
  return p.active || (!!p.outOn && d < p.outOn);
}

/**
 * The departure whose FIRST day out is `d` (done or planned), with its hour, or null. The ΗΚΑΙ needs it: a man who
 * leaves after the ΗΚΑΙ time still counts on that day.
 */
export function departureOn(s: SettingsIn, p: Person, d: ISODate): { at?: string } | null {
  if (!p.active && p.outOn === d) return { at: p.outAt };
  const m = p.moves?.find(
    (x) => x.dir === 'out' && x.on === d && !x.st && (planned(s.settings, x) || (!!x.done && !!returnOf(p.moves!, x))),
  );
  return m ? { at: m.at } : null;
}

/**
 * True when the cadre member is in the strength on day `d`: before `outOn` (the day of a departure, done or planned),
 * and with no `outOn` what `active` says. A member set active again by hand loses `outOn` (handleSaveCadreKeepOut);
 * the closed absence stays in `outs`.
 */
export const cadreOn = (c: Pick<Cadre, 'active' | 'outOn' | 'outs'>, d: ISODate): boolean => {
  if (c.outs?.some((o) => d >= o.from && d < o.to)) return false;
  return c.outOn ? d < c.outOn : !!c.active;
};

/**
 * A waiting departure or return of anybody (soldier or cadre member, any office mode) has reached its day: the daily
 * command `applyMoves` has work to do.
 * @see test/moves-due.test.ts
 */
export const movesDue = (s: { people: Person[]; cadreList: Cadre[] }, day: ISODate): boolean =>
  s.people.some((p) => p.moves?.some((m) => !m.done && m.on <= day)) ||
  s.cadreList.some((c) => c.active && !!c.outOn && c.outOn <= day);

/** Why a member is not in the strength on a day: «Φεύγει από τη δύναμη 15/01» while the departure is still to come. */
export const cadreOutText = (c: Pick<Cadre, 'active' | 'outOn'>): string =>
  c.active && c.outOn ? 'Φεύγει από τη δύναμη ' + dm(c.outOn) : 'Εκτός δύναμης';

/** The member was in the strength on some day of the month `ym` or later: the month grids keep his row. */
export const cadreFrom = (c: Pick<Cadre, 'active' | 'outOn' | 'outs'>, ym: string): boolean =>
  !!c.active || cadreOn(c, ym + '-01');
