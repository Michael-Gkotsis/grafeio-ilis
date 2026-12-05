// The state of «Το αρχείο άλλαξε» inside a dialog «Χάρτης…».
//
// Purpose: `useMoved` keeps what main found (it stays when the rows of the form change), the answer «Σωστό», the cells
//   the picture shows with a frame and which picture is shown («Το αρχείο τώρα» or «Όπως ήταν»); `props` gives the body
//   of the screen what it draws.
// Does NOT: find cells (main does), draw anything (ui/MovedBox.tsx) or change the draft.
// Owner layer: renderer/features/cell-map. Imports core and shared/ipc types only.
// Why: ported from main (#596, `useMoved`). The two dialogs (services, ΗΚΑΙ) share it.
// Covering test: test/cell-map-moved-screen.test.ts (the dialog flow in jsdom).
import { useState } from 'react';
import type { MapSlot, RowOp } from '../../../../core/excel-in/cellMap';
import { shiftSlots, type MapMoved } from '../../../../core/excel-in/cellMapEdit';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import type { MovedProps } from './moved';

/** What main found, with the picture of the earlier form. */
interface Found {
  moved: MapMoved;
  pvWas?: MapScreen['pv'];
}

/** The cells in another place after the row change `op` of the draft; the new rows and columns are not named any more. */
function afterOp(found: Found, op: RowOp): Found {
  const asSlots = found.moved.moved.map((ref): MapSlot => ({ ref, t: 'text', text: '' }));
  const moved = shiftSlots(asSlots, op).map((slot) => slot.ref);
  return { ...found, moved: { ...found.moved, moved, rows: [], cols: [] } };
}

/** The hook. `reset` runs with every load of the file; `shift` when a row change of the draft was done. */
export function useMoved() {
  const [found, setFound] = useState<Found | null>(null);
  const [ok, setOk] = useState(false);
  const [was, setWas] = useState(false);
  const [look, setLook] = useState<string[]>([]);
  return {
    /** The file changed: the dialog speaks about it. */
    on: !!found,
    reset: (model: MapScreen) => {
      setFound(model.moved ? { moved: model.moved, pvWas: model.pvWas } : null);
      setOk(false);
      setWas(false);
      setLook([]);
    },
    shift: (op: RowOp) => {
      setLook([]);
      setFound((cur) => cur && afterOp(cur, op));
    },
    clearLook: () => setLook([]),
    /**
     * What the body of the screen gets; undefined when the file did not change.
     * @param onPick runs before cells are shown or the picture changes (the screen empties its selection)
     * @param onSheet «Μετάφερε τον χάρτη σε αυτό το φύλλο»
     */
    props: (model: MapScreen, onPick: () => void, onSheet: () => void): MovedProps | undefined =>
      found
        ? {
            ...found,
            texts: model.texts,
            sheet: model.sheet,
            ok,
            was,
            look,
            onOk: () => {
              setOk(true);
              setLook([]);
            },
            onLook: (refs) => {
              onPick();
              setWas(false);
              setLook(refs);
            },
            onWas: (on) => {
              onPick();
              setLook([]);
              setWas(on);
            },
            onSheet,
          }
        : undefined,
  };
}
