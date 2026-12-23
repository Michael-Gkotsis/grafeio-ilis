// Reads the stored «Ποσοστό» choices of a table.
//
// Purpose: `readPct(x, cols)`; junk is dropped, never a throw.
// Does NOT: check that a column exists or fits (rules.ts).
// Owner layer: core/tableview/percent (pure).
// Covering test: test/tableview-percent.test.ts.
import { isOwnId } from '../own/types';
import type { PctOf, PctSpec } from './types';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);

function readOf(x: unknown, id: string): PctOf | null {
  if (x === 'row' || x === 'total') return x;
  if (!isObj(x) || typeof x.col !== 'string' || !x.col || x.col === id || isOwnId(x.col)) return null;
  return { col: x.col };
}

/** The choices for the shown columns of `cols`; undefined when there is none. */
export function readPct(x: unknown, cols: readonly string[]): Record<string, PctSpec> | undefined {
  if (!isObj(x)) return undefined;
  const found = cols.flatMap((id): [string, PctSpec][] => {
    const s = Object.keys(x).includes(id) ? x[id] : undefined;
    if (isOwnId(id) || !isObj(s) || (s.show !== 'pct' && s.show !== 'both')) return [];
    const of = readOf(s.of, id);
    return of ? [[id, { show: s.show, of }]] : [];
  });
  return found.length ? Object.fromEntries(found) : undefined;
}

/** The column a percentage is of, when it is another column. */
export const baseColOf = (s: PctSpec): string | null => (typeof s.of === 'object' ? s.of.col : null);
