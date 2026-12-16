// Handler of `switchUnitKind`: Ίλη ↔ Λόχος in one step, with every stored text of the old unit changed together.
//
// Purpose: `handleSwitchUnitKind` sets the unit kind and, when `all` is on, changes the texts that still say the old
//   unit (`unitSwap`: signature titles, document headers, own Έντυπα, cadre roles) in the same command = one undo.
// Does NOT: change names of people or the fixed words of the Excel and Word writers; with `all` off only the kind
//   (and the `settings` patch the card sends) is written.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: P-208 / P-217 (PR 2.24, Michael 10/12): the switch must ask, and «Άλλαξέ τα όλα» must be one action.
// Covering test: test/pr224-unit-kind.test.ts.
import { UNIT_KINDS, unitKindOf } from '../../model/unit';
import { unitSwap } from '../../model/unitSwap';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

/**
 * Handler of the command `switchUnitKind`.
 * @param c - `kind` = the new unit kind; `all` = change the texts of the old unit too; `settings` = what the card
 *   already edited (header, place…), written in the same command
 */
export function handleSwitchUnitKind(s: AppState, c: CommandOf<'switchUnitKind'>): Result {
  const base = { ...s.settings, ...(c.settings || {}), unitKind: c.kind };
  const swapped = c.all ? unitSwap(base, s.cadreList, c.kind, unitKindOf(s.settings)) : null;
  const label = UNIT_KINDS.find((k) => k.id === c.kind)!.label;
  const n = swapped?.changes.length ?? 0;
  const same = unitKindOf(s.settings) === c.kind;
  return {
    state: { ...s, settings: swapped?.settings ?? base, cadreList: swapped?.cadreList ?? s.cadreList },
    text: 'μονάδα (' + label + ')' + (n ? ', άλλαξαν ' + n + ' κείμενα' : '') + (same && !n ? ' (καμία αλλαγή)' : ''),
    files: [],
  };
}
