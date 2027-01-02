// The sentences about the records of a table, in the gender of the record.
//
// Purpose: `whichWords` («Ποια οχήματα»), `goingSay` («Μπαίνουν 6 οχήματα.»), `countWords`, `theMany`.
// Does NOT: name the things (catalogue.ts `THINGS` has the words and the gender of each).
// Owner layer: core/tableview/things (pure).
// Why: Έντυπα write these on several screens; the gender is said once.
// Covering test: test/rec-screens-model.test.ts.
import type { ThingKey } from '../types';
import { THINGS } from './catalogue';

/** A thing, or the soldiers (a table of records may be of them too). */
export type RecordOf = ThingKey | 'soldier';

const SOLDIER = { one: 'στρατιώτης', many: 'στρατιώτες', g: 'm' } as const;
const words = (of: RecordOf) => (of === 'soldier' ? SOLDIER : THINGS[of]);

const WHICH = { m: 'Ποιοι', f: 'Ποιες', n: 'Ποια' } as const;
const NO = { m: 'κανένας', f: 'καμία', n: 'κανένα' } as const;
const FIRST = { m: 'οι πρώτοι', f: 'οι πρώτες', n: 'τα πρώτα' } as const;

/** «Ποια οχήματα», «Ποιες αιτήσεις». */
export const whichWords = (of: RecordOf): string => WHICH[words(of).g] + ' ' + words(of).many;

/** «6 οχήματα», «1 αίτηση». */
export const countWords = (of: RecordOf, n: number): string => n + ' ' + (n === 1 ? words(of).one : words(of).many);

/**
 * «Μπαίνουν 6 οχήματα», «Δεν μπαίνει καμία αίτηση», with no full stop.
 * @param cut - the table takes only its first rows
 */
export function goingSay(of: RecordOf, n: number, cut?: boolean): string {
  const { g, one, many } = words(of);
  if (!n) return 'Δεν μπαίνει ' + NO[g] + ' ' + one;
  if (n === 1) return 'Μπαίνει 1 ' + one;
  return cut ? 'Μπαίνουν ' + FIRST[g] + ' ' + n + ' ' + many : 'Μπαίνουν ' + n + ' ' + many;
}

const ALL = { m: 'Όλοι οι', f: 'Όλες οι', n: 'Όλα τα' } as const;

/** «Όλα τα οχήματα», «Οι πρώτες 3 αιτήσεις»: who a table takes, with no count of the day. */
export function takenSay(of: RecordOf, first?: number): string {
  const { g, many, one } = words(of);
  if (!first) return ALL[g] + ' ' + many;
  const article = FIRST[g].charAt(0).toUpperCase() + FIRST[g].slice(1);
  return article + ' ' + first + ' ' + (first === 1 ? one : many);
}

/** «Ποια μπαίνουν», the short name of the step. */
export const whichStep = (of: RecordOf): string => WHICH[words(of).g] + ' μπαίνουν';

const THE = { m: 'Οι', f: 'Οι', n: 'Τα' } as const;

/** «Τα οχήματα», «Οι αιτήσεις». */
export const theMany = (of: RecordOf): string => THE[words(of).g] + ' ' + words(of).many;
