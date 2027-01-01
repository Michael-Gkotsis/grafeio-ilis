// «Νέα ΕΣΣΟ…» step «Θάλαμοι» (PB.4b, Michael 15/12, mockup A24): who sleeps where, and how the men with no room are spread.
//
// Purpose: `roomLines` (new men, staying men and beds of each room), `spreadRooms` (puts the men with no room into the free
//   beds, in room order), `applyRooms` (the chosen rooms on the rows before `importPeople`), `readBeds` / `cleanBeds` (the
//   optional bed limits `Settings.roomBeds`) and the words of the step.
// Does NOT: draw anything, call `window.api`, or touch a state: the rooms reach the people through `importPeople`.
// Owner layer: core/esso (pure: no fs, no Electron, no React); reads only room names and counts.
// Why: the sergeant of a training centre gets 180 new men with no room; he wants them in the free beds in one press.
// @decision Michael 15/12 (A24): «Κρεβάτια» is an OPTIONAL limit (empty = no limit). A room with no limit takes the rest
//   after the limited rooms are full; the rest is spread evenly (the room with the fewest men first).
// Covering test: test/pb4b-esso-rooms.test.ts.
import type { DrawnBeds } from '../rooms/beds';
import type { ImportRow } from '../model/importRow';
import { roomName, type RoomsIn } from '../model/roomNames';
import { roomCfg } from '../model/settingsAccess';

/** A new man as the step sees him: `k` = his index among the rows the start reads (the Excel rows or the fast table rows). */
export interface NewMan {
  k: number;
  name: string;
  /** The room the file or the table gave him (null = none). */
  room: number | null;
}

/** One line of the table of the step. */
export interface RoomLine {
  room: number;
  label: string;
  /** New men in this room (after the choices). */
  news: number;
  /** Men ticked in «Ποιοι μένουν;» who are in this room. */
  stays: number;
  /** The bed limit (of a drawn room: its beds); null = no limit. */
  beds: number | null;
  /** `beds - news - stays`, minus the cadre on beds of a drawn room (below 0 = over the limit); null = no limit. */
  free: number | null;
  /** True when `beds` comes from the κάτοψη: it is not typed and not stored. */
  drawn?: true;
}

/** The highest bed limit that is kept (a typing slip like 99999 is dropped). */
export const MAX_BEDS = 999;

/** The bed limits of the settings, or of a request: only room numbers 1..99 with a whole limit 1..999; never throws. */
export function readBeds(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).filter(
      ([k, v]) => /^[1-9]\d?$/.test(k) && typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_BEDS,
    ),
  ) as Record<string, number>;
}

/** The limits for the rooms that exist (1..n) only. */
export const cleanBeds = (raw: unknown, n: number): Record<string, number> =>
  Object.fromEntries(Object.entries(readBeds(raw)).filter(([k]) => +k <= n));

/** The room of a man after the choices: the chosen one, else the one he came with if that room exists, else null. */
export function roomOfMan(m: NewMan, pick: Readonly<Record<number, number>>, n: number): number | null {
  const r = pick[m.k] ?? m.room;
  return r != null && r >= 1 && r <= n ? r : null;
}

/** The men with no room (or a room that does not exist), in the order of the file. */
export const withoutRoom = (men: readonly NewMan[], pick: Readonly<Record<number, number>>, n: number): NewMan[] =>
  men.filter((m) => roomOfMan(m, pick, n) == null);

/**
 * The table of the step: one line per room of the unit.
 * @param stayRooms the room of each man ticked in «Ποιοι μένουν;» (null = no room)
 * @param beds the bed limit of each room (key = room number as text)
 * @param drawn the beds of the rooms that have a κάτοψη; they replace the typed limit
 */
