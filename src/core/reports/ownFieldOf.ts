// `fieldOf` that knows the own fields of a state (L3.8), for the Excel build.
//
// Purpose: `ownFieldOf(state)` = `fieldOf` where an `of:` key answers with the definition of `ownDefs` (width by kind, left
//   alignment for text and list), so a built column is not the generic 14 wide.
// Does NOT: change `fieldOf` (a form without an `of:` column is byte-identical) or read values (`ownCell` does).
// Owner layer: core/reports (pure). Why: `fields.ts` imports `ownCols.ts`, so this file is apart to avoid an import cycle.
// Covering test: test/levels-own-fields-lists.test.ts.
import type { RepKind } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { fieldOf, type FieldDef } from './fields';
import { ownDefs } from './ownCols';

/** `fieldOf` of a kind that also knows the own fields (not hidden) of `s`. */
export function ownFieldOf(s: Pick<AppState, 'ownFields'>): (kind: RepKind, k: string) => FieldDef | undefined {
  const by = new Map(ownDefs(s, 'blank').map((d) => [d.k, d]));
  return (kind, k) => by.get(k) ?? fieldOf(kind, k);
}
