// «Εκτός δύναμης…» of many soldiers at once: what the move touches (seats, exits, weapons) and the ΗΚΑΙ day.
//
// Purpose: `hkOutDay` (the day a leaver counts out in the ΗΚΑΙ), `leaveSeatsFrom` (the seats that empty), `leaveExits`
//   (the exits that go), `leaveImpact` (all of it, for the dialog before the save) and `hhmm` (a clean HH:MM).
// Does NOT: change the state (core/commands/handlers/leaveStrength.ts does), nor draw anything.
// Owner layer: core/people (pure: no fs, no Electron, no React); imports core/model, core/duty and core/assets.
// Why: PR 2.1 (sim P-236, P-175, P-260). 120 men left with 600 presses, with no date, hour or reason, and the ΗΚΑΛ of 08:00
//   changed after the men left at 12:00. The dialog and the command must count the same seats, so both call this file.
// Covering test: test/pr21-leave-group.test.ts.
import { heldOf, type AssetRow } from '../assets/assets';
import { postBy } from '../duty/posts';
import { addDays, dm, type ISODate } from '../lib/dates';
import { OUT_NOTE, type Person } from '../model/person';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';

/** The statuses that are an exit of a soldier (OUT) or a ΔΝ: both go when he leaves the strength. */
const EXIT_TYPES: ReadonlySet<string> = new Set(['OUT', 'DN']);

/**
 * A time as «HH:MM» (also «9:5», «09.30»), or '' when it is not a time.
 * @example hhmm('9:05') // '09:05'
 */
export function hhmm(v: string | undefined): string {
  const m = /^\s*(\d{1,2})\s*[:.]\s*(\d{1,2})\s*$/.exec(v || '');
  if (!m || +m[1] > 23 || +m[2] > 59) return '';
  return m[1].padStart(2, '0') + ':' + m[2].padStart(2, '0');
}

/**
 * The day a soldier is written in «2. ΔΙΑΓΡΑΦΕΣ» of the ΗΚΑΙ, and the last day (before it) he still counts in the ΗΚΑΙ count.
 * He who left after the ΗΚΑΙ time (`outAt` later than `hkTime`) was still there at the count: he goes to the next day, like a
 * leave that starts after the ΗΚΑΙ time. No `outAt` (every older leaver) = `outOn`, as always.
 * @param hkTime `rules.hkTime`, «HH:MM»
 * @returns undefined when he has no `outOn`
 * @decision Michael (PR 2.1): a man who leaves at 12:00 counts on the ΗΚΑΛ of 08:00 and goes to the ΔΙΑΓΡΑΦΕΣ of the next day.
 * @see test/pr21-hkai-line.test.ts
 */
export function hkOutDay(p: Pick<Person, 'outOn' | 'outAt'>, hkTime: string): ISODate | undefined {
  if (!p.outOn) return undefined;
  return p.outAt && p.outAt > hkTime ? addDays(p.outOn, 1) : p.outOn;
}

/** The first hour of a seat as minutes from midnight («08:00-10:00», «13:00 - 15:00»), or null when it has none. */
export function seatStartMin(s: AppState, k: string): number | null {
  const post = postBy(s, k);
  const m = /(\d{1,2}):(\d{2})/.exec((post?.slots?.[0] ?? post?.hours) || '');
  return m ? +m[1] * 60 + +m[2] : null;
}

/**
 * True when a man who leaves on `on` at `at` ('' = no hour) no longer holds seat `k` of `date`: every later day, and on
 * that day a seat that starts at or after his hour, or has no readable hour. The one rule of `leaveSeatsFrom` and of the
 * seats still held by a man who left (core/duty/leftSeats.ts).
 */
export function seatLeaves(s: AppState, k: string, date: ISODate, on: ISODate, at: string): boolean {
  if (date !== on) return date > on;
  if (!at) return true;
  const start = seatStartMin(s, k);
  return start == null || start >= +at.slice(0, 2) * 60 + +at.slice(3);
}

/** One seat that empties: the day, the post key and its label. */
export interface LeaveSeat {
  date: ISODate;
  k: string;
  label: string;
  pid: number;
}

/**
 * The seats the leavers hold from `max(on, today)` on, in day order. On the day he leaves, a seat that starts before his hour
 * stays (he did it); a seat with no readable hour empties. A past day never changes.
 */