export function roomLines(
  st: RoomsIn,
  men: readonly NewMan[],
  pick: Readonly<Record<number, number>>,
  stayRooms: readonly (number | null)[],
  beds: Readonly<Record<string, number>>,
  drawn: Readonly<Record<string, DrawnBeds>> = {},
): RoomLine[] {
  const n = roomCfg(st).n;
  return Array.from({ length: n }, (_, i) => {
    const room = i + 1;
    const news = men.filter((m) => roomOfMan(m, pick, n) === room).length;
    const stays = stayRooms.filter((r) => r === room).length;
    const plan = drawn[String(room)];
    const limit = plan ? plan.beds : (beds[String(room)] ?? null);
    return {
      room,
      label: roomName(st, room),
      news,
      stays,
      beds: limit,
      free: limit == null ? null : limit - news - stays - (plan?.cadre ?? 0),
      ...(plan && { drawn: true as const }),
    };
  });
}

/** What `spreadRooms` decided. */
export interface Spread {
  /** The rooms given now: man `k` → room. */
  picks: Record<number, number>;
  /** Men who got no room because no room has a free place. */
  left: number;
}

/**
 * Puts every man with no room into a room. First the rooms with a bed limit, in room order, up to their free beds; what
 * is left goes to the rooms with no limit, evenly (the room with the fewest men first, ties by room number). A man who
 * has a room is never moved.
 */
export function spreadRooms(lines: readonly RoomLine[], missing: readonly NewMan[]): Spread {
  const picks: Record<number, number> = {};
  let at = 0;
  for (const l of lines.filter((x) => x.free != null))
    for (let f = l.free as number; f > 0 && at < missing.length; f--) picks[missing[at++].k] = l.room;
  const open = lines.filter((l) => l.beds == null).map((l) => ({ room: l.room, n: l.news + l.stays }));
  while (open.length && at < missing.length) {
    const next = open.reduce((a, b) => (b.n < a.n ? b : a));
    picks[missing[at++].k] = next.room;
    next.n++;
  }
  return { picks, left: missing.length - at };
}

/** «Χωρίς θάλαμο 12» (the line under the table). */
export const withoutText = (n: number): string => 'Χωρίς θάλαμο ' + n;

/** The sentence after «Μοίρασε όσους λείπουν». */
export function spreadText(s: Spread, before: number): string {
  const put = before - s.left;
  const base = put === 1 ? 'Μπήκε 1 στρατιώτης σε θάλαμο.' : 'Μπήκαν ' + put + ' στρατιώτες σε θάλαμο.';
  if (!s.left) return base;
  return base + ' Έμειναν ' + s.left + ' χωρίς θάλαμο: δεν έχει ελεύθερο κρεβάτι κανένας θάλαμος.';
}

/** The row of the step «Έλεγχος»: «Όλοι έχουν θάλαμο» / «12 χωρίς θάλαμο». */
export const roomsCheckText = (without: number): string =>
  without === 0 ? 'Όλοι έχουν θάλαμο' : without + ' χωρίς θάλαμο';

/**
 * The rows with the chosen rooms (main, before `importPeople`).
 * @param rooms row index (text) → room; an index that is no row, or a room that is not a whole number 1..99, is ignored
 * @returns a new list; the rows that got no choice are the same objects
 */
export function applyRooms(rows: readonly ImportRow[], rooms: unknown): ImportRow[] {
  if (!rooms || typeof rooms !== 'object' || Array.isArray(rooms)) return [...rows];
  const pick = rooms as Record<string, unknown>;
  return rows.map((r, i) => {
    const v = pick[String(i)];
    return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 99 ? { ...r, room: v } : r;
  });
}

/** The men of a roster preview or a table, as the step needs them: the rows that are real new men (in strength, not «ΕΚΤΟΣ»). */
export function menOf(rows: readonly Pick<ImportRow, 'last' | 'first' | 'room' | 'active' | 'outRow'>[]): NewMan[] {
  return rows.flatMap((r, k) =>
    r.active === false || r.outRow ? [] : [{ k, name: (r.last + ' ' + r.first).trim(), room: r.room }],
  );
}
