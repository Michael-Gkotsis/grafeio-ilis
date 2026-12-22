// The names and the shapes that every list behind a number uses.
//
// Purpose: `soldierName`, `nameRow`, `roomHead`.
// Does NOT: pick the people.
// Owner layer: core/tableview (pure).
// Why: a list shows rank and name and the room, never a private field (phone, IBAN, ΑΜΚΑ, ΑΦΜ, e-mail, family).
// Covering test: test/tableview-who.test.ts.
import { rankTxt } from '../people/ranks';
import { roomWord } from '../model/roomNames';
import type { Person } from '../model/person';
import type { Ctx } from './ctx';
import type { WhoAnswer } from './types';

export type WhoRow = WhoAnswer['rows'][number];

/** «ΣΤΡ ΠΑΠΑΔΟΠΟΥΛΟΣ ΓΙΩΡΓΟΣ». */
export const soldierName = (p: Person): string => [rankTxt(p), p.last, p.first].filter(Boolean).join(' ');

/** The room word of a soldier («—» with no room). */
export const roomOf = (c: Ctx, p: Person): string => roomWord(c.s.settings, p.room);

/** A line of a list of soldiers. */
export const soldierRow = (c: Ctx, p: Person, ...cells: string[]): WhoRow => ({
  pid: p.id,
  name: soldierName(p),
  cells: [roomOf(c, p), ...cells],
});