export function leaveSeatsFrom(
  s: AppState,
  ids: ReadonlySet<number>,
  on: ISODate,
  at: string,
  today: ISODate,
): LeaveSeat[] {
  const from = on > today ? on : today;
  return Object.keys(s.guards)
    .filter((d) => d >= from)
    .sort()
    .flatMap((date) =>
      Object.entries(s.guards[date] || {})
        .filter(([, pid]) => ids.has(pid))
        .filter(([k]) => seatLeaves(s, k, date, on, at))
        .map(([k, pid]) => ({ date, k, pid, label: postBy(s, k)?.label || k })),
    );
}

/** The exits (OUT, ΔΝ) of the leavers: `drop` = ids of those that go whole, `trim` = ids of those that end the day before. */
export interface LeaveExits {
  drop: string[];
  trim: string[];
}

/** The exits of the leavers from `max(on, today)` on: one that starts then goes, one that began earlier ends the day before. */
export function leaveExits(s: AppState, ids: ReadonlySet<number>, on: ISODate, today: ISODate): LeaveExits {
  const from = on > today ? on : today;
  const mine = s.statuses.filter((x: Status) => ids.has(x.pid) && EXIT_TYPES.has(x.type) && x.to >= from);
  return {
    drop: mine.filter((x) => x.from >= from).map((x) => x.id),
    trim: mine.filter((x) => x.from < from).map((x) => x.id),
  };
}

/** Everything the move touches, for the dialog and the toast. */
export interface LeaveImpact {
  seats: LeaveSeat[];
  /** Seats on `today` (with their post labels), to show «σήμερα N». */
  seatsToday: LeaveSeat[];
  exits: LeaveExits;
  /** The register items charged to the leavers. */
  held: { pid: number; rows: AssetRow[] }[];
  /** How many items are charged in all. */
  heldCount: number;
}

/**
 * What a move of `pids` out of the strength on `on` at `at` empties and ends. Weapons are listed for any date; the command
 * hands them in only when the day has come (a man who leaves next week keeps his weapon until then).
 * @see test/pr21-leave-group.test.ts
 */
export function leaveImpact(
  s: AppState,
  pids: readonly number[],
  on: ISODate,
  at: string,
  today: ISODate,
): LeaveImpact {
  const ids = new Set(pids);
  const seats = leaveSeatsFrom(s, ids, on, at, today);
  const held = heldOf(s, [...pids]);
  return {
    seats,
    seatsToday: seats.filter((x) => x.date === today),
    exits: leaveExits(s, ids, on, today),
    held,
    heldCount: held.reduce((n, x) => n + x.rows.length, 0),
  };
}

/**
 * What the card of a man out of the strength says instead of «Παρών»: «Εκτός δύναμης από 25/01 12:00 · ΜΕΤΑΘΕΣΗ». The hour and
 * the reason are left out when the record has none (an older leaver: the reason is the note).
 * @see test/pr21-leave-view.test.ts
 */
export function outLine(p: Pick<Person, 'outOn' | 'outAt' | 'outWhy' | 'outTo' | 'notes'>): string {
  const note = p.notes.startsWith(OUT_NOTE) ? p.notes.slice(OUT_NOTE.length).replace(/^[:\s]+/, '') : p.notes;
  const why = p.outWhy ? p.outWhy + (p.outTo ? ': ' + p.outTo : '') : note.trim();
  return (
    'Εκτός δύναμης' + (p.outOn ? ' από ' + dm(p.outOn) + (p.outAt ? ' ' + p.outAt : '') : '') + (why ? ' · ' + why : '')
  );
}

/**
 * The words of a cadre member who leaves the strength on a LATER day (`leaveCadre`, `outOn` after `today`, still active):
 * `mark` = «Φεύγει 24/12» for his row, `line` = «Φεύγει από τη δύναμη στις 24/12: ΜΕΤΑΘΕΣΗ 3ο ΤΑΓΜΑ» for his card.
 * Null when nothing is planned (no `outOn`, today or past, or he is already out). Screens only.
 * @see test/gap-small.test.ts
 */
export function cadreLeaving(
  c: { active: boolean; outOn?: ISODate; outWhy?: string; outTo?: string },
  today: ISODate,
): { mark: string; line: string } | null {
  if (!c.active || !c.outOn || c.outOn <= today) return null;
  const why = [c.outWhy, c.outTo].filter((x) => !!x).join(' ');
  return {
    mark: 'Φεύγει ' + dm(c.outOn),
    line: 'Φεύγει από τη δύναμη στις ' + dm(c.outOn) + (why ? ': ' + why : ''),
  };
}
