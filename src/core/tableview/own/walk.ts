// What a formula is made of.
//
// Purpose: `partsOf` (the terms inside a term), `colsIn` (the columns it names), `holds` (does it use a kind of term).
// Does NOT: compute or check anything.
// Owner layer: core/tableview/own (pure). Light: the first chunk of the renderer reads it through savedView.ts.
// Why: the reader, the plan, the words and the saved views walk the same tree.
// Covering test: test/tableview-own.test.ts.
import type { Term } from './types';

/** The terms directly inside `f`. */
export function partsOf(f: Term): Term[] {
  if (f.t === 'op') return [f.a, f.b];
  if (f.t === 'mean') return f.l;
  if (f.t === 'if') return [f.a, f.b, f.yes, f.no];
  return f.t === 'col' || f.t === 'num' ? [] : [f.of];
}

const every = (f: Term): Term[] => [f, ...partsOf(f).flatMap(every)];

/** The ids of the columns of a formula, each once, in the order of the formula. */
export const colsIn = (f: Term): string[] => [...new Set(every(f).flatMap((t) => (t.t === 'col' ? [t.id] : [])))];

/** Does the formula use this kind of term? */
export const holds = (f: Term, kind: Term['t']): boolean => every(f).some((t) => t.t === kind);
