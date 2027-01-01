// What the main desk does with a comparison of a desk's data with its own (pure).
//
// Purpose: `DataState` (kept in the `meta` table for each desk), `judgeData` (the next state, whether to write a full database,
//   and what the screen shows).
// Does NOT: compare (core/org/dataPrint.ts), read a position or write a file (main/features/org/deskCompare.ts does).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: one difference alone is only kept; the same positions differing in a SECOND file of the desk ask for a full database
//   (the existing way). If it differs again after that full database, it is said and no full one is asked again (no loop), until
//   the two are equal once.
// Covering test: test/levels-data-print.test.ts, test/levels-data-desk.test.ts.
import type { AreaId } from './journalAreas';

export type DataState =
  /** One difference at positions `pos`, in the file written at `at`. `after` = a full database was opened before it. */
  | { k: 'seen'; pos: string; at: string; after?: true }
  /** A full database is asked and not yet opened. */
  | { k: 'asked'; areas: AreaId[] }
  /** The desk opened the full database; not compared since. */
  | { k: 'after' }
  /** It still differs after a full database: only said. */
  | { k: 'stuck'; areas: AreaId[] };

export interface DataVerdict {
  /** null = forget. */
  state: DataState | null;
  /** True once: write a full database for the desk. */
  ask: boolean;
  /** What the screen shows from now; null = as it was. */
  show: 'same' | 'differ' | 'stuck' | null;
}

/**
 * @param areas the areas that differ, [] = the same data
 * @param pos the positions of both sides
 * @param at the time the desk wrote its file (only tells two files apart; never compared for order)
 */
export function judgeData(state: DataState | null, areas: readonly AreaId[], pos: string, at: string): DataVerdict {
  if (!areas.length) return { state: null, ask: false, show: 'same' };
  if (state?.k === 'stuck') return { state: { k: 'stuck', areas: [...areas] }, ask: false, show: 'stuck' };
  if (state?.k === 'asked') return { state, ask: false, show: null };
  const after = state?.k === 'after' || (state?.k === 'seen' && !!state.after);
  if (state?.k === 'seen' && state.pos === pos && state.at !== at)
    return after
      ? { state: { k: 'stuck', areas: [...areas] }, ask: false, show: 'stuck' }
      : { state: { k: 'asked', areas: [...areas] }, ask: true, show: 'differ' };
  const keptAt = state?.k === 'seen' && state.pos === pos ? state.at : at;
  return { state: { k: 'seen', pos, at: keptAt, ...(after && { after: true as const }) }, ask: false, show: null };
}
