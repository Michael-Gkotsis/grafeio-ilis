// The plan of a table, refused when one of its own columns cannot be used; `finish` also makes the own rows.
//
// Purpose: `checkedPlan(def, texts, all)`.
// Does NOT: list the catalogue (`texts` gives it, only when there is an own column).
// Owner layer: core/tableview/own (pure).
// Why: every place that asks a table says no with the same words.
// Covering test: test/tableview-own.test.ts.
import { withOwnRows } from '../ownrow/make';
import type { ColText, TableDef, TableError } from '../types';
import { ownError } from './fit';
import { ownPlan, type OwnPlan } from './plan';

/**
 * @param texts - the columns of the office that asks
 * @param all - «Όλη η Μονάδα»
 */
export function checkedPlan(def: TableDef, texts: () => ColText[], all = false): ({ ok: true } & OwnPlan) | TableError {
  const shown = def.own?.filter((c) => def.cols.includes(c.id)) ?? [];
  if (shown.length) {
    const list = texts();
    const error = shown.map((c) => ownError(c, list, def.row, all)).find((e) => e !== null);
    if (error) return { ok: false, error };
  }
  const plan = ownPlan(def);
  if (!def.ownRows?.length) return { ok: true, ...plan };
  return {
    ok: true,
    base: plan.base,
    finish: (r) => {
      const done = plan.finish(r);
      return r.ok && done.ok ? withOwnRows(def, plan.base, r, done, texts()) : done;
    },
  };
}
