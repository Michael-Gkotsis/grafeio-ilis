// The own fields of «Όλη η Μονάδα» in «Αναλύσεις»: every office answers under the ids of the total.
//
// Purpose: `totalFields` reads the fields of every office, and gives the own state and a `view` of each copy in which a
//   common field has one id and one spelling.
// Does NOT: decide which fields are common (core/people/ownCommon.ts), run a table (tableRun.ts) or change a copy.
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: the table runs on each office alone and the answers are joined by column id, and every office makes its own ids.
//   A question that names no own field reads nothing here.
// Covering test: test/own-fields-total-tables.test.ts.
import { officeOwnViews } from '../../../core/org/joinOwn';
import { isOwnOffice } from '../../../core/org/ownLine';
import type { AppState } from '../../../shared/domain';
import type { TableDef } from '../../../core/tableview';
import { copySig, keptState, KEEP_ALL, type AnalysisEnv } from './copyStates';
import { loadMirror } from './mirror';

// the ids of the columns of an own field, in any part of a definition
const NAMES_OWN = /\bof(sum|avg)?:/;

/** `env` with the `view` of each copy, and the own state read the same way; both unchanged when there is nothing to do. */
export async function totalFields(
  env: AnalysisEnv,
  own: AppState,
  def: TableDef,
  col = '',
): Promise<{ env: AnalysisEnv; own: AppState }> {
  const same = { env, own };
  if (env.view || !NAMES_OWN.test(JSON.stringify(def) + col)) return same;
  const below = env.children.filter((c) => !c.noApp && !isOwnOffice(c) && copySig(env.dir, c.id));
  const keep = below.length <= KEEP_ALL;
  const fields: AppState['ownFields'][] = [];
  // one copy at a time: with many offices no state stays in memory
  for (const c of below) {
    const sig = copySig(env.dir, c.id);
    const s = keep ? await keptState(env, c.id, sig) : await loadMirror(env.dir, env.wasm, c.id);
    fields.push(s?.ownFields);
  }
  const views = officeOwnViews(own.ownFields, fields);
  if (!views) return same;
  const of = new Map(below.map((c, i) => [c.id, views.offices[i]]));
  const view = (id: string, s: AppState): AppState => ({ ...s, ownFields: of.get(id) ?? [] });
  return { env: { ...env, view }, own: { ...own, ownFields: views.own } };
}
