// The state of the switch of the sets of the general Excel on the screen «Χάρτης…» (PC.5b).
//
// Purpose: `useSetSwitch` knows the set the user wants to open, asks first when the draft of the open set is not saved
//   («Αποθήκευση» / «Χωρίς αποθήκευση» / «Μένω εδώ») and loads the set.
// Does NOT: save (the caller passes `saveStay`) or draw (ui/SetSwitch.tsx).
// Owner layer: renderer/features/cell-map.
// Why: the dialog only asks before a press outside it; a change of set lost the draft with no word.
// Covering test: test/pc5b-screen.test.ts.
import { useState } from 'react';
import type { MapScreen } from '../../../../shared/ipc/cellMap';

/** What the hook needs from the dialog. */
export interface SetSwitchCtx {
  model: MapScreen | null;
  /** The draft has changes that are not saved. */
  dirty: boolean;
  /** Loads the set `id` on the sheet of the map. */
  load(o: { sheet: string; phase: string }): void;
  /** Saves the draft and then runs `then`; the dialog stays open. */
  saveStay(then: () => void): void;
}

/** The set the user waits to open (`want`) and the three answers of the question. */
export function useSetSwitch(ctx: SetSwitchCtx) {
  const [want, setWant] = useState<string | null>(null);
  const open = (id: string) => {
    if (ctx.model) ctx.load({ sheet: ctx.model.sheet, phase: id });
    setWant(null);
  };
  return {
    want,
    /** A press on the button of a set. */
    go: (id: string) => {
      if (!ctx.model || id === ctx.model.phase) return;
      if (ctx.dirty) setWant(id);
      else open(id);
    },
    save: () => want && ctx.saveStay(() => open(want)),
    discard: () => want && open(want),
    stay: () => setWant(null),
  };
}
