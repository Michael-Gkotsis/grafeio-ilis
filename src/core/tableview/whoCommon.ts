// The names and the shapes that every list behind a number uses.
//
// Purpose: `soldierName`, `soldierRow`, `Listed`, `texts`, `seatsOf`.
// Does NOT: pick the people.
// Owner layer: core/tableview (pure).
// Why: a list shows rank and name and the room, never a private field (phone, IBAN, ΑΜΚΑ, ΑΦΜ, e-mail, family).
// Covering test: test/tableview-who.test.ts.
import { dm, type ISODate } from '../lib/dates';
import { postTxt } from '../model/blocks';
import type { Status } from '../model/status';
import { postsOn } from '../duty/posts';
import { statusLbl } from '../people/kinds';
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

/** The lines, the heads after «name», and the number. */
export interface Listed {
  /** The head of the first column when the lines are not people. */
  first?: string;
  heads: string[];
  rows: WhoRow[];
  n: number;
  note?: string;
}

const until = (x: Status) => (x.open ? '' : ' ως ' + dm(x.to));
/** The words of some statuses, each once, with its last day. */
export const texts = (c: Ctx, l: Status[]): string =>
  [...new Set(l.map((x) => statusLbl(x, c.s.settings.lists) + until(x)))].join(', ');

/** The seats of a soldier on a day, with the text of each. */
export function seatsOf(c: Ctx, d: ISODate, pid: number): string[] {
  const posts = postsOn(c.s.settings, d);
  const guard = c.s.guards?.[d] || {};
  return posts.filter((p) => guard[p.k] === pid).map(postTxt);
}
