// The words of a column of the «Πίνακας ατόμων».
//
// Purpose: `colWord` (the heading of a column).
// Does NOT: ask the worker or change a definition.
// Owner layer: core/analytics (pure). Why: the chip, the heading of the table and the lists of the order and the bar must
//   say the same word for a column.
// Covering tests: test/analytics-people.test.ts, test/analytics-paper.test.ts.
import { fieldIn, SOURCES } from './sources';
import type { PeopleCol, PeopleSource } from './peopleDef';

/** The heading of column `c`. */
export const colWord = (src: PeopleSource, c: PeopleCol): string =>
  c.kind === 'field' ? (fieldIn(SOURCES[src], c.field)?.label ?? c.label ?? c.field) : c.label;
