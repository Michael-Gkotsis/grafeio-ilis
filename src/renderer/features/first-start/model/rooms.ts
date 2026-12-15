// The list of rooms of step 6: quick fill, order, delete, add, and what is stored.
//
// Purpose: pure edits of `FirstDraft.names` and `roomsOf` = the `settings.rooms` value «Τέλος» writes.
// Does NOT: draw anything or check names (`namesProblem` of core/model/roomNames.ts does).
// Owner layer: renderer/features/first-start. Why: PB.1a, mockups A6 and A7; stored EXACTLY as the card «Θάλαμοι και ουλαμοί»
//   does (PR 2.29): `n`, `per`, and `names` only when a room has one; «Όχι» = `n: 0`.
// Covering test: test/pb1-first-start.test.ts.
import { cleanName, fitNames } from '../../../../core/model/roomNames';
import type { RoomSettings } from '../../../../core/model/rooms';
import type { FirstDraft } from './draft';

/** Most rooms the quick fill makes (the same limit as the card). */
export const MAX_ROOMS = 40;
/** The rooms a unit gets when it answers «Ναι» with an empty list (the default of the app). */
export const DEFAULT_COUNT = 8;

/** «Γρήγορο γέμισμα: Θ1 ως Θn»: n rooms, names kept, new rooms unnamed. */
export const quickFill = (names: string[], n: number): string[] =>
  fitNames(names, Math.min(MAX_ROOMS, Math.max(1, Math.floor(n) || 1)));

/** Room `i` goes one place up (`dir` -1) or down (+1); a name moves with its room. */
export function moveRoom(names: string[], i: number, dir: -1 | 1): string[] {
  const j = i + dir;
  if (j < 0 || j >= names.length) return names;
  return names.map((x, k) => (k === i ? names[j] : k === j ? names[i] : x));
}

/** Room `i` removed (the rooms after it take the numbers before them). */
export const removeRoom = (names: string[], i: number): string[] => names.filter((_, k) => k !== i);

/** One more room at the end, unnamed (never above `MAX_ROOMS`). */
export const addRoom = (names: string[]): string[] => (names.length >= MAX_ROOMS ? names : [...names, '']);

/** «Όχι» / «Ναι»: «Ναι» over an empty list starts from the 8 rooms of today. */
export const setHasRooms = (d: FirstDraft, on: boolean): FirstDraft => ({
  ...d,
  hasRooms: on,
  names: on && !d.names.length ? quickFill([], DEFAULT_COUNT) : d.names,
});

/** The value of `settings.rooms`: kept platoons only when the room count did not change. */
export function roomsOf(d: FirstDraft): RoomSettings {
  const n = d.hasRooms ? d.names.length : 0;
  const names = fitNames(d.names, n).map(cleanName);
  const keep = n === d.base.n && d.base.platoons;
  return {
    n,
    per: d.base.per,
    ...(keep ? { platoons: d.base.platoons } : {}),
    ...(names.some(Boolean) ? { names } : {}),
  };
}
