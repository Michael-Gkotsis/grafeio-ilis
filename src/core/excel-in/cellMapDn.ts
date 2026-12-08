// The ΔΝ men in two lists of one Εξοδούχοι form («Εξοδούχοι» and ΔΝ, P-178).
//
// Purpose: `dnTwice` says a draft or a map has the list `out:OUT` (it holds the ΔΝ men too) and the list `out:DN`;
//   `dnToExit` changes the first one to `out:EXIT` («Εξοδούχοι χωρίς ΔΝ»); `dnWarnings` gives the warning of an export
//   for a saved map that still has both and has no answer (`CellMap.dnBoth`); `DN_ASK` is the question of the save gate.
// Does NOT: change a map on its own (the user answers on the screen) or read a file.
// Owner layer: core/excel-in (pure).
// Why: the unit's exit form has «ΣΥΝΟΛΟ ΕΞΟΔΟΥΧΩΝ: 158» and «ΣΥΝΟΛΟ ΔΝ: 3», the app has 155 + 3: the 3 men were written in both
//   lists and nothing said it (P-178, Michael 7/12).
// Covering test: test/pr2-map-checks.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { listRows } from './cellMapLists';
import type { CellMap, MapSlot } from './cellMapTypes';

/** The question of the save gate when the map has both lists and no answer. */
export const DN_ASK = 'Οι ΔΝ είναι και στη λίστα «Εξοδούχοι». Θες «Εξοδούχοι χωρίς ΔΝ»;';

/** The start of the warning of the export; the export result offers «Άνοιξε τον χάρτη…» when it finds it. */
export const DN_WARN = 'Οι ΔΝ γράφτηκαν και στη λίστα «Εξοδούχοι» και στη λίστα ΔΝ.';

const listOf = (slots: MapSlot[], state: string): boolean => slots.some((s) => s.t === 'list' && s.state === state);

/** True when the cells have a list `out:OUT` and a list `out:DN`. */
export const dnTwice = (slots: MapSlot[]): boolean => listOf(slots, 'out:OUT') && listOf(slots, 'out:DN');

/** The cells with every `out:OUT` list cell changed to `out:EXIT`; the other cells stay as they are. */
export const dnToExit = (slots: MapSlot[]): MapSlot[] =>
  slots.map((slot) => (slot.t === 'list' && slot.state === 'out:OUT' ? { ...slot, state: 'out:EXIT' } : slot));

/**
 * The warning of the export of a map that has both lists, no `dnBoth`, and a ΔΝ man on the day.
 * @returns [] when the map is fine, or no ΔΝ man is out on day `d`
 */
export function dnWarnings(s: AppState, d: ISODate, map: CellMap): string[] {
  if (map.dnBoth || !dnTwice(map.slots) || !listRows(s, d, 'out:DN').length) return [];
  return [DN_WARN + ' Θες «Εξοδούχοι χωρίς ΔΝ»; Άνοιξε τον χάρτη.'];
}

/** True when a warning of an export is the one of `dnWarnings`. */
export const dnWarned = (warnings: string[]): boolean => warnings.some((w) => w.startsWith(DN_WARN));
