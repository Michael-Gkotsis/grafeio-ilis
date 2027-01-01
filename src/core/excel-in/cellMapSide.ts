// Cells on other sheets and the name lists of a draft of the template map (step 5).
//
// Purpose: the draft as another sheet of the file sees it (`viewSlots`, `unviewSlots`), how many cells the map has on
//   each other sheet (`sideCount`), the name lists of a draft for the summary (`listSums`) and the lists that still
//   may take new rows (`liveGrow`).
// Does NOT: read or write a file, or make the list cells (`listSlots` in cellMapEdit.ts does).
// Owner layer: core/excel-in (pure).
// Why: a map can hold cells on other sheets of the same file (Παραμένοντες next to Εξοδούχοι, the back page of the
//   ΗΚΑΙ, room lists). In the draft such a cell has the name of its sheet and a cell of the map's own sheet has none.
//   When the screen shows another sheet, it works on the cells AS THAT SHEET SEES THEM: its own cells with no sheet
//   name, all the others (the map's own sheet too) with their name. So every action on the draft (`putSlots`,
//   `dropSlots`, `listSlots`…) is the same on every sheet. cellMapEdit.ts re-exports this file.
// Covering test: test/cell-map-lists.test.ts, test/cell-map-lists-screen.test.ts.
import { LIST_PARTS, isNamePart, listCells, type ListPart, type MapSlot } from './cellMap';
import { listKey, listLabel } from './cellMapLists';

const bare = (slot: MapSlot): MapSlot => {
  const { sheet: _sheet, ...rest } = slot;
  return rest as MapSlot;
};

/**
 * The cells as the sheet `view` sees them: its own cells with no sheet name, the others with theirs.
 * @param main the sheet of the map
 */
export const viewSlots = (slots: MapSlot[], main: string, view: string): MapSlot[] =>
  view === main
    ? slots
    : slots.map((slot) => ((slot.sheet || main) === view ? bare(slot) : slot.sheet ? slot : { ...slot, sheet: main }));

/** The way back of `viewSlots`: the cells as the map stores them. */
export const unviewSlots = (slots: MapSlot[], main: string, view: string): MapSlot[] =>
  view === main
    ? slots
    : slots.map((slot) => (!slot.sheet ? { ...slot, sheet: view } : slot.sheet === main ? bare(slot) : slot));

/** How many cells the map has on each other sheet (sheet name → cells). */
export function sideCount(slots: MapSlot[]): Record<string, number> {
  return slots.reduce<Record<string, number>>(
    (count, slot) => (slot.sheet ? { ...count, [slot.sheet]: (count[slot.sheet] || 0) + 1 } : count),
    {},
  );
}

/** One name list of a draft: how many rows it has and which columns (on every sheet). `named` = it has a name column. */
export interface ListSum {
  state: string;
  label: string;
  rows: number;
  parts: ListPart[];
  named: boolean;
}

/** The name lists of a draft, for the summary of the screen. */
export function listSums(slots: MapSlot[]): ListSum[] {
  return [...listCells(slots)].map(([state, rows]) => {
    const parts = [...LIST_PARTS, 'own' as const].filter((part) =>
      slots.some((slot) => slot.t === 'list' && listKey(slot) === state && slot.part === part),
    );
    return { state, label: listLabel(state), rows: rows.size, parts, named: parts.some(isNamePart) };
  });
}

/** The lists of `grow` that are still in the map: a list that left the map does not stay in the «new rows». */
export const liveGrow = (grow: string[] | undefined, slots: MapSlot[]): string[] => {
  const have = listCells(slots);
  return (grow || []).filter((state) => have.has(state));
};
