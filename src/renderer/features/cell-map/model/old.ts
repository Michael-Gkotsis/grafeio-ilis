// The old texts of the form on the screens «Χάρτης…» («Παλιά κείμενα στο έντυπο»).
//
// Purpose: `OldProps` (what the body and the panel need: the old cells with no answer and the four actions on them),
//   `useOldCells` (the old cells of the sheets the user has seen, by the draft), and the pure answers on a list of map
//   cells and `keep` (`answerOld`, `splitOld`).
// Does NOT: find old cells (core/excel-in/cellMapOld.ts does), hold the draft (useCellMap.ts and useHkMap.ts do) or draw.
// Owner layer: renderer/features/cell-map. Imports core and shared/ only.
// Why: the export writes ONLY the map cells, so a name or a date of another day that no cell of the map covers stays on the
//   paper. The screen asks about each one; «Αποθήκευση και χρήση» stays closed until all have an answer. The services map and
//   the ΗΚΑΙ map keep their cells in different drafts, so both hooks give the same `OldProps` to the same boxes.
// Covering test: test/cell-map-old-screen.test.ts.
import { useMemo, useRef } from 'react';
import type { MapSeen, MapSlot, RowOp } from '../../../../core/excel-in/cellMap';
import { seenChanges } from '../../../../core/excel-in/cellMapSeen';
import {
  oldBlank,
  oldCells,
  oldIndex,
  oldKeep,
  oldPerm,
  type OldCell,
  type OldSheet,
} from '../../../../core/excel-in/cellMapOld';
import type { AppState } from '../../../../core/model/state';
import type { MapScreen } from '../../../../shared/ipc/cellMap';

/** What the boxes and the panel get. */
export interface OldProps {
  /** The old cells with no answer, on every sheet the user has seen. */
  cells: OldCell[];
  /** The sheet of the map. */
  main: string;
  /** The sheet on the screen. */
  view: string;
  /** «Δέξου τις προτάσεις»: the proposals of `cells` enter the map. */
  accept(cells: OldCell[]): void;
  /** «Άδειο κελί»: the cells go out empty. */
  blank(cells: OldCell[]): void;
  /** «Μένει όπως είναι»: the cells keep the text of the form. */
  keep(cells: OldCell[]): void;
  /** «Μόνιμη θέση…» (PR 2.15): the cells become the seat of the post the man holds for good, so they follow the post. */
  perm(cells: OldCell[]): void;
  /** «Δείξε τα»: the old cells of the sheet on the screen are selected (another sheet opens when this has none). */
  show(): void;
}

/** The old cells of the sheet on the screen. */
export const oldOn = (old: OldProps | undefined, view: string): OldCell[] =>
  old ? old.cells.filter((cell) => cell.sheet === view) : [];

/** The old cells among the selected `refs` of the sheet on the screen. */
export const oldAmong = (old: OldProps | undefined, refs: string[]): OldCell[] =>
  oldOn(old, old?.view || '').filter((cell) => refs.includes(cell.ref));

/** What a model gives the detection: its texts, formula cells and cells inside merges. */
const sheetOfModel = (model: MapScreen): OldSheet => ({
  name: model.sheet,
  texts: model.texts,
  fx: model.fx,
  kids: model.kids || [],
});

/**
 * The sheets the user has seen in this dialog: the sheet of the map and every other sheet that was opened, as main sent
 * them. A new load of the file forgets the others.
 */
export function useOldSheets(model: MapScreen | null, side: MapScreen | null): OldSheet[] {
  const seen = useRef<{ model: MapScreen | null; sides: Map<string, OldSheet> }>({ model: null, sides: new Map() });
  if (seen.current.model !== model) seen.current = { model, sides: new Map() };
  if (side) seen.current.sides.set(side.sheet, sheetOfModel(side));
  return useMemo(
    () =>
      model ? [sheetOfModel(model), ...[...seen.current.sides.values()].filter((x) => x.name !== model.sheet)] : [],
    [model, side],
  );
}

/** What `useOldCells` needs from the dialog. */
export interface OldIn {
  sheets: OldSheet[];
  main: string;
  /** Every map cell of every sheet, and the proposals not answered yet (a cell with a proposal is not asked twice). */
  slots: MapSlot[];
  keep: string[] | undefined;
  kind: 'services' | 'hkai' | 'outs';
  /** `CellMap.seen` of the saved map: the unit texts it was saved with (P-213). */
  seen?: MapSeen;
  state: AppState;
  /** The row changes of the draft: the texts of a «new service» copy are asked too. */
  ops?: RowOp[];
}

/** The old cells with no answer for the draft. The names are indexed once per state of people, cadre and lists. */
export function useOldCells({ sheets, main, slots, keep, kind, state, ops, seen }: OldIn): OldCell[] {
  const index = useMemo(
    () => oldIndex(state),
    [state.people, state.gone, state.cadreList, state.cadreDuties, state.settings],
  );
  const changed = useMemo(() => (seen ? seenChanges(seen, state.settings) : []), [seen, state.settings]);
  return useMemo(
    () => (sheets.length ? oldCells(sheets, { main, slots, keep, kind, ops, seen: changed }, index) : []),
    [sheets, main, slots, keep, kind, ops, index, changed],
  );
}

/** How the user answers a list of old cells. */
export type OldAnswer = 'accept' | 'blank' | 'keep' | 'perm';

/**
 * The map cells and the `keep` list after the user answered `cells`.
 * @returns `add` = cells to put into the map (the proposal, or an empty text cell); `keep` = the new `CellMap.keep`
 */
export function answerOld(
  how: OldAnswer,
  cells: OldCell[],
  keep: string[] | undefined,
  main: string,
): { add: MapSlot[]; keep: string[] } {
  if (how === 'keep') return { add: [], keep: oldKeep(keep, cells) };
  if (how === 'perm') return { add: oldPerm(cells), keep: keep || [] };
  // «Δέξου τις προτάσεις»: a proposal of «Μένει όπως είναι» joins `keep`, the others enter the map
  const stay = how === 'accept' ? cells.filter((cell) => cell.keep) : [];
  const rest = how === 'accept' ? cells.filter((cell) => !cell.keep) : cells;
  return {
    add: rest.map((cell) => (how === 'accept' ? cell.prop : oldBlank(cell, main))),
    keep: stay.length ? oldKeep(keep, stay) : keep || [],
  };
}

/** The cells of `add` split in the ones on the sheet of the map (no `sheet`) and the ones on other sheets. */
export const splitOld = (add: MapSlot[]): { own: MapSlot[]; side: MapSlot[] } => ({
  own: add.filter((slot) => !slot.sheet),
  side: add.filter((slot) => slot.sheet),
});
