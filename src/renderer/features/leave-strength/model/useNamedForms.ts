// The unit's forms whose map writes a man by name, for the windows «Εκτός δύναμης…» (PR 2.15; P-256).
// Purpose: `useNamedForms`.
// Does NOT: read a file (the map of the settings has the text it writes) or draw anything.
// Owner layer: renderer/features/leave-strength. Why: a typed name in a form does not follow the man out of the strength, so the
//   window says which forms to look at before the save (the same text cells give the export warning, core/excel-in/cellMapGone.ts).
// Covering test: test/pr215-old-texts.test.ts.
import { useMemo } from 'react';
import { cellMapsOf } from '../../../../core/excel-in/cellMap';
import { formsNaming } from '../../../../core/excel-in/cellMapGone';
import { useStore } from '../../../shared/model';

/** The names of the maps whose text cells write one of `who` (a new array only when the maps or the people change). */
export function useNamedForms(who: { last: string; first: string }[]): string[] {
  const { state } = useStore();
  const key = who.map((p) => p.last + ' ' + p.first).join('|');
  return useMemo(() => formsNaming(cellMapsOf(state.settings), who), [state.settings, key]);
}
