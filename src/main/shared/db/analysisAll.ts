// The rows of «Όλη η Μονάδα»: every office's full copy, read one by one, with a memory budget.
//
// Purpose: `allBuilt` (the joined rows of a question over the offices that have a copy), `copySig`, `forgetAll`,
//   `AnalysisEnv`, `KEEP_ALL`.
// Does NOT: write a copy (`loadMirror` only), decide what a question means (core/analytics `runQueryEach`), or keep a
//   state of «own» or one office (analysis.ts).
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: the target PC has 2 GB RAM and a loaded copy is ~10 MB of heap. Up to `KEEP_ALL` offices the states stay in
//   their own small map (they never share the 3 places of the other states, so the LRU cannot throw them out while
//   «Όλη η Μονάδα» is in use; the key is the copy's size + time). With more offices each copy is loaded, its rows are
//   built, and the state is dropped at once; only the built rows of the last `KEEP_ROWS` questions stay, so a change of
//   group, filter or measure on the same source and range does not read the copies again.
// Covering test: test/analysis-ipc.test.ts, test/analytics-each.test.ts.
import fs from 'fs';
import path from 'path';
import { joinBuilt, officeBuilt, type EachPart } from '../../../core/analytics/queryEach';
import type { Built } from '../../../core/analytics/srcCommon';
import type { Query } from '../../../core/analytics/types';
import type { ChildOffice } from '../../../core/org';
import type { AppState } from '../../../shared/domain';
import { loadMirror } from './mirror';

/** Where the copies are and which offices have one. */
export interface AnalysisEnv {
  dir: string;
  wasm: string;
  children: ChildOffice[];
}
/** Up to this many offices with a copy the loaded states stay in memory. */
export const KEEP_ALL = 6;
/** The built rows of this many last questions stay when there are more offices. */
const KEEP_ROWS = 2;
const states = new Map<string, { sig: string; state: AppState }>();
const rowsKept = new Map<string, Built>();

/** Size and time of the copy of office `id` ('' when there is none). */
export function copySig(dir: string, id: string): string {
  try {
    const st = fs.statSync(path.join(dir, 'orgs', id, 'ilh.db'));
    return st.size + ':' + st.mtimeMs;
  } catch {
    return '';
  }
}
/** Forgets every kept state and row (a test, or a new package). */
export const forgetAll = (): void => {
  states.clear();
  rowsKept.clear();
};

/** The state of a copy kept in the small map: loaded again only when its file changed. */
async function keptState(env: AnalysisEnv, id: string, sig: string): Promise<AppState | null> {
  const old = states.get(id);
  if (old && old.sig === sig) return old.state;
  states.delete(id);
  const state = await loadMirror(env.dir, env.wasm, id);
  if (state) states.set(id, { sig, state });
  return state;
}
/**
 * The rows of the question that do not depend on the group, the measure or (except `metrics`) the filters. `metrics`
 * builds only the asked metrics: the filters of the question and, for an own measure (L25.7), the `only` of its two
 * parts decide which, so they are part of the key.
 */
export const rowsKey = (q: Query, sigs: string): string =>
  JSON.stringify([
    q.source,
    q.range,
    q.source === 'metrics' ? [q.filters, q.measure.kind === 'formula' ? [q.measure.a.only, q.measure.b.only] : null] : null,
    sigs,
  ]);

/**
 * The joined rows of `q` over the offices of `env` that have a copy, or null when none could be read. The place of an
 * office in the joined state (`index`) is its place among the copies that LOADED, in the order of `env.children`,
 * like `mergedOf`.
 */
export async function allBuilt(env: AnalysisEnv, q: Query): Promise<Built | null> {
  const withCopy = env.children.map((c) => ({ c, sig: copySig(env.dir, c.id) })).filter((x) => x.sig);
  const keep = withCopy.length <= KEEP_ALL;
  const sigs = withCopy.map((x) => x.c.id + '=' + x.sig).join(';');
  if (keep) {
    for (const id of [...states.keys()]) if (!withCopy.some((x) => x.c.id === id)) states.delete(id);
    rowsKept.clear();
  } else {
    states.clear();
    const hit = rowsKept.get(rowsKey(q, sigs));
    if (hit) return hit;
  }
  const builts: Built[] = [];
  let index = 0;
  for (const { c, sig } of withCopy) {
    const state = keep ? await keptState(env, c.id, sig) : await loadMirror(env.dir, env.wasm, c.id);
    if (!state) continue;
    const part: EachPart = { name: c.name, officeId: c.id, index, state };
    builts.push(officeBuilt(part, q));
    index += 1;
  }
  if (!builts.length) return null;
  const joined = joinBuilt(q.source, builts);
  if (!keep) {
    rowsKept.set(rowsKey(q, sigs), joined);
    while (rowsKept.size > KEEP_ROWS) rowsKept.delete(rowsKept.keys().next().value as string);
  }
  return joined;
}
