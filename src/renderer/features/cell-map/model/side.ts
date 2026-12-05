// The draft of the screen «Χάρτης…» when the screen shows ANOTHER sheet of the file (step 5 of the template map).
//
// Purpose: the draft as another sheet of the file sees it (`seenDraft`, `unseenDraft`), the proposals of another sheet
//   entering the draft (`withSideProps`) and the choice «new rows» of a list (`growList`).
// Does NOT: hold React state (useSide.ts, useCellMap.ts do) or talk to main.
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (#601, `CellMapDialog`). The screen of another sheet works on the cells as that sheet sees
//   them (core `viewSlots`), so every action of the draft stays the same.
// Covering test: test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts.
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import { unviewSlots, viewSlots } from '../../../../core/excel-in/cellMapEdit';
import type { Draft } from './draft';

/** The draft as the sheet `view` sees it: its own cells have no `sheet`, the cells of `main` carry its name. */
export function seenDraft(d: Draft, main: string, view: string): Draft {
  if (view === main) return d;
  return { ...d, slots: viewSlots(d.slots, main, view), props: viewSlots(d.props, main, view) };
}

/** The reverse of `seenDraft`: the draft as it is saved. */
export function unseenDraft(d: Draft, main: string, view: string): Draft {
  if (view === main) return d;
  return { ...d, slots: unviewSlots(d.slots, main, view), props: unviewSlots(d.props, main, view) };
}

/**
 * The draft with the proposals `props` of the other sheet `name` (a list the detection found there). A cell of that
 * sheet that is in the draft already keeps what it has.
 */
export function withSideProps(d: Draft, props: MapSlot[], name: string): Draft {
  const have = new Set([...d.slots, ...d.props].filter((slot) => slot.sheet === name).map((slot) => slot.ref));
  const fresh = props.filter((slot) => !have.has(slot.ref)).map((slot): MapSlot => ({ ...slot, sheet: name }));
  return { ...d, props: [...d.props, ...fresh] };
}

/** The list `state` takes new rows at the export (`on`), or the export only says it does not fit. */
export function growList(d: Draft, state: string, on: boolean): Draft {
  const grow = on ? [...new Set([...(d.grow || []), state])] : (d.grow || []).filter((id) => id !== state);
  return { ...d, grow };
}
