// The choices of the window: what to print, which θάλαμοι, the options.
//
// Purpose: `useChoices` and the pure `paperOf` (what main is asked for).
// Does NOT: draw or ask main.
// Owner layer: renderer/features/room-print. Why: «all» is kept as null, so a θάλαμος drawn later is in it too.
// Covering test: test/room-print-window.test.ts.
import { useState } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import type { PaperRoom, RoomPaper, RoomWhat } from '../../../../core/rooms/paper';

export interface Choices {
  what: RoomWhat;
  /** The ticked keys; null = all that the kind can print. */
  picked: string[] | null;
  names: boolean;
  list: boolean;
  beds: boolean;
  lockers: boolean;
  free: boolean;
  day: ISODate;
}

/** The θάλαμοι this kind can print: a κάτοψη and labels need a drawing, the coverage takes all. */
export const offered = (rooms: readonly PaperRoom[], what: RoomWhat): PaperRoom[] =>
  what === 'cover' ? [...rooms] : rooms.filter((r) => r.plan);

export const tickedKeys = (rooms: readonly PaperRoom[], c: Choices): string[] =>
  offered(rooms, c.what).flatMap((r) => (!c.picked || c.picked.includes(r.key) ? [r.key] : []));

/** What main is asked to print; `today` is the day of the κατόψεις and the labels. */
export function paperOf(rooms: readonly PaperRoom[], c: Choices, today: ISODate): RoomPaper {
  const base = { what: c.what, rooms: tickedKeys(rooms, c), day: c.what === 'cover' ? c.day : today };
  if (c.what === 'plan') return { ...base, names: c.names, list: c.list };
  if (c.what === 'labels') return { ...base, beds: c.beds, lockers: c.lockers, free: c.free };
  return base;
}

/** Why nothing can be printed, or '' when it can. */
export function whyNot(paper: RoomPaper): string {
  if (!paper.rooms.length) return 'Διάλεξε θάλαμο';
  if (paper.what === 'labels' && !paper.beds && !paper.lockers) return 'Διάλεξε κρεβάτια ή φοριαμούς';
  return '';
}

/** @param start the θάλαμος the window was opened from; undefined = all
 * @param what the paper the window opens on */
export function useChoices(today: ISODate, start?: string, what: RoomWhat = 'plan') {
  const [c, setC] = useState<Choices>({
    what,
    picked: start ? [start] : null,
    names: true,
    list: true,
    beds: true,
    lockers: true,
    free: false,
    day: today,
  });
  const set = (patch: Partial<Choices>) => setC((old) => ({ ...old, ...patch }));
  return { c, set };
}
