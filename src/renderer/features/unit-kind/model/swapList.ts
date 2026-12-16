// The list of texts that still say the old unit, for the dialog of the unit kind.
//
// Purpose: `swapList` = `unitSwap` over the saved settings and cadre, computed ONLY when the dialog opens.
// Does NOT: change anything (the command `switchUnitKind` does).
// Owner layer: renderer/features/unit-kind. Why: P-208 (PR 2.24): the user sees «old → new» before he presses.
// Covering test: test/pr224-unit-kind.test.ts.
import type { AppState } from '../../../../core/model/state';
import { unitSwap, type SwapChange } from '../../../../core/model/unitSwap';
import { unitKindOf, type UnitKind } from '../../../../shared/unit';

/** @returns the changes «Άλλαξέ τα όλα» would make when the unit becomes `to` (empty = nothing says the old unit) */
export const swapList = (state: Pick<AppState, 'settings' | 'cadreList'>, to: UnitKind): SwapChange[] =>
  unitSwap(state.settings, state.cadreList, to, unitKindOf(state.settings)).changes;
