// The shapes of an own column: a formula on the numbers of the same row.
//
// Purpose: `Term` (the formula tree), `OwnCol` (a column the user made), `Tok` (the keys of the free formula) and the
//   limits of them.
// Does NOT: read, compute or name anything.
// Owner layer: core/tableview/own (pure).
// Why: an own column lives inside the table definition, so it travels with a saved view and needs no other storage.
// Covering tests: test/tableview-own.test.ts, test/tableview-own-tokens.test.ts.

export type Sign = 'plus' | 'minus' | 'times' | 'div';
export type Compare = 'ge' | 'gt' | 'le' | 'lt' | 'eq' | 'ne';
export type Dir = 'up' | 'down';

/** A formula. `share` is 0..1; `rank` 1 = first (`down` = the largest first). */
export type Term =
  | { t: 'col'; id: string }
  | { t: 'num'; v: number }
  | { t: 'op'; op: Sign; a: Term; b: Term }
  | { t: 'mean'; l: Term[] }
  | { t: 'share'; of: Term }
  | { t: 'avgAll'; of: Term }
  | { t: 'run'; of: Term }
  | { t: 'rank'; of: Term; dir: Dir }
  | { t: 'if'; op: Compare; a: Term; b: Term; yes: Term; no: Term };

/** A column the user made. */
export interface OwnCol {
  /** 'own:' and at least 6 small letters or digits. */
  id: string;
  name: string;
  /** Which form of the screen made it. */
  kind: 'sum' | 'diff' | 'div' | 'pct' | 'mean' | 'free';
  f: Term;
  /** `pct`: the result is multiplied by 100 and written with «%». */
  show: 'num' | 'pct';
  dec: 0 | 1 | 2;
  /** The «Σύνολο» line: the formula on its numbers, the sum of the rows, or nothing. */
  end: 'same' | 'sum' | 'none';
  /** The user's sentence for «Τι σημαίνει». */
  say?: string;
}

/** One key of the free formula. `if` and `mean` hold their parts as token lines. */
export type Tok =
  | { t: 'col'; id: string }
  | { t: 'num'; v: number }
  | { t: 'sign'; op: Sign }
  | { t: 'open' }
  | { t: 'close' }
  | { t: 'share' }
  | { t: 'avgAll' }
  | { t: 'run' }
  | { t: 'rank'; dir: Dir }
  | { t: 'if'; op: Compare; a: Tok[]; b: Tok[]; yes: Tok[]; no: Tok[] }
  | { t: 'mean'; l: Tok[][] };

/** The id of every own column starts with this. */
export const OWN_PREFIX = 'own:';
export const MAX_OWN_COLS = 12;
export const MAX_NAME = 40;
export const MAX_SAY = 200;
/** Deep enough for a sum of `MAX_MEAN` columns written left to right. */
export const MAX_DEPTH = 16;
export const MAX_TERMS = 40;
/** The most different columns in one formula. */
export const MAX_TERM_COLS = 12;
export const MAX_MEAN = 12;
export const MAX_VALUE = 1e9;

/** Is this the id of an own column? */
export const isOwnId = (id: string): boolean => id.startsWith(OWN_PREFIX);
