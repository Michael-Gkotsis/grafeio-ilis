// The stored value of a block of the old list mapping that is fed by MANY states (PG.1, mockup C6, last paragraph).
//
// Purpose: `multiBlock` makes the value `ListProfile.posts[block]` of a block of 2+ states («ΝΟΣΟΚΟΜΕΙΟ-ΕΥ»), `readMultiBlock` reads it.
// Does NOT: find the people (`blockRows` of listMultiRows.ts does, for the export, the trial and the sample alike) or check
//   that a state exists (listSvc.ts and the screen do: this file imports nothing, so listSvc.ts may import it).
// Owner layer: core/excel-in (pure).
// Why: ONE state ticked stays the plain value `st:NOS` of today, byte for byte. Two or more states are stored as
//   `multi:st:NOS+st:EY` (`~mix` = all together in the order of the Δυναμολόγιο, `~tag` = his code after the name). A version
//   before PG.1 takes a `posts` value as «the choice of the user» (`matchSvc`), but its `planSvc` writes a state block only
//   when the value is one of `STATE_TARGETS` and `assignPosts` only when it is a service: the value `multi:…` is neither, so
//   that block is left as it is in the file (no name written, no row cleared) and the other blocks fill as always. It never
//   writes the people of the first state alone.
// Covering test: test/pg1-core.test.ts.

/** The prefix of the stored value of a block of many states. */
export const MULTI_BLOCK = 'multi:';

/** At most this many states in one block (the same limit as a list of the new «Χάρτης…», `MAX_STATES`; a test keeps them equal). */
export const MAX_BLOCK_STATES = 6;

/** The states of a block and how its people are ordered. */
export interface MultiBlock {
  /** The states in order, at least 2, each `st:<NAME>`, no one twice. */
  states: string[];
  /** All together in the order of the Δυναμολόγιο (else the 1st state, then the 2nd…). */
  mix: boolean;
  /** The code of his state after the name. */
  tag: boolean;
}

/**
 * The value to store for the ticked `states`.
 * @returns the plain state for one state (nothing new is stored); `multi:…` for two or more
 */
export function multiBlock(states: string[], mix: boolean, tag: boolean): string {
  return states.length > 1
    ? MULTI_BLOCK + states.join('+') + (mix ? '~mix' : '') + (tag ? '~tag' : '')
    : states[0] || '';
}

/**
 * The states of a stored block value.
 * @returns null for a plain value (a service, one state, `ignore`) or for a `multi:` value that cannot be read
 */
export function readMultiBlock(value: string): MultiBlock | null {
  if (!value.startsWith(MULTI_BLOCK)) return null;
  const [list, ...flags] = value.slice(MULTI_BLOCK.length).split('~');
  const states = list.split('+');
  const valid =
    states.length >= 2 &&
    states.length <= MAX_BLOCK_STATES &&
    states.every((one) => /^st:[A-Z]+$/.test(one)) &&
    new Set(states).size === states.length &&
    flags.every((flag) => flag === 'mix' || flag === 'tag') &&
    new Set(flags).size === flags.length;
  return valid ? { states, mix: flags.includes('mix'), tag: flags.includes('tag') } : null;
}

/** The single states a block value stands for (`[]` for a service or `ignore`): used to see which states the form already has. */
export const statesOfBlock = (value: string): string[] =>
  readMultiBlock(value)?.states ?? (value.startsWith('st:') ? [value] : []);
