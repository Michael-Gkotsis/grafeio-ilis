// A table of «Αναλύσεις» that sits inside an own form of «Έντυπα»: what is kept, and the reader.
//
// Purpose: `AnaTable` (a name, the table: a people table or a question, and the period counted from the day of the paper),
//   `readAna` (the reader of a stored value: never throws, null when the table cannot be used), `anaOf*` (the two ways to
//   make one from a page), `withPer` (another period).
// Does NOT: make the rows (anaGrid.ts), put them on a paper (core/reports/anaResolve.ts) or draw.
// Owner layer: core/analytics (pure). Why: a form is stored data (`Settings.reports`) and users upgrade in place, so the
//   shape is additive (the field `ana` of a table of the form), small and checked on read. Only the definition is kept, never
//   a number: the numbers come from the engine on the day of the paper.
// Covering test: test/analytics-paper.test.ts.
import type { ISODate } from '../lib/dates';
import { isPer, perOf, rangeFor, type AnaPer } from './anaPer';
import { ANA_NAME_MAX, type AnaTable, type AnaWhat } from './anaShape';
import type { PeopleDef } from './peopleTypes';
import { readPeopleDef } from './peopleRead';
import { checkQuery } from './query';
import { readQuery } from './saved';
import type { Query } from './types';

export { ANA_NAME_MAX, type AnaTable, type AnaWhat } from './anaShape';

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** The table of a people definition: the days become the period nearest to the days the page showed. */
export const anaOfPeople = (def: PeopleDef, name: string, today: ISODate): AnaTable => ({
  v: 1,
  name: name.trim().slice(0, ANA_NAME_MAX),
  per: perOf(def.range, today),
  what: { t: 'people', def },
});
/** The table of a question (the table view of its answer). */
export const anaOfAnswer = (q: Query, name: string, today: ISODate): AnaTable => ({
  v: 1,
  name: name.trim().slice(0, ANA_NAME_MAX),
  per: perOf(q.range, today),
  what: { t: 'answer', q },
});
/** The same table with another period. */
export const withPer = (a: AnaTable, per: AnaPer): AnaTable => ({ ...a, per });
/** The definition or the question of the table with its days = the period on paper day `day`. */
export function anaOn(a: AnaTable, day: ISODate): AnaWhat {
  const range = rangeFor(a.per, day);
  return a.what.t === 'people'
    ? { t: 'people', def: { ...a.what.def, range } }
    : { t: 'answer', q: { ...a.what.q, range } };
}

/** The checked copy of a stored table, or null (not a table, a column or a question the engine cannot run). */
export function readAna(x: unknown): AnaTable | null {
  if (!isObj(x) || x.v !== 1 || !isPer(x.per) || !isObj(x.what)) return null;
  const name = typeof x.name === 'string' ? x.name.trim().slice(0, ANA_NAME_MAX) : '';
  if (x.what.t === 'people') {
    const def = readPeopleDef(x.what.def);
    return def ? { v: 1, name, per: x.per, what: { t: 'people', def } } : null;
  }
  if (x.what.t === 'answer') {
    const q = readQuery(x.what.q);
    return q && checkQuery(q) === null ? { v: 1, name, per: x.per, what: { t: 'answer', q } } : null;
  }
  return null;
}
