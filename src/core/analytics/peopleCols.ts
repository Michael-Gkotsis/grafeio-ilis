// The words of a column of the «Πίνακας ατόμων», and the own fields «ανά άτομο» as columns.
//
// Purpose: `colWord` (the heading of a column), `ownCols` (a column for each own field with `per` 'person').
// Does NOT: ask the worker or change a definition.
// Owner layer: core/analytics (pure). Why: the chip, the heading of the table and the lists of the order and the bar must
//   say the same word for a column.
// Covering tests: test/analytics-people.test.ts, test/analytics-paper.test.ts.
import type { OwnFieldDef } from './defs';
import { fieldIn, SOURCES } from './sources';
import type { PeopleCol, PeopleSource } from './peopleDef';

/** The heading of column `c`. */
export const colWord = (src: PeopleSource, c: PeopleCol): string =>
  c.kind === 'field' ? (fieldIn(SOURCES[src], c.field)?.label ?? c.label ?? c.field) : c.label;

/** The own fields that are a number for each person, as columns (the number looks as the field says). */
export const ownCols = (fields: readonly OwnFieldDef[]): Extract<PeopleCol, { kind: 'own' }>[] =>
  fields
    .filter((f) => f.per === 'person')
    .map((f) => ({
      id: 'o:' + f.id,
      kind: 'own' as const,
      label: f.name,
      expr: f.expr,
      look: { ...(f.show ? { show: f.show } : {}), ...(f.dec !== undefined ? { dec: f.dec } : {}) },
    }));
